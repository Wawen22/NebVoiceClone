import { afterEach, expect, it, vi } from 'vitest'
import { TestSession } from './session'
import { analyzeExercise, type ExerciseInput, type ExerciseOutput } from './provider'

const origin = 'https://practice.example'
const association = { url: origin + '/read', title: 'Reading', tabId: 7, sessionId: 'practice' }
const page = { ...association, revision: 'one', text: 'Read this passage. The first train departs from Modena.' }
const answer = { question: 'Where?', answer: 'Modena', explanation: 'È la città indicata.', evidence: 'from Modena', translation: 'Da dove?' }
const output: ExerciseOutput = { type: 'reading', answers: [answer], warning: '', passage: page.text, costUsd: 0.001 }
const settle = async () => { for (let i = 0; i < 15; i++) await Promise.resolve() }

function fixture() {
  const read = vi.fn(async () => page)
  const solve = vi.fn<(input: ExerciseInput, signal: AbortSignal) => Promise<ExerciseOutput>>().mockResolvedValue(output)
  const session = new TestSession(read, () => undefined, solve)
  session.associate(association)
  return { session, read, solve }
}

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

it('keeps manual results until an explicit read and allows a new analysis after a timeout', async () => {
  const { session, read, solve } = fixture()
  session.command({ action: 'settings', settings: { automatic: false, capture: 'text' } })
  session.command({ action: 'start' })
  await settle()
  session.command({ action: 'analyze' })
  await settle()
  const first = session.state.currentId
  expect(first).toBeTruthy()
  expect(read).toHaveBeenCalledTimes(3)
  read.mockClear()
  read.mockRejectedValueOnce(new Error('Timeout Edge'))
  await session.poll()
  await session.poll()
  expect(read).not.toHaveBeenCalled()
  expect(session.state.currentId).toBe(first)
  session.command({ action: 'analyze' })
  await settle()
  expect(session.state.error).toContain('Timeout')
  expect(solve).toHaveBeenCalledTimes(1)
  read.mockResolvedValue({ ...page, revision: 'next', text: 'What time does the train depart?' })
  session.command({ action: 'analyze' })
  await settle()
  expect(solve).toHaveBeenCalledTimes(2)
  expect(solve.mock.calls[1][0].page.text).toBe('What time does the train depart?')
  expect(session.state.currentId).not.toBe(first)
  expect(session.state.error).toBeFalsy()
})

it('recovers a manual result after a failed final check without paying for another analysis', async () => {
  const { session, read, solve } = fixture()
  session.command({ action: 'settings', settings: { automatic: false, capture: 'text' } })
  read.mockResolvedValueOnce(page).mockRejectedValueOnce(new Error('Timeout'))
  session.command({ action: 'analyze' })
  await settle()
  expect(session.state.currentId).toBeUndefined()
  expect(session.state.status).toContain('Verifica della scheda non riuscita')
  expect(session.state.history).toHaveLength(1)
  session.command({ action: 'refresh' })
  await settle()
  expect(session.state.currentId).toBe(session.state.history[0].id)
  expect(solve).toHaveBeenCalledTimes(1)
})

it('distinguishes upstream permission denial from a lack of credit and hides raw details', async () => {
  vi.stubEnv('OPENROUTER_API_KEY', 'local-test')
  const raw = JSON.stringify({ error: { code: 403, status: 'PERMISSION_DENIED', message: 'private details' } })
  const error = { code: 502, metadata: { provider_name: 'Google', raw } }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json({ error }, { status: 502 }))
    .mockResolvedValueOnce(Response.json({ error: { code: 402 } }, { status: 402 })))
  const input = { page, settings: fixture().session.state.settings, passage: '' }
  await expect(analyzeExercise(input, new AbortController().signal)).rejects.toThrow(/Google.*403.*502.*Opzioni/)
  await expect(analyzeExercise(input, new AbortController().signal)).rejects.toThrow(/402.*credito/)
})

it('allows a deliberate model switch and accepts the single result returned by Qwen', async () => {
  vi.stubEnv('OPENROUTER_API_KEY', 'local-test')
  const { session } = fixture()
  session.command({ action: 'settings', settings: { model: 'qwen/qwen3.8-omni-flash' } })
  expect(session.state.model).toBe('qwen/qwen3.8-omni-flash')
  const fetcher = vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: JSON.stringify([output]) } }] }))
  vi.stubGlobal('fetch', fetcher)
  const result = await analyzeExercise({ page, settings: session.state.settings, passage: '' }, new AbortController().signal)
  expect(JSON.parse(fetcher.mock.calls[0][1].body).model).toBe(session.state.model)
  expect(result.answers[0].answer).toBe('Modena')
})

