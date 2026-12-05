export type OfflineMutationType =
  | 'record_vitals'
  | 'record_anc_visit'
  | 'record_lab_scan'
  | 'schedule_visit'
  | 'update_standing_advice'
  | 'update_medical_info'

export interface OfflineMutationItem {
  id: string
  type: OfflineMutationType
  label: string
  patientName?: string
  payload: Record<string, any>
  queuedAt: string
  lastError?: string
}

export interface HospitalOfflineSnapshot {
  syncedAt: string
  hospital: any
  dbUser: any
  patients: any[]
  pregnancies: any[]
  appointments: any[]
  vitals: any[]
  labs: any[]
  careStaff: any[]
}

interface DesktopBridge {
  isDesktop?: boolean
  platform?: string
  appVersion?: string
  saveOfflineSnapshot?: (json: string) => Promise<void>
  loadOfflineSnapshot?: () => Promise<string | null>
  saveOfflineQueue?: (json: string) => Promise<void>
  loadOfflineQueue?: () => Promise<string | null>
  printCurrentPage?: () => Promise<void>
  openServerSettings?: () => Promise<void>
}

function getDesktopBridge(): DesktopBridge | null {
  if (typeof window === 'undefined') return null
  return (window as any).maternalCareDesktop ?? null
}

const DB_NAME = 'maternalcare_hospital_offline_v1'
const DB_VERSION = 1
const SNAPSHOT_STORE = 'snapshot'
const OUTBOX_STORE = 'outbox'
const SNAPSHOT_KEY = 'active_hospital_snapshot'
const LS_SNAPSHOT_KEY = 'mc_hospital_offline_snapshot_v1'
const LS_OUTBOX_KEY = 'mc_hospital_offline_outbox_v1'

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null)
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
          db.createObjectStore(SNAPSHOT_STORE)
        }
        if (!db.objectStoreNames.contains(OUTBOX_STORE)) {
          db.createObjectStore(OUTBOX_STORE, { keyPath: 'id' })
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function saveHospitalSnapshot(
  snapshot: HospitalOfflineSnapshot
): Promise<void> {
  if (typeof window === 'undefined') return
  const serialized = JSON.stringify(snapshot)

  const db = await openOfflineDb()
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(SNAPSHOT_STORE, 'readwrite')
        tx.objectStore(SNAPSHOT_STORE).put(snapshot, SNAPSHOT_KEY)
        tx.oncomplete = () => resolve()
        tx.onerror = () => resolve()
      } catch {
        resolve()
      }
    })
  }

  try {
    window.localStorage.setItem(LS_SNAPSHOT_KEY, serialized)
  } catch {
    // Ignore storage quota errors in localStorage mirror
  }

  const bridge = getDesktopBridge()
  if (bridge?.saveOfflineSnapshot) {
    await bridge.saveOfflineSnapshot(serialized).catch(() => undefined)
  }
}

export async function loadHospitalSnapshot(): Promise<HospitalOfflineSnapshot | null> {
  if (typeof window === 'undefined') return null

  const db = await openOfflineDb()
  if (db) {
    const fromIdb = await new Promise<HospitalOfflineSnapshot | null>((resolve) => {
      try {
        const tx = db.transaction(SNAPSHOT_STORE, 'readonly')
        const req = tx.objectStore(SNAPSHOT_STORE).get(SNAPSHOT_KEY)
        req.onsuccess = () => resolve((req.result as HospitalOfflineSnapshot) ?? null)
        req.onerror = () => resolve(null)
      } catch {
        resolve(null)
      }
    })
    if (fromIdb) return fromIdb
  }

  try {
    const raw = window.localStorage.getItem(LS_SNAPSHOT_KEY)
    if (raw) return JSON.parse(raw) as HospitalOfflineSnapshot
  } catch {
    // ignore
  }

  const bridge = getDesktopBridge()
  if (bridge?.loadOfflineSnapshot) {
    try {
      const rawDisk = await bridge.loadOfflineSnapshot()
      if (rawDisk) return JSON.parse(rawDisk) as HospitalOfflineSnapshot
    } catch {
      // ignore
    }
  }

  return null
}

async function persistQueueMirror(queue: OfflineMutationItem[]): Promise<void> {
  const serialized = JSON.stringify(queue)
  try {
    window.localStorage.setItem(LS_OUTBOX_KEY, serialized)
  } catch {
    // ignore
  }
  const bridge = getDesktopBridge()
  if (bridge?.saveOfflineQueue) {
    await bridge.saveOfflineQueue(serialized).catch(() => undefined)
  }
}

export async function getOfflineQueue(): Promise<OfflineMutationItem[]> {
  if (typeof window === 'undefined') return []

  const db = await openOfflineDb()
  if (db) {
    const items = await new Promise<OfflineMutationItem[] | null>((resolve) => {
      try {
        const tx = db.transaction(OUTBOX_STORE, 'readonly')
        const req = tx.objectStore(OUTBOX_STORE).getAll()
        req.onsuccess = () => resolve((req.result as OfflineMutationItem[]) ?? [])
        req.onerror = () => resolve(null)
      } catch {
        resolve(null)
      }
    })
    if (items) {
      return items.sort((a, b) => a.queuedAt.localeCompare(b.queuedAt))
    }
  }

  try {
    const raw = window.localStorage.getItem(LS_OUTBOX_KEY)
    if (raw) return JSON.parse(raw) as OfflineMutationItem[]
  } catch {
    // ignore
  }

  const bridge = getDesktopBridge()
  if (bridge?.loadOfflineQueue) {
    try {
      const rawDisk = await bridge.loadOfflineQueue()
      if (rawDisk) return JSON.parse(rawDisk) as OfflineMutationItem[]
    } catch {
      // ignore
    }
  }

  return []
}

