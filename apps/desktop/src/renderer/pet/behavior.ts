import type { PetAction, PetBehavior, PetProfile } from '@desk-pet/shared'

export type PetState = PetAction | 'dragging'

export interface BehaviorContext {
  state: PetState
  direction: 1 | -1
  x: number
  y: number
  pausedUntil: number
  nextSwitchAt: number
}

const ALL_BEHAVIORS: PetAction[] = ['idle', 'walk', 'groom', 'sleep']

export function createBehaviorContext(screenW: number, screenH: number, petH: number): BehaviorContext {
  return {
    state: 'idle',
    direction: 1,
    x: screenW * 0.3,
    y: screenH - petH - 40,
    pausedUntil: 0,
    nextSwitchAt: Date.now() + randomBetween(4000, 9000)
  }
}

export function pickRandomBehavior(profile: PetProfile, available: PetAction[]): PetAction {
  const behavior = profile.behavior
  const weights: Array<{ action: PetAction; weight: number }> = []

  const map: Partial<Record<PetAction, number>> = {
    idle: behavior.idleWeight,
    walk: behavior.walkWeight,
    groom: behavior.groomWeight,
    sleep: behavior.sleepWeight
  }

  for (const action of ALL_BEHAVIORS) {
    if (!available.includes(action)) continue
    weights.push({ action, weight: map[action] ?? 0 })
  }

  if (!weights.length) return available[0] ?? 'idle'

  const total = weights.reduce((s, w) => s + w.weight, 0)
  let roll = Math.random() * total
  for (const item of weights) {
    roll -= item.weight
    if (roll <= 0) return item.action
  }
  return weights[0].action
}

export function scheduleNextSwitch(ctx: BehaviorContext): void {
  ctx.nextSwitchAt = Date.now() + randomBetween(5000, 15000)
}

export function updateWalk(
  ctx: BehaviorContext,
  dt: number,
  walkSpeed: number,
  screenW: number,
  petW: number
): boolean {
  ctx.x += ctx.direction * walkSpeed * dt
  const minX = 20
  const maxX = screenW - petW - 20

  if (ctx.x <= minX) {
    ctx.x = minX
    ctx.direction = 1
    return true
  }
  if (ctx.x >= maxX) {
    ctx.x = maxX
    ctx.direction = -1
    return true
  }
  return false
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min)
}
