// Executed in the isolated world of the top frame. Never focus, scroll or edit the page.
function readTestDocument(expectedUrl) {
  if (location.href !== expectedUrl || !document.body) return null
  const visible = (element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  const root = [...document.querySelectorAll('main, [role="main"]')].find(visible) || document.body
  const fields = document.querySelectorAll('input, textarea, [contenteditable], [role="textbox"]')
  const sensitive = [...fields].some((field) => {
    if (['hidden', 'radio', 'checkbox', 'button', 'submit', 'reset', 'image'].includes(field.type)) return false
    return visible(field) && (field.type === 'password' || Boolean(field.value || field.textContent))
  })
  const visual = [...root.querySelectorAll('img, canvas, svg, video, iframe')].some((item) => {
    const rect = item.getBoundingClientRect()
    return rect.width >= 120 && rect.height >= 60 && visible(item)
  })
  let text = ''
  const skip = 'script, style, noscript, template, nav, footer, [role="navigation"], [role="banner"], [role="contentinfo"], [hidden], [aria-hidden="true"], textarea, [contenteditable], [role="textbox"], select'
  function visit(element) {
    if (text.length >= 32000 || element.matches(skip)) return
    const style = getComputedStyle(element)
    if (style.display === 'none' || style.visibility !== 'visible' || style.opacity === '0') return
    if (element.tagName === 'BR') { text += '\n'; return }
    if (element.tagName === 'IMG') { if (element.alt) text += ' ' + element.alt + ' '; return }
    const choice = element.matches('input[type="radio"], input[type="checkbox"], [role="radio"], [role="checkbox"]')
    if (element.tagName === 'INPUT' && (!choice || element.labels?.length)) return
    // Keep nested and for= labels in their DOM order. Use ARIA for controls with no printed label.
    const option = choice || ['checkbox', 'radio'].includes(element.control?.type)
    const block = !style.display.startsWith('inline') && style.display !== 'contents'
    if (block || option) text += '\n'
    if (element.tagName === 'LI' || option) text += '• '
    if (choice && !element.textContent.trim()) text += element.getAttribute('aria-label') || ''
    for (const child of element.childNodes) {
      if (text.length >= 32000) break
      if (child.nodeType === Node.TEXT_NODE) text += child.data.slice(0, 32000).replace(/[ \t\r\n]+/g, ' ')
      else if (child.nodeType === Node.ELEMENT_NODE) visit(child)
    }
    if (block) text += '\n'
  }
  visit(root)
  return {
    text: text.slice(0, 32000).split('\n').map((line) => line.trim()).filter(Boolean).join('\n'),
    visual, canCapture: !sensitive && document.visibilityState === 'visible'
  }
}

globalThis.createTestConnector = (connect, postNative) => {
  let session = null
  let linking = false
  let activity = 0
  const originOf = (url) => {
    try { return /^https?:\/\//.test(url) ? new URL(url).origin : null }
    catch { return null }
  }
  function detach(reason) {
    if (!session) return
    const { sessionId, timer, reject, heartbeat } = session
    session = null
    clearTimeout(timer)
    clearInterval(heartbeat)
    reject?.(new Error(reason === 'timeout' ? 'NEB Test non ha confermato il collegamento. Aggiorna il connettore e riapri NEB.' : 'Collegamento a NEB Test interrotto.'))
    postNative({ kind: 'testDetached', sessionId, reason })
  }
  function confirm(message) {
    if (!session?.resolve || session.requestId !== message.requestId || session.sessionId !== message.payload?.sessionId) return
    clearTimeout(session.timer)
    session.heartbeat = setInterval(() => postNative({ kind: 'ping' }), 10000)
    session.resolve()
    session.resolve = session.reject = null
  }
  async function popup(kind) {
    if (kind === 'test-stop') detach('stopped')
    if (kind === 'test-associate') {
      if (linking || session) throw new Error('Una scheda è già collegata o in fase di collegamento.')
      linking = true
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
        const origin = originOf(tab?.url)
        if (!tab?.id || !origin || tab.url.length > 8192) throw new Error('Apri una pagina HTTP(S) con gli esercizi.')
        const connection = connect()
        const packet = {
          kind: 'testAssociated', requestId: crypto.randomUUID(), sessionId: crypto.randomUUID(),
          title: (tab.title || origin).slice(0, 500), url: tab.url, tabId: tab.id
        }
        await new Promise((resolve, reject) => {
          session = { ...packet, origin, resolve, reject, timer: setTimeout(() => detach('timeout'), 5000) }
          try { connection.postMessage(packet) } catch { detach('disconnected') }
        })
      } finally { linking = false }
    }
    return { connected: Boolean(session && !session.resolve), title: session?.title }
  }
  function updated(id, change, tab) {
    if (id !== session?.tabId || !(change.status || change.url)) return
    activity++
    // activeTab may hide the new URL once its temporary permission is revoked.
    if ((change.url || change.status === 'complete') && originOf(change.url || tab?.url) !== session.origin) detach('navigation')
  }
  chrome.tabs.onActivated.addListener(() => { activity++ })
  chrome.tabs.onReplaced.addListener((_added, removed) => { if (removed === session?.tabId) detach('closed') })
  chrome.tabs.onRemoved.addListener((id) => { if (id === session?.tabId) detach('closed') })
  chrome.tabs.onUpdated.addListener(updated)

  async function read(selected, image, deadline) {
    function check() {
      if (session !== selected) throw new Error('Scheda scollegata da NEB Test.')
      if (Date.now() > deadline) throw new Error('Richiesta scaduta.')
    }
    const tab = await chrome.tabs.get(selected.tabId)
    check()
    if (tab.status === 'loading' || tab.pendingUrl) throw new Error('Caricamento della pagina in corso.')
    if (originOf(tab.url) !== selected.origin) {
      detach('navigation')
      throw new Error('Sito cambiato. Collega nuovamente la scheda.')
    }
    if (tab.url.length > 8192) throw new Error('Indirizzo della pagina troppo lungo.')
    const before = activity
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId: selected.tabId, frameIds: [0] }, func: readTestDocument, args: [tab.url]
    })
    check()
    if (!frame?.result || !frame.documentId) throw new Error('Pagina in aggiornamento.')
    const { text, visual, canCapture } = frame.result
    const current = await chrome.tabs.get(selected.tabId)
    check()
    if (current.url !== tab.url || current.status === 'loading' || current.pendingUrl) throw new Error('Pagina in aggiornamento.')
    if (selected.documentId !== frame.documentId || selected.url !== tab.url) {
      selected.documentId = frame.documentId
      selected.url = tab.url
      selected.revision = crypto.randomUUID()
    }
    selected.title = (current.title || selected.origin).slice(0, 500)
    const result = { sessionId: selected.sessionId, title: selected.title, url: tab.url, text, visual, revision: selected.revision }
    if (image && canCapture && current.active && activity === before) {
      // captureVisibleTab addresses a window. Drop the image on any tab switch or navigation in flight.
      const data = await chrome.tabs.captureVisibleTab(current.windowId, { format: 'jpeg', quality: 72 }).catch(() => null)
      const after = await chrome.tabs.get(selected.tabId)
      check()
      if (activity === before && after.active && after.windowId === current.windowId && after.url === tab.url &&
          !after.pendingUrl && after.status !== 'loading' && data?.startsWith('data:image/jpeg;base64,') && data.length <= 550000) {
        result.image = data
      }
    }
    return result
  }
  async function request(message) {
    const reply = { kind: 'reply', requestId: message.requestId }
    try {
      if (!Number.isFinite(message.deadline) || Date.now() > message.deadline) throw new Error('Richiesta scaduta.')
      if (!session || session.resolve || session.sessionId !== message.payload?.sessionId) throw new Error('Scheda non associata a NEB Test.')
      if (message.action === 'test-stop') {
        detach('stopped')
        reply.result = { stopped: true }
      } else {
        reply.result = await read(session, message.payload.image === true, message.deadline)
      }
    } catch (error) { reply.error = error.message }
    return reply
  }
  return { popup, request, confirm, detach }
}
