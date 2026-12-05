'use client'

import { Suspense } from 'react'
import { SignIn } from '@clerk/nextjs'
import { ArrowLeft, HeartPulse } from 'lucide-react'
import Link from 'next/link'

function SignInContent() {
  return (
    <>
      <p className="text-center text-sm text-slate-500 mb-4 max-w-md leading-relaxed">
        Accounts are created when your hospital onboards you. Sign in with the email address
        registered by your clinic.
      </p>

      <SignIn
        routing="path"
        path="/sign-in"
        withSignUp={false}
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
            footer: 'hidden',
            footerAction: 'hidden',
            footerActionLink: 'hidden',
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
  )
}

export default function SignInPage() {
  return (
    <div className="min-h-screen bg-[#F6F4F3] flex flex-col items-center py-10 px-4">
      <div className="w-full max-w-md flex items-center justify-between mb-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-[#D48BA1] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Home
        </Link>
        <div className="flex items-center gap-2">
          <HeartPulse className="w-7 h-7 text-[#D48BA1]" />
          <span className="text-xl font-black text-slate-800 tracking-tight">MaternalCare Plus</span>
        </div>
        <div className="w-12" />
      </div>

      <div className="w-full flex flex-col items-center">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-extrabold text-slate-900 mb-2">Member Sign In</h1>
          <p className="text-slate-600 font-medium">Access your maternal care portal.</p>
        </div>

        <Suspense fallback={<div className="h-96 w-full max-w-[440px] animate-pulse bg-white rounded-2xl" />}>
          <SignInContent />
        </Suspense>
      </div>

      <div className="mt-10 flex items-center gap-2 text-slate-400 text-sm font-medium">
        <div className="h-px w-8 bg-slate-200"></div>
        <span>Hospital-Onboarded Access Only</span>
        <div className="h-px w-8 bg-slate-200"></div>
      </div>
    </div>
  )
}
