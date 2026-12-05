'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  HospitalOfflineSnapshot,
  OfflineMutationItem,
  OfflineMutationType,
  enqueueOfflineMutation,
  getOfflineQueue,
  loadHospitalSnapshot,
  syncHospitalOfflineData,
} from '@/lib/offline-hospital-store'

export function useHospitalOfflineSync(options?: { autoSync?: boolean }) {
  const autoSync = options?.autoSync ?? true
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )
  const [isSyncing, setIsSyncing] = useState(false)
  const [snapshot, setSnapshot] = useState<HospitalOfflineSnapshot | null>(null)
  const [pendingQueue, setPendingQueue] = useState<OfflineMutationItem[]>([])
  const [lastSyncResult, setLastSyncResult] = useState<string | null>(null)
  const [platformKind, setPlatformKind] = useState<'web' | 'desktop' | 'android'>('web')

  const refreshLocalState = useCallback(async () => {
    const [snap, queue] = await Promise.all([
      loadHospitalSnapshot(),
      getOfflineQueue(),
    ])
    setSnapshot(snap)
    setPendingQueue(queue)
  }, [])

  const syncNow = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false)
      await refreshLocalState()
      return { syncedCount: 0, failedCount: 0 }
    }

    setIsSyncing(true)
    try {
      const result = await syncHospitalOfflineData()
      if (result.snapshot) setSnapshot(result.snapshot)
      const remaining = await getOfflineQueue()
      setPendingQueue(remaining)
      if (result.syncedCount > 0) {
        setLastSyncResult(
          `Synced ${result.syncedCount} offline record${result.syncedCount === 1 ? '' : 's'}`
        )
      }
      return {
        syncedCount: result.syncedCount,
        failedCount: result.failedCount,
      }
    } catch (err) {
      console.warn('[useHospitalOfflineSync] syncNow warning:', err)
      await refreshLocalState()
      return { syncedCount: 0, failedCount: 0 }
    } finally {
      setIsSyncing(false)
    }
  }, [refreshLocalState])

  const queueMutation = useCallback(
    async (params: {
      type: OfflineMutationType
      label: string
      patientName?: string
      payload: Record<string, any>
    }) => {
      const item = await enqueueOfflineMutation(params)
      await refreshLocalState()
      return item
    },
    [refreshLocalState]
  )

  useEffect(() => {
    if (typeof window === 'undefined') return

    const w = window as any
    if (w.maternalCareDesktop?.isDesktop) {
      setPlatformKind('desktop')
    } else if (w.Capacitor?.isNativePlatform?.()) {
      setPlatformKind('android')
    } else {
      setPlatformKind('web')
    }

    setIsOnline(navigator.onLine)
    void refreshLocalState()

    if (autoSync && navigator.onLine) {
      void syncNow()
    }

    const handleOnline = () => {
      setIsOnline(true)
      if (autoSync) {
        void syncNow()
      }
    }
    const handleOffline = () => {
      setIsOnline(false)
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    const interval = setInterval(() => {
      if (navigator.onLine && autoSync) {
        void syncNow()
      }
    }, 5 * 60 * 1000)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      clearInterval(interval)
    }
  }, [autoSync, refreshLocalState, syncNow])

  return {
    isOnline,
    isSyncing,
    snapshot,
    pendingQueue,
    lastSyncedAt: snapshot?.syncedAt ?? null,
    lastSyncResult,
    platformKind,
    syncNow,
    queueMutation,
    refreshLocalState,
  }
}

