import assert from 'node:assert/strict'
import path from 'node:path'
import { mkdir } from 'node:fs/promises'

export async function installReviewFixture(page) {
  await page.addInitScript(() => {
    const f = window.fixture
    f.reviewRequests = []; f.reviewSaved = null; f.reviewCancelled = []; f.holdReview = false
    window.neb.getS2SReview = async () => f.reviewSaved
    window.neb.saveS2SReview = async s => { f.reviewSaved = structuredClone(s) }
    window.neb.cancelS2SReview = async id => f.reviewCancelled.push(id)
    window.neb.runS2SReview = async request => {
      f.reviewRequests.push(request)
      if (f.holdReview) await new Promise(resolve => { f.releaseReview = resolve })
      if (request.operation === 'extract') return { model: 'google/gemini-3.8-flash', costUsd: 0.001, extraction: { scenario: 'Analisi guidata della comprensione del testo. Needs Italian. 5m–max 8m.', whatToDo: 'Riassumi un brano e chiedi aiuto con la comprensione. Valuta la guida socratica e chiedi come scrivere la risposta.', skills: 'Guida pedagogica, metodo socratico, formulazione della risposta', minMinutes: 5, maxMinutes: 8, targetTurns: null, warnings: [] } }
      if (request.operation === 'outline') return { model: 'google/gemini-3.8-flash', costUsd: 0.002, outline: '1. Apre chiedendo aiuto su una domanda di comprensione.\n2. Prova a rispondere e chiede un riscontro.' }
      if (request.operation === 'plan') return { model: 'google/gemini-3.8-flash', costUsd: 0.03, openingText: 'Ciao, vorrei ragionare su una domanda di comprensione.', openingTextB: 'Ciao! Mi aiuti a capire meglio una domanda sul brano?', minMinutes: 5, maxMinutes: 8,
        plan: 'Scenario: Knowledge & Learning — Comprensione del testo.\nLingua: italiano.\nDurata: 5–8 minuti, target 6,5 minuti.\nObiettivi comuni: chiedere aiuto su una domanda di comprensione, rispondere alle domande guida, riformulare la risposta scritta.\nApertura A/B equivalente: chiedere aiuto per capire un brano, senza leggere tutto il testo.\nAdattamento: seguire i suggerimenti realmente ricevuti e approfondire lo stesso tema con entrambi.\nChiusura: riepilogare ciò che si è capito senza introdurre prove aggiuntive.' }
      return { model: 'google/gemini-3.8-flash', costUsd: 0.08, report: { summary: 'Entrambi i modelli accompagnano la comprensione; il confronto richiede verifica sulla Timeline.',
        dimensions: ['Overall', 'Audio Quality', 'Conversational Dynamics', 'Naturalness / Engagement / Aesthetics', 'Utility'].map(name => ({ name, choice: name === 'Audio Quality' ? 'Preliminare: Both good' : 'Both good', reason: 'Le risposte affrontano la richiesta con esempi pertinenti.', evidence: ['Model A, risposta 1; Model B, risposta 1. Dati sintetici di test.'] })),
        taskSuccess: { A: 'Pass', B: 'Pass', reasonA: 'Obiettivo centrale completato.', reasonB: 'Obiettivo centrale completato.' }, clusters: [],
        rationale: 'Both models addressed the comprehension task with relevant guidance. This synthetic result tests the interface only. Audio Quality and Conversational Dynamics require official Timeline confirmation.',
        limitations: ['Dati sintetici: non costituiscono una valutazione reale.', 'Verificare AQ/CD nella Timeline ufficiale.'], comparability: 'Obiettivi comuni e numero di turni comparabile.' } }
    }
  })
}

