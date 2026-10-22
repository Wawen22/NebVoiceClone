import { app, BrowserWindow, dialog, globalShortcut, shell } from 'electron'
import { join } from 'node:path'
import { existsSync, mkdirSync } from 'node:fs'
import { loadEnvFile } from 'node:process'
import { registerIpc } from './ipc/registerIpc'
import { WindowPresentationController } from './windowPresentation'
import { registerOutlierIpc } from './outlier/registerOutlierIpc'
import { AvatarOutputRelay } from './avatar/outputRelay'
import { loadPortableEnvironment } from './config/portableEnvironment'
import { runTransferCommand } from './config/transferCommand'

const transferRequest = process.env.NEB_TRANSFER_REQUEST
delete process.env.NEB_TRANSFER_REQUEST
const localEnv = process.env.NEB_ENV_FILE || join(process.cwd(), '.env.local')
if (existsSync(localEnv)) loadEnvFile(localEnv)

// Keep the development profile after productName is added to the installer.
app.setPath('userData', join(app.getPath('appData'), 'neb-voice-console'))
const instance = process.env.NEB_INSTANCE
if (instance && instance !== 'dev' && /^[A-Za-z0-9_-]+$/.test(instance)) {
  const dataDirectory = join(app.getPath('appData'), `neb-voice-console-${instance}`)
  const sessionDirectory = join(dataDirectory, 'session')
  mkdirSync(sessionDirectory, { recursive: true })
  app.setPath('userData', dataDirectory)
  app.setPath('sessionData', sessionDirectory)
}

let mainWindow: BrowserWindow | null = null
let outlier: ReturnType<typeof registerOutlierIpc> | null = null
let avatarOutput: AvatarOutputRelay | null = null
let closingOutput = false
const windowPresentation = new WindowPresentationController(
  () => mainWindow ?? undefined,
  globalShortcut,
  () => mainWindow?.webContents.send('window:openConversationMode'),
  () => { outlier?.controller.stop(); mainWindow?.webContents.send('window:stopSpeech') },
  () => mainWindow?.webContents.send('window:toggleLive')
)

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1260,
    height: 850,
    minWidth: 980,
    minHeight: 680,
    backgroundColor: '#0b1020',
    title: 'NEB Voice Console',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
      nodeIntegration: false
    }
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://ai.google.dev/') || url.startsWith('https://aistudio.google.com/')) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault())

  if (process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
  mainWindow.on('closed', () => { mainWindow = null })
}

const transferMode = process.argv.includes('--neb-transfer')
const ownsLock = app.requestSingleInstanceLock()
if (!ownsLock) {
  if (transferMode) process.stderr.write('Chiudi NEB prima del backup o del ripristino.\n')
  app.exit(1)
}
app.on('second-instance', () => { mainWindow?.show(); mainWindow?.focus() })

app.whenReady().then(async () => {
  if (!ownsLock) return
  try {
    if (transferMode) { await runTransferCommand(transferRequest); app.exit(0); return }
    await loadPortableEnvironment()
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Impossibile caricare i dati trasferiti.'
    if (transferMode) process.stderr.write(message + '\n')
    else dialog.showErrorBox('NEB Voice Console', message)
    app.exit(1); return
  }
  avatarOutput = new AvatarOutputRelay({ userData: app.getPath('userData') })
  await avatarOutput.start()
  outlier = registerOutlierIpc(() => mainWindow?.webContents)
  registerIpc(() => mainWindow?.webContents, windowPresentation, avatarOutput)
  createWindow()
  windowPresentation.registerFocusShortcut()
  outlier.controller.setStopAvailable(windowPresentation.isStopShortcutAvailable())
  globalShortcut.register('Ctrl+Alt+P', () => outlier?.controller.pause())
  try { await outlier.initialize() } catch { outlier.controller.disconnect() }
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
app.on('before-quit', (event) => {
  if (!avatarOutput || closingOutput) return
  event.preventDefault(); closingOutput = true
  void avatarOutput.close().finally(() => app.quit())
})
app.on('will-quit', () => { outlier?.close(); globalShortcut.unregister('Ctrl+Alt+P'); windowPresentation.dispose() })
