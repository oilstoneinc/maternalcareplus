'use client'

import { useState, useEffect } from 'react'
import { User } from '@clerk/nextjs/server'
import { useClerk } from '@clerk/nextjs'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import Link from 'next/link'
import { 
  Calendar, 
  Baby, 
  Heart, 
  BookOpen, 
  MessageCircle, 
  TrendingUp, 
  Phone,
  Clock,
  ChevronRight,
  Bell,
  Activity,
  FileText,
  UserPlus,
  Copy,
  Check,
  Moon,
  AlertCircle,
  Building2,
  LogOut,
  Info,
  X,
  ShieldCheck,
  PenLine,
  History
} from 'lucide-react'
import HospitalCareHistoryPanel from '@/components/dashboard/HospitalCareHistoryPanel'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import ProgressChart from '@/components/dashboard/ProgressChart'
import type { DashboardData } from '@/types'
import { generateFatherJoinCode, markNotificationsRead, onboardPartnerByMother, updateNhisDetails } from '@/app/actions'
import NearestHospitalsDialog from '@/components/dashboard/NearestHospitalsDialog'
import OfflinePatientBar from '@/components/patient/OfflinePatientBar'
import DigitalMCHBookClient from './digital-mch-book/digital-mch-book-client'
import { pusherClient, pusherEnabled } from '@/lib/pusher-client'
import { useRouter } from 'next/navigation'
import { Sparkles as SparklesIcon } from 'lucide-react'
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts'

