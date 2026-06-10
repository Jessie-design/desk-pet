import { useCallback, useEffect, useRef } from 'react'
import type { PetAction, PetProfile } from '@desk-pet/shared'
import { AnimationPlayer, loadAnimation, type LoadedAnimation } from './animation'
import {
  createBehaviorContext,
  pickRandomBehavior,
  scheduleNextSwitch,
  updateWalk,
  type BehaviorContext,
  type PetState
} from './behavior'

interface PetCanvasProps {
  profile: PetProfile
}

export function PetCanvas({ profile }: PetCanvasProps): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const hitboxRef = useRef<HTMLDivElement>(null)
  const animMapRef = useRef<Map<PetAction, LoadedAnimation>>(new Map())
  const playerRef = useRef<AnimationPlayer | null>(null)
  const ctxRef = useRef<BehaviorContext | null>(null)
  const stateRef = useRef<PetState>('idle')
  const rafRef = useRef<number>(0)
  const lastTimeRef = useRef<number>(0)
  const draggingRef = useRef(false)
  const dragStartRef = useRef({ x: 0, y: 0 })
  const sizeRef = useRef({ w: 120, h: 120 })

  const availableActions = useCallback((): PetAction[] => {
    return (Object.keys(profile.animations) as PetAction[]).filter(
      (a) => (profile.animations[a]?.frameCount ?? 0) > 0
    )
  }, [profile])

  const setState = useCallback((next: PetState) => {
    stateRef.current = next
    const anim = animMapRef.current.get(next as PetAction)
    if (anim) {
      playerRef.current = new AnimationPlayer(anim)
    }
  }, [])

  const updateHitbox = useCallback(() => {
    const el = hitboxRef.current
    const behavior = ctxRef.current
    if (!el || !behavior) return
    el.style.left = `${behavior.x}px`
    el.style.top = `${behavior.y}px`
    el.style.width = `${sizeRef.current.w}px`
    el.style.height = `${sizeRef.current.h}px`
  }, [])

  const loadAllAnimations = useCallback(async () => {
    const map = new Map<PetAction, LoadedAnimation>()
    for (const [action, meta] of Object.entries(profile.animations)) {
      if (!meta || !(meta.frameCount && meta.frameCount > 0)) continue
      const loaded = await loadAnimation(profile.id, action as PetAction, meta)
      if (loaded) map.set(action as PetAction, loaded)
    }
    animMapRef.current = map

    const first = map.get('idle') ?? map.get('walk') ?? map.values().next().value
    if (first) {
      playerRef.current = new AnimationPlayer(first)
      const frame = first.frames[0]
      const scale = profile.scale ?? 1
      sizeRef.current = { w: frame.width * scale, h: frame.height * scale }
      ctxRef.current = createBehaviorContext(
        window.innerWidth,
        window.innerHeight,
        frame.height * scale
      )
      updateHitbox()
    }
    setState('idle')
  }, [profile, setState, updateHitbox])

  useEffect(() => {
    void loadAllAnimations()
  }, [loadAllAnimations])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const resize = (): void => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const loop = (now: number): void => {
      const dt = lastTimeRef.current ? (now - lastTimeRef.current) / 1000 : 0
      lastTimeRef.current = now

      const ctx2d = canvas.getContext('2d')
      const behavior = ctxRef.current
      const player = playerRef.current
      if (!ctx2d || !behavior || !player) {
        rafRef.current = requestAnimationFrame(loop)
        return
      }

      ctx2d.clearRect(0, 0, canvas.width, canvas.height)
      player.update(dt)

      const state = stateRef.current
      const actions = availableActions()

      if (state === 'walk' && !draggingRef.current && Date.now() > behavior.pausedUntil) {
        const hitEdge = updateWalk(
          behavior,
          dt,
          profile.behavior.walkSpeed,
          canvas.width,
          sizeRef.current.w
        )
        if (hitEdge && Math.random() < 0.35) {
          setState('idle')
          scheduleNextSwitch(behavior)
        }
      }

      if (
        state !== 'happy' &&
        state !== 'dragging' &&
        !draggingRef.current &&
        Date.now() > behavior.pausedUntil &&
        Date.now() >= behavior.nextSwitchAt
      ) {
        const next = pickRandomBehavior(profile, actions)
        setState(next)
        scheduleNextSwitch(behavior)
        if (next !== 'walk') {
          behavior.x = Math.min(
            Math.max(behavior.x, 20),
            canvas.width - sizeRef.current.w - 20
          )
        }
      }

      if (state === 'happy' && player.isFinished) {
        setState('idle')
        scheduleNextSwitch(behavior)
      }

      const currentAnim = animMapRef.current.get(
        state === 'dragging' ? 'idle' : (state as PetAction)
      )
      const frame = player.getCurrentFrame()
      const scale = profile.scale ?? 1
      const drawW = frame.width * scale
      const drawH = frame.height * scale
      const drawX = behavior.x
      const drawY = behavior.y

      ctx2d.save()
      const flip = currentAnim?.flipX && state === 'walk' && behavior.direction < 0
      if (flip) {
        ctx2d.translate(drawX + drawW, drawY)
        ctx2d.scale(-1, 1)
        ctx2d.drawImage(frame, 0, 0, drawW, drawH)
      } else {
        ctx2d.drawImage(frame, drawX, drawY, drawW, drawH)
      }
      ctx2d.restore()

      updateHitbox()
      rafRef.current = requestAnimationFrame(loop)
    }

    rafRef.current = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(rafRef.current)
      window.removeEventListener('resize', resize)
    }
  }, [availableActions, profile, setState, updateHitbox])

  const handleMouseEnter = (): void => {
    window.deskPet.setIgnoreMouse(false)
  }

  const handleMouseLeave = (): void => {
    if (!draggingRef.current) {
      window.deskPet.setIgnoreMouse(true)
    }
  }

  const handlePointerDown = (e: React.PointerEvent): void => {
    draggingRef.current = true
    dragStartRef.current = { x: e.clientX, y: e.clientY }
    stateRef.current = 'dragging'
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    window.deskPet.setIgnoreMouse(false)
  }

  const handlePointerMove = (e: React.PointerEvent): void => {
    if (!draggingRef.current) return
    const dx = e.clientX - dragStartRef.current.x
    const dy = e.clientY - dragStartRef.current.y
    dragStartRef.current = { x: e.clientX, y: e.clientY }

    const behavior = ctxRef.current
    if (behavior) {
      behavior.x += dx
      behavior.y += dy
    }
    window.deskPet.moveWindow(dx, dy)
    updateHitbox()
  }

  const handlePointerUp = (e: React.PointerEvent): void => {
    if (!draggingRef.current) return
    draggingRef.current = false
    ;(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId)
    const behavior = ctxRef.current
    if (behavior) {
      behavior.pausedUntil = Date.now() + 5000
    }
    setState('idle')
    scheduleNextSwitch(behavior!)
    window.deskPet.setIgnoreMouse(true)
  }

  const handleClick = (): void => {
    if (draggingRef.current) return
    const happy = animMapRef.current.get('happy')
    if (happy) {
      setState('happy')
      return
    }
    setState('idle')
  }

  const handleDoubleClick = (): void => {
    if (stateRef.current === 'sleep') {
      setState('idle')
      scheduleNextSwitch(ctxRef.current!)
    }
  }

  const handleContextMenu = (e: React.MouseEvent): void => {
    e.preventDefault()
    setState('sleep')
    scheduleNextSwitch(ctxRef.current!)
  }

  useEffect(() => {
    const unsub = window.deskPet.onPetCommand(({ command }) => {
      if (command === 'sleep') setState('sleep')
      if (command === 'wake') setState('idle')
    })
    return unsub
  }, [setState])

  return (
    <>
      <canvas
        ref={canvasRef}
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none'
        }}
      />
      <div
        ref={hitboxRef}
        className="pet-hitbox"
        style={{
          position: 'absolute',
          cursor: 'grab'
        }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onContextMenu={handleContextMenu}
      />
    </>
  )
}
