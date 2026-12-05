export interface PatientOfflineSnapshot {
  syncedAt: string
  role: 'pregnant_woman' | 'father'
  userName: string
  motherName: string | null
  pregnancy: {
    id: string
    lmp: string | Date
    edd: string | Date
    gestationalAge: number | null
    bloodType: string | null
    rhesusFactor: string | null
    allergies: string[]
    medications: string[]
    standingAdvice: string | null
  } | null
  hospital: {
    name: string
    phone: string
    address: string
    city: string
    region: string
  } | null
  careContact: {
    name: string
    phone: string | null
  } | null
  appointments: any[]
  vitals: any[]
  labs: any[]
}

const DB_NAME = 'maternalcare_patient_offline_v1'
const STORE_NAME = 'snapshot'
const SNAPSHOT_KEY = 'patient_health_card'
const LS_KEY = 'mc_patient_offline_snapshot_v1'

function openPatientDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null)
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME)
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function savePatientSnapshot(snapshot: PatientOfflineSnapshot): Promise<void> {
  if (typeof window === 'undefined') return
  const db = await openPatientDb()
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        tx.objectStore(STORE_NAME).put(snapshot, SNAPSHOT_KEY)
        tx.oncomplete = () => resolve()
        tx.onerror = () => resolve()
      } catch {
        resolve()
      }
    })
  }
  try {
    window.localStorage.setItem(LS_KEY, JSON.stringify(snapshot))
  } catch {
    // ignore storage quota errors
  }
}

export async function loadPatientSnapshot(): Promise<PatientOfflineSnapshot | null> {
  if (typeof window === 'undefined') return null
  const db = await openPatientDb()
  if (db) {
    const idbData = await new Promise<PatientOfflineSnapshot | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly')
        const req = tx.objectStore(STORE_NAME).get(SNAPSHOT_KEY)
        req.onsuccess = () => resolve((req.result as PatientOfflineSnapshot) ?? null)
        req.onerror = () => resolve(null)
      } catch {
        resolve(null)
      }
    })
    if (idbData) return idbData
  }

  try {
    const raw = window.localStorage.getItem(LS_KEY)
    if (raw) return JSON.parse(raw) as PatientOfflineSnapshot
  } catch {
    // ignore
  }
  return null
}

export async function syncPatientOfflineCard(): Promise<PatientOfflineSnapshot | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return loadPatientSnapshot()
  }

  const res = await fetch('/api/patient/sync', { method: 'GET', cache: 'no-store' })
  if (!res.ok) {
    return loadPatientSnapshot()
  }
  const snapshot = (await res.json()) as PatientOfflineSnapshot
  await savePatientSnapshot(snapshot)
  return snapshot
}

