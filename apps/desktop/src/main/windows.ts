import { BrowserWindow, screen } from 'electron'
import path from 'path'
import type { PetProfile } from '@desk-pet/shared'

let petWindow: BrowserWindow | null = null
let managerWindow: BrowserWindow | null = null

function getPreloadPath(): string {
  return path.join(__dirname, '../preload/index.js')
}

function getRendererUrl(page: 'pet' | 'manager'): string {
  if (process.env.ELECTRON_RENDERER_URL) {
    return `${process.env.ELECTRON_RENDERER_URL}/${page}/index.html`
  }
  return path.join(__dirname, `../renderer/${page}/index.html`)
}

export function createPetWindow(): BrowserWindow {
  if (petWindow && !petWindow.isDestroyed()) {
    petWindow.show()
    return petWindow
  }

  const { width, height } = screen.getPrimaryDisplay().workAreaSize

  petWindow = new BrowserWindow({
    width,
    height,
    x: 0,
    y: 0,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    resizable: false,
    movable: false,
    focusable: true,
    show: false,
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  })

  petWindow.setAlwaysOnTop(true, 'screen-saver')
  petWindow.setIgnoreMouseEvents(true, { forward: true })

  const url = getRendererUrl('pet')
  if (process.env.ELECTRON_RENDERER_URL) {
    petWindow.loadURL(url)
  } else {
    petWindow.loadFile(url)
  }

  petWindow.once('ready-to-show', () => {
    petWindow?.show()
  })

  petWindow.on('closed', () => {
    petWindow = null
  })

  return petWindow
}

export function createManagerWindow(): BrowserWindow {
  if (managerWindow && !managerWindow.isDestroyed()) {
    managerWindow.focus()
    return managerWindow
  }

  managerWindow = new BrowserWindow({
    width: 960,
    height: 720,
    minWidth: 800,
    minHeight: 600,
    title: 'DeskPet 管理',
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  const url = getRendererUrl('manager')
  if (process.env.ELECTRON_RENDERER_URL) {
    managerWindow.loadURL(url)
  } else {
    managerWindow.loadFile(url)
  }

  managerWindow.on('closed', () => {
    managerWindow = null
  })

  return managerWindow
}

export function getPetWindow(): BrowserWindow | null {
  return petWindow
}

export function getManagerWindow(): BrowserWindow | null {
  return managerWindow
}

export function showPetWindow(show: boolean): void {
  if (!petWindow || petWindow.isDestroyed()) return
  if (show) petWindow.show()
  else petWindow.hide()
}

export function reloadPetWindow(profile: PetProfile): void {
  if (!petWindow || petWindow.isDestroyed()) return
  petWindow.webContents.send('pet:load', profile)
}

export function sendPetCommand(command: string, payload?: unknown): void {
  if (!petWindow || petWindow.isDestroyed()) return
  petWindow.webContents.send('pet:command', { command, payload })
}
