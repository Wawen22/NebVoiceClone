(() => {
  if (globalThis.__nebConnectorLoaded) return
  globalThis.__nebConnectorLoaded = true
  let documentId = crypto.randomUUID()
  let url = location.href
  let field = null
  let armed = false
  let associated = false
  let heartbeatTimer = null
  // After the extension is reloaded or updated, this old script keeps running in open tabs, but
  // its runtime is gone: sendMessage then throws "Extension context invalidated". Stop quietly.
  const contextLost = () => !chrome.runtime?.id
  const stop = () => { if (heartbeatTimer !== null) { clearInterval(heartbeatTimer); heartbeatTimer = null } }
  const send = (message) => {
    if (contextLost()) { stop(); return }
    try {
      // The background replies to nothing, so an ordinary rejection is expected: only a lost context stops the timer.
      chrome.runtime.sendMessage(message).catch(() => { if (contextLost()) stop() })
    } catch { stop() }
  }
  // focus, url and field only matter while typing is armed; audio keeps listening in the same document.
  const invalidate = (reason = 'destination') => {
    const insertionOnly = ['focus', 'url', 'field'].includes(reason)
    if (insertionOnly ? armed : armed || associated) {
      if (reason !== 'focus') armed = false
      if (!insertionOnly) associated = false
      send({ kind: 'invalidated', reason, documentId, url })
    }
  }
  function snapshot(message) {
    if (message.action === 'associate') {
      invalidate()
      field = null
      armed = false
      associated = false
      url = location.href
      documentId = crypto.randomUUID()
      // Audio association identifies the document; only insertion needs a Rationale.
      const candidates = document.querySelectorAll('textarea[data-track="comment:notes"]')
      field = candidates.length === 1 ? candidates[0] : null
      associated = true
      return { documentId, url, value: field?.value, focused: false }
    }
    const candidates = document.querySelectorAll('textarea[data-track="comment:notes"]')
    if (candidates.length !== 1) throw new Error('Serve esattamente un campo di testo nel documento principale.')
    const candidate = candidates[0]
    if (field && field !== candidate) throw new Error('Il campo di testo è stato sostituito. Collega di nuovo la scheda.')
    field = candidate
    if (field.disabled || field.readOnly || !field.isConnected || field.getClientRects().length === 0) throw new Error('Il campo di testo non è disponibile o modificabile.')
    if (location.href !== url || (message.documentId && message.documentId !== documentId) || (message.url && message.url !== url)) throw new Error('Il documento è cambiato. Collega di nuovo la scheda.')
    function autoScroll() {
      try {
        if (field && typeof field.scrollHeight === 'number') {
          field.scrollTop = field.scrollHeight
        }
      } catch { /* ignore */ }
    }
    if (message.action === 'prepare') {
      if (field.value !== message.expected) throw new Error('Il campo contiene testo inatteso. Non verrà sovrascritto.')
      field.scrollIntoView({ block: 'center' })
      field.focus()
      field.setSelectionRange(field.value.length, field.value.length)
      autoScroll()
      armed = true
    } else if (message.action === 'snapshot') {
      autoScroll()
    }
    return { documentId, url, value: field.value, focused: document.hasFocus() && document.activeElement === field && document.visibilityState === 'visible', selectionStart: field.selectionStart, selectionEnd: field.selectionEnd }
  }
  chrome.runtime.onMessage.addListener((message, _sender, reply) => {
    // Lets the background tell a same-document URL change from a reload: a new document has no content script.
    if (message.action === 'identity') { reply({ documentId }); return }
    if (!['associate', 'inspect', 'prepare', 'snapshot'].includes(message.action)) return
    try { reply(snapshot(message)) } catch (error) { reply({ error: error.message }) }
  })
  document.addEventListener('focusout', () => { if (document.activeElement !== field) invalidate('focus') })
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') invalidate('focus') })
  addEventListener('blur', () => invalidate('focus'))
  addEventListener('pagehide', () => invalidate('navigation'))
  addEventListener('popstate', () => invalidate('url'))
  addEventListener('hashchange', () => invalidate('url'))
  new MutationObserver(() => {
    if (!armed) return
    if (location.href !== url) { invalidate('url'); return }
    if (field) {
      const candidates = document.querySelectorAll('textarea[data-track="comment:notes"]')
      if (!field.isConnected || candidates.length !== 1 || candidates[0] !== field) invalidate('field')
    }
  }).observe(document, { childList: true, subtree: true })
  if (typeof setInterval === 'function') {
    heartbeatTimer = setInterval(() => {
      if (contextLost()) { stop(); return }
      if (armed && location.href !== url) invalidate('url')
      if (associated) send({ kind: 'heartbeat' })
    }, 10000)
  }
})()
