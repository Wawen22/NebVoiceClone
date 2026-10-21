// Windows-only: exercise the packaged app and real DPAPI using synthetic data.
import { spawn } from 'node:child_process'
import { randomBytes, createCipheriv, createDecipheriv, scryptSync } from 'node:crypto'
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, join, dirname } from 'node:path'
import assert from 'node:assert/strict'

if (process.platform !== 'win32') throw new Error('Run this smoke test from Windows.')
const executable = resolve(process.argv[2] || 'dist/win-unpacked/NEB Voice Console.exe')
const instance = `package-smoke-${Date.now()}`
const dataDirectory = join(process.env.APPDATA, `neb-voice-console-${instance}`)
const root = await mkdtemp(join(tmpdir(), 'neb-package-smoke-'))
const password = randomBytes(24).toString('hex')
const magic = Buffer.from('NEBTRANSFER1\n')
const salt = randomBytes(16), iv = randomBytes(12), key = scryptSync(password, salt, 32)
const settings = { schemaVersion: 1, geminiKeySource: 'environment', voiceProfiles: {
  environment: { replicatedVoice: { id: 'voice_smoke123', displayName: 'Smoke voice', model: 'gemini-3.8-flash-tts', createdAt: '2026-10-01' }, selectedVoiceId: 'voice_smoke123' }
} }
const run = { history: [], audio: [], notes: '', screenshots: [], durationMs: 0, captureWarning: '', finished: false }
const review = { schemaVersion: 1, id: 'review-smoke', updatedAt: '2026-10-21T00:00:00.000Z', stage: 'plan', scenario: 'Smoke scenario', whatToDo: '', skills: '', minMinutes: 5, maxMinutes: 15, durationSource: 'scenario', targetTurns: 10, uiOptions: '', scenarioImages: [], plan: 'Smoke plan', openingText: '', confirmed: false, notes: '', runs: { A: run, B: run }, report: null, model: 'smoke', costUsd: 0 }
const payload = {
  version: 1,
  files: { 'settings.json': Buffer.from(JSON.stringify(settings)).toString('base64'), 'neb-s2s-review.json': Buffer.from(JSON.stringify(review)).toString('base64') },
  secrets: {
    'gemini-key.json': { metadata: { version: 1, label: 'Smoke key' }, plain: 'synthetic-key-no-provider-access' },
    'fish-voice.json': { metadata: { version: 1 }, plain: 'synthetic-fish-fixture' }
  },
  environment: { GEMINI_API_KEY: 'synthetic-environment-key', OPENROUTER_API_KEY: 'synthetic-router-key' }
}
const cipher = createCipheriv('aes-256-gcm', key, iv)
const ciphertext = Buffer.concat([cipher.update(JSON.stringify(payload)), cipher.final()])
const input = join(root, 'input.nebbackup'), output = join(root, 'output.nebbackup')
await writeFile(input, Buffer.concat([magic, salt, iv, cipher.getAuthTag(), ciphertext]))

function command(action, path, secret = password) {
  return new Promise((resolveCommand, reject) => {
    const env = { ...process.env, NEB_INSTANCE: instance, NEB_TRANSFER_REQUEST: JSON.stringify({ action, path, password: secret }) }
    for (const name of ['ELECTRON_RUN_AS_NODE', 'ELECTRON_RENDERER_URL', 'NEB_ENV_FILE', 'GEMINI_API_KEY', 'GEMINI_API_KEY_NEBVOICCLONE', 'OPENROUTER_API_KEY', 'SIMLI_API_KEY']) delete env[name]
    const child = spawn(executable, ['--neb-transfer'], { cwd: dirname(executable), env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = '', stderr = ''
    child.stdout.on('data', data => { stdout += data })
    child.stderr.on('data', data => { stderr += data })
    const timer = setTimeout(() => { child.kill(); reject(new Error('Packaged transfer timed out.')) }, 60000)
    child.on('error', error => { clearTimeout(timer); reject(error) })
    child.on('exit', code => { clearTimeout(timer); resolveCommand({ code, stdout, stderr }) })
  })
}

try {
  for (const relative of ['browser-extension/manifest.json', 'scripts/outlier/setup-host.ps1', 'scripts/outlier/NativeHost.cs', 'Trasferisci-NEB.ps1', 'LEGGIMI.md']) {
    assert.ok((await readFile(join(dirname(executable), 'resources', relative))).length, `Missing resource: ${relative}`)
  }
  await mkdir(dataDirectory, { recursive: true })
  const imported = await command('import', input)
  assert.equal(imported.code, 0, imported.stderr)
  assert.match(imported.stdout, /"ok":true/)
  const diskKey = await readFile(join(dataDirectory, 'gemini-key.json'), 'utf8')
  assert.ok(!diskKey.includes('synthetic-key-no-provider-access'))
  const exported = await command('export', output)
  assert.equal(exported.code, 0, exported.stderr)
  const bytes = await readFile(output), offset = magic.length
  const decipher = createDecipheriv('aes-256-gcm', scryptSync(password, bytes.subarray(offset, offset + 16), 32), bytes.subarray(offset + 16, offset + 28))
  decipher.setAuthTag(bytes.subarray(offset + 28, offset + 44))
  const recovered = JSON.parse(Buffer.concat([decipher.update(bytes.subarray(offset + 44)), decipher.final()]).toString())
  assert.equal(recovered.secrets['gemini-key.json'].plain, payload.secrets['gemini-key.json'].plain)
  assert.equal(recovered.secrets['fish-voice.json'].plain, payload.secrets['fish-voice.json'].plain)
  assert.equal(recovered.environment.GEMINI_API_KEY, payload.environment.GEMINI_API_KEY)
  assert.equal(recovered.environment.OPENROUTER_API_KEY, payload.environment.OPENROUTER_API_KEY)
  assert.equal(JSON.parse(Buffer.from(recovered.files['settings.json'], 'base64')).replicatedVoice.id, 'voice_smoke123')
  assert.equal(JSON.parse(Buffer.from(recovered.files['neb-s2s-review.json'], 'base64')).plan, 'Smoke plan')
  const before = await readFile(join(dataDirectory, 'settings.json'))
  assert.notEqual((await command('import', input, 'deliberately incorrect password')).code, 0)
  assert.deepEqual(await readFile(join(dataDirectory, 'settings.json')), before)
  console.log('PASS: packaged resources, import/export, Windows DPAPI, profiles, S2S review session, environment keys and wrong-password preservation.')
} finally {
  // Only these freshly created, isolated fixture directories may be removed.
  assert.equal(dataDirectory, join(process.env.APPDATA, `neb-voice-console-${instance}`))
  assert.ok(instance.startsWith('package-smoke-'))
  await rm(dataDirectory, { recursive: true, force: true })
  await rm(root, { recursive: true, force: true })
}
