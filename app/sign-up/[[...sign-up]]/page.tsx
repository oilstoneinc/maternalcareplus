'use client'

import { SignUp } from '@clerk/nextjs'
import { HeartPulse, Lock, ArrowLeft, Building, Users, LogIn } from 'lucide-react'
import { useEffect, useState } from 'react'
import Link from 'next/link'

export default function SignUpPage() {
  const [hasTicket, setHasTicket] = useState<boolean | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const ticket = params.get('__clerk_ticket') || params.get('ticket') || params.get('invitation_token')
    setHasTicket(!!ticket)
  }, [])

  return (
    <div className="min-h-screen bg-[#F6F4F3] flex flex-col items-center py-12 px-4">
      <div className="w-full max-w-md flex items-center justify-center gap-2 mb-10">
        <HeartPulse className="w-8 h-8 text-[#D48BA1]" />
        <span className="text-2xl font-black text-slate-800 tracking-tight">MaternalCare Plus</span>
      </div>

      <div className="w-full flex flex-col items-center">
        {hasTicket === null ? (
          <div className="w-full max-w-[440px] bg-white p-8 rounded-2xl shadow-xl border border-slate-100 flex flex-col items-center py-16">
            <div className="w-12 h-12 bg-pink-50 rounded-full animate-pulse flex items-center justify-center mb-4">
              <HeartPulse className="w-6 h-6 text-[#D48BA1] animate-spin" />
            </div>
            <p className="text-slate-400 font-bold text-sm tracking-wider uppercase">Checking Invitation...</p>
          </div>
        ) : hasTicket ? (
          <>
            <div className="text-center mb-8">
              <h1 className="text-3xl font-extrabold text-slate-900 mb-2">Activate Invited Account</h1>
              <p className="text-slate-600 font-medium">Set your password to finish your hospital onboarding.</p>
            </div>

            <SignUp
              routing="path"
              path="/sign-up"
              signInUrl="/sign-in"
              fallbackRedirectUrl="/dashboard"
              appearance={{
                elements: {
                  rootBox: 'w-full max-w-[440px] shadow-2xl rounded-2xl overflow-hidden',
                  card: 'bg-white border-0 shadow-none p-8',
                  headerTitle: 'text-slate-900 font-bold',
                  headerSubtitle: 'text-slate-500',
                  formButtonPrimary:
                    'bg-[#D48BA1] hover:bg-[#c47a90] text-sm font-bold py-3 rounded-xl transition-all shadow-md',
                  formFieldLabel: 'text-slate-700 font-bold',
                  formFieldInput:
                    'border-slate-200 focus:border-[#D48BA1] focus:ring-[#D48BA1] rounded-xl py-2.5',
                  footerActionLink: 'text-[#D48BA1] hover:text-[#c47a90] font-bold',
                  identityPreviewTextPrimary: 'text-slate-900',
                  dividerLine: 'bg-slate-100',
                  dividerText: 'text-slate-400 text-xs font-bold uppercase tracking-wider',
                },
                layout: {
                  shimmer: true,
                  logoPlacement: 'none',
                  showOptionalFields: false,
                },
                variables: {
                  colorPrimary: '#D48BA1',
                  colorBackground: '#ffffff',
                  colorText: '#1e293b',
                  colorDanger: '#ef4444',
                  colorSuccess: '#8ABD8A',
                  borderRadius: '12px',
                },
              }}
            />
          </>
        ) : (
          <div className="w-full max-w-lg bg-white p-8 sm:p-10 rounded-3xl border border-slate-100 shadow-2xl shadow-slate-200/50 flex flex-col items-center">
            <div className="w-16 h-16 bg-pink-50 rounded-2xl flex items-center justify-center mb-6 shadow-inner">
              <Lock className="w-8 h-8 text-[#D48BA1]" />
            </div>

            <h1 className="text-3xl font-black text-slate-900 tracking-tight text-center mb-2">
              Hospital Onboarding Only
            </h1>
            <p className="text-slate-500 font-semibold text-center mb-8 text-sm leading-relaxed max-w-sm">
              Public sign-up is disabled. Accounts for pregnant women, partners, and clinical staff are created directly by an authorized hospital.
            </p>

            <div className="w-full space-y-4 mb-8 text-left">
              <div className="flex gap-4 p-4 bg-[#F6F4F3] rounded-2xl border border-slate-50">
                <HeartPulse className="w-6 h-6 text-[#D48BA1] shrink-0 mt-1" />
                <div>
                  <h4 className="font-bold text-slate-800 text-sm mb-1">Pregnant Mothers &amp; Partners</h4>
                  <p className="text-xs text-slate-500 font-medium leading-relaxed">
                    Your clinic registers your email during antenatal onboarding. Once onboarded, sign in using your registered email.
                  </p>
                </div>
              </div>

              <div className="flex gap-4 p-4 bg-[#F6F4F3] rounded-2xl border border-slate-50">
                <Users className="w-6 h-6 text-[#D48BA1] shrink-0 mt-1" />
                <div>
                  <h4 className="font-bold text-slate-800 text-sm mb-1">Midwives &amp; Clinical Staff</h4>
                  <p className="text-xs text-slate-500 font-medium leading-relaxed">
                    Your hospital administrator adds your staff account and sends your access invitation.
                  </p>
                </div>
              </div>

              <div className="flex gap-4 p-4 bg-[#F6F4F3] rounded-2xl border border-slate-50">
                <Building className="w-6 h-6 text-[#D48BA1] shrink-0 mt-1" />
                <div>
                  <h4 className="font-bold text-slate-800 text-sm mb-1">Hospitals &amp; Clinics</h4>
                  <p className="text-xs text-slate-500 font-medium leading-relaxed">
                    Request institutional onboarding from our <Link href="/#institutions" className="text-[#D48BA1] font-bold hover:underline">homepage</Link>.
                  </p>
                </div>
              </div>
            </div>

            <div className="w-full space-y-3">
              <Link
                href="/sign-in"
                className="w-full inline-flex items-center justify-center gap-2 py-4 border border-transparent text-sm font-black rounded-2xl text-white bg-[#D48BA1] hover:bg-[#c47a90] transition-all shadow-md"
              >
                <LogIn className="w-4 h-4" /> Sign In to Your Account
              </Link>
              <Link
                href="/"
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 border border-slate-200 text-sm font-bold rounded-2xl text-slate-700 bg-white hover:bg-slate-50 transition-all"
              >
                <ArrowLeft className="w-4 h-4" /> Return to Homepage
              </Link>
            </div>
          </div>
        )}
      </div>

      <div className="mt-12 flex items-center gap-2 text-slate-400 text-sm font-medium">
        <div className="h-px w-8 bg-slate-200"></div>
        <span>Secure &amp; Professional Health Platform</span>
        <div className="h-px w-8 bg-slate-200"></div>
      </div>
    </div>
  )
}
