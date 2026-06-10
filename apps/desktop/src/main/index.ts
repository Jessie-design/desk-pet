import { app, BrowserWindow, dialog, ipcMain, net, protocol } from 'electron'
import path from 'path'
import { pathToFileURL } from 'url'
import AutoLaunch from 'auto-launch'
import type { PetAction, PetProfile, ProcessProgress } from '@desk-pet/shared'
import {
  createPet,
  deletePet,
  ensureSamplePet,
  exportPet,
  getPet,
  getPetAssetPath,
  importPet,
  listPets,
  updatePet
} from './pet-store'
import { processVideo } from './processor-runner'
import { createTray, destroyTray, setCurrentPetId, setPetSwitchHandler } from './tray'
import {
  createManagerWindow,
  createPetWindow,
  reloadPetWindow
} from './windows'

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'deskpet',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true
    }
  }
])

const store = {
  currentPetId: 'sample-momo' as string
}

const autoLauncher = new AutoLaunch({
  name: 'DeskPet',
  path: app.getPath('exe')
})

function loadCurrentPet(): PetProfile {
  const pet = getPet(store.currentPetId) ?? ensureSamplePet()
  store.currentPetId = pet.id
  setCurrentPetId(pet.id)
  return pet
}

function switchPet(petId: string): PetProfile {
  const pet = getPet(petId) ?? ensureSamplePet()
  store.currentPetId = pet.id
  setCurrentPetId(pet.id)
  reloadPetWindow(pet)
  return pet
}

function registerIpc(): void {
  ipcMain.handle('pet:list', () => listPets())
  ipcMain.handle('pet:get', (_e, petId: string) => getPet(petId))
  ipcMain.handle('pet:getCurrent', () => loadCurrentPet())
  ipcMain.handle('pet:create', (_e, name: string) => createPet(name))
  ipcMain.handle('pet:update', (_e, profile: PetProfile) => updatePet(profile))
  ipcMain.handle('pet:delete', (_e, petId: string) => {
    if (petId === store.currentPetId) {
      const remaining = listPets().filter((p) => p.id !== petId)
      deletePet(petId)
      if (remaining.length) switchPet(remaining[0].id)
      else switchPet(ensureSamplePet().id)
      return true
    }
    deletePet(petId)
    return true
  })
  ipcMain.handle('pet:switch', (_e, petId: string) => switchPet(petId))
  ipcMain.handle('pet:getAssetUrl', (_e, petId: string, relativePath: string) => {
    return `deskpet://asset/${petId}/${relativePath.replace(/\\/g, '/')}`
  })
  ipcMain.handle('dialog:openVideo', async () => {
    const result = await dialog.showOpenDialog({
      title: '选择宠物视频',
      properties: ['openFile'],
      filters: [{ name: 'Video', extensions: ['mp4', 'mov', 'webm', 'avi', 'mkv'] }]
    })
    return result.canceled ? null : result.filePaths[0]
  })
  ipcMain.handle('dialog:openPetFolder', async () => {
    const result = await dialog.showOpenDialog({
      title: '选择宠物文件夹',
      properties: ['openDirectory']
    })
    return result.canceled ? null : result.filePaths[0]
  })
  ipcMain.handle('dialog:exportPet', async (_e, petId: string) => {
    const result = await dialog.showOpenDialog({
      title: '选择导出目录',
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled || !result.filePaths[0]) return false
    exportPet(petId, result.filePaths[0])
    return true
  })
  ipcMain.handle('pet:import', (_e, folderPath: string) => importPet(folderPath))
  ipcMain.handle(
    'processor:run',
    async (
      event,
      request: { petId: string; action: PetAction; inputPath: string; fps?: number }
    ) => {
      const sender = event.sender
      return processVideo(request, (progress: ProcessProgress) => {
        sender.send('processor:progress', progress)
      })
    }
  )
  ipcMain.handle('manager:open', () => {
    createManagerWindow()
  })
  ipcMain.handle('settings:getAutoLaunch', async () => autoLauncher.isEnabled())
  ipcMain.handle('settings:setAutoLaunch', async (_e, enabled: boolean) => {
    if (enabled) await autoLauncher.enable()
    else await autoLauncher.disable()
    return enabled
  })
  ipcMain.on('pet:setIgnoreMouse', (event, ignore: boolean) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return
    if (ignore) win.setIgnoreMouseEvents(true, { forward: true })
    else win.setIgnoreMouseEvents(false)
  })
  ipcMain.on('pet:moveWindow', (event, x: number, y: number) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return
    const [currentX, currentY] = win.getPosition()
    win.setPosition(Math.round(currentX + x), Math.round(currentY + y))
  })
}

function registerAssetProtocol(): void {
  protocol.handle('deskpet', async (request) => {
    try {
      const raw = decodeURIComponent(request.url.replace(/^deskpet:\/\/asset\//, ''))
      const slash = raw.indexOf('/')
      const petId = raw.slice(0, slash)
      const relative = raw.slice(slash + 1)
      const filePath = getPetAssetPath(petId, relative)
      return net.fetch(pathToFileURL(filePath).toString())
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })
}

app.whenReady().then(() => {
  registerAssetProtocol()
  registerIpc()

  ensureSamplePet()
  const pet = loadCurrentPet()

  createPetWindow()
  reloadPetWindow(pet)

  setPetSwitchHandler(switchPet)
  createTray()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createPetWindow()
      reloadPetWindow(loadCurrentPet())
    }
  })
})

app.on('before-quit', () => {
  destroyTray()
})
