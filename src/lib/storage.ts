import { defaultAdminState, type AdminState } from './types'

const STORAGE_KEY = 'pnp-rotation-admin-v1'

/** Lädt den Admin-State aus dem localStorage (oder Default). */
export function loadAdminState(): AdminState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultAdminState()
    const parsed = JSON.parse(raw) as AdminState
    if (parsed.version !== 1) return defaultAdminState()
    return { ...defaultAdminState(), ...parsed }
  } catch {
    return defaultAdminState()
  }
}

export function saveAdminState(state: AdminState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export function clearAdminState(): void {
  localStorage.removeItem(STORAGE_KEY)
}

/** Export des kompletten Admin-States als JSON-Datei (Backup). */
export function exportAdminState(state: AdminState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `pnp-rotation-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

/** Import eines Admin-State-Backups. Wirft bei ungültigem Format. */
export function parseAdminStateImport(json: string): AdminState {
  const parsed = JSON.parse(json) as AdminState
  if (parsed?.version !== 1 || !Array.isArray(parsed.players) || !Array.isArray(parsed.tables)) {
    throw new Error('Die Datei ist kein gültiges Backup dieser App.')
  }
  return { ...defaultAdminState(), ...parsed }
}
