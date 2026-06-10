import { app, Menu, Tray, nativeImage } from 'electron'
import path from 'path'
import {
  createManagerWindow,
  getPetWindow,
  sendPetCommand,
  showPetWindow
} from './windows'
import { listPets, getPet } from './pet-store'
import type { PetProfile } from '@desk-pet/shared'

let tray: Tray | null = null
let petVisible = true
let currentPetId: string | null = null
let onPetSwitch: ((petId: string) => void) | null = null

function getTrayIcon(): Electron.NativeImage {
  const iconPath = path.join(__dirname, '../../resources/tray-icon.png')
  try {
    return nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
  } catch {
    return nativeImage.createEmpty()
  }
}

export function setPetSwitchHandler(handler: (petId: string) => void): void {
  onPetSwitch = handler
}

export function setCurrentPetId(petId: string): void {
  currentPetId = petId
  rebuildMenu()
}

function rebuildMenu(): void {
  if (!tray) return

  const pets = listPets()
  const petSubmenu = pets.map((pet) => ({
    label: pet.name,
    type: 'radio' as const,
    checked: pet.id === currentPetId,
    click: () => {
      currentPetId = pet.id
      onPetSwitch?.(pet.id)
      rebuildMenu()
    }
  }))

  const menu = Menu.buildFromTemplate([
    {
      label: petVisible ? '隐藏宠物' : '显示宠物',
      click: () => {
        petVisible = !petVisible
        showPetWindow(petVisible)
        rebuildMenu()
      }
    },
    { type: 'separator' },
    {
      label: '切换宠物',
      submenu: petSubmenu.length ? petSubmenu : [{ label: '暂无宠物', enabled: false }]
    },
    {
      label: '管理面板',
      click: () => createManagerWindow()
    },
    { type: 'separator' },
    {
      label: '让宠物睡觉',
      click: () => sendPetCommand('sleep')
    },
    {
      label: '唤醒宠物',
      click: () => sendPetCommand('wake')
    },
    { type: 'separator' },
    {
      label: '退出 DeskPet',
      click: () => {
        app.quit()
      }
    }
  ])

  tray.setContextMenu(menu)
}

export function createTray(): Tray {
  tray = new Tray(getTrayIcon())
  tray.setToolTip('DeskPet')
  rebuildMenu()

  tray.on('double-click', () => {
    createManagerWindow()
  })

  return tray
}

export function destroyTray(): void {
  if (tray) {
    tray.destroy()
    tray = null
  }
}
