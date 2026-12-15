export interface PairingInfo {
  addresses: string[]
  address?: string
  url?: string
  qr?: string
  connected: boolean
  expiresAt?: number
}

export interface TestSettings {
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
  | { action: 'start' | 'pause' | 'stop' | 'refresh' | 'analyze' | 'clear' | 'unpair' }
  | { action: 'pair'; address?: string }
  | { action: 'settings'; settings: Partial<TestSettings> }
  | { action: 'followup'; text: string; resultId: string }

export interface TestApi {
  getTestState(): Promise<TestState>
  onTestState(callback: (state: TestState) => void): () => void
  testCommand(command: TestCommand): Promise<TestState>
}
