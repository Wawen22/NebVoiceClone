export async function remoteRequest<T>(origin: string, room: string, secret: string, action: string,
  body: Record<string, unknown> = {}): Promise<T> {
  const response = await fetch(`${origin}/api/companion`, {
    method: 'POST', headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, room, action }), redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(8000)
  })
  if (!response.ok) throw new RemoteError(response.status)
  return response.json() as Promise<T>
}

export class RemoteError extends Error {
  constructor(readonly status: number) {
    super(status === 410 ? 'Sessione Companion scaduta o revocata.' : status === 409
      ? 'Companion occupato. Riprova.' : `Relay Companion non disponibile (HTTP ${status}).`)
  }
}

export interface RemoteCommand { id: string; payload: string; until: number }
export interface RemoteState { online: boolean; payload?: string }