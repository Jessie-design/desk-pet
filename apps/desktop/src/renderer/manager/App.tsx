import { useCallback, useEffect, useRef, useState } from 'react'
import type { PetAction, PetProfile, ProcessProgress } from '@desk-pet/shared'
import {
  ACTION_HINTS,
  ACTION_LABELS,
  DEFAULT_BEHAVIOR,
  OPTIONAL_ACTIONS,
  REQUIRED_ACTIONS
} from '@desk-pet/shared'

const ALL_ACTIONS: PetAction[] = [...REQUIRED_ACTIONS, ...OPTIONAL_ACTIONS]

export function App(): JSX.Element {
  const [pets, setPets] = useState<PetProfile[]>([])
  const [currentPet, setCurrentPet] = useState<PetProfile | null>(null)
  const [wizardOpen, setWizardOpen] = useState(false)
  const [wizardStep, setWizardStep] = useState(1)
  const [newPetName, setNewPetName] = useState('')
  const [draftPet, setDraftPet] = useState<PetProfile | null>(null)
  const [processing, setProcessing] = useState<ProcessProgress | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [autoLaunch, setAutoLaunch] = useState(false)
  const previewRef = useRef<HTMLCanvasElement>(null)

  const refresh = useCallback(async () => {
    const list = await window.deskPet.listPets()
    const current = await window.deskPet.getCurrentPet()
    setPets(list)
    setCurrentPet(current)
  }, [])

  useEffect(() => {
    void refresh()
    window.deskPet.getAutoLaunch().then(setAutoLaunch)
  }, [refresh])

  const startWizard = (): void => {
    setWizardOpen(true)
    setWizardStep(1)
    setNewPetName('')
    setDraftPet(null)
    setError(null)
    setProcessing(null)
  }

  const createDraftPet = async (): Promise<void> => {
    if (!newPetName.trim()) {
      setError('请输入宠物名称')
      return
    }
    const pet = await window.deskPet.createPet(newPetName.trim())
    setDraftPet(pet)
    setWizardStep(2)
    setError(null)
  }

  const uploadActionVideo = async (action: PetAction): Promise<void> => {
    if (!draftPet) return
    const filePath = await window.deskPet.openVideoDialog()
    if (!filePath) return

    setError(null)
    setProcessing({ stage: 'extract', current: 0, total: 1, message: '准备处理...' })

    const unsub = window.deskPet.onProcessProgress((p) => setProcessing(p))

    try {
      await window.deskPet.processVideo({
        petId: draftPet.id,
        action,
        inputPath: filePath
      })
      const updated = await window.deskPet.getPet(draftPet.id)
      if (updated) setDraftPet(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : '处理失败')
    } finally {
      unsub()
      setProcessing(null)
    }
  }

  const finishWizard = async (): Promise<void> => {
    if (!draftPet) return
    const missing = REQUIRED_ACTIONS.filter((a) => !(draftPet.animations[a]?.frameCount))
    if (missing.length) {
      setError(`请先上传必需动作：${missing.map((a) => ACTION_LABELS[a]).join('、')}`)
      return
    }
    await window.deskPet.switchPet(draftPet.id)
    setWizardOpen(false)
    await refresh()
  }

  const handleSwitch = async (petId: string): Promise<void> => {
    await window.deskPet.switchPet(petId)
    await refresh()
  }

  const handleDelete = async (petId: string): Promise<void> => {
    if (!confirm('确定删除这只宠物吗？')) return
    await window.deskPet.deletePet(petId)
    await refresh()
  }

  const handleBehaviorChange = async (key: keyof typeof DEFAULT_BEHAVIOR, value: number): Promise<void> => {
    if (!currentPet) return
    const updated = {
      ...currentPet,
      behavior: { ...currentPet.behavior, [key]: value }
    }
    await window.deskPet.updatePet(updated)
    setCurrentPet(updated)
    await refresh()
  }

  const handleScaleChange = async (scale: number): Promise<void> => {
    if (!currentPet) return
    const updated = { ...currentPet, scale }
    await window.deskPet.updatePet(updated)
    setCurrentPet(updated)
  }

  useEffect(() => {
    if (!currentPet || !previewRef.current) return
    const action = currentPet.animations.idle ?? currentPet.animations.walk
    if (!action?.frameCount) return

    const canvas = previewRef.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let frame = 1
    let raf = 0
    let last = 0

    const draw = async (now: number): Promise<void> => {
      if (now - last < 1000 / action.fps) {
        raf = requestAnimationFrame(draw)
        return
      }
      last = now
      const path = `${action.framesDir}/${String(frame).padStart(4, '0')}.png`
      const url = await window.deskPet.getAssetUrl(currentPet.id, path)
      const img = new Image()
      img.onload = () => {
        canvas.width = img.width
        canvas.height = img.height
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0)
      }
      img.src = url
      frame = frame >= (action.frameCount ?? 1) ? 1 : frame + 1
      raf = requestAnimationFrame(draw)
    }

    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [currentPet])

  return (
    <div className="app">
      <header className="header">
        <h1>DeskPet 管理</h1>
        <div className="row">
          <button className="btn" onClick={startWizard}>
            创建宠物
          </button>
          <button
            className="btn secondary"
            onClick={async () => {
              const folder = await window.deskPet.openPetFolderDialog()
              if (folder) {
                await window.deskPet.importPet(folder)
                await refresh()
              }
            }}
          >
            导入
          </button>
        </div>
      </header>

      <section className="card">
        <h2>我的宠物</h2>
        <div className="grid" style={{ marginTop: 12 }}>
          {pets.map((pet) => (
            <div
              key={pet.id}
              className={`pet-card ${currentPet?.id === pet.id ? 'active' : ''}`}
              onClick={() => void handleSwitch(pet.id)}
            >
              <h3>{pet.name}</h3>
              <p>{Object.keys(pet.animations).length} 个动作</p>
              <div className="row" style={{ marginTop: 8 }}>
                <button
                  className="btn secondary"
                  style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                  onClick={(e) => {
                    e.stopPropagation()
                    void window.deskPet.exportPet(pet.id)
                  }}
                >
                  导出
                </button>
                {pet.id !== 'sample-momo' && (
                  <button
                    className="btn danger"
                    style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                    onClick={(e) => {
                      e.stopPropagation()
                      void handleDelete(pet.id)
                    }}
                  >
                    删除
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {currentPet && (
        <section className="card">
          <h2>当前：{currentPet.name}</h2>
          <div className="row" style={{ marginTop: 12 }}>
            <canvas ref={previewRef} className="preview-canvas" />
            <div style={{ flex: 1 }}>
              <label>缩放：{(currentPet.scale * 100).toFixed(0)}%</label>
              <input
                type="range"
                min={0.4}
                max={1.5}
                step={0.05}
                value={currentPet.scale}
                onChange={(e) => void handleScaleChange(Number(e.target.value))}
                style={{ width: '100%' }}
              />
              <h3 style={{ marginTop: 16 }}>行为权重</h3>
              {(['idleWeight', 'walkWeight', 'groomWeight', 'sleepWeight'] as const).map((key) => (
                <div className="slider-group" key={key}>
                  <span>{ACTION_LABELS[key.replace('Weight', '') as PetAction]}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={currentPet.behavior[key]}
                    onChange={(e) => void handleBehaviorChange(key, Number(e.target.value))}
                  />
                  <span>{currentPet.behavior[key]}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="card">
        <h2>设置</h2>
        <label className="row" style={{ marginTop: 8 }}>
          <input
            type="checkbox"
            checked={autoLaunch}
            onChange={async (e) => {
              const val = await window.deskPet.setAutoLaunch(e.target.checked)
              setAutoLaunch(val)
            }}
          />
          开机自启
        </label>
      </section>

      {wizardOpen && (
        <section className="card">
          <h2>创建宠物 — 步骤 {wizardStep}/3</h2>

          {wizardStep === 1 && (
            <div className="wizard-step">
              <input
                type="text"
                placeholder="给宠物起个名字"
                value={newPetName}
                onChange={(e) => setNewPetName(e.target.value)}
              />
              <div className="row" style={{ marginTop: 12 }}>
                <button className="btn" onClick={() => void createDraftPet()}>
                  下一步
                </button>
                <button className="btn secondary" onClick={() => setWizardOpen(false)}>
                  取消
                </button>
              </div>
            </div>
          )}

          {wizardStep === 2 && draftPet && (
            <div className="wizard-step">
              <p>为每种动作上传一段短视频（建议 3-10 秒）。系统将自动抠图并生成动画。</p>
              {ALL_ACTIONS.map((action) => {
                const meta = draftPet.animations[action]
                const done = (meta?.frameCount ?? 0) > 0
                return (
                  <div className="action-row" key={action}>
                    <div>
                      <strong>
                        {ACTION_LABELS[action]}
                        {REQUIRED_ACTIONS.includes(action) ? ' *' : ''}
                      </strong>
                      <p className="hint">{ACTION_HINTS[action]}</p>
                      {done && (
                        <p className="hint" style={{ color: '#166534' }}>
                          已处理 {meta?.frameCount} 帧
                        </p>
                      )}
                    </div>
                    <button className="btn secondary" onClick={() => void uploadActionVideo(action)}>
                      {done ? '重新上传' : '上传视频'}
                    </button>
                  </div>
                )
              })}
              {processing && (
                <div className="status" style={{ marginTop: 12 }}>
                  {processing.message}
                  <div className="progress-bar">
                    <div
                      style={{
                        width: processing.total
                          ? `${(processing.current / processing.total) * 100}%`
                          : '0%'
                      }}
                    />
                  </div>
                </div>
              )}
              <div className="row" style={{ marginTop: 12 }}>
                <button className="btn" onClick={() => void finishWizard()}>
                  完成
                </button>
                <button className="btn secondary" onClick={() => setWizardStep(1)}>
                  上一步
                </button>
              </div>
            </div>
          )}

          {error && <p className="status error" style={{ marginTop: 12 }}>{error}</p>}
        </section>
      )}
    </div>
  )
}
