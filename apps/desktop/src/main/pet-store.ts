import { app } from 'electron'
import fs from 'fs'
import path from 'path'
import { randomUUID } from 'crypto'
import type { AnimationMeta, PetAction, PetProfile } from '@desk-pet/shared'
import { DEFAULT_BEHAVIOR } from '@desk-pet/shared'

const PET_ACTIONS: PetAction[] = ['idle', 'walk', 'groom', 'sleep', 'happy']

export function getPetsDir(): string {
  return path.join(app.getPath('userData'), 'pets')
}

export function getSamplePetSourceDir(): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'assets', 'sample-pet')
  }
  return path.join(app.getAppPath(), '..', '..', 'assets', 'sample-pet')
}

export function getProcessorDir(): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'processor')
  }
  return path.join(app.getAppPath(), '..', 'processor')
}

function readPetProfile(petDir: string): PetProfile | null {
  const profilePath = path.join(petDir, 'pet.json')
  if (!fs.existsSync(profilePath)) return null
  try {
    const raw = fs.readFileSync(profilePath, 'utf-8')
    return JSON.parse(raw) as PetProfile
  } catch {
    return null
  }
}

function countFrames(framesDir: string): number {
  if (!fs.existsSync(framesDir)) return 0
  return fs.readdirSync(framesDir).filter((f) => f.endsWith('.png')).length
}

function enrichProfile(petDir: string, profile: PetProfile): PetProfile {
  const animations = { ...profile.animations }
  for (const [action, meta] of Object.entries(animations)) {
    if (!meta) continue
    const framesDir = path.isAbsolute(meta.framesDir)
      ? meta.framesDir
      : path.join(petDir, meta.framesDir)
    animations[action as PetAction] = {
      ...meta,
      frameCount: countFrames(framesDir)
    }
  }
  return { ...profile, animations }
}

export function listPets(): PetProfile[] {
  const petsDir = getPetsDir()
  if (!fs.existsSync(petsDir)) return []

  return fs
    .readdirSync(petsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => readPetProfile(path.join(petsDir, d.name)))
    .filter((p): p is PetProfile => p !== null)
    .map((p) => enrichProfile(path.join(petsDir, p.id), p))
}

export function getPet(petId: string): PetProfile | null {
  const petDir = path.join(getPetsDir(), petId)
  const profile = readPetProfile(petDir)
  if (!profile) return null
  return enrichProfile(petDir, profile)
}

export function ensureSamplePet(): PetProfile {
  const petsDir = getPetsDir()
  fs.mkdirSync(petsDir, { recursive: true })

  const sampleId = 'sample-momo'
  const sampleDir = path.join(petsDir, sampleId)
  const sourceDir = getSamplePetSourceDir()

  if (!fs.existsSync(sampleDir) && fs.existsSync(sourceDir)) {
    copyDir(sourceDir, sampleDir)
  }

  if (!fs.existsSync(sampleDir)) {
    fs.mkdirSync(sampleDir, { recursive: true })
    const profile: PetProfile = {
      id: sampleId,
      name: 'Momo',
      createdAt: new Date().toISOString().slice(0, 10),
      scale: 0.9,
      animations: {},
      behavior: DEFAULT_BEHAVIOR
    }
    fs.writeFileSync(path.join(sampleDir, 'pet.json'), JSON.stringify(profile, null, 2))
  }

  const pet = getPet(sampleId)
  if (!pet) throw new Error('Failed to load sample pet')
  return pet
}

export function createPet(name: string): PetProfile {
  const id = `${slugify(name)}-${randomUUID().slice(0, 8)}`
  const petDir = path.join(getPetsDir(), id)
  fs.mkdirSync(path.join(petDir, 'animations'), { recursive: true })

  const profile: PetProfile = {
    id,
    name,
    createdAt: new Date().toISOString().slice(0, 10),
    scale: 0.85,
    animations: {},
    behavior: { ...DEFAULT_BEHAVIOR }
  }

  fs.writeFileSync(path.join(petDir, 'pet.json'), JSON.stringify(profile, null, 2))
  return profile
}

export function updatePet(profile: PetProfile): PetProfile {
  const petDir = path.join(getPetsDir(), profile.id)
  fs.mkdirSync(petDir, { recursive: true })
  fs.writeFileSync(path.join(petDir, 'pet.json'), JSON.stringify(profile, null, 2))
  return enrichProfile(petDir, profile)
}

export function deletePet(petId: string): void {
  const petDir = path.join(getPetsDir(), petId)
  if (fs.existsSync(petDir)) {
    fs.rmSync(petDir, { recursive: true, force: true })
  }
}

export function getAnimationDir(petId: string, action: PetAction): string {
  return path.join(getPetsDir(), petId, 'animations', action)
}

export function setAnimationMeta(
  petId: string,
  action: PetAction,
  meta: Omit<AnimationMeta, 'framesDir'> & { frameCount?: number }
): PetProfile {
  const pet = getPet(petId)
  if (!pet) throw new Error(`Pet not found: ${petId}`)

  const framesDir = `animations/${action}`
  pet.animations[action] = {
    fps: meta.fps,
    loop: meta.loop,
    framesDir,
    flipX: meta.flipX,
    frameCount: meta.frameCount
  }

  return updatePet(pet)
}

export function getPetAssetPath(petId: string, relativePath: string): string {
  return path.join(getPetsDir(), petId, relativePath)
}

export function exportPet(petId: string, destDir: string): void {
  const src = path.join(getPetsDir(), petId)
  copyDir(src, path.join(destDir, petId))
}

export function importPet(sourceDir: string): PetProfile {
  const profile = readPetProfile(sourceDir)
  if (!profile) throw new Error('Invalid pet folder: missing pet.json')

  const dest = path.join(getPetsDir(), profile.id)
  copyDir(sourceDir, dest)
  const pet = getPet(profile.id)
  if (!pet) throw new Error('Import failed')
  return pet
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24) || 'pet'
}

function copyDir(src: string, dest: string): void {
  fs.mkdirSync(dest, { recursive: true })
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name)
    const destPath = path.join(dest, entry.name)
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath)
    } else {
      fs.copyFileSync(srcPath, destPath)
    }
  }
}

export { PET_ACTIONS }
