import { contextBridge, ipcRenderer } from 'electron'
import type { PetAction, PetProfile, ProcessProgress } from '@desk-pet/shared'

const api = {
  listPets: (): Promise<PetProfile[]> => ipcRenderer.invoke('pet:list'),
  getPet: (petId: string): Promise<PetProfile | null> => ipcRenderer.invoke('pet:get', petId),
  getCurrentPet: (): Promise<PetProfile> => ipcRenderer.invoke('pet:getCurrent'),
  createPet: (name: string): Promise<PetProfile> => ipcRenderer.invoke('pet:create', name),
  updatePet: (profile: PetProfile): Promise<PetProfile> => ipcRenderer.invoke('pet:update', profile),
  deletePet: (petId: string): Promise<boolean> => ipcRenderer.invoke('pet:delete', petId),
  switchPet: (petId: string): Promise<PetProfile> => ipcRenderer.invoke('pet:switch', petId),
  getAssetUrl: (petId: string, relativePath: string): Promise<string> =>
    ipcRenderer.invoke('pet:getAssetUrl', petId, relativePath),
  openVideoDialog: (): Promise<string | null> => ipcRenderer.invoke('dialog:openVideo'),
  openPetFolderDialog: (): Promise<string | null> => ipcRenderer.invoke('dialog:openPetFolder'),
  exportPet: (petId: string): Promise<boolean> => ipcRenderer.invoke('dialog:exportPet', petId),
  importPet: (folderPath: string): Promise<PetProfile> => ipcRenderer.invoke('pet:import', folderPath),
  processVideo: (request: {
    petId: string
    action: PetAction
    inputPath: string
    fps?: number
  }): Promise<{ frameCount: number }> => ipcRenderer.invoke('processor:run', request),
  onProcessProgress: (callback: (progress: ProcessProgress) => void): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, progress: ProcessProgress): void => callback(progress)
    ipcRenderer.on('processor:progress', handler)
    return () => ipcRenderer.removeListener('processor:progress', handler)
  },
  openManager: (): Promise<void> => ipcRenderer.invoke('manager:open'),
  getAutoLaunch: (): Promise<boolean> => ipcRenderer.invoke('settings:getAutoLaunch'),
  setAutoLaunch: (enabled: boolean): Promise<boolean> => ipcRenderer.invoke('settings:setAutoLaunch', enabled),
  setIgnoreMouse: (ignore: boolean): void => ipcRenderer.send('pet:setIgnoreMouse', ignore),
  moveWindow: (dx: number, dy: number): void => ipcRenderer.send('pet:moveWindow', dx, dy),
  onPetLoad: (callback: (profile: PetProfile) => void): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, profile: PetProfile): void => callback(profile)
    ipcRenderer.on('pet:load', handler)
    return () => ipcRenderer.removeListener('pet:load', handler)
  },
  onPetCommand: (callback: (data: { command: string; payload?: unknown }) => void): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, data: { command: string; payload?: unknown }): void =>
      callback(data)
    ipcRenderer.on('pet:command', handler)
    return () => ipcRenderer.removeListener('pet:command', handler)
  }
}

contextBridge.exposeInMainWorld('deskPet', api)

export type DeskPetApi = typeof api
