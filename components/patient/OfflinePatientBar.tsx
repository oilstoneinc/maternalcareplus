'use client'

import { useEffect, useState, useCallback } from 'react'
import {
  PatientOfflineSnapshot,
  loadPatientSnapshot,
  syncPatientOfflineCard,
} from '@/lib/offline-patient-store'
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
  Smartphone,
  ShieldCheck,
  Phone,
  Calendar,
  Activity,
  FlaskConical,
  Building2,
} from 'lucide-react'

export default function OfflinePatientBar() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )
  const [isSyncing, setIsSyncing] = useState(false)
  const [snapshot, setSnapshot] = useState<PatientOfflineSnapshot | null>(null)
  const [isAndroidApp, setIsAndroidApp] = useState(false)
  const [cardOpen, setCardOpen] = useState(false)

  const syncCard = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false)
      setSnapshot(await loadPatientSnapshot())
      return
    }
    setIsSyncing(true)
    try {
      const next = await syncPatientOfflineCard()
      if (next) setSnapshot(next)
    } finally {
      setIsSyncing(false)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    setIsAndroidApp(Boolean((window as any).Capacitor?.isNativePlatform?.()))
    setIsOnline(navigator.onLine)

    void loadPatientSnapshot().then((cached) => {
      if (cached) setSnapshot(cached)
    })

    if (navigator.onLine) {
      void syncCard()
    }

    const onOnline = () => {
      setIsOnline(true)
      void syncCard()
    }
    const onOffline = () => setIsOnline(false)

    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [syncCard])

  const preg = snapshot?.pregnancy
  const nextAppt = (snapshot?.appointments || []).find(
    (a: any) => a.status === 'scheduled' && new Date(a.scheduledDate) >= new Date()
  )
  const latestVital = (snapshot?.vitals || [])[0]

  return (
    <>
      <div
        className={`rounded-2xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold ${
          isOnline
            ? 'bg-white border-pink-100 text-slate-700'
            : 'bg-amber-50 border-amber-300 text-amber-900'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          {isOnline ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-bold">
              <Wifi className="w-4 h-4" />
              Online
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-amber-800 font-bold">
              <WifiOff className="w-4 h-4" />
              Offline — Viewing Saved Health Card
            </span>
          )}

          {isAndroidApp && (
            <Badge variant="outline" className="border-pink-200 text-[#b25f78] gap-1">
              <Smartphone className="w-3 h-3" />
              MaternalCare+ Mobile
            </Badge>
          )}

          {snapshot?.syncedAt && (
            <span className="text-slate-500">
              Saved {new Date(snapshot.syncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCardOpen(true)}
            className="h-8 rounded-full text-xs font-bold border-pink-200 text-slate-700"
          >
            <ShieldCheck className="w-3.5 h-3.5 mr-1.5 text-[#D48BA1]" />
            Offline Health Card
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!isOnline || isSyncing}
            onClick={syncCard}
            className="h-8 rounded-full text-xs font-bold border-slate-200"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing…' : 'Sync'}
          </Button>
        </div>
      </div>

      <Dialog open={cardOpen} onOpenChange={setCardOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#D48BA1]" />
              Offline Maternal Health Card
            </DialogTitle>
            <DialogDescription>
              Saved locally on this device so you can access essential care details even without internet.
            </DialogDescription>
          </DialogHeader>

          {!preg ? (
            <p className="text-sm text-slate-500 py-6 text-center border border-dashed rounded-xl">
              No saved pregnancy card found on this device yet. Tap Sync while connected to cache your records.
            </p>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="rounded-2xl bg-gradient-to-br from-[#D48BA1] to-[#c47a90] text-white p-4 space-y-1">
                <p className="text-xs uppercase tracking-wider font-bold opacity-90">
                  {snapshot?.motherName || snapshot?.userName}
                </p>
                <p className="text-xl font-black">
                  Week {preg.gestationalAge ?? '—'} · Blood {preg.bloodType || 'Unknown'}
                  {preg.rhesusFactor ? ` (${preg.rhesusFactor})` : ''}
                </p>
                <p className="text-xs opacity-95">
                  Expected Delivery: {preg.edd ? new Date(preg.edd).toLocaleDateString() : 'N/A'}
                </p>
              </div>

              {snapshot?.hospital && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-1">
                  <p className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-[#D48BA1]" />
                    {snapshot.hospital.name}
                  </p>
                  <p className="text-xs text-slate-600">
                    {snapshot.hospital.address}, {snapshot.hospital.city}, {snapshot.hospital.region}
                  </p>
                  {snapshot.hospital.phone && (
                    <a
                      href={`tel:${snapshot.hospital.phone}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 mt-1"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Call Clinic: {snapshot.hospital.phone}
                    </a>
                  )}
                </div>
              )}

              {nextAppt && (
                <div className="rounded-xl border border-slate-200 p-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#D48BA1]" />
                    <div>
                      <p className="font-bold text-slate-900 text-xs">Next Scheduled Visit</p>
                      <p className="text-xs text-slate-600">
                        {new Date(nextAppt.scheduledDate).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {latestVital && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-1">
                  <p className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-[#D48BA1]" />
                    Latest Recorded Vitals ({new Date(latestVital.recordedDate).toLocaleDateString()})
                  </p>
                  <p className="text-xs text-slate-600">
                    BP: {latestVital.bloodPressureSystolic ?? '—'}/
                    {latestVital.bloodPressureDiastolic ?? '—'} · Weight: {latestVital.weight ?? '—'} kg
                    {latestVital.heartRate ? ` · HR: ${latestVital.heartRate} bpm` : ''}
                  </p>
                </div>
              )}

              {(preg.allergies.length > 0 || preg.medications.length > 0) && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5 text-xs">
                  {preg.allergies.length > 0 && (
                    <p>
                      <span className="font-bold text-rose-700">Allergies:</span>{' '}
                      {preg.allergies.join(', ')}
                    </p>
                  )}
                  {preg.medications.length > 0 && (
                    <p>
                      <span className="font-bold text-slate-800">Medications:</span>{' '}
                      {preg.medications.join(', ')}
                    </p>
                  )}
                </div>
              )}

              {(snapshot?.labs || []).length > 0 && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                  <p className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <FlaskConical className="w-4 h-4 text-[#D48BA1]" />
                    Recent Lab Results ({snapshot!.labs.length})
                  </p>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {snapshot!.labs.slice(0, 5).map((lab: any) => (
                      <div key={lab.id} className="flex justify-between text-xs text-slate-600">
                        <span className="font-medium text-slate-800">{lab.testName}</span>
                        <span>{lab.resultValue || lab.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

