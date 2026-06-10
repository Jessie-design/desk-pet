import { spawn } from 'child_process'
import path from 'path'
import type { PetAction, ProcessProgress } from '@desk-pet/shared'
import { getAnimationDir, getProcessorDir, setAnimationMeta } from './pet-store'

export interface ProcessRequest {
  petId: string
  action: PetAction
  inputPath: string
  fps?: number
  maxFrames?: number
}

function findPython(): string {
  return process.platform === 'win32' ? 'python' : 'python3'
}

export function processVideo(
  request: ProcessRequest,
  onProgress: (progress: ProcessProgress) => void
): Promise<{ frameCount: number }> {
  const outputDir = getAnimationDir(request.petId, request.action)
  const processorDir = getProcessorDir()
  const python = findPython()

  const args = [
    '-m',
    'processor',
    'process',
    '--input',
    request.inputPath,
    '--action',
    request.action,
    '--output',
    outputDir,
    '--fps',
    String(request.fps ?? 12),
    '--max-frames',
    String(request.maxFrames ?? 48)
  ]

  return new Promise((resolve, reject) => {
    const child = spawn(python, args, {
      cwd: processorDir,
      env: { ...process.env, PYTHONUNBUFFERED: '1' }
    })

    let stderr = ''
    let settled = false

    const finish = (fn: () => void): void => {
      if (settled) return
      settled = true
      fn()
    }

    child.stdout.on('data', (chunk: Buffer) => {
      const lines = chunk.toString().split('\n').filter(Boolean)
      for (const line of lines) {
        try {
          const progress = JSON.parse(line) as ProcessProgress
          onProgress(progress)
          if (progress.stage === 'done') {
            const frameCount = progress.total
            const loop = request.action !== 'happy'
            const flipX = request.action === 'walk'
            setAnimationMeta(request.petId, request.action, {
              fps: request.fps ?? 12,
              loop,
              flipX,
              frameCount
            })
            finish(() => resolve({ frameCount }))
          }
          if (progress.stage === 'error') {
            finish(() => reject(new Error(progress.message)))
          }
        } catch {
          // ignore non-json lines
        }
      }
    })

    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString()
    })

    child.on('error', (err) => finish(() => reject(err)))

    child.on('close', (code) => {
      if (code !== 0) {
        finish(() => reject(new Error(stderr || `Processor exited with code ${code}`)))
      }
    })
  })
}

export function getProcessorRequirementsPath(): string {
  return path.join(getProcessorDir(), 'requirements.txt')
}
