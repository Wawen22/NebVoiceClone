import type { CSSProperties } from 'react'
import type { LivePhase } from './controller'

const BARS = [0.45, 0.8, 1, 0.7, 0.9, 0.55, 0.35]
/** Same threshold the controller uses to treat tab audio as speech. */
const VOICED_LEVEL = 0.008

type Speaker = 'neb' | 'other' | 'thinking' | 'idle'

function speakerFor(phase: LivePhase, level: number): Speaker {
  if (phase === 'speaking') return 'neb'
  if (phase === 'thinking' || phase === 'ready' || phase === 'preparing-voice') return 'thinking'
  if (phase === 'listening' && level >= VOICED_LEVEL) return 'other'
  return 'idle'
}

function Wave({ active, amplitude, side }: { active: boolean; amplitude: number; side: 'neb' | 'other' }): React.JSX.Element {
  return <span className={`speaking-wave speaking-wave-${side}${active ? ' is-active' : ''}`} aria-hidden="true" style={{ '--amp': amplitude } as CSSProperties}>
    {BARS.map((weight, index) => <span key={index} style={{ '--weight': weight, '--delay': `${index * -0.13}s` } as CSSProperties} />)}
  </span>
}

/** Shows who is talking right now: NEB on the left, the other party on the right. */
export function SpeakingIndicator({ phase, level, otherLabel }: { phase: LivePhase; level: number; otherLabel: string }): React.JSX.Element {
  const speaker = speakerFor(phase, level)
  // Tab audio RMS rarely exceeds ~0.15 for speech; the square root keeps quiet voices visible.
  const otherAmplitude = Math.min(1, Math.sqrt(Math.max(0, level) / 0.12))
  const label = speaker === 'neb' ? 'NEB sta parlando' : speaker === 'other' ? `${otherLabel} sta parlando` : speaker === 'thinking' ? 'NEB sta pensando' : phase === 'paused' ? 'In pausa' : phase === 'listening' ? 'In ascolto' : ''
  return <div className={`speaking-indicator is-${speaker}`}>
    <span className={`speaking-name${speaker === 'neb' ? ' is-active' : ''}`}>NEB</span>
    <Wave side="neb" active={speaker === 'neb'} amplitude={1} />
    <span className="speaking-center" role="status" aria-live="polite">
      {speaker === 'thinking' ? <span className="speaking-dots" aria-hidden="true"><span /><span /><span /></span> : <span className="speaking-dot" aria-hidden="true" />}
      <small>{label}</small>
    </span>
    <Wave side="other" active={speaker === 'other'} amplitude={otherAmplitude} />
    <span className={`speaking-name${speaker === 'other' ? ' is-active' : ''}`}>{otherLabel}</span>
  </div>
}
