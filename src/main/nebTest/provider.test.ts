import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { analyzeExercise, type ExerciseInput } from './provider'

const googleDenial = {
  code: 502,
  metadata: {
    provider_name: 'Google',
    raw: JSON.stringify({ error: { code: 403, status: 'PERMISSION_DENIED' } })
  }
}

const input: ExerciseInput = {
  page: { title: 'Test', text: 'How many letters are in strawberry?' },
  passage: '',
  settings: { model: 'qwen/qwen3.8-omni-flash', reasoning: 'medium', language: 'auto', instructions: '', capture: 'text', automatic: false }
}

describe('OpenRouter exercise provider', () => {
  const fetchMock = vi.fn<typeof fetch>()
  const analyze = () => analyzeExercise(input, new AbortController().signal)

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubEnv('OPENROUTER_API_KEY', 'test-key')
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it.each([
    [502, { error: googleDenial }],
    [200, { choices: [{ error: googleDenial, finish_reason: 'error' }] }],
    [502, { error: { ...googleDenial, code: 'provider_error' } }]
  ] as const)('reports Google denial from HTTP %i without claiming a credit problem', async (status, body) => {
    fetchMock.mockResolvedValue(Response.json(body, { status }))
    await expect(analyze()).rejects.toThrow(/Google.*403, OpenRouter 502/)
  })

  it('reports a credit issue for HTTP 402', async () => {
    fetchMock.mockResolvedValue(Response.json({ error: { code: 402 } }, { status: 402 }))
    await expect(analyze()).rejects.toThrow(/402.*credito/)
  })

  it('uses the selected model and returns the reported cost', async () => {
    const result = { type: 'other', answers: [], warning: '', passage: '' }
    fetchMock.mockResolvedValue(Response.json({
      choices: [{ message: { content: JSON.stringify(result) } }], usage: { cost: 0.002 }
    }))
    await expect(analyze()).resolves.toEqual({ ...result, costUsd: 0.002 })
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({ model: input.settings.model })
  })
})