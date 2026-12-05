'use client'

import { useState, useEffect } from 'react'
import { SignOutButton, useUser } from '@clerk/nextjs'
import { HeartPulse, RefreshCcw, Home, LogOut, Loader2, CheckCircle2, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { syncClerkAccount } from '@/app/actions'

export default function UnauthorizedPage() {
  const { user, isLoaded } = useUser()
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncStatus, setSyncStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState('')
  const [loopDetected, setLoopDetected] = useState(false)
  const [detectedRole, setDetectedRole] = useState('')

  useEffect(() => {
    if (isLoaded && user) {
      if (user.publicMetadata?.role) {
        setDetectedRole(user.publicMetadata.role as string)
      }

      if (syncStatus === 'idle') {
        const syncCount = parseInt(sessionStorage.getItem('mc_sync_attempts') || '0', 10)
        if (syncCount > 3) {
          setLoopDetected(true)
          return
        }
        handleManualSync(true)
      }
    }
  }, [isLoaded, user])

  const handleManualSync = async (silent = false) => {
    if (!silent) setIsSyncing(true)
    setSyncStatus('idle')
    setErrorMessage('')

    if (silent) {
      const syncCount = parseInt(sessionStorage.getItem('mc_sync_attempts') || '0', 10)
      sessionStorage.setItem('mc_sync_attempts', String(syncCount + 1))
    }

    try {
      const result = await syncClerkAccount()
      if (result.success) {
        sessionStorage.setItem('mc_sync_attempts', '0')
        if (result.role) setDetectedRole(result.role)
        if (user) {
          await user.reload().catch(() => undefined)
        }
        setSyncStatus('success')
        setTimeout(() => {
          window.location.href = result.targetPath || '/dashboard'
        }, silent ? 0 : 1000)
      } else if (!silent) {
        setSyncStatus('error')
        setErrorMessage(result.error || 'We could not connect your account yet. Please contact your hospital administrator.')
      }
    } catch {
      if (!silent) {
        setSyncStatus('error')
        setErrorMessage('We ran into a temporary connection issue. Please try again in a moment.')
      }
    } finally {
      if (!silent) setIsSyncing(false)
    }
  }

  const formatRole = (roleStr: string) => {
    if (!roleStr) return 'Checking profile...'
    if (roleStr === 'pregnant_woman') return 'Expectant Mother'
    if (roleStr === 'father') return 'Partner'
    if (roleStr === 'hospital_staff') return 'Hospital Team'
    if (roleStr === 'midwife') return 'Midwife'
    if (roleStr === 'admin') return 'Platform Administrator'
    return roleStr
      .replace('_', ' ')
      .split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ')
  }

  return (
    <div className="min-h-screen bg-[#F6F4F3] flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-[2rem] shadow-2xl shadow-slate-200/50 p-8 md:p-10 text-center border border-pink-100/60 flex flex-col items-center gap-7">
        <div className="relative">
          <div className="absolute inset-0 bg-pink-100 rounded-2xl blur-xl opacity-60 animate-pulse" />
          <div className="relative bg-pink-50 p-4 rounded-2xl border border-pink-100">
            <HeartPulse className="h-10 w-10 text-[#D48BA1]" />
          </div>
        </div>

        <div className="space-y-2.5">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight leading-tight">
            {loopDetected ? 'Almost Ready' : 'Connecting Your Account'}
          </h1>
          <p className="text-slate-500 text-sm font-medium leading-relaxed">
            {loopDetected
              ? 'Your sign-in is verified, and your profile just needs one quick refresh to open your care portal.'
              : 'We are matching your sign-in to your MaternalCare+ profile. If your hospital registered you recently, tap below to finish linking.'}
          </p>
        </div>

        <div className="w-full bg-slate-50 rounded-2xl p-4 flex flex-col gap-2 border border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Account Status</span>
            {syncStatus === 'success' ? (
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" /> Connected
              </span>
            ) : (
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-600">
                Ready to Connect
              </span>
            )}
          </div>
          <p className="text-sm font-bold text-slate-700 text-left flex items-center gap-2">
            Profile:{' '}
            <span className={syncStatus === 'success' ? 'text-emerald-600 font-black' : 'text-[#b86780] font-black'}>
              {formatRole(detectedRole)}
            </span>
          </p>
        </div>

        <div className="w-full flex flex-col gap-3">
          <button
            onClick={() => handleManualSync(false)}
            disabled={isSyncing || syncStatus === 'success'}
            className="group relative w-full px-6 py-4 bg-[#D48BA1] hover:bg-[#c47a90] disabled:bg-slate-200 text-white rounded-2xl font-bold transition-all shadow-lg shadow-pink-200/50 disabled:shadow-none flex items-center justify-center gap-2"
          >
            {isSyncing ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : syncStatus === 'success' ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : loopDetected ? (
              <Sparkles className="h-5 w-5" />
            ) : (
              <RefreshCcw className="h-5 w-5 group-hover:rotate-180 transition-transform duration-500" />
            )}
            <span>
              {isSyncing
                ? 'Connecting Profile...'
                : syncStatus === 'success'
                  ? 'Connected! Opening Portal...'
                  : 'Connect My Account'}
            </span>
          </button>

          {syncStatus === 'error' && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 font-medium">
              {errorMessage}
            </div>
          )}

          <Link
            href="/"
            className="w-full px-6 py-3.5 bg-slate-100 hover:bg-slate-200/70 text-slate-700 rounded-2xl font-bold transition-all flex items-center justify-center gap-2"
          >
            <Home className="h-4 w-4" />
            <span>Back to Home</span>
          </Link>

          <SignOutButton>
            <button className="w-full px-6 py-3.5 bg-white hover:bg-slate-50 text-slate-500 rounded-2xl font-bold transition-all flex items-center justify-center gap-2 border border-slate-200">
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </SignOutButton>
        </div>
      </div>

      <p className="mt-8 text-slate-400 text-[10px] font-black uppercase tracking-[0.2em]">
        © 2026 MaternalCare Plus · Care Portal
      </p>
    </div>
  )
}
