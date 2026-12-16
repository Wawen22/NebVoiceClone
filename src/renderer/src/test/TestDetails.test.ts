import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { PairingPanel } from './PairingPanel'
import { Answers, PageDialog } from './TestDetails'

it('focuses the first question and keeps multi-select labels together', () => {
  const item = { question: 'Which?', answer: 'B. Books', explanation: 'Why', evidence: '', translation: '' }
  const render = (answer: string) => renderToStaticMarkup(createElement(Answers, { result: {
    id: 'reading', title: 'Lab', createdAt: 0, type: 'reading', warning: '',
    answers: [{ ...item, answer }, { ...item, question: 'Next question' }]
  } }))
  const html = render(item.answer)
  expect(html).toContain('nt-letter">B</span>')
  expect(html).toContain('Domanda 1 di 2')
  expect(html).not.toContain('Next question')
  expect(html).toContain('aria-expanded="false"')
  expect(render('A. Music, B. Books')).toContain('A. Music, B. Books')
})

it('renders answers as plain text with writing counts, references and Italian translations', () => {
  const html = renderToStaticMarkup(createElement(Answers, { result: {
    id: 'writing-1', title: 'Esercizio', createdAt: 0, type: 'writing', warning: '',
    answers: [{
      question: 'Write a greeting', answer: '  Hello,\n beautiful   world!  ',
      explanation: 'A greeting', evidence: '<script>untrusted()</script>', translation: 'Ciao, mondo!'
    }]
  } }))
  expect(html).toContain('3 parole')
  expect(html).toContain('Ciao, mondo!')
  expect(html).toContain('&lt;script&gt;untrusted()&lt;/script&gt;')
})

it('does not expose pairing data once a phone is connected', () => {
  const html = renderToStaticMarkup(createElement(PairingPanel, {
    info: { addresses: ['127.0.0.1'], connected: true, url: '#secret', qr: 'obsolete-qr' },
    send: async () => true
  }))
  expect(html).toContain('Scollega telefono')
  expect(html).not.toContain('secret')
  expect(html).not.toContain('obsolete-qr')
})

it('removes the preview when a capture becomes stale while the dialog is open', () => {
  const html = renderToStaticMarkup(createElement(PageDialog, { page: undefined, close: () => undefined }))
  expect(html).toContain('non è più disponibile')
  expect(html).not.toContain('<img')
})
