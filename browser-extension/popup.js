document.getElementById('extension-id').textContent = chrome.runtime.id
async function showConnectionStatus() {
  const status = document.getElementById('status')
  try {
    const result = await chrome.runtime.sendMessage({ kind: 'audio-status' })
    status.textContent = result.error || (result.active
      ? 'Ascolto attivo. Torna a NEB.'
      : result.connected ? 'Scheda collegata: ' + result.title + '. Premi Ascolta questa scheda.'
        : 'Premi Collega questa scheda, poi Ascolta questa scheda.')
  } catch (error) { status.textContent = error.message }
}
void showConnectionStatus()
const testButton = document.getElementById('test-associate')
const stopButton = document.getElementById('test-stop')
async function updateTest(kind) {
  const status = document.getElementById('test-status')
  testButton.disabled = stopButton.disabled = true
  if (kind === 'test-associate') status.textContent = 'Collegamento…'
  try {
    const result = await chrome.runtime.sendMessage({ kind })
    if (result.error) throw new Error(result.error)
    stopButton.hidden = !result.connected
    testButton.hidden = result.connected
    status.textContent = result.connected ? 'Scheda collegata a NEB Test · ' + result.title : ''
  } catch (error) { status.textContent = error.message }
  finally { testButton.disabled = stopButton.disabled = false }
}
testButton.addEventListener('click', () => updateTest('test-associate'))
stopButton.addEventListener('click', () => updateTest('test-stop'))
void updateTest('test-status')
document.getElementById('associate').addEventListener('click', async () => {
  const status = document.getElementById('status')
  status.textContent = 'Collegamento…'
  try {
    const result = await chrome.runtime.sendMessage({ kind: 'associate' })
    status.textContent = result.error || ('Scheda collegata a NEB: ' + result.title + '. Premi Ascolta questa scheda.')
  } catch (error) { status.textContent = error.message }
})
for (const kind of ['audio-start', 'audio-stop']) {
  document.getElementById(kind).addEventListener('click', async () => {
    const status = document.getElementById('status')
    status.textContent = kind === 'audio-start' ? 'Avvio ascolto…' : 'Arresto ascolto…'
    try {
      const result = await chrome.runtime.sendMessage({ kind })
      status.textContent = result.error || (kind === 'audio-start' ? 'Ascolto attivo. Torna a NEB.' : 'Ascolto fermato.')
    } catch (error) { status.textContent = error.message }
  })
}