export async function runReviewSmoke(page) {
  const root = path.resolve('.impeccable/review'); await mkdir(root, { recursive: true })
  const guided = page.getByRole('button', { name: 'S2S guidato', exact: true })
  await guided.click()
  await page.getByRole('button', { name: 'Incolla screenshot', exact: true }).click()
  await page.locator('.s2s-images img').waitFor()
  await page.waitForFunction(() => document.querySelector('textarea[aria-label="What to do"]')?.value.includes('Riassumi un brano'))
  assert((await page.getByLabel('Scenario e istruzioni della task').inputValue()).includes('Needs Italian'))
  assert((await page.getByLabel('Skills tested', { exact: true }).inputValue()).includes('metodo socratico'))
  assert.equal(await page.getByLabel('Minuti minimi', { exact: true }).inputValue(), '5')
  assert.equal(await page.getByLabel('Minuti massimi', { exact: true }).inputValue(), '8')
  // The screenshot states no turns: about 1.2 per minute of the 6.5-minute target.
  assert.equal(await page.getByLabel('Turni utente indicativi', { exact: true }).inputValue(), '8')
  assert.equal(await page.evaluate(() => fixture.reviewRequests.filter(r => r.operation === 'plan').length), 0, 'reading a screenshot must not create the plan')
  await page.getByLabel('What to do', { exact: true }).fill('Correzione manuale da mantenere.')
  await page.getByRole('button', { name: 'Rileggi screenshot', exact: true }).click()
  await page.waitForFunction(() => fixture.reviewRequests.filter(r => r.operation === 'extract').length === 2)
  await page.getByRole('button', { name: 'Prepara il piano', exact: true }).waitFor({ state: 'visible' })
  assert.equal(await page.getByLabel('What to do', { exact: true }).inputValue(), 'Correzione manuale da mantenere.')
  await page.screenshot({ path: path.join(root, 'scenario-desktop.png'), fullPage: true })
  await page.getByRole('button', { name: 'Prepara il piano', exact: true }).click()
  await page.getByLabel('Piano modificabile').waitFor()
  assert.equal(await page.evaluate(() => fixture.reviewRequests.filter(r => r.operation !== 'extract' && r.operation !== 'outline').length), 1)
  await page.getByRole('button', { name: 'Conferma piano', exact: true }).click()
  await page.getByRole('button', { name: 'Avvia Model A', exact: true }).click()
  await page.waitForFunction(() => fixture.liveRequests.some(r => r.s2s?.subject === 'A' && r.opening))
  assert.equal(await page.getByRole('button', { name: 'Libera', exact: true }).isDisabled(), true)
  await page.getByLabel('Appunti Model A', { exact: true }).fill('A: chiede una riformulazione utile. Controllare prosodia nel turno 1.')
  await page.waitForFunction(() => document.querySelector('.neb-live-state')?.textContent.includes('In ascolto'))
  await page.evaluate(() => fixture.voice(3))
  await page.waitForFunction(() => fixture.liveRequests.some(r => r.s2s?.subject === 'A' && !r.opening))
  await page.waitForFunction(() => document.querySelector('.neb-live-state')?.textContent.includes('In ascolto'))
  await page.screenshot({ path: path.join(root, 'desktop.png'), fullPage: true })
  await page.setViewportSize({ width: 980, height: 720 })
  await page.screenshot({ path: path.join(root, 'compact.png'), fullPage: true })
  assert(await page.getByLabel('Appunti Model A', { exact: true }).isVisible())
  assert(await page.getByRole('button', { name: 'Termina Model A', exact: true }).isVisible())
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: path.join(root, 'mobile.png'), fullPage: true })
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  await page.setViewportSize({ width: 1260, height: 850 })
  await page.getByRole('button', { name: 'Termina Model A', exact: true }).click()
  await page.getByRole('button', { name: 'Avvia Model B', exact: true }).waitFor()
  await page.waitForFunction(() => fixture.reviewSaved?.runs.A.finished)
  assert((await page.evaluate(() => fixture.reviewSaved.runs.A.audio.length)) > 0)
  // A finished run stays reviewable from Model B; restarting asks first and Cancel keeps it.
  const steps = page.getByRole('navigation', { name: 'Fasi della valutazione' })
  await steps.getByRole('button', { name: /Model A/ }).click()
  await page.getByRole('heading', { name: 'Conversazione con Model A' }).waitFor()
  assert((await page.getByRole('log', { name: 'Trascrizione della conversazione' }).locator('article').count()) > 0, 'Model A transcript is visible again')
  assert(await page.getByRole('log', { name: 'Trascrizione della conversazione' }).getByText('Turno 1', { exact: true }).isVisible(), 'guided turns are numbered')
  await page.getByRole('button', { name: 'Riavvia Model A', exact: true }).click()
  assert(await page.getByRole('alert').filter({ hasText: 'Riavviando Model A' }).isVisible())
  await page.screenshot({ path: path.join(root, 'review-model-a.png'), fullPage: true })
  await page.getByRole('button', { name: 'Annulla', exact: true }).click()
  assert(await page.evaluate(() => fixture.reviewSaved.runs.A.finished), 'cancelling keeps Model A')
  await page.getByRole('button', { name: 'Torna a Model B', exact: true }).click()
  await page.getByRole('button', { name: 'Avvia Model B', exact: true }).click()
  await page.waitForFunction(() => fixture.liveRequests.some(r => r.s2s?.subject === 'B' && r.opening))
  await page.getByLabel('Appunti Model B', { exact: true }).fill('B: risposta pertinente, confrontare il metodo.')
  await page.waitForFunction(() => document.querySelector('.neb-live-state')?.textContent.includes('In ascolto'))
  await page.evaluate(() => fixture.voice(3))
  await page.waitForFunction(() => fixture.liveRequests.some(r => r.s2s?.subject === 'B' && !r.opening))
  await page.waitForFunction(() => document.querySelector('.neb-live-state')?.textContent.includes('In ascolto'))
  await page.getByRole('button', { name: 'Termina Model B', exact: true }).click()
  await page.getByRole('button', { name: 'Analizza A e B', exact: true }).waitFor()
  assert.equal(await page.evaluate(() => fixture.reviewRequests.filter(r => r.operation !== 'extract' && r.operation !== 'outline').length), 1, 'analysis must not start automatically')
  await page.getByRole('group', { name: 'Evidenze per modello' }).getByRole('button', { name: 'Model A', exact: true }).click()
  await page.getByRole('button', { name: 'Aggiungi audio per turno (opzionale)', exact: true }).click()
  const audio = Buffer.alloc(44 + 3200); audio.write('RIFF'); audio.writeUInt32LE(audio.length - 8, 4); audio.write('WAVEfmt ', 8); audio.writeUInt32LE(16, 16); audio.writeUInt16LE(1, 20); audio.writeUInt16LE(1, 22); audio.writeUInt32LE(16000, 24); audio.writeUInt32LE(32000, 28); audio.writeUInt16LE(2, 32); audio.writeUInt16LE(16, 34); audio.write('data', 36); audio.writeUInt32LE(3200, 40)
  await page.getByLabel('Audio per turno S2S').setInputFiles({ name: 'turn-1.wav', mimeType: 'audio/wav', buffer: audio })
  await page.waitForFunction(() => fixture.reviewSaved?.runs.A.audio.some(a => a.source === 'upload'))
  await page.getByRole('button', { name: 'Analizza A e B', exact: true }).click()
  await page.getByRole('heading', { name: 'Valutazione A / B', exact: true }).waitFor()
  const evidence = await page.evaluate(() => fixture.reviewRequests.at(-1).session)
  assert(evidence.runs.A.notes.includes('riformulazione')); assert(evidence.runs.B.notes.includes('pertinente'))
  assert(evidence.runs.A.audio.some(a => a.turn === 1 && a.source === 'upload')); assert(evidence.runs.B.audio.some(a => a.source === 'live'))
  assert.equal(evidence.minMinutes, 5); assert.equal(evidence.maxMinutes, 8)
  const openings = await page.evaluate(() => fixture.liveRequests.filter(r => r.opening && r.s2s))
  assert.equal(openings.length, 2); assert.equal(openings[1].s2s.targetTurns, 2)
  assert.notEqual(openings[0].s2s.openingText, openings[1].s2s.openingText, 'A and B open with different words')
  assert(openings[1].s2s.reference.includes('Apre chiedendo aiuto'), 'B follows the outline of A, not its sentences')
  await page.screenshot({ path: path.join(root, 'result-desktop.png'), fullPage: true })
  await page.getByLabel('Appunti Model A', { exact: true }).fill('Nuova evidenza A da includere: rianalizzare.')
  await page.getByRole('button', { name: 'Analizza A e B', exact: true }).waitFor()
  assert.equal(await page.evaluate(() => fixture.reviewRequests.filter(r => r.operation !== 'extract' && r.operation !== 'outline').length), 2, 'editing evidence invalidates the report without rerunning')
  console.log('S2S guided smoke passed: scenario/plan confirmation, A/B opening, separate notes and audio, manual analysis, upload turn mapping, evidence invalidation and compact controls.')
}
