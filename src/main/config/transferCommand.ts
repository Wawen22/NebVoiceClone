import { exportTransfer, importTransfer } from './transfer'
import { loadPortableEnvironment } from './portableEnvironment'

export async function runTransferCommand(input: string | undefined): Promise<void> {
  // Windows GUI executables do not reliably inherit redirected stdin. The
  // launcher supplies a child-only environment value, never command-line args.
  if (!input || input.length > 32768) throw new Error('Richiesta di trasferimento mancante o troppo grande.')
  const request = JSON.parse(input)
  if (typeof request.path !== 'string' || !request.path || typeof request.password !== 'string') throw new Error('Percorso o password mancanti.')
  if (request.action === 'export') {
    await loadPortableEnvironment()
    await exportTransfer(request.path, request.password)
    process.stdout.write(JSON.stringify({ ok: true, message: 'Backup cifrato creato.' }) + '\n')
  } else if (request.action === 'import') {
    const previousData = await importTransfer(request.path, request.password)
    process.stdout.write(JSON.stringify({ ok: true, message: 'Dati ripristinati. Puoi avviare NEB.', previousData }) + '\n')
  } else throw new Error('Azione di trasferimento non valida.')
}
