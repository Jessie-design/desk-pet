import type { AnimationMeta, PetAction } from '@desk-pet/shared'

export interface LoadedAnimation {
  action: PetAction
  frames: HTMLImageElement[]
  fps: number
  loop: boolean
  flipX?: boolean
}

export async function loadAnimation(
  petId: string,
  action: PetAction,
  meta: AnimationMeta
): Promise<LoadedAnimation | null> {
  const frameCount = meta.frameCount ?? 0
  if (frameCount <= 0) return null

  const frames: HTMLImageElement[] = []
  for (let i = 1; i <= frameCount; i++) {
    const framePath = `${meta.framesDir}/${String(i).padStart(4, '0')}.png`
    const url = await window.deskPet.getAssetUrl(petId, framePath)
    const img = await loadImage(url)
    frames.push(img)
  }

  return {
    action,
    frames,
    fps: meta.fps,
    loop: meta.loop,
    flipX: meta.flipX
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load ${src}`))
    img.src = src
  })
}

export class AnimationPlayer {
  private frameIndex = 0
  private elapsed = 0
  private finished = false

  constructor(private animation: LoadedAnimation) {}

  get isFinished(): boolean {
    return this.finished
  }

  reset(): void {
    this.frameIndex = 0
    this.elapsed = 0
    this.finished = false
  }

  update(dt: number): void {
    if (this.finished) return
    this.elapsed += dt
    const frameDuration = 1 / this.animation.fps
    while (this.elapsed >= frameDuration) {
      this.elapsed -= frameDuration
      this.frameIndex++
      if (this.frameIndex >= this.animation.frames.length) {
        if (this.animation.loop) {
          this.frameIndex = 0
        } else {
          this.frameIndex = this.animation.frames.length - 1
          this.finished = true
          break
        }
      }
    }
  }

  getCurrentFrame(): HTMLImageElement {
    return this.animation.frames[this.frameIndex]
  }
}
