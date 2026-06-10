import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { PetProfile } from '@desk-pet/shared'
import { PetCanvas } from './PetCanvas'

function PetApp(): JSX.Element {
  const [profile, setProfile] = useState<PetProfile | null>(null)

  useEffect(() => {
    window.deskPet.getCurrentPet().then(setProfile)
    const unsubLoad = window.deskPet.onPetLoad(setProfile)
    return () => {
      unsubLoad()
    }
  }, [])

  if (!profile) return <></>

  return <PetCanvas profile={profile} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PetApp />
  </StrictMode>
)
