import { expect, it } from 'vitest'
import { liveToggleAction, type LiveToggleState } from './liveShortcut'

const idle: LiveToggleState = { guided: false, blocked: false, starting: false, active: false, paused: false, canStart: true, canResume: false, reason: '' }

it('starts, pauses and resumes a Libera conversation', () => {
  expect(liveToggleAction(idle)).toEqual({ kind: 'start' })
  expect(liveToggleAction({ ...idle, active: true, canStart: false })).toEqual({ kind: 'pause' })
  expect(liveToggleAction({ ...idle, paused: true, canStart: false, canResume: true })).toEqual({ kind: 'resume' })
})

it('ignores repeated presses while the start is still pending', () => {
  expect(liveToggleAction({ ...idle, starting: true, canStart: false })).toEqual({ kind: 'ignore' })
})

it('refuses S2S guidato and sessions blocked by other NEB operations', () => {
  expect(liveToggleAction({ ...idle, guided: true })).toMatchObject({ kind: 'refuse', message: expect.stringContaining('Libera') })
  expect(liveToggleAction({ ...idle, guided: true, active: true })).toMatchObject({ kind: 'refuse' })
  expect(liveToggleAction({ ...idle, blocked: true, active: true })).toMatchObject({ kind: 'refuse' })
})

it('explains why the conversation cannot start or resume', () => {
  expect(liveToggleAction({ ...idle, canStart: false, reason: 'Seleziona CABLE Input come uscita NEB.' }))
    .toEqual({ kind: 'refuse', message: 'Impossibile avviare con Ctrl+Alt+L: Seleziona CABLE Input come uscita NEB.' })
  expect(liveToggleAction({ ...idle, paused: true, canStart: false, canResume: false, reason: '' }))
    .toEqual({ kind: 'refuse', message: 'Impossibile riprendere con Ctrl+Alt+L.' })
})
