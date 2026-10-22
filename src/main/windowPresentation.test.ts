import { describe, expect, it, vi } from 'vitest'
import {
  CONVERSATION_WINDOW_SIZE,
  FOCUS_WINDOW_SHORTCUT,
  LIVE_TOGGLE_SHORTCUT,
  STOP_SPEECH_SHORTCUT,
  WindowPresentationController,
  type PresentationWindow,
  type ShortcutRegistry
} from './windowPresentation'

function createWindow(overrides: Partial<PresentationWindow> = {}): PresentationWindow {
  return {
    getBounds: vi.fn(() => ({ x: 80, y: 120, width: 1260, height: 850 })),
    getNormalBounds: vi.fn(() => ({ x: 80, y: 120, width: 1260, height: 850 })),
    setBounds: vi.fn(),
    getMinimumSize: vi.fn(() => [980, 680]),
    setMinimumSize: vi.fn(),
    isAlwaysOnTop: vi.fn(() => false),
    setAlwaysOnTop: vi.fn(),
    isMinimized: vi.fn(() => false),
    isMaximized: vi.fn(() => false),
    unmaximize: vi.fn(),
    maximize: vi.fn(),
    restore: vi.fn(),
    isVisible: vi.fn(() => true),
    show: vi.fn(),
    focus: vi.fn(),
    ...overrides
  }
}

function createShortcutRegistry(registerResult = true): ShortcutRegistry {
  return {
    register: vi.fn(() => registerResult),
    unregister: vi.fn()
  }
}

describe('WindowPresentationController', () => {
  it('shrinks the window, keeps it on top, then restores the prior presentation', () => {
    const window = createWindow({ isAlwaysOnTop: vi.fn(() => true) })
    const controller = new WindowPresentationController(() => window, createShortcutRegistry())

    expect(controller.setConversationMode(true)).toEqual({ enabled: true, globalShortcutAvailable: false })
    expect(window.setMinimumSize).toHaveBeenCalledWith(CONVERSATION_WINDOW_SIZE.width, CONVERSATION_WINDOW_SIZE.height)
    expect(window.setBounds).toHaveBeenCalledWith({ x: 80, y: 120, ...CONVERSATION_WINDOW_SIZE })
    expect(window.setAlwaysOnTop).toHaveBeenCalledWith(true)

    expect(controller.setConversationMode(false)).toEqual({ enabled: false, globalShortcutAvailable: false })
    expect(window.setBounds).toHaveBeenLastCalledWith({ x: 80, y: 120, width: 1260, height: 850 })
    expect(window.setMinimumSize).toHaveBeenLastCalledWith(980, 680)
    expect(window.setAlwaysOnTop).toHaveBeenLastCalledWith(true)
  })

  it('registers the NEB Live toggle as a global shortcut', () => {
    const shortcuts = createShortcutRegistry()
    const onLiveToggle = vi.fn()
    const controller = new WindowPresentationController(() => createWindow(), shortcuts, undefined, undefined, onLiveToggle)

    controller.registerFocusShortcut()
    expect(shortcuts.register).toHaveBeenCalledWith(LIVE_TOGGLE_SHORTCUT, onLiveToggle)
    expect(controller.isLiveShortcutAvailable()).toBe(true)
  })

  it('reports an unavailable global shortcut without blocking conversation mode', () => {
    const window = createWindow()
    const shortcuts = createShortcutRegistry(false)
    const controller = new WindowPresentationController(() => window, shortcuts)

    expect(controller.registerFocusShortcut()).toBe(false)
    expect(shortcuts.register).toHaveBeenCalledWith(FOCUS_WINDOW_SHORTCUT, expect.any(Function))
    expect(controller.setConversationMode(true)).toEqual({ enabled: true, globalShortcutAvailable: false })
  })

  it('restores maximization after using the compact conversation window', () => {
    const window = createWindow({
      isMaximized: vi.fn(() => true),
      getBounds: vi.fn(() => ({ x: 0, y: 0, width: 1920, height: 1080 })),
      getNormalBounds: vi.fn(() => ({ x: 80, y: 120, width: 1260, height: 850 }))
    })
    const controller = new WindowPresentationController(() => window, createShortcutRegistry())

    controller.setConversationMode(true)
    expect(window.unmaximize).toHaveBeenCalledOnce()
    expect(window.setBounds).toHaveBeenCalledWith({ x: 80, y: 120, ...CONVERSATION_WINDOW_SIZE })

    controller.setConversationMode(false)
    expect(window.setBounds).toHaveBeenLastCalledWith({ x: 80, y: 120, width: 1260, height: 850 })
    expect(window.maximize).toHaveBeenCalledOnce()
  })

  it('restores, shows, and focuses a hidden minimized window', () => {
    const window = createWindow({ isMinimized: vi.fn(() => true), isVisible: vi.fn(() => false) })
    const controller = new WindowPresentationController(() => window, createShortcutRegistry())

    controller.focusWindow()

    expect(window.restore).toHaveBeenCalledOnce()
    expect(window.show).toHaveBeenCalledOnce()
    expect(window.focus).toHaveBeenCalledOnce()
  })

  it('requests conversation mode after the global focus shortcut is pressed', () => {
    const requested = vi.fn()
    const callbacks = new Map<string, () => void>()
    const shortcuts: ShortcutRegistry = {
      register: vi.fn((accelerator, callback) => { callbacks.set(accelerator, callback); return true }),
      unregister: vi.fn()
    }
    const controller = new WindowPresentationController(() => createWindow(), shortcuts, requested)

    controller.registerFocusShortcut()
    callbacks.get(FOCUS_WINDOW_SHORTCUT)?.()

    expect(requested).toHaveBeenCalledOnce()
  })

  it('requests speech stop after the global stop shortcut is pressed', () => {
    const stopRequested = vi.fn()
    const callbacks = new Map<string, () => void>()
    const shortcuts: ShortcutRegistry = {
      register: vi.fn((accelerator, callback) => { callbacks.set(accelerator, callback); return true }),
      unregister: vi.fn()
    }
    const controller = new WindowPresentationController(() => createWindow(), shortcuts, undefined, stopRequested)

    controller.registerFocusShortcut()
    callbacks.get(STOP_SPEECH_SHORTCUT)?.()

    expect(stopRequested).toHaveBeenCalledOnce()
  })

  it('unregisters only NEB shortcuts on disposal', () => {
    const shortcuts = createShortcutRegistry()
    const controller = new WindowPresentationController(() => createWindow(), shortcuts)

    controller.registerFocusShortcut()
    controller.dispose()

    expect(shortcuts.unregister).toHaveBeenCalledTimes(3)
    expect(shortcuts.unregister).toHaveBeenCalledWith(FOCUS_WINDOW_SHORTCUT)
    expect(shortcuts.unregister).toHaveBeenCalledWith(STOP_SPEECH_SHORTCUT)
    expect(shortcuts.unregister).toHaveBeenCalledWith(LIVE_TOGGLE_SHORTCUT)
  })
})