export async function enqueueOfflineMutation(params: {
  type: OfflineMutationType
  label: string
  patientName?: string
  payload: Record<string, any>
}): Promise<OfflineMutationItem> {
  const item: OfflineMutationItem = {
    id:
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `offline-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    type: params.type,
    label: params.label,
    patientName: params.patientName,
    payload: params.payload,
    queuedAt: new Date().toISOString(),
  }

  const db = await openOfflineDb()
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(OUTBOX_STORE, 'readwrite')
        tx.objectStore(OUTBOX_STORE).put(item)
        tx.oncomplete = () => resolve()
        tx.onerror = () => resolve()
      } catch {
        resolve()
      }
    })
  }

  const current = await getOfflineQueue()
  const deduped = current.some((q) => q.id === item.id)
    ? current
    : [...current, item]
  await persistQueueMirror(deduped)

  return item
}

export async function removeOfflineMutations(ids: string[]): Promise<void> {
  if (ids.length === 0) return
  const idSet = new Set(ids)

  const db = await openOfflineDb()
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(OUTBOX_STORE, 'readwrite')
        const store = tx.objectStore(OUTBOX_STORE)
        for (const id of ids) {
          store.delete(id)
        }
        tx.oncomplete = () => resolve()
        tx.onerror = () => resolve()
      } catch {
        resolve()
      }
    })
  }

  const remaining = (await getOfflineQueue()).filter((item) => !idSet.has(item.id))
  await persistQueueMirror(remaining)
}

export async function updateOfflineMutationError(
  id: string,
  error: string
): Promise<void> {
  const queue = await getOfflineQueue()
  const target = queue.find((item) => item.id === id)
  if (!target) return
  const updated: OfflineMutationItem = { ...target, lastError: error }

  const db = await openOfflineDb()
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(OUTBOX_STORE, 'readwrite')
        tx.objectStore(OUTBOX_STORE).put(updated)
        tx.oncomplete = () => resolve()
        tx.onerror = () => resolve()
      } catch {
        resolve()
      }
    })
  }

  await persistQueueMirror(
    queue.map((q) => (q.id === id ? updated : q))
  )
}

export async function syncHospitalOfflineData(): Promise<{
  syncedCount: number
  failedCount: number
  snapshot: HospitalOfflineSnapshot | null
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      syncedCount: 0,
      failedCount: 0,
      snapshot: await loadHospitalSnapshot(),
    }
  }

  let syncedCount = 0
  let failedCount = 0

  const queue = await getOfflineQueue()
  if (queue.length > 0) {
    const res = await fetch('/api/hospital/offline-mutations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mutations: queue }),
    })

    if (!res.ok) {
      throw new Error(`Offline sync failed (${res.status})`)
    }

    const data = await res.json()
    const results: Array<{ id: string; status: 'synced' | 'error'; error?: string }> =
      Array.isArray(data?.results) ? data.results : []

    const syncedIds: string[] = []
    for (const r of results) {
      if (r.status === 'synced') {
        syncedIds.push(r.id)
        syncedCount += 1
      } else {
        failedCount += 1
        await updateOfflineMutationError(r.id, r.error || 'Sync failed')
      }
    }

    if (syncedIds.length > 0) {
      await removeOfflineMutations(syncedIds)
    }
  }

  let snapshot = await loadHospitalSnapshot()
  const snapRes = await fetch('/api/hospital/sync', {
    method: 'GET',
    cache: 'no-store',
  })

  if (snapRes.ok) {
    snapshot = (await snapRes.json()) as HospitalOfflineSnapshot
    await saveHospitalSnapshot(snapshot)
  }

  return { syncedCount, failedCount, snapshot }
}

export function isLikelyNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true
  if (!(err instanceof Error)) return false
  const msg = err.message.toLowerCase()
  return (
    msg.includes('network') ||
    msg.includes('fetch') ||
    msg.includes('failed to fetch') ||
    msg.includes('offline') ||
    msg.includes('connection') ||
    msg.includes('load failed')
  )
}

export async function submitClinicalWithOfflineFallback(params: {
  type: OfflineMutationType
  label: string
  patientName?: string
  payload: Record<string, any>
  onlineAction: () => Promise<{ success?: boolean; error?: string }>
}): Promise<{ success: boolean; queuedOffline?: boolean; error?: string }> {
  const queueOffline = async () => {
    await enqueueOfflineMutation({
      type: params.type,
      label: params.label,
      patientName: params.patientName,
      payload: params.payload,
    })
    return { success: true, queuedOffline: true }
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return queueOffline()
  }

  try {
    const res = await params.onlineAction()
    if (res?.success) {
      return { success: true, queuedOffline: false }
    }
    return { success: false, error: res?.error || 'Action failed' }
  } catch (err) {
    if (isLikelyNetworkError(err)) {
      return queueOffline()
    }
    return {
      success: false,
      error: err instanceof Error ? err.message : 'An unexpected error occurred',
    }
  }
}
