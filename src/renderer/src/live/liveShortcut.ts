export const LIVE_TOGGLE_SHORTCUT_LABEL = 'Ctrl+Alt+L'

export interface LiveToggleState {
  guided: boolean
  blocked: boolean
  starting: boolean
  active: boolean
  paused: boolean
  canStart: boolean
  canResume: boolean
  reason: string
}

export type LiveToggleAction = { kind: 'start' | 'pause' | 'resume' | 'ignore' } | { kind: 'refuse'; message: string }

/** Maps the global shortcut to the same action the visible Libera button would perform. */
export function liveToggleAction(state: LiveToggleState): LiveToggleAction {
  if (state.guided) return { kind: 'refuse', message: `${LIVE_TOGGLE_SHORTCUT_LABEL} funziona solo nella modalità Libera.` }
  if (state.blocked) return { kind: 'refuse', message: `${LIVE_TOGGLE_SHORTCUT_LABEL} ignorato: un’altra operazione di NEB è in corso.` }
  if (state.starting) return { kind: 'ignore' }
  if (state.active) return { kind: 'pause' }
  if (state.paused) return state.canResume ? { kind: 'resume' } : refuse('riprendere', state.reason)
  return state.canStart ? { kind: 'start' } : refuse('avviare', state.reason)
}

function refuse(verb: string, reason: string): LiveToggleAction {
  return { kind: 'refuse', message: `Impossibile ${verb} con ${LIVE_TOGGLE_SHORTCUT_LABEL}${reason ? `: ${reason}` : '.'}` }
}
