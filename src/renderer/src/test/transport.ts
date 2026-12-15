import type { TestCommand, TestState } from '../../../shared/nebTest'

const resumeKey = 'neb.companion.resume'
const rescan = 'Scansiona il codice QR mostrato da NEB Test sul PC.'

export function connectCompanion(
  onState: (state: TestState) => void,
  onConnection: (message: string) => void
) {
  let token = location.hash.slice(1)
  let resume = ''
  try {
    resume = sessionStorage.getItem(resumeKey) ?? ''
  } catch {
    // Private browsing may disable storage. Reconnection still works in this page.
  }
  if (!token && !resume) throw new Error(rescan)
  if (!resume) {
    const bytes = crypto.getRandomValues(new Uint8Array(32))
    resume = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  }

  let socket: WebSocket
  let closed = false
  let paired = false
  let retry: ReturnType<typeof setTimeout> | undefined
  let attempts = 0
  let id = 0
  const pending = new Map<number, (error?: string) => void>()

  function disconnect() {
    paired = false
    // A command may already have run on the PC. Never replay it after a disconnect.
    for (const finish of pending.values()) finish('Connessione interrotta. Verifica lo stato sul PC.')
  }

  function connect() {
    onConnection(attempts ? 'Connessione interrotta. Riconnessione…' : 'Connessione al PC…')
    socket = new WebSocket('ws://' + location.host + '/ws')
    const deadline = setTimeout(() => socket.close(), 10_000)
    socket.onopen = () => socket.send(JSON.stringify({ type: 'pair', token, resume }))
    socket.onmessage = event => {
      if (closed) return
      const message = JSON.parse(event.data)
      if (message.type === 'paired') {
        clearTimeout(deadline)
        paired = true
        attempts = 0
        token = ''
        try {
          sessionStorage.setItem(resumeKey, resume)
        } catch {
          // A reload will require rescanning the QR if storage is unavailable.
        }
        if (location.hash) history.replaceState(null, '', location.pathname)
        onConnection('')
      } else if (paired && message.type === 'state') {
        onState(message.state)
      } else if (paired && message.type === 'ack') {
        pending.get(message.id)?.(message.ok ? undefined : 'Comando rifiutato. Verifica lo stato sul PC.')
      }
    }
    socket.onclose = event => {
      clearTimeout(deadline)
      disconnect()
      if (closed) return
      if (event.code === 4001 || event.code === 4002 || event.code === 4003) {
        onConnection(event.code === 4002 ? 'Sessione aperta in un’altra scheda.' : 'Sessione scaduta o revocata. ' + rescan)
        return
      }
      if (++attempts > 60) {
        onConnection('PC non raggiungibile. ' + rescan)
        return
      }
      onConnection('Connessione interrotta. Riconnessione…')
      retry = setTimeout(connect, Math.min(5000, attempts * 1000))
    }
  }

  connect()
  return {
    async send(command: TestCommand): Promise<void> {
      if (!paired || socket.readyState !== WebSocket.OPEN) throw new Error('Companion disconnesso.')
      const requestId = ++id
      const payload = JSON.stringify({ type: 'command', id: requestId, command })
      return new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => pending.get(requestId)?.('Tempo scaduto. Verifica lo stato sul PC.'), 120_000)
        pending.set(requestId, error => {
          clearTimeout(timer)
          pending.delete(requestId)
          if (error) reject(new Error(error))
          else resolve()
        })
        socket.send(payload)
      })
    },
    close(): void {
      closed = true
      clearTimeout(retry)
      disconnect()
      socket.close()
    }
  }
}