export default function PregnantWomanClient({
  user,
  data,
  mchBook = null,
}: {
  user: any
  data: DashboardData | null
  mchBook?: any
}) {
  const [activeView, setActiveView] = useState<'overview' | 'mch-book'>('overview')
  // Calculate real gestational age from LMP
  const lmp = data?.pregnancy?.lmp ? new Date(data.pregnancy.lmp) : null
  const edd = data?.pregnancy?.edd ? new Date(data.pregnancy.edd) : null
  const now = new Date()
  
  let gestationalAge = 0
  let progress = 0
  let daysToEdd = 0

  if (lmp) {
    const diffTime = now.getTime() - lmp.getTime()
    const weeksFromLmp = Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24 * 7)))
    gestationalAge =
      data?.pregnancy?.gestationalAge != null && data.pregnancy.gestationalAge > 0
        ? data.pregnancy.gestationalAge
        : weeksFromLmp
    progress = Math.min((gestationalAge / 40) * 100, 100)
  }

  if (edd) {
    const diffDays = Math.ceil((edd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    daysToEdd = Math.max(diffDays, 0)
  }

  const babySizeByWeek = (week: number): string => {
    if (week < 4) return 'poppy seed'
    if (week < 6) return 'pea'
    if (week < 8) return 'raspberry'
    if (week < 12) return 'plum'
    if (week < 16) return 'avocado'
    if (week < 20) return 'banana'
    if (week < 24) return 'ear of corn'
    if (week < 28) return 'eggplant'
    return 'cantaloupe'
  }

  const formatVitalDate = (d: string | Date) =>
    new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

  // Vitals from clinic — chart by visit date
  const weightData = (data?.vitals || [])
    .filter((v) => v.weight != null && v.weight !== '')
    .map((v) => ({
      label: formatVitalDate(v.recordedDate),
      weight: parseFloat(String(v.weight)),
    }))
    .reverse()

  const bpData = (data?.vitals || [])
    .filter((v) => v.bloodPressureSystolic && v.bloodPressureDiastolic)
    .map((v) => ({
      label: formatVitalDate(v.recordedDate),
      systolic: v.bloodPressureSystolic,
      diastolic: v.bloodPressureDiastolic,
    }))
    .reverse()

  const heartRateData = (data?.vitals || [])
    .filter((v) => v.heartRate != null)
    .map((v) => ({
      label: formatVitalDate(v.recordedDate),
      fhr: v.heartRate,
    }))
    .reverse()

  const [shareCode, setShareCode] = useState<string | null>(
    data?.pregnancy?.fatherJoinCode || null
  )
  const [isGenerating, setIsGenerating] = useState(false)
  const [copied, setCopied] = useState(false)
  const [realtimeNotification, setRealtimeNotification] = useState<string | null>(null)
  const [notificationList, setNotificationList] = useState<any[]>(data?.notifications || [])
  const router = useRouter()
  const { signOut } = useClerk()

  // State for mother inviting partner/father directly
  const [partnerEmail, setPartnerEmail] = useState('')
  const [partnerFirstName, setPartnerFirstName] = useState('')
  const [partnerLastName, setPartnerLastName] = useState('')
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [inviteSuccess, setInviteSuccess] = useState(false)
  const [showHelpDialog, setShowHelpDialog] = useState(false)
  const [helpActiveTab, setHelpActiveTab] = useState<'app' | 'health'>('app')

  // NHIS Card States & Handlers
  const [isEditingNhis, setIsEditingNhis] = useState(false)
  const [nhisNumberInput, setNhisNumberInput] = useState(data?.user?.nhisNumber || '')
  const [nhisExpiryInput, setNhisExpiryInput] = useState(
    data?.user?.nhisExpiryDate
      ? new Date(data.user.nhisExpiryDate).toISOString().split('T')[0]
      : ''
  )
  const [nhisSaving, setNhisSaving] = useState(false)
  const [nhisError, setNhisError] = useState<string | null>(null)

  const handleSaveNhis = async (e: React.FormEvent) => {
    e.preventDefault()
    setNhisSaving(true)
    setNhisError(null)
    try {
      const result = await updateNhisDetails({
        nhisNumber: nhisNumberInput,
        nhisExpiryDate: nhisExpiryInput || undefined,
      })
      if (result.success) {
        setIsEditingNhis(false)
        router.refresh()
      } else {
        setNhisError('Failed to save NHIS details.')
      }
    } catch (err: any) {
      console.error(err)
      setNhisError('Failed to save NHIS details.')
    } finally {
      setNhisSaving(false)
    }
  }

  // Private Insurance States & Handlers
  const [isEditingInsurance, setIsEditingInsurance] = useState(false)
  const [insuranceProviderInput, setInsuranceProviderInput] = useState(data?.user?.insuranceProvider || '')
  const [insurancePolicyNumberInput, setInsurancePolicyNumberInput] = useState(data?.user?.insurancePolicyNumber || '')
  const [insuranceExpiryInput, setInsuranceExpiryInput] = useState(
    data?.user?.insuranceExpiryDate
      ? new Date(data.user.insuranceExpiryDate).toISOString().split('T')[0]
      : ''
  )
  const [insuranceSaving, setInsuranceSaving] = useState(false)
  const [insuranceError, setInsuranceError] = useState<string | null>(null)

  const handleSaveInsurance = async (e: React.FormEvent) => {
    e.preventDefault()
    setInsuranceSaving(true)
    setInsuranceError(null)
    try {
      const result = await updateNhisDetails({
        insuranceProvider: insuranceProviderInput,
        insurancePolicyNumber: insurancePolicyNumberInput,
        insuranceExpiryDate: insuranceExpiryInput || undefined,
      })
      if (result.success) {
        setIsEditingInsurance(false)
        router.refresh()
      } else {
        setInsuranceError('Failed to save private insurance details.')
      }
    } catch (err: any) {
      console.error(err)
      setInsuranceError('Failed to save private insurance details.')
    } finally {
      setInsuranceSaving(false)
    }
  }

  const hospitalPhone = data?.pregnancy?.hospital?.phone as string | undefined
  const registeredHospitalId = data?.pregnancy?.hospitalId as string | undefined

  const isNhisLinked = !!data?.user?.nhisNumber
  const nhisExpiryDate = data?.user?.nhisExpiryDate ? new Date(data.user.nhisExpiryDate) : null
  const isNhisExpired = nhisExpiryDate ? nhisExpiryDate < new Date() : false
  const isNhisExpiringSoon = nhisExpiryDate
    ? !isNhisExpired && (nhisExpiryDate.getTime() - new Date().getTime()) < (60 * 24 * 60 * 60 * 1000)
    : false

  const isInsuranceLinked = !!data?.user?.insuranceProvider
  const insuranceExpiryDate = data?.user?.insuranceExpiryDate ? new Date(data.user.insuranceExpiryDate) : null
  const isInsuranceExpired = insuranceExpiryDate ? insuranceExpiryDate < new Date() : false

  const formatTel = (phone?: string) => {
    if (!phone) return null
    const digits = phone.replace(/[^\d+]/g, '')
    return digits ? `tel:${digits}` : null
  }

  const unreadCount = notificationList.filter((n) => !n.isRead).length

  useEffect(() => {
    if (data?.notifications) {
      setNotificationList(data.notifications)
    }
  }, [data?.notifications])

  useEffect(() => {
    if (!data?.user?.id) return
    if (!pusherEnabled) {
      return
    }

    const pregnancyId = data?.pregnancy?.id
    const userChannel = `user-${data.user.id}`
    const userCh = pusherClient.subscribe(userChannel)

    const onDbNotification = (payload: {
      id?: string
      title?: string
      message?: string
      type?: string
      createdAt?: string
      isRead?: boolean
    }) => {
      const entry = {
        id: payload.id || `live-${Date.now()}`,
        title: payload.title || 'Clinic update',
        message: payload.message || 'Your records were updated.',
        type: payload.type || 'clinical_update',
        createdAt: payload.createdAt || new Date().toISOString(),
        isRead: false,
      }
      setNotificationList((prev) => [entry, ...prev.filter((n) => n.id !== entry.id)])
      setRealtimeNotification(entry.message)
      router.refresh()
      setTimeout(() => setRealtimeNotification(null), 10000)
    }

    userCh.bind('notification', onDbNotification)

    let pregnancyCh: ReturnType<typeof pusherClient.subscribe> | null = null
    const onPregnancyUpdate = (payload: { message?: string }) => {
      setRealtimeNotification(payload.message || 'Your health records were updated by your clinic.')
      router.refresh()
      setTimeout(() => setRealtimeNotification(null), 10000)
    }

    if (pregnancyId) {
      pregnancyCh = pusherClient.subscribe(`pregnancy-${pregnancyId}`)
      pregnancyCh.bind('mch-update', onPregnancyUpdate)
      pregnancyCh.bind('vitals-update', onPregnancyUpdate)
      pregnancyCh.bind('labs-update', onPregnancyUpdate)
    }

    return () => {
      userCh.unbind('notification', onDbNotification)
      pusherClient.unsubscribe(userChannel)
      if (pregnancyCh && pregnancyId) {
        pregnancyCh.unbind('mch-update', onPregnancyUpdate)
        pregnancyCh.unbind('vitals-update', onPregnancyUpdate)
        pregnancyCh.unbind('labs-update', onPregnancyUpdate)
        pusherClient.unsubscribe(`pregnancy-${pregnancyId}`)
      }
    }
  }, [data?.pregnancy?.id, data?.user?.id, router])

  const handleGenerateCode = async () => {
    if (!data?.pregnancy?.id) return
    setIsGenerating(true)
    try {
      const result = await generateFatherJoinCode(data.pregnancy.id)
      if (result.success) {
        setShareCode(result.code!)
      }
    } catch (error) {
      console.error('Error generating code:', error)
    } finally {
      setIsGenerating(false)
    }
  }

  const handleInvitePartner = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!data?.pregnancy?.id || !partnerEmail || !partnerFirstName || !partnerLastName) return
    setIsGenerating(true)
    setInviteError(null)
    setInviteSuccess(false)
    try {
      const result = await onboardPartnerByMother({
        email: partnerEmail,
        firstName: partnerFirstName,
        lastName: partnerLastName,
        pregnancyId: data.pregnancy.id,
      })
      if (result.success) {
        setInviteSuccess(true)
        if (result.code) {
          setShareCode(result.code)
        }
        router.refresh()
      } else {
        setInviteError(result.error || 'Failed to onboard partner')
      }
    } catch (err) {
      console.error('Invite partner error:', err)
      setInviteError('An unexpected error occurred.')
    } finally {
      setIsGenerating(false)
    }
  }

  const copyToClipboard = () => {
    if (shareCode) {
      navigator.clipboard.writeText(shareCode)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleOpenNotifications = async () => {
    await markNotificationsRead()
    setNotificationList((prev) => prev.map((n) => ({ ...n, isRead: true })))
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8 overflow-x-hidden">
      <div className="max-w-7xl mx-auto space-y-8 w-full min-w-0">
        <OfflinePatientBar />

        {/* Header Section */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Welcome back, {data?.user?.firstName || user?.firstName}{data?.user?.lastName ? ` ${data.user.lastName}` : ''}!
            </h1>
            <p className="text-gray-600">Here is a clear view of your antenatal journey and clinic updates.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full md:w-auto">
            <Button
              type="button"
              variant={activeView === 'mch-book' ? 'default' : 'outline'}
              onClick={() => setActiveView(activeView === 'mch-book' ? 'overview' : 'mch-book')}
              className={`rounded-full shadow-sm flex-1 sm:flex-initial ${
                activeView === 'mch-book'
                  ? 'bg-[#D48BA1] hover:bg-[#c47a90] text-white'
                  : 'bg-white border-muted'
              }`}
            >
              <BookOpen className="w-4 h-4 mr-2" />
              {activeView === 'mch-book' ? 'Back to Overview' : 'My MCH Book'}
            </Button>
            
            <Dialog onOpenChange={(open) => open && handleOpenNotifications()}>
              <DialogTrigger asChild>
                <Button variant="outline" className="rounded-full shadow-sm bg-white border-muted w-full sm:w-auto relative">
                  <Bell className="w-4 h-4 mr-2" />
                  Notifications
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D48BA1] text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md max-h-[80vh] flex flex-col">
                <DialogHeader>
                  <DialogTitle>Notifications</DialogTitle>
                  <DialogDescription>Updates from your hospital and care team</DialogDescription>
                </DialogHeader>
                <div className="space-y-3 py-2 overflow-y-auto flex-1 min-h-0">
                  {notificationList.length > 0 ? (
                    notificationList.map((n) => (
                      <div
                        key={n.id}
                        className={`flex items-start gap-3 p-3 rounded-xl border ${
                          n.isRead
                            ? 'bg-slate-50 border-slate-100'
                            : 'bg-emerald-50 border-emerald-100'
                        }`}
                      >
                        <div className={`p-2 rounded-full text-white mt-0.5 shrink-0 ${n.isRead ? 'bg-slate-400' : 'bg-emerald-500'}`}>
                          <SparklesIcon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-900">{n.title}</p>
                          <p className="text-sm text-slate-600 mt-0.5">{n.message}</p>
                          <p className="text-[10px] text-slate-400 font-bold mt-1 uppercase">
                            {n.createdAt ? new Date(n.createdAt).toLocaleString() : ''}
                          </p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-6 text-gray-500">
                      <Bell className="w-8 h-8 mx-auto mb-2 opacity-20" />
                      <p className="text-sm">No notifications yet</p>
                      <p className="text-xs mt-1">You will be alerted when your clinic updates your records.</p>
                    </div>
                  )}
                </div>
              </DialogContent>
            </Dialog>

            {data?.pregnancy?.midwifeId ? (
              <Button asChild className="btn-pink rounded-full shadow-md w-full sm:w-auto">
                <Link href={`/dashboard/chat?with=${data.pregnancy.midwifeId}`}>
                  <MessageCircle className="w-4 h-4 mr-2" />
                  Message {data?.careContact ? `${data.careContact.firstName}` : 'Care Team'}
                </Link>
              </Button>
            ) : (
              <Dialog>
                <DialogTrigger asChild>
                  <Button className="btn-pink rounded-full shadow-md w-full sm:w-auto">
                    <MessageCircle className="w-4 h-4 mr-2" />
                    Message Care Team
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-rose-600">
                      <AlertCircle className="w-5 h-5" />
                      No care contact assigned
                    </DialogTitle>
                    <DialogDescription className="pt-2">
                      Your hospital has not yet assigned a nurse or midwife for messaging. Please contact your clinic or wait until staff is assigned.
                    </DialogDescription>
                  </DialogHeader>
                </DialogContent>
              </Dialog>
            )}
            <Button
              variant="outline"
              onClick={() => signOut(() => router.push('/sign-in'))}
              className="rounded-full shadow-sm bg-white border-muted text-slate-600 hover:text-red-600 hover:border-red-200 w-full sm:w-auto"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </header>

        {realtimeNotification && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-5 shadow-sm flex items-center gap-4 animate-in fade-in slide-in-from-top-4 duration-300">
            <div className="bg-emerald-500 p-2.5 rounded-2xl text-white">
              <SparklesIcon className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h4 className="font-black text-slate-800 text-sm tracking-tight">Record Update Alert</h4>
              <p className="text-slate-600 text-xs font-semibold mt-0.5">{realtimeNotification}</p>
            </div>
            <Button variant="outline" size="sm" className="rounded-full bg-white text-xs border-emerald-200 hover:bg-emerald-100/50" onClick={() => window.location.reload()}>
              View Changes
            </Button>
          </div>
        )}

        {/* Modern View Switcher: Care Overview vs Embedded Digital MCH Book */}
        <div className="bg-white/90 backdrop-blur-md p-1.5 rounded-2xl border border-pink-100 shadow-sm inline-flex w-full sm:w-auto gap-1.5">
          <button
            type="button"
            onClick={() => setActiveView('overview')}
            className={`flex-1 sm:flex-initial px-5 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
              activeView === 'overview'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Heart className="w-4 h-4" />
            Care Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveView('mch-book')}
            className={`flex-1 sm:flex-initial px-5 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
              activeView === 'mch-book'
                ? 'bg-[#D48BA1] text-white shadow-sm'
                : 'text-slate-600 hover:bg-pink-50/70'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            My Digital MCH Book
          </button>
        </div>

        {activeView === 'mch-book' ? (
          mchBook ? (
            <DigitalMCHBookClient
              data={mchBook}
              embedded
              titleBadge="My Digital MCH Record Book"
            />
          ) : (
            <Card className="border-none shadow-lg bg-white rounded-3xl">
              <CardContent className="p-8 text-center space-y-3">
                <BookOpen className="w-10 h-10 text-[#D48BA1] mx-auto" />
                <h3 className="text-xl font-black text-slate-900">Your Digital MCH Book is getting ready</h3>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Once your clinic records your pregnancy details, all 14 chapters of your Maternal &amp; Child Health record book will appear right here.
                </p>
              </CardContent>
            </Card>
          )
        ) : (
        <>
        {/* Hero Progress Section */}
        {data?.pregnancy ? (
          <Card className="border-none shadow-xl bg-white/80 backdrop-blur-md overflow-hidden ring-1 ring-black/5">
            <div className="absolute top-0 right-0 p-8 opacity-10">
              <Baby className="w-48 h-48 text-secondary" />
            </div>
            <CardContent className="p-8">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                <div className="flex flex-col justify-center">
                  <span className="text-sm font-medium text-secondary mb-1 uppercase tracking-wider">Current Progress</span>
                  <div className="flex items-baseline gap-2">
                    <h2 className="text-5xl font-bold text-gray-900">Week {gestationalAge}</h2>
                    <span className="text-muted-foreground font-medium">/ 40</span>
                  </div>
                  <Progress value={progress} className="h-3 mt-4 bg-pink-50" />
                  <p className="text-sm text-gray-500 mt-2">Approximately {Math.floor(gestationalAge / 4)} months along</p>
                </div>

                <div className="flex flex-col justify-center border-l-0 md:border-l border-muted pl-0 md:pl-8 mt-6 md:mt-0">
                  <span className="text-sm font-medium text-primary mb-1 uppercase tracking-wider">Countdown to EDD</span>
                  <div className="flex items-baseline gap-2">
                    <h2 className="text-4xl font-bold text-gray-900">{daysToEdd > 0 ? daysToEdd : 0}</h2>
                    <span className="text-gray-500 font-medium">Days left</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">Estimated Date: {edd ? edd.toLocaleDateString() : 'Pending calculation'}</p>
                </div>

                <div className="flex flex-col justify-center border-l-0 lg:border-l border-muted pl-0 lg:pl-8 lg:col-span-2 mt-6 lg:mt-0">
                  <div className="bg-primary/5 rounded-2xl p-6 flex items-center gap-4 ring-1 ring-primary/10">
                    <div className="bg-primary p-3 rounded-xl shadow-lg shadow-primary/20">
                      <Heart className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h4 className="font-bold text-primary">Your Baby's Growth</h4>
                      <p className="text-sm text-primary/80">
                        At week {gestationalAge}, your baby is about the size of a {babySizeByWeek(gestationalAge)}!
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : data?.pastPregnancies && data.pastPregnancies.length > 0 ? (
          <Card className="border-none shadow-xl bg-gradient-to-br from-indigo-50/20 via-white to-white overflow-hidden ring-1 ring-black/5">
            <CardContent className="p-8">
              <div className="max-w-2xl">
                <span className="text-sm font-bold text-[#D48BA1] mb-1 uppercase tracking-wider block">MCH Journey Completed</span>
                <h2 className="text-3xl font-black text-gray-900 tracking-tight mb-3">Congratulations on your baby&apos;s delivery!</h2>
                <p className="text-slate-600 text-sm leading-relaxed mb-6">
                  Your delivery record and child details are registered. All antenatal visits, checkups, vitals, postnatal care, and child immunization progress remain safely stored in your Digital MCH Books.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button asChild className="bg-slate-900 hover:bg-slate-800 text-white rounded-xl">
                    <Link href={`/dashboard/pregnant-woman/digital-mch-book?pregnancyId=${data.pastPregnancies[0].id}`}>
                      <BookOpen className="w-4 h-4 mr-2" />
                      Open Latest MCH Book
                    </Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-none shadow-xl bg-gradient-to-br from-pink-50/40 via-white to-white overflow-hidden ring-1 ring-black/5">
            <CardContent className="p-8">
              <div className="max-w-2xl">
                <span className="text-sm font-bold text-[#D48BA1] mb-1 uppercase tracking-wider block">Getting Started</span>
                <h2 className="text-3xl font-black text-gray-900 tracking-tight mb-3">Your pregnancy timeline is being prepared</h2>
                <p className="text-slate-600 text-sm leading-relaxed">
                  Your account is connected. Once your clinic records your pregnancy dates (LMP and expected delivery date), your weekly progress tracker, appointments, and Digital MCH Book will appear right here.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Main Content Area */}
          <div className="lg:col-span-2 space-y-8 min-w-0">
            
            {/* Health Metrics & Charts */}
            <Card className="border-none shadow-lg overflow-hidden min-w-0">
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between pb-2">
                <div className="min-w-0">
                  <CardTitle className="text-xl">Health Tracking</CardTitle>
                  <CardDescription className="text-sm">
                    Vitals recorded by your clinic at each visit
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveView('mch-book')}
                  className="shrink-0 w-full sm:w-auto rounded-xl border-slate-200"
                >
                  <BookOpen className="w-4 h-4 mr-1.5" />
                  Open MCH Book
                </Button>
              </CardHeader>
              <CardContent className="min-w-0 pt-0">
                <Tabs defaultValue="weight" className="w-full min-w-0">
                  <TabsList className="mb-4 w-full h-auto p-1 grid grid-cols-3 gap-1 bg-slate-100/80">
                    <TabsTrigger
                      value="weight"
                      className="text-[11px] sm:text-xs px-1 sm:px-2 py-2 leading-tight whitespace-normal text-center data-[state=active]:shadow-sm"
                    >
                      Weight
                    </TabsTrigger>
                    <TabsTrigger
                      value="bp"
                      className="text-[11px] sm:text-xs px-1 sm:px-2 py-2 leading-tight whitespace-normal text-center data-[state=active]:shadow-sm"
                    >
                      Blood pressure
                    </TabsTrigger>
                    <TabsTrigger
                      value="heart"
                      className="text-[11px] sm:text-xs px-1 sm:px-2 py-2 leading-tight whitespace-normal text-center data-[state=active]:shadow-sm"
                    >
                      Fetal heart rate
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="weight" className="mt-0 min-w-0 focus-visible:outline-none">
                    <ProgressChart
                      embedded
                      title="Weight tracking"
                      description="Recorded at clinic visits (kg)"
                      data={weightData}
                      dataKey="weight"
                      xAxisKey="label"
                      xAxisLabel="Visit date"
                      unit=" kg"
                      color="hsl(330, 81%, 60%)"
                    />
                  </TabsContent>

                  <TabsContent value="bp" className="mt-0 min-w-0 focus-visible:outline-none">
                    {bpData.length > 0 ? (
                      <div className="min-w-0 w-full h-[220px] sm:h-[250px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={bpData} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                            <XAxis
                              dataKey="label"
                              tick={{ fontSize: 10 }}
                              interval="preserveStartEnd"
                              tickMargin={8}
                            />
                            <YAxis width={36} tick={{ fontSize: 10 }} />
                            <Tooltip />
                            <Line type="monotone" dataKey="systolic" stroke="#ef4444" name="Systolic" strokeWidth={2} dot={{ r: 3 }} />
                            <Line type="monotone" dataKey="diastolic" stroke="#3b82f6" name="Diastolic" strokeWidth={2} dot={{ r: 3 }} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <div className="h-[220px] flex items-center justify-center text-gray-500 bg-slate-50 rounded-xl border border-slate-100 px-4">
                        <div className="text-center">
                          <Activity className="w-10 h-10 mx-auto mb-2 opacity-30" />
                          <p className="text-sm">Blood pressure will appear after your clinic records a visit.</p>
                        </div>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="heart" className="mt-0 min-w-0 focus-visible:outline-none">
                    {heartRateData.length > 0 ? (
                      <div className="min-w-0 w-full h-[220px] sm:h-[250px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={heartRateData} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                            <XAxis
                              dataKey="label"
                              tick={{ fontSize: 10 }}
                              interval="preserveStartEnd"
                              tickMargin={8}
                            />
                            <YAxis width={36} domain={['auto', 'auto']} tick={{ fontSize: 10 }} />
                            <Tooltip />
                            <Line
                              type="monotone"
                              dataKey="fhr"
                              stroke="#ec4899"
                              name="bpm"
                              strokeWidth={2}
                              dot={{ r: 4 }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <div className="h-[220px] flex items-center justify-center text-gray-500 bg-slate-50 rounded-xl border border-slate-100 px-4">
                        <div className="text-center">
                          <TrendingUp className="w-10 h-10 mx-auto mb-2 opacity-30" />
                          <p className="text-sm">Fetal heart rate will appear when recorded at a visit.</p>
                        </div>
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            {/* Pregnancy History Journeys */}
            {data?.pastPregnancies && data.pastPregnancies.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 px-1">
                  <History className="w-5 h-5 text-[#D48BA1]" />
                  <h3 className="text-xl font-bold text-foreground">Your Pregnancy Journeys (History)</h3>
                </div>
                <div className="grid grid-cols-1 gap-4">
                  {data.pastPregnancies.map((p: any) => (
                    <Card key={p.id} className="border-none shadow-sm hover:shadow-md transition-shadow">
                      <CardContent className="p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-800 text-sm">Pregnancy Journey (Gravidity: {p.gravidity})</span>
                            <Badge className="bg-slate-100 text-slate-700 text-[10px] uppercase font-bold">
                              {p.status}
                            </Badge>
                          </div>
                          <div className="text-xs text-slate-500 mt-2 space-y-1">
                            <p>Expected Date (EDD): {p.edd ? new Date(p.edd).toLocaleDateString() : 'N/A'}</p>
                            {p.hospital && <p>Registered at: {p.hospital.name} ({p.hospital.city})</p>}
                            {p.delivery && (
                              <p className="text-emerald-705 font-bold text-[#D48BA1] flex items-center gap-1.5 mt-1.5">
                                <Baby className="w-3.5 h-3.5" />
                                Delivered on {new Date(p.delivery.deliveryDate).toLocaleDateString()} · Mode: {p.delivery.modeOfDelivery}
                              </p>
                            )}
                          </div>
                        </div>
                        <Button asChild className="bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs px-4 h-9 w-full sm:w-auto shrink-0">
                          <Link href={`/dashboard/pregnant-woman/digital-mch-book?pregnancyId=${p.id}`}>
                            <BookOpen className="w-3.5 h-3.5 mr-1.5" />
                            View Journey Records
                          </Link>
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* Cross-hospital care panel */}
            {(data?.careHistory?.length ?? 0) > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 px-1">
                  <Building2 className="w-5 h-5 text-[#D48BA1]" />
                  <h3 className="text-xl font-bold text-foreground">Your care across hospitals</h3>
                </div>
                <p className="text-xs text-slate-500 px-1 leading-relaxed">
                  When you visit another facility, they can update your national MCH record. You receive a
                  notification each time. Your home clinic sees the same history.
                </p>
                <HospitalCareHistoryPanel
                  history={data!.careHistory!}
                  facilitySummary={data?.careFacilitySummary}
                  homeHospitalName={data?.pregnancy?.hospital?.name}
                  compact
                />
              </div>
            )}

            {/* Clinic recommendations */}
            <div className="space-y-4">
              <div className="flex justify-between items-center px-1">
                <h3 className="text-xl font-bold text-foreground">Recommended for You</h3>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  From your hospital
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(data?.clinicRecommendations?.length ?? 0) > 0 ? (
                  data!.clinicRecommendations!.map((item, i) => {
                    const icon =
                      item.source === 'medication'
                        ? { Icon: Activity, color: 'bg-blue-50 text-blue-600' }
                        : item.source === 'clinic_visit'
                          ? { Icon: Heart, color: 'bg-pink-50 text-pink-600' }
                          : { Icon: FileText, color: 'bg-emerald-50 text-emerald-600' }
                    return (
                      <Dialog key={`${item.title}-${i}`}>
                        <DialogTrigger asChild>
                          <Card className="border-none shadow-sm hover:shadow-md transition-shadow cursor-pointer group">
                            <CardContent className="p-4 flex items-center gap-4">
                              <div className={`p-3 rounded-xl ${icon.color}`}>
                                <icon.Icon className="w-5 h-5" />
                              </div>
                              <div className="flex-1 text-left min-w-0">
                                <h4 className="font-semibold text-gray-900 truncate">{item.title}</h4>
                                <p className="text-xs text-gray-500 truncate">
                                  {item.date ? `${item.date} · ` : ''}
                                  {item.source === 'medication'
                                    ? 'Prescribed medications'
                                    : item.source === 'standing_advice'
                                      ? 'Care team advice'
                                      : 'After clinic visit'}
                                </p>
                              </div>
                              <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-secondary transition-colors shrink-0" />
                            </CardContent>
                          </Card>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>{item.title}</DialogTitle>
                            <DialogDescription className="text-base text-gray-700 pt-4 leading-relaxed whitespace-pre-wrap">
                              {item.content}
                            </DialogDescription>
                          </DialogHeader>
                        </DialogContent>
                      </Dialog>
                    )
                  })
                ) : (
                  <Card className="border-none shadow-sm md:col-span-2">
                    <CardContent className="p-6 text-center text-sm text-slate-500">
                      Your clinic has not posted personalized recommendations yet. They can add advice
                      after a visit or from your patient profile in the hospital portal.
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </div>

          {/* Right Sidebar Area */}
          <div className="space-y-8">
            
            {/* NHIS Card Status & Linking */}
            <Card className="border-none shadow-lg bg-gradient-to-br from-indigo-50/40 via-white to-white overflow-hidden relative group ring-1 ring-indigo-500/10">
              <div className="absolute -right-4 -top-4 opacity-5 group-hover:scale-110 transition-transform">
                <ShieldCheck className="w-24 h-24 text-indigo-600" />
              </div>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-bold flex items-center justify-between text-indigo-950">
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-indigo-600" />
                    NHIS Insurance Link
                  </span>
                  {!isEditingNhis && isNhisLinked && (
                    <button
                      onClick={() => setIsEditingNhis(true)}
                      className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 transition-colors"
                    >
                      <PenLine className="w-3 h-3" /> Edit
                    </button>
                  )}
                </CardTitle>
                <CardDescription className="text-slate-500 text-[10px] leading-relaxed">
                  Link your National Health Insurance card to ensure free antenatal care, clinic tests, scans, and delivery services under the maternal exemption.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {nhisError && (
                  <div className="p-2 rounded-xl bg-red-50 border border-red-100 text-red-700 text-[10px] font-bold">
                    {nhisError}
                  </div>
                )}

                {isEditingNhis || !isNhisLinked ? (
                  <form onSubmit={handleSaveNhis} className="space-y-3">
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <label htmlFor="nhisNumberInput" className="text-[9px] font-black text-indigo-900 uppercase tracking-wider">NHIS Card Number</label>
                        <input
                          id="nhisNumberInput"
                          type="text"
                          required
                          placeholder="Enter 8-digit NHIS number"
                          title="NHIS Card Number"
                          value={nhisNumberInput}
                          onChange={(e) => setNhisNumberInput(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-indigo-100 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold text-slate-800"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="nhisExpiryInput" className="text-[9px] font-black text-indigo-900 uppercase tracking-wider">Expiry Date</label>
                        <input
                          id="nhisExpiryInput"
                          type="date"
                          required
                          title="NHIS Expiry Date"
                          value={nhisExpiryInput}
                          onChange={(e) => setNhisExpiryInput(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-indigo-100 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold text-slate-800"
                        />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {isNhisLinked && (
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            setIsEditingNhis(false)
                            setNhisNumberInput(data?.user?.nhisNumber || '')
                            setNhisExpiryInput(
                              data?.user?.nhisExpiryDate
                                ? new Date(data.user.nhisExpiryDate).toISOString().split('T')[0]
                                : ''
                            )
                          }}
                          className="flex-1 text-xs text-slate-500 hover:bg-slate-100 font-semibold py-1.5 rounded-xl h-auto"
                        >
                          Cancel
                        </Button>
                      )}
                      <Button
                        type="submit"
                        disabled={nhisSaving}
                        className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-1.5 rounded-xl transition-all shadow-md text-xs h-auto"
                      >
                        {nhisSaving ? 'Linking...' : isNhisLinked ? 'Update Link' : 'Link NHIS Card'}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="bg-white p-3 rounded-xl border border-indigo-100 text-xs space-y-2.5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-black tracking-widest text-indigo-900">
                        {data?.user?.nhisNumber}
                      </span>
                      {isNhisExpired ? (
                        <span className="text-[9px] font-black bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full uppercase tracking-wider">
                          Expired
                        </span>
                      ) : isNhisExpiringSoon ? (
                        <span className="text-[9px] font-black bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full uppercase tracking-wider">
                          Expiring Soon
                        </span>
                      ) : (
                        <span className="text-[9px] font-black bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full uppercase tracking-wider">
                          Active Coverage
                        </span>
                      )}
                    </div>
                    
                    <div className="flex justify-between items-center text-[10px] text-slate-500 pt-1 border-t border-slate-50">
                      <span>Coverage Expiry</span>
                      <span className="font-semibold text-slate-700">
                        {nhisExpiryDate ? nhisExpiryDate.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : 'N/A'}
                      </span>
                    </div>

                    {isNhisExpired && (
                      <p className="text-[9px] text-rose-600 font-semibold leading-relaxed pt-1">
                        ⚠️ Your card has expired. Under Ghana Health Service policy, please renew it via *929# or the MyNHIS app immediately to retain free care.
                      </p>
                    )}
                    {isNhisExpiringSoon && (
                      <p className="text-[9px] text-amber-600 font-semibold leading-relaxed pt-1">
                        ⚠️ Card expires soon. Please ensure renewal before your estimated delivery date to avoid out-of-pocket costs.
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Private Health Insurance Card */}
            <Card className="border-none shadow-lg bg-gradient-to-br from-sky-50/40 via-white to-white overflow-hidden relative group ring-1 ring-sky-500/10">
              <div className="absolute -right-4 -top-4 opacity-5 group-hover:scale-110 transition-transform">
                <ShieldCheck className="w-24 h-24 text-sky-600" />
              </div>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-bold flex items-center justify-between text-sky-950">
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-sky-600" />
                    Private Insurance
                  </span>
                  {!isEditingInsurance && isInsuranceLinked && (
                    <button
                      onClick={() => setIsEditingInsurance(true)}
                      className="text-[10px] text-sky-600 hover:text-sky-800 font-bold flex items-center gap-1 transition-colors"
                    >
                      <PenLine className="w-3 h-3" /> Edit
                    </button>
                  )}
                </CardTitle>
                <CardDescription className="text-slate-500 text-[10px] leading-relaxed">
                  Link a private health insurance provider (e.g. Acacia, Glico, Metropolitan) if you have private coverage.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {insuranceError && (
                  <div className="p-2 rounded-xl bg-red-50 border border-red-100 text-red-700 text-[10px] font-bold">
                    {insuranceError}
                  </div>
                )}

                {isEditingInsurance || !isInsuranceLinked ? (
                  <form onSubmit={handleSaveInsurance} className="space-y-3">
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <label htmlFor="insuranceProviderInput" className="text-[9px] font-black text-sky-900 uppercase tracking-wider">Insurance Provider</label>
                        <input
                          id="insuranceProviderInput"
                          type="text"
                          required
                          placeholder="e.g. Acacia, Glico, Metropolitan"
                          title="Insurance Provider Name"
                          value={insuranceProviderInput}
                          onChange={(e) => setInsuranceProviderInput(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-sky-100 bg-white focus:outline-none focus:ring-1 focus:ring-sky-500 font-semibold text-slate-800"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="insurancePolicyNumberInput" className="text-[9px] font-black text-sky-900 uppercase tracking-wider">Policy Number</label>
                        <input
                          id="insurancePolicyNumberInput"
                          type="text"
                          required
                          placeholder="Enter policy number"
                          title="Insurance Policy Number"
                          value={insurancePolicyNumberInput}
                          onChange={(e) => setInsurancePolicyNumberInput(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-sky-100 bg-white focus:outline-none focus:ring-1 focus:ring-sky-500 font-mono font-semibold text-slate-800"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="insuranceExpiryInput" className="text-[9px] font-black text-sky-900 uppercase tracking-wider">Expiry Date</label>
                        <input
                          id="insuranceExpiryInput"
                          type="date"
                          required
                          title="Insurance Policy Expiry Date"
                          value={insuranceExpiryInput}
                          onChange={(e) => setInsuranceExpiryInput(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-sky-100 bg-white focus:outline-none focus:ring-1 focus:ring-sky-500 font-semibold text-slate-800"
                        />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {isInsuranceLinked && (
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            setIsEditingInsurance(false)
                            setInsuranceProviderInput(data?.user?.insuranceProvider || '')
                            setInsurancePolicyNumberInput(data?.user?.insurancePolicyNumber || '')
                            setInsuranceExpiryInput(
                              data?.user?.insuranceExpiryDate
                                ? new Date(data.user.insuranceExpiryDate).toISOString().split('T')[0]
                                : ''
                            )
                          }}
                          className="flex-1 text-xs text-slate-500 hover:bg-slate-100 font-semibold py-1.5 rounded-xl h-auto"
                        >
                          Cancel
                        </Button>
                      )}
                      <Button
                        type="submit"
                        disabled={insuranceSaving}
                        className="flex-1 bg-sky-600 hover:bg-sky-700 text-white font-bold py-1.5 rounded-xl transition-all shadow-md text-xs h-auto"
                      >
                        {insuranceSaving ? 'Linking...' : isInsuranceLinked ? 'Update Link' : 'Link Insurance'}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="bg-white p-3 rounded-xl border border-sky-100 text-xs space-y-2.5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sky-950">
                        {data?.user?.insuranceProvider}
                      </span>
                      {isInsuranceExpired ? (
                        <span className="text-[9px] font-black bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full uppercase tracking-wider">
                          Expired
                        </span>
                      ) : (
                        <span className="text-[9px] font-black bg-sky-100 text-sky-700 px-2 py-0.5 rounded-full uppercase tracking-wider">
                          Active Policy
                        </span>
                      )}
                    </div>
                    
                    <div className="flex justify-between items-center text-[10px] text-slate-500 pt-1 border-t border-slate-50">
                      <span>Policy Number</span>
                      <span className="font-mono font-semibold text-slate-700">
                        {data?.user?.insurancePolicyNumber}
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-[10px] text-slate-500 pt-1 border-t border-slate-50">
                      <span>Policy Expiry</span>
                      <span className="font-semibold text-slate-700">
                        {insuranceExpiryDate ? insuranceExpiryDate.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : 'N/A'}
                      </span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Partner (hospital invite) */}
            <Card className="border-none shadow-lg bg-primary/5 overflow-hidden relative group ring-1 ring-primary/10">
              <div className="absolute -right-4 -top-4 opacity-5 group-hover:scale-110 transition-transform">
                <UserPlus className="w-24 h-24 text-primary" />
              </div>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold flex items-center gap-2 text-primary">
                  <UserPlus className="w-4 h-4" />
                  Support your Partner
                </CardTitle>
                <CardDescription className="text-indigo-700/70 text-[10px]">
                  {data?.linkedPartner
                    ? data.linkedPartner.accessActive
                      ? 'Partner has verified access to your records'
                      : 'After your partner registers, share a code so only they can view your records'
                    : 'Invite your partner directly to support you on your pregnancy journey'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-2">
                {data?.linkedPartner ? (
                  <>
                    <div className="bg-white p-3 rounded-xl border border-indigo-100 text-xs space-y-1">
                      <p className="font-bold text-indigo-900">
                        {data.linkedPartner.firstName} {data.linkedPartner.lastName}
                      </p>
                      <p className="text-indigo-700/80">{data.linkedPartner.email}</p>
                      <p className="text-[10px] text-slate-500 pt-1">
                        {data.linkedPartner.accessActive
                          ? 'Read-only access is active.'
                          : 'They sign in with this email, then you send them the code below.'}
                      </p>
                    </div>
                    {!data.linkedPartner.accessActive && (
                      <>
                        {shareCode ? (
                          <div className="space-y-3">
                            <div className="bg-white p-3 rounded-xl border border-indigo-100 flex items-center justify-between shadow-sm">
                              <span className="font-mono text-lg font-black tracking-widest text-indigo-600">
                                {shareCode}
                              </span>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={copyToClipboard}
                                className="h-8 w-8 text-indigo-400 hover:text-indigo-600"
                              >
                                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                              </Button>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              className="w-full text-[10px] border-indigo-200 text-indigo-600 hover:bg-white"
                              onClick={handleGenerateCode}
                              disabled={isGenerating}
                            >
                              {isGenerating ? 'Generating...' : 'Generate new code'}
                            </Button>
                            <p className="text-[10px] text-center text-muted-foreground">
                              Expires in 24 hours
                            </p>
                          </div>
                        ) : (
                          <Button
                            className="w-full bg-indigo-600 hover:bg-indigo-700 shadow-md"
                            onClick={handleGenerateCode}
                            disabled={isGenerating}
                          >
                            {isGenerating ? 'Generating...' : 'Generate partner code'}
                          </Button>
                        )}
                      </>
                    )}
                  </>
                ) : (
                  <form onSubmit={handleInvitePartner} className="space-y-3">
                    <p className="text-[10px] text-indigo-800/80 font-semibold leading-relaxed">
                      Enter your partner's details to email him an access link and generate an unlock code immediately.
                    </p>
                    
                    {inviteError && (
                      <div className="p-2 rounded-xl bg-red-50 border border-red-100 text-red-700 text-[10px] font-bold">
                        {inviteError}
                      </div>
                    )}

                    {inviteSuccess && (
                      <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 text-[10px] font-bold">
                        Invite sent! Tell him to check his email. Share code: <strong>{shareCode}</strong>
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-indigo-900 uppercase tracking-wider">First Name</label>
                          <input
                            type="text"
                            required
                            placeholder="John"
                            value={partnerFirstName}
                            onChange={(e) => setPartnerFirstName(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-indigo-100 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold text-slate-800"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-indigo-900 uppercase tracking-wider">Last Name</label>
                          <input
                            type="text"
                            required
                            placeholder="Doe"
                            value={partnerLastName}
                            onChange={(e) => setPartnerLastName(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-indigo-100 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold text-slate-800"
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-indigo-900 uppercase tracking-wider">Partner's Email</label>
                        <input
                          type="email"
                          required
                          placeholder="partner@example.com"
                          value={partnerEmail}
                          onChange={(e) => setPartnerEmail(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-indigo-100 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold text-slate-800"
                        />
                      </div>
                    </div>

                    <Button
                      type="submit"
                      disabled={isGenerating}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-xl transition-all shadow-md text-xs flex items-center justify-center gap-1.5"
                    >
                      {isGenerating ? 'Sending Invite...' : 'Send Invite & Generate Code'}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>

            {/* Upcoming Appointments */}
            <Card className="border-none shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-secondary" />
                  Upcoming Visits
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {(data?.appointments?.length ?? 0) > 0 ? (
                  data?.appointments.map((apt, i) => (
                    <div key={apt.id || i} className="flex gap-4 relative">
                      {i < (data?.appointments?.length ?? 0) - 1 && (
                        <div className="absolute left-6 top-10 bottom-0 w-[2px] bg-gray-100" />
                      )}
                      <div className="bg-secondary/10 text-secondary p-3 h-12 w-12 rounded-xl flex items-center justify-center flex-shrink-0">
                        <Calendar className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="font-bold text-gray-900">
                          {new Date(apt.scheduledDate).toLocaleDateString(undefined, {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </p>
                        <p className="text-sm font-medium text-secondary mt-2">
                          {apt.notes || 'Antenatal clinic visit'}
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                          {data?.pregnancy?.hospital?.name || 'Your registered hospital'}
                        </p>
                        <Badge variant="outline" className="mt-2 text-[10px] capitalize">
                          {apt.status || 'scheduled'}
                        </Badge>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8">
                    <div className="bg-secondary/5 p-4 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                      <Calendar className="text-secondary" />
                    </div>
                    <p className="text-sm text-gray-500">No scheduled appointments</p>
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm" className="mt-4">Book Now</Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Book an Appointment</DialogTitle>
                          <DialogDescription className="pt-2">
                            To schedule your next antenatal visit, please contact your assigned midwife directly through the messaging portal, or review your schedule in your MCH book.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="flex gap-3 mt-4">
                          <Button asChild variant="outline" className="flex-1 w-full">
                            <Link href="/dashboard/pregnant-woman/digital-mch-book">
                              View MCH Book
                            </Link>
                          </Button>
                          {data?.pregnancy?.midwifeId ? (
                            <Button asChild className="flex-1 w-full btn-pink">
                              <Link href={`/dashboard/chat?with=${data.pregnancy.midwifeId}`}>
                                Message Midwife
                              </Link>
                            </Button>
                          ) : null}
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <Card className="border-none shadow-lg bg-secondary text-white ring-1 ring-secondary/20">
              <CardContent className="p-6">
                <h3 className="text-lg font-bold mb-4">Emergency Support</h3>
                <p className="text-pink-50 text-sm mb-6 font-medium">Need immediate medical advice or have an emergency?</p>
                <div className="space-y-3">
                  {formatTel(hospitalPhone) ? (
                    <Button
                      asChild
                      className="w-full bg-white text-secondary hover:bg-slate-50 hover:text-secondary font-bold transition-all duration-300 shadow-sm border border-transparent"
                    >
                      <a href={formatTel(hospitalPhone)!}>
                        <Phone className="w-4 h-4 mr-2" />
                        Call {data?.pregnancy?.hospital?.name || 'your hospital'}
                      </a>
                    </Button>
                  ) : (
                    <p className="text-xs text-pink-100/90 text-center px-2">
                      Hospital phone not on file. Use Find Nearest Hospital below.
                    </p>
                  )}
                  <NearestHospitalsDialog
                    registeredHospitalId={registeredHospitalId}
                    trigger={
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full border-white/50 bg-transparent text-white hover:bg-white hover:text-secondary font-bold shadow-sm transition-all duration-300"
                      >
                        Find Nearest Hospital
                      </Button>
                    }
                  />
                  <Button
                    type="button"
                    onClick={() => setShowHelpDialog(true)}
                    variant="outline"
                    className="w-full border-white/50 bg-transparent text-white hover:bg-white hover:text-secondary font-bold shadow-sm transition-all duration-300"
                  >
                    <Info className="w-4 h-4 mr-2" />
                    Help & Education Guide
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Clinic-recorded allergies & medications */}
            <Card className="border-none shadow-lg ring-1 ring-[#D48BA1]/10">
              <CardHeader>
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#D48BA1]" />
                  Your clinic health record
                </CardTitle>
                <CardDescription className="text-xs">
                  Recorded by your hospital, doctor, or midwife
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Allergies</p>
                  <div className="flex flex-wrap gap-1.5">
                    {data?.pregnancy?.allergies?.length ? (
                      data.pregnancy.allergies.map((a: string, i: number) => (
                        <Badge key={i} className="bg-orange-50 text-orange-800 border-orange-200 text-xs">
                          {a}
                        </Badge>
                      ))
                    ) : (
                      <p className="text-sm text-slate-500">None recorded yet</p>
                    )}
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Current medications</p>
                  <div className="flex flex-wrap gap-1.5">
                    {data?.pregnancy?.medications?.length ? (
                      data.pregnancy.medications.map((m: string, i: number) => (
                        <Badge key={i} className="bg-blue-50 text-blue-800 border-blue-200 text-xs">
                          {m}
                        </Badge>
                      ))
                    ) : (
                      <p className="text-sm text-slate-500">No medications on file yet</p>
                    )}
                  </div>
                </div>
                {data?.pregnancy?.medicalHistory && (
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Medical history</p>
                    <p className="text-sm text-slate-600 bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                      {data.pregnancy.medicalHistory}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Lab Results Quick View */}
            <Card className="border-none shadow-lg">
              <CardHeader>
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <Activity className="w-4 h-4 text-blue-600" />
                  Recent Lab Results
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {(data?.labs?.length ?? 0) > 0 ? (
                  data?.labs.map((lab, i) => {
                    const statusLabel = lab.resultValue
                      ? lab.resultValue
                      : (lab.status || 'completed')
                    const badgeClass =
                      lab.status === 'critical' || lab.status === 'abnormal'
                        ? 'bg-rose-100 text-rose-700 border-none'
                        : lab.status === 'pending'
                          ? 'bg-amber-100 text-amber-800 border-none'
                          : 'bg-green-100 text-green-700 border-none'
                    return (
                      <div key={i} className="flex justify-between items-center p-3 bg-gray-50 rounded-xl gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-gray-900 truncate">{lab.testName}</p>
                          <p className="text-xs text-gray-500">
                            {lab.resultDate ? new Date(lab.resultDate).toLocaleDateString() : 'Ordered'}
                          </p>
                        </div>
                        <Badge className={`${badgeClass} shrink-0 capitalize`}>{statusLabel}</Badge>
                      </div>
                    )
                  })
                ) : (
                  <p className="text-xs text-gray-500 py-2">No recent lab results to display.</p>
                )}
                <Button
                  type="button"
                  variant="link"
                  onClick={() => setActiveView('mch-book')}
                  className="text-blue-600 w-full p-0 text-sm font-bold block"
                >
                  Open Full MCH Book &amp; History
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
        </>
        )}

      </div>

      {/* Real-time Help & Education Guide Dialog */}
      {showHelpDialog && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-in slide-in-from-bottom-4 duration-300 flex flex-col max-h-[85vh]">
            {/* Modal Header */}
            <div className="p-6 bg-pink-50 border-b border-pink-100 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2 text-pink-900">
                <Info className="h-5 w-5 text-pink-600" />
                <h3 className="font-black text-lg">MaternalCare+ Help & Education</h3>
              </div>
              <button 
                onClick={() => setShowHelpDialog(false)}
                className="p-1 rounded-full hover:bg-pink-100 text-pink-600 transition-colors"
                title="Close"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Tab Switcher */}
            <div className="flex border-b border-slate-100 bg-slate-50/50 shrink-0">
              <button 
                onClick={() => setHelpActiveTab('app')}
                className={`flex-1 py-3 text-xs font-bold transition-all border-b-2 text-center ${
                  helpActiveTab === 'app' 
                    ? 'border-[#D48BA1] text-[#D48BA1] bg-white' 
                    : 'border-transparent text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                How to Use MaternalCare+
              </button>
              <button 
                onClick={() => setHelpActiveTab('health')}
                className={`flex-1 py-3 text-xs font-bold transition-all border-b-2 text-center ${
                  helpActiveTab === 'health' 
                    ? 'border-[#D48BA1] text-[#D48BA1] bg-white' 
                    : 'border-transparent text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                Maternal Health Guide
              </button>
            </div>

            {/* Modal Scrollable Contents */}
            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              {helpActiveTab === 'app' ? (
                /* Tab 1: How to use App step-by-step & FAQ */
                <div className="space-y-6">
                  {/* Step-by-Step Portal Guide */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-black text-[#D48BA1] uppercase tracking-wider">Step-by-Step Portal Guide</h4>
                    
                    <div className="space-y-4">
                      {/* Step 1 */}
                      <div className="flex gap-3 items-start">
                        <div className="w-6 h-6 rounded-full bg-pink-100 flex items-center justify-center text-pink-700 text-[10px] font-black shrink-0 mt-0.5">
                          1
                        </div>
                        <div className="space-y-0.5">
                          <h5 className="font-bold text-xs text-slate-800">Track Progress & Vitals</h5>
                          <p className="text-[11px] text-slate-500 leading-relaxed font-semibold">
                            Monitor your gestational age, countdown to estimated delivery date (EDD), and baby size milestones. The chart tab tracks your weight, blood pressure, and fetal heart rate recorded by clinical staff.
                          </p>
                        </div>
                      </div>

                      {/* Step 2 */}
                      <div className="flex gap-3 items-start">
                        <div className="w-6 h-6 rounded-full bg-pink-100 flex items-center justify-center text-pink-700 text-[10px] font-black shrink-0 mt-0.5">
                          2
                        </div>
                        <div className="space-y-0.5">
                          <h5 className="font-bold text-xs text-slate-800">Access Digital MCH Book</h5>
                          <p className="text-[11px] text-slate-500 leading-relaxed font-semibold">
                            Click the **MCH Book** button at the top to access GHS-aligned chapters. Track immunization, obstetric records, delivery notes, and checklists in real-time.
                          </p>
                        </div>
                      </div>

                      {/* Step 3 */}
                      <div className="flex gap-3 items-start">
                        <div className="w-6 h-6 rounded-full bg-pink-100 flex items-center justify-center text-pink-700 text-[10px] font-black shrink-0 mt-0.5">
                          3
                        </div>
                        <div className="space-y-0.5">
                          <h5 className="font-bold text-xs text-slate-800">Link Health Insurance</h5>
                          <p className="text-[11px] text-slate-500 leading-relaxed font-semibold">
                            Fill in your NHIS or private insurance details in the sidebar cards. Linking cards registers your maternal exemption status for free antenatal care and delivery.
                          </p>
                        </div>
                      </div>

                      {/* Step 4 */}
                      <div className="flex gap-3 items-start">
                        <div className="w-6 h-6 rounded-full bg-pink-100 flex items-center justify-center text-pink-700 text-[10px] font-black shrink-0 mt-0.5">
                          4
                        </div>
                        <div className="space-y-0.5">
                          <h5 className="font-bold text-xs text-slate-800">Invite Your Support Partner</h5>
                          <p className="text-[11px] text-slate-500 leading-relaxed font-semibold">
                            Onboard your partner under the **Support your Partner** card. Share the secure access code to sync dashboards and keep them informed of your health milestone updates.
                          </p>
                        </div>
                      </div>

                      {/* Step 5 */}
                      <div className="flex gap-3 items-start">
                        <div className="w-6 h-6 rounded-full bg-pink-100 flex items-center justify-center text-pink-700 text-[10px] font-black shrink-0 mt-0.5">
                          5
                        </div>
                        <div className="space-y-0.5">
                          <h5 className="font-bold text-xs text-slate-800">Message Your Assigned Midwife</h5>
                          <p className="text-[11px] text-slate-500 leading-relaxed font-semibold">
                            Use the **Message Care Team** button or bottom chat panel to ask quick clinical advice or request schedule revisions from your midwife.
                          </p>
                        </div>
                      </div>

                      {/* Step 6 */}
                      <div className="flex gap-3 items-start">
                        <div className="w-6 h-6 rounded-full bg-pink-100 flex items-center justify-center text-pink-700 text-[10px] font-black shrink-0 mt-0.5">
                          6
                        </div>
                        <div className="space-y-0.5">
                          <h5 className="font-bold text-xs text-slate-800">Cross-Hospital Continuity</h5>
                          <p className="text-[11px] text-slate-500 leading-relaxed font-semibold">
                            When visiting any accredited partner hospital in Ghana, they can securely access your records. Updates trigger instant notifications on your portal.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="h-px bg-slate-100" />

                  {/* Frequently Asked Questions */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-black text-[#D48BA1] uppercase tracking-wider">Frequently Asked Questions</h4>
                    
                    <div className="space-y-2.5">
                      <details className="group border border-slate-100 rounded-2xl p-3 bg-slate-50/30">
                        <summary className="flex justify-between items-center font-bold text-xs text-slate-800 cursor-pointer list-none">
                          <span>How do I register on MaternalCare+?</span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-open:rotate-90 transition-transform" />
                        </summary>
                        <p className="text-[11px] text-slate-600 mt-2 leading-relaxed font-semibold">
                          Your hospital or midwife will register you during your first antenatal visit. Once setup is complete, you can sign in to view all your records instantly.
                        </p>
                      </details>

                      <details className="group border border-slate-100 rounded-2xl p-3 bg-slate-50/30">
                        <summary className="flex justify-between items-center font-bold text-xs text-slate-800 cursor-pointer list-none">
                          <span>Are my medical records secure?</span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-open:rotate-90 transition-transform" />
                        </summary>
                        <p className="text-[11px] text-slate-600 mt-2 leading-relaxed font-semibold">
                          Yes. MaternalCare+ uses secure, end-to-end encrypted databases conforming to clinical health regulations. Only verified medical staff and your linked partner can view your book.
                        </p>
                      </details>

                      <details className="group border border-slate-100 rounded-2xl p-3 bg-slate-50/30">
                        <summary className="flex justify-between items-center font-bold text-xs text-slate-800 cursor-pointer list-none">
                          <span>What if I see incorrect details in my book?</span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-open:rotate-90 transition-transform" />
                        </summary>
                        <p className="text-[11px] text-slate-600 mt-2 leading-relaxed font-semibold">
                          Use the chat feature or let your midwife know during your next checkup. Only certified clinical staff can append or edit clinical records.
                        </p>
                      </details>
                    </div>
                  </div>
                </div>
              ) : (
                /* Tab 2: Existing health guidance */
                <div className="space-y-6">
                  <div className="space-y-3">
                    <h4 className="text-xs font-black text-pink-700 uppercase tracking-wider">Your Trimester-Specific Guidance</h4>
                    <div className="text-xs text-slate-600 space-y-2 font-medium">
                      {gestationalAge <= 12 ? (
                        <>
                          <p className="leading-relaxed">
                            <strong className="text-pink-900">First Trimester (Weeks 1 - 12):</strong> Your body is working hard to build the placenta and support early organ development.
                          </p>
                          <ul className="list-disc pl-5 space-y-1">
                            <li><strong className="text-slate-700">Nutrition:</strong> Keep taking your folic acid/iron daily. Small, frequent meals of dry bread or crackers help ease morning sickness.</li>
                            <li><strong className="text-slate-700">Activity:</strong> Light walking and plenty of rest. Avoid over-exhaustion.</li>
                          </ul>
                        </>
                      ) : gestationalAge <= 27 ? (
                        <>
                          <p className="leading-relaxed">
                            <strong className="text-pink-900">Second Trimester (Weeks 13 - 27):</strong> Often called the "golden phase". You may feel more energetic, and baby is growing rapidly.
                          </p>
                          <ul className="list-disc pl-5 space-y-1">
                            <li><strong className="text-slate-700">Nutrition:</strong> Focus on calcium-rich foods (milk, yogurt) and iron (kontomire/cocoyam leaves, fish, beans) to prevent gestational anemia.</li>
                            <li><strong className="text-slate-700">Activity:</strong> Try safe prenatal exercise, stretch your legs regularly to prevent swelling, and start sleeping on your left side to improve blood flow.</li>
                          </ul>
                        </>
                      ) : (
                        <>
                          <p className="leading-relaxed">
                            <strong className="text-pink-900">Third Trimester (Weeks 28 - 40):</strong> Baby is packing on weight, and you're entering the home stretch.
                          </p>
                          <ul className="list-disc pl-5 space-y-1">
                            <li><strong className="text-slate-700">Nutrition:</strong> Eat small, nutrient-dense meals. Keep drinking lots of water.</li>
                            <li><strong className="text-slate-700">Activity:</strong> Practice deep breathing exercises and gentle pelvic tilts to prepare for labor. Avoid heavy lifting entirely.</li>
                          </ul>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="h-px bg-slate-100" />

                  <div className="space-y-3">
                    <h4 className="text-xs font-black text-pink-700 uppercase tracking-wider">Ghanaian Maternal Danger Signs</h4>
                    <p className="text-xs text-slate-500 leading-relaxed font-medium">
                      Seek immediate medical attention at your hospital clinic if you experience any of the following warning signs:
                    </p>
                    <ul className="list-disc pl-5 text-xs text-slate-600 space-y-1.5 font-medium">
                      <li className="text-red-600 font-bold">Vaginal bleeding or sudden fluid leakage</li>
                      <li>Severe, persistent headache or blurred/double vision</li>
                      <li>Sudden swelling of face, hands, or ankles/feet</li>
                      <li>Fever, chills, or lower abdominal pain</li>
                      <li>Baby moving less than usual (after 24 weeks)</li>
                      <li>Fits, convulsions, or severe breathing difficulties</li>
                    </ul>
                  </div>

                  <div className="h-px bg-slate-100" />

                  <div className="space-y-3">
                    <h4 className="text-xs font-black text-pink-700 uppercase tracking-wider">Your NHIS Policy Rights</h4>
                    <p className="text-xs text-slate-600 leading-relaxed font-medium">
                      Under the Ghana NHIS Maternal Exemption policy, all comprehensive antenatal care visits, ultrasound scans, routine laboratory checkups, and delivery services are fully covered at NHIS-accredited facilities without charge. Always carry your valid NHIS card.
                    </p>
                  </div>

                  <div className="h-px bg-slate-100" />

                  <div className="space-y-3">
                    <h4 className="text-xs font-black text-pink-700 uppercase tracking-wider">Your Ghanaian Delivery Bag Essentials</h4>
                    <ul className="list-disc pl-5 text-xs text-slate-600 space-y-1 font-medium">
                      <li>Your Ghana Card & valid NHIS Card</li>
                      <li>Baby clothes, blankets, and diaper wraps</li>
                      <li>Maternal hygiene supplies (pads, cotton wool, Dettol, toilet roll)</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
              <Button onClick={() => setShowHelpDialog(false)} className="rounded-xl px-5 bg-pink-600 text-white font-bold text-xs hover:bg-pink-700">
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

