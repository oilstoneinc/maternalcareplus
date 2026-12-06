'use client'

import { ArrowRight } from 'lucide-react'

export default function MarketingHeaderActions() {
  return (
    <div className="flex items-center gap-2 sm:gap-4 shrink-0">
      <a
        href="/sign-in"
        className="hidden sm:inline-flex text-sm font-bold text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
      >
        Hospital Sign In
      </a>
      <a
        href="/sign-in"
        className="inline-flex items-center justify-center px-4 sm:px-6 py-2 sm:py-2.5 border border-transparent text-xs sm:text-sm font-black rounded-full text-white bg-slate-900 hover:bg-slate-800 shadow-md transition-all hover:scale-105 whitespace-nowrap"
      >
        <span className="hidden sm:inline">Mother &amp; Partner Sign In</span>
        <span className="sm:hidden">Sign In</span>
        <ArrowRight className="ml-1.5 sm:ml-2 w-3.5 h-3.5 sm:w-4 sm:h-4" />
      </a>
    </div>
  )
}
