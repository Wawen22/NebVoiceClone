export const TEST_MODELS = {
  'google/gemini-4-hydrogen': 'Gemini 4 Hydrogen',
  'qwen/qwen3.8-omni-flash': 'Qwen 3.8 Omni Flash'
} as const
export const COMPANION_PORT = 48762

export interface PairingInfo {
  mode?: 'internet'
  error?: string
  addresses: string[]
  address?: string
  url?: string
  qr?: string
  connected: boolean
  expiresAt?: number
  reached?: boolean
}

export interface TestSettings {
  model: keyof typeof TEST_MODELS
  automatic: boolean
  language: 'auto' | 'en' | 'it' | 'ar'
  reasoning: 'low' | 'medium' | 'high'
  capture: 'hybrid' | 'text' | 'image'
  instructions: string
}

export interface TestAnswer {
  question: string
  answer: string
  explanation: string
  evidence: string
  translation: string
}

export interface TestResult {
  id: string
  title: string
  createdAt: number
  type: 'choice' | 'reading' | 'writing' | 'mixed' | 'other'
  answers: TestAnswer[]
  warning: string
}

export interface TestState {
  phase: 'idle' | 'watching' | 'analyzing' | 'paused'
  status: string
  error?: string
  browser?: { title: string; origin: string }
  page?: { title: string; text: string; image?: string }
  settings: TestSettings
  history: TestResult[]
  currentId?: string
  costUsd: number
  pairing?: PairingInfo
  model: string
}

export type TestCommand =
  | { action: 'start' | 'pause' | 'stop' | 'refresh' | 'analyze' | 'clear' | 'unpair' | 'allowPhone' }
  | { action: 'pair'; address?: string; mode?: 'internet' }
  | { action: 'settings'; settings: Partial<TestSettings> }
  | { action: 'followup'; text: string; resultId: string }

export interface TestApi {
  getTestState(): Promise<TestState>
  onTestState(callback: (state: TestState) => void): () => void
  testCommand(command: TestCommand): Promise<TestState>
}
