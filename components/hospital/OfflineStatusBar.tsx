'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useHospitalOfflineSync } from '@/hooks/useHospitalOfflineSync'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Wifi,
  WifiOff,
  RefreshCw,
  Database,
  Clock,
  Monitor,
  Smartphone,
  Printer,
  Settings,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'

export default function OfflineStatusBar() {
  const router = useRouter()
  const {
    isOnline,
    isSyncing,
    snapshot,
    pendingQueue,
    lastSyncedAt,
    lastSyncResult,
    platformKind,
    syncNow,
  } = useHospitalOfflineSync()

  const [cacheModalOpen, setCacheModalOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')

  const handleSync = async () => {
    const res = await syncNow()
    if (res.syncedCount > 0) {
      router.refresh()
    }
  }

  const handlePrint = () => {
    const bridge = (window as any).maternalCareDesktop
    if (bridge?.printCurrentPage) {
      bridge.printCurrentPage()
    } else {
      window.print()
    }
  }

  const handleDesktopSettings = () => {
    const bridge = (window as any).maternalCareDesktop
    if (bridge?.openServerSettings) {
      bridge.openServerSettings()
    }
  }

  const cachedPregnancies = snapshot?.pregnancies || []
  const filteredCached = cachedPregnancies.filter((p: any) => {
    if (!searchTerm.trim()) return true
    const q = searchTerm.trim().toLowerCase()
    return (
      String(p.patientName || '').toLowerCase().includes(q) ||
      String(p.patientPhone || '').toLowerCase().includes(q) ||
      String(p.ghanaCardId || '').toLowerCase().includes(q)
    )
  })

  return (
    <>
      <div
        className={`mb-5 rounded-2xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold transition-colors ${
          isOnline
            ? 'bg-white border-slate-200 text-slate-700'
            : 'bg-amber-50 border-amber-300 text-amber-900'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          {isOnline ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-bold">
              <Wifi className="w-4 h-4" />
              Online
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-amber-800 font-bold">
              <WifiOff className="w-4 h-4" />
              Offline Mode (Changes saved locally)
            </span>
          )}

          {platformKind === 'desktop' && (
            <Badge variant="outline" className="border-slate-300 text-slate-700 gap-1">
              <Monitor className="w-3 h-3" />
              Windows Desktop
            </Badge>
          )}
          {platformKind === 'android' && (
            <Badge variant="outline" className="border-slate-300 text-slate-700 gap-1">
              <Smartphone className="w-3 h-3" />
              Android App
            </Badge>
          )}

          {lastSyncedAt && (
            <span className="text-slate-500 inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              Cached {cachedPregnancies.length} records · {new Date(lastSyncedAt).toLocaleTimeString()}
            </span>
          )}

          {pendingQueue.length > 0 && (
            <Badge className="bg-amber-600 hover:bg-amber-700 text-white">
              {pendingQueue.length} Pending Sync
            </Badge>
          )}

          {lastSyncResult && (
            <span className="text-emerald-700 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {lastSyncResult}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCacheModalOpen(true)}
            className="h-8 rounded-xl text-xs font-bold border-slate-200"
          >
            <Database className="w-3.5 h-3.5 mr-1.5" />
            Saved Records ({cachedPregnancies.length})
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!isOnline || isSyncing}
            onClick={handleSync}
            className="h-8 rounded-xl text-xs font-bold border-slate-200"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing…' : 'Sync Now'}
          </Button>

          {platformKind === 'desktop' && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="h-8 rounded-xl text-xs font-bold border-slate-200"
              >
                <Printer className="w-3.5 h-3.5 mr-1.5" />
                Print
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleDesktopSettings}
                className="h-8 rounded-xl text-xs font-bold text-slate-600"
                title="Hospital Server URL & Desktop Settings"
              >
                <Settings className="w-3.5 h-3.5" />
              </Button>
            </>
          )}
        </div>
      </div>

      <Dialog open={cacheModalOpen} onOpenChange={setCacheModalOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Database className="w-5 h-5 text-[#D48BA1]" />
              Saved Facility Records &amp; Sync Queue
            </DialogTitle>
            <DialogDescription>
              Active pregnancies and unsent clinical updates saved on this computer for uninterrupted care when offline.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            {pendingQueue.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-amber-900">
                    Pending Outbox ({pendingQueue.length})
                  </h4>
                  <Button
                    type="button"
                    size="sm"
                    disabled={!isOnline || isSyncing}
                    onClick={handleSync}
                    className="h-7 text-xs bg-amber-700 hover:bg-amber-800 text-white"
                  >
                    Flush Outbox
                  </Button>
                </div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {pendingQueue.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white rounded-lg border border-amber-200 px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {item.label}
                          {item.patientName ? ` — ${item.patientName}` : ''}
                        </p>
                        <p className="text-slate-500">
                          Queued {new Date(item.queuedAt).toLocaleString()}
                        </p>
                        {item.lastError && (
                          <p className="text-rose-600 inline-flex items-center gap-1 mt-0.5">
                            <AlertCircle className="w-3 h-3" />
                            {item.lastError}
                          </p>
                        )}
                      </div>
                      <Badge variant="outline" className="text-amber-700 border-amber-300">
                        Queued
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-600">
                  Cached Facility Patients ({filteredCached.length})
                </h4>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter cached patients..."
                  className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs w-56 outline-none focus:ring-2 focus:ring-[#D48BA1]"
                />
              </div>

              {filteredCached.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center border border-dashed rounded-xl">
                  No cached patient records yet. Click &ldquo;Sync Now&rdquo; while online to store facility charts locally.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto">
                  {filteredCached.map((p: any) => {
                    const latestVital = (snapshot?.vitals || []).find(
                      (v: any) => v.pregnancyId === p.id
                    )
                    return (
                      <div
                        key={p.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 truncate">
                            {p.patientName}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            GA {p.gestationalAge ?? '—'}w
                          </Badge>
                        </div>
                        <p className="text-slate-500">
                          {p.patientPhone || 'No phone'}
                          {p.ghanaCardId ? ` · ${p.ghanaCardId}` : ''}
                        </p>
                        <p className="text-slate-600">
                          EDD: {p.edd ? new Date(p.edd).toLocaleDateString() : 'N/A'} · Blood:{' '}
                          {p.bloodType || 'Unknown'}
                        </p>
                        {latestVital && (
                          <p className="text-slate-500">
                            Last Vitals: BP {latestVital.bloodPressureSystolic ?? '—'}/
                            {latestVital.bloodPressureDiastolic ?? '—'} · Wt{' '}
                            {latestVital.weight ?? '—'} kg
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

