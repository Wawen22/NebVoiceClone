// Explicit real-provider smoke. Sends a supplied screenshot and synthetic silence;
// never submits a task or prints API keys. Run with NEB_REVIEW_API_SMOKE=1.
import { build } from 'esbuild'
import { readFile, writeFile, mkdtemp, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

if (process.env.NEB_REVIEW_API_SMOKE !== '1') throw new Error('Set NEB_REVIEW_API_SMOKE=1 to enable the real-provider check.')
const env = await readFile('.env.local', 'utf8').catch(() => '')
const apiKey = process.env.OPENROUTER_API_KEY || env.split(/\r?\n/).find(l => l.startsWith('OPENROUTER_API_KEY='))?.slice('OPENROUTER_API_KEY='.length).trim().replace(/^['"]|['"]$/g, '')
if (!apiKey) throw new Error('OPENROUTER_API_KEY is not configured.')
const dir = await mkdtemp(path.join(tmpdir(), 'neb-review-api-'))
try {
  const outfile = path.join(dir, 'provider.mjs')
  await build({ stdin: { contents: "export { runS2SReview } from './src/main/providers/s2sReview'; export { newReviewSession } from './src/shared/s2sReview'", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile })
  const { runS2SReview, newReviewSession } = await import(pathToFileURL(outfile).href)
  const session = newReviewSession()
  session.scenario = 'Provider smoke, synthetic test only. Knowledge & Learning: analisi guidata della comprensione del testo, lingua italiana. Durata 5–8 minuti.'
  session.whatToDo = 'Riassumere un breve brano didattico e chiedere aiuto su una domanda di comprensione, con metodo socratico. Non leggere l’intero brano. Stesso materiale e obiettivi per A/B.'
  session.skills = 'Guida pedagogica, analisi letteraria, metodo socratico, formulazione della risposta'
  if (process.env.NEB_REVIEW_SCREENSHOT) session.scenarioImages = [{ name: 'scenario.png', dataUrl: `data:image/png;base64,${(await readFile(process.env.NEB_REVIEW_SCREENSHOT)).toString('base64')}` }]
  const started = Date.now()
  if (process.env.NEB_REVIEW_EXTRACT_ONLY === '1') {
    const result = await runS2SReview({ requestId: 'api-extract', operation: 'extract', session }, { apiKey })
    assert(result.extraction.whatToDo.includes('brano')); assert(result.extraction.skills.toLowerCase().includes('socratic'))
    assert.equal(result.extraction.minMinutes, 5); assert.equal(result.extraction.maxMinutes, 8); assert.equal(result.extraction.targetTurns, null)
    console.log(JSON.stringify({ operation: 'extract', durationMs: Date.now() - started, costUsd: result.costUsd, minMinutes: result.extraction.minMinutes, maxMinutes: result.extraction.maxMinutes, scenarioCharacters: result.extraction.scenario.length, whatToDoCharacters: result.extraction.whatToDo.length, skills: result.extraction.skills }))
    await mkdir('.superpowers/s2s-review-api', { recursive: true })
    await writeFile('.superpowers/s2s-review-api/extraction.json', JSON.stringify(result, null, 2))
    if (process.env.NEB_REVIEW_EMPTY_SCREENSHOT) {
      session.scenarioImages = [{ name: 'empty-neb-form.png', dataUrl: `data:image/png;base64,${(await readFile(process.env.NEB_REVIEW_EMPTY_SCREENSHOT)).toString('base64')}` }]
      const empty = await runS2SReview({ requestId: 'api-extract-empty', operation: 'extract', session }, { apiKey })
      assert.equal(empty.extraction.scenario, ''); assert.equal(empty.extraction.whatToDo, ''); assert.equal(empty.extraction.skills, '')
      assert.equal(empty.extraction.minMinutes, null); assert.equal(empty.extraction.maxMinutes, null); assert.equal(empty.extraction.targetTurns, null)
      console.log(JSON.stringify({ operation: 'extract-empty-form', costUsd: empty.costUsd, warnings: empty.extraction.warnings }))
    }
  } else {
  const plan = await runS2SReview({ requestId: 'api-plan', operation: 'plan', session }, { apiKey })
  assert(plan.plan?.length); assert.equal(plan.minMinutes, 5); assert.equal(plan.maxMinutes, 8)
  console.log(JSON.stringify({ operation: 'plan', model: plan.model, durationMs: Date.now() - started, costUsd: plan.costUsd, minMinutes: plan.minMinutes, maxMinutes: plan.maxMinutes }))
  if (process.env.NEB_REVIEW_PLAN_ONLY === '1') {
    assert(plan.openingText?.trim())
    await mkdir('.superpowers/s2s-review-api', { recursive: true })
    await writeFile('.superpowers/s2s-review-api/plan.json', JSON.stringify(plan, null, 2))
    process.exitCode = 0
  } else {
  session.plan = plan.plan; session.confirmed = true; session.minMinutes = plan.minMinutes; session.maxMinutes = plan.maxMinutes
  session.notes = 'SYNTHETIC CONNECTIVITY TEST ONLY. Both audio files contain one second of digital silence. The transcript entries are synthetic placeholders, not speech heard in the clips. No real model quality or acoustic comparison is supported. Report limitations and do not invent evidence.'
  const wav = Buffer.alloc(32044); wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(16000, 24); wav.writeUInt32LE(32000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(32000, 40)
  for (const model of ['A', 'B']) {
    session.runs[model].finished = true
    session.runs[model].history = [{ id: `${model}-user`, role: 'neb', atMs: 0, text: '[Synthetic connectivity test: no speech in audio]' }, { id: `${model}-model`, role: 'interlocutor', atMs: 1000, text: '[Synthetic placeholder: no real response recorded]' }]
    session.runs[model].audio = [{ id: `silence-${model}`, name: 'synthetic-silence.wav', format: 'wav', data: wav.toString('base64'), source: 'upload', turn: 1, startMs: null }]
  }
  const reviewStarted = Date.now()
  const review = await runS2SReview({ requestId: 'api-review', operation: 'analyze', session }, { apiKey })
  assert.equal(review.report.dimensions.length, 5)
  assert.equal(review.report.clusters.length, 0, 'silence does not support invented clusters')
  console.log(JSON.stringify({ operation: 'analyze', model: review.model, durationMs: Date.now() - reviewStarted, costUsd: review.costUsd, dimensions: review.report.dimensions.length, clusters: review.report.clusters.length }))
  await mkdir('.superpowers/s2s-review-api', { recursive: true })
  await writeFile('.superpowers/s2s-review-api/result.json', JSON.stringify({ plan, review }, null, 2))
  }
  }
} finally { await rm(dir, { recursive: true, force: true }) }
