import type { DeskPetApi } from '../../preload/index'

declare global {
  interface Window {
    deskPet: DeskPetApi
  }
}

export {}