it('follows changes in one tab, deduplicates reads and carries the passage across pages', async () => {
  const { session, read, solve } = fixture()
  session.command({ action: 'start' }); await settle()
  expect(session.state.history).toHaveLength(1)
  await session.poll(); await session.poll()
  expect(solve).toHaveBeenCalledTimes(1)
  read.mockResolvedValue({ ...page, revision: 'two', url: origin + '/question', text: 'Where does the train leave from?\nTime left: 01:59' })
  await session.poll()
  expect(session.state.currentId).toBeUndefined()
  read.mockResolvedValue({ ...page, revision: 'two', url: origin + '/question', text: 'Where does the train leave from?\nTime left: 01:57' })
  await session.poll(); await settle()
  expect(solve).toHaveBeenCalledTimes(2)
  expect(solve.mock.calls[1][0].passage).toBe(page.text)
  expect(session.state.costUsd).toBeCloseTo(0.002)
  expect(session.state.history).toHaveLength(2)
  session.command({ action: 'clear' })
  expect(session.state.history).toEqual([])
})

it('allows preview, one-shot analysis and follow-ups, keeping provider secrets and QR commands off the phone', async () => {
  const { session, solve } = fixture()
  expect(() => session.command({ action: 'pair' })).toThrow()
  expect(() => session.command({ action: 'settings', settings: { model: 'not-allowed' } })).toThrow()
  session.command({ action: 'settings', settings: { automatic: false, language: 'en', capture: 'text' } })
  session.command({ action: 'refresh' }); await settle()
  expect(session.state.page?.text).toBe(page.text)
  expect(solve).not.toHaveBeenCalled()
  session.command({ action: 'analyze' }); await settle()
  const resultId = session.state.currentId
  expect(resultId).toBeTruthy()
  session.command({ action: 'followup', resultId, text: 'Spiega il verbo' }); await settle()
  expect(solve.mock.calls[1][0].followup?.previous.id).toBe(resultId)
  expect(session.state.phase).toBe('idle')
})

it('rejects stale answers and other origins even during navigation or cancellation', async () => {
  const { session, read, solve } = fixture()
  let release!: (result: ExerciseOutput) => void
  solve.mockImplementationOnce(() => new Promise(resolve => { release = resolve }))
  session.command({ action: 'start' }); await settle()
  session.command({ action: 'pause' })
  expect(solve.mock.calls[0][1].aborted).toBe(true)
  release(output); await settle()
  expect(session.state.history).toHaveLength(0)
  read.mockResolvedValue({ ...page, url: 'https://another.example/question' })
  session.command({ action: 'start' }); await settle()
  expect(session.state.error).toContain('Scheda cambiata')
  expect(solve).toHaveBeenCalledTimes(1)
  session.disconnect()
  expect(session.state.browser).toBeUndefined()
})

it('does not publish an obsolete answer when the page advances during analysis', async () => {
  const { session, read } = fixture()
  read.mockResolvedValueOnce(page).mockResolvedValue({ ...page, text: 'Another question' })
  session.command({ action: 'analyze' }); await settle()
  expect(session.state.history).toHaveLength(1)
  expect(session.state.currentId).toBeUndefined()
})

it('sends only exercise data, requested language and image to Hydrogen, and reads typed answers', async () => {
  vi.stubEnv('OPENROUTER_API_KEY', 'local-test')
  const fetcher = vi.fn<(url: string, options: RequestInit) => Promise<Response>>().mockResolvedValue(new Response(JSON.stringify({
    choices: [{ message: { content: JSON.stringify(output) } }], usage: { cost: 0.005 }
  })))
  vi.stubGlobal('fetch', fetcher)
  const settings = fixture().session.state.settings
  const image = 'data:image/jpeg;base64,ABCD'
  const result = await analyzeExercise({ page: { title: page.title, text: page.text, image }, passage: '', settings }, new AbortController().signal)
  const payload = JSON.parse(String(fetcher.mock.calls[0][1].body))
  expect(payload.model).toBe('google/gemini-4-hydrogen')
  expect(payload.messages[1].content[1].image_url.url).toBe(image)
  expect(payload.messages[1].content[0].text).toContain(page.text)
  expect(JSON.stringify(payload)).not.toContain('local-test')
  expect(result).toMatchObject({ answers: [answer], costUsd: 0.005 })
})
