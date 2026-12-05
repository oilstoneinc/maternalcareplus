import { HeartPulse, CalendarCheck, Baby, MessageCircle, Activity, ShieldCheck, ArrowRight, Lock, BookOpen } from 'lucide-react'
import Image from 'next/image'
import { currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { getUserRole } from '@/lib/clerk'

import PartnerCardClient from '@/components/partner-card-client'
import ContactFormClient from '@/components/contact-form-client'
import MarketingHeaderActions from '@/components/marketing-header-actions'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const user = await currentUser()
  
  if (user) {
    const role = await getUserRole(true)
    switch (role) {
      case 'pregnant_woman':
        redirect('/dashboard/pregnant-woman')
      case 'father':
        redirect('/dashboard/father')
      case 'midwife':
      case 'hospital_staff':
        redirect('/dashboard/hospital')
      case 'admin':
        redirect('/dashboard/admin')
      default:
        redirect('/unauthorized')
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F4F3] font-sans scroll-smooth">
      {/* Premium Header */}
      <header className="fixed top-0 w-full z-50 bg-white/80 backdrop-blur-xl border-b border-white/40 shadow-sm transition-all duration-300">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            {/* Logo */}
            <a href="/" className="flex-shrink-0 flex items-center gap-2 cursor-pointer">
              <div className="w-10 h-10 bg-gradient-to-br from-[#D48BA1] to-[#e6a8bc] rounded-2xl flex items-center justify-center shadow-lg shadow-pink-100">
                <HeartPulse className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-black text-slate-800 tracking-tight">Maternal<span className="text-[#D48BA1]">Care</span>+</span>
            </a>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex space-x-8">
              <a href="#features" className="text-sm font-bold text-slate-600 hover:text-[#D48BA1] transition-colors">Features</a>
              <a href="#institutions" className="text-sm font-bold text-slate-600 hover:text-[#D48BA1] transition-colors">Institutional Access</a>
              <a href="#contact" className="text-sm font-bold text-slate-600 hover:text-[#D48BA1] transition-colors">Contact Us</a>
            </nav>

            <MarketingHeaderActions />
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="pt-32 pb-24 lg:pt-40 lg:pb-32 bg-gradient-to-b from-[#F6F4F3] to-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="lg:grid lg:grid-cols-12 lg:gap-16 items-center">
            <div className="sm:text-center md:mx-auto lg:col-span-6 lg:text-left">
              <div className="inline-flex items-center px-4 py-2 rounded-full bg-white text-[#D48BA1] font-bold text-xs mb-6 border border-pink-100 shadow-sm mt-8 lg:mt-0">
                <Lock className="w-3.5 h-3.5 mr-2 text-[#D48BA1]" />
                Hospital-Connected Antenatal Care
              </div>
              <h1 className="text-5xl tracking-tighter font-black text-slate-900 sm:text-6xl md:text-7xl lg:text-6xl xl:text-7xl leading-[1.1]">
                The Standard in<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#D48BA1] to-[#e6a8bc]">Maternal Care</span>
              </h1>
              <p className="mt-6 text-lg text-slate-500 sm:mt-8 sm:text-xl lg:text-xl font-medium leading-relaxed max-w-xl">
                Warm, coordinated maternal care connecting hospitals, midwives, mothers, and partners — with real-time antenatal tracking, a digital MCH book, and direct clinical support.
              </p>
              <div className="mt-10 sm:max-w-lg sm:mx-auto lg:mx-0 flex flex-col gap-4 mb-4">
                <a
                  href="/sign-in"
                  className="inline-flex items-center justify-center px-10 py-5 border border-transparent text-xl font-black rounded-3xl text-white bg-[#D48BA1] hover:bg-[#c47a90] shadow-xl shadow-pink-200/50 transition-all transform hover:-translate-y-1 w-full sm:w-auto"
                >
                  Mother &amp; Partner Portal — Sign In
                  <HeartPulse className="ml-3 w-6 h-6" />
                </a>
                <div className="text-sm font-bold text-slate-500 mt-2">
                  Are you a healthcare provider?{" "}
                  <a href="/sign-in" className="text-[#D48BA1] hover:underline font-black">
                    Hospital Staff Sign In
                  </a>
                </div>
              </div>
              <p className="mt-4 text-slate-400 font-bold text-[11px] uppercase tracking-wider">
                * Accounts are set up by your clinic during your antenatal visit — no separate sign-up needed.
              </p>
            </div>
            <div className="mt-16 lg:mt-0 lg:col-span-6 flex justify-center">
              <div className="relative w-full max-w-lg rounded-[2rem] overflow-hidden shadow-2xl shadow-slate-200/50 border-[8px] border-white bg-white transform rotate-1 hover:rotate-0 transition-transform duration-500">
                <div className="relative aspect-[4/3] w-full bg-slate-50 rounded-[1.5rem] overflow-hidden">
                  <Image
                    src="/realistic_hero_family.png"
                    alt="Happy African Family holding a newborn"
                    fill
                    className="object-cover"
                    priority
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section id="features" className="py-24 bg-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-4xl font-black text-slate-900 tracking-tight sm:text-5xl">
              Care Built Around Mothers &amp; Clinics
            </h2>
            <p className="mt-6 text-xl text-slate-500 font-medium leading-relaxed">
              Thoughtful, secure, and easy to use for busy maternity wards and expectant families.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
            <div className="bg-[#F6F4F3] p-10 rounded-3xl border border-slate-50 hover:shadow-lg transition-shadow">
              <div className="w-16 h-16 bg-[#8ABD8A] rounded-2xl flex items-center justify-center mb-8 shadow-inner shadow-black/10">
                <Activity className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-2xl font-black text-slate-900 mb-4">Vitals & Analytics</h3>
              <p className="text-slate-600 font-medium leading-relaxed">Real-time monitoring and historical vitals analytics for every patient under your care.</p>
            </div>
            
            <div className="bg-[#F6F4F3] p-10 rounded-3xl border border-slate-50 hover:shadow-lg transition-shadow">
              <div className="w-16 h-16 bg-[#D48BA1] rounded-2xl flex items-center justify-center mb-8 shadow-inner shadow-black/10">
                <MessageCircle className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-2xl font-black text-slate-900 mb-4">Direct Messaging</h3>
              <p className="text-slate-600 font-medium leading-relaxed">Secure clinical communication with patients and multidisciplinary teams.</p>
            </div>

            <div className="bg-[#F6F4F3] p-10 rounded-3xl border border-slate-50 hover:shadow-lg transition-shadow">
              <div className="w-16 h-16 bg-[#8ABD8A] rounded-2xl flex items-center justify-center mb-8 shadow-inner shadow-black/10">
                <CalendarCheck className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-2xl font-black text-slate-900 mb-4">Simple Clinic Onboarding</h3>
              <p className="text-slate-600 font-medium leading-relaxed">Register expectant mothers in minutes and connect their partners and midwives right away.</p>
            </div>

            <div className="bg-[#F6F4F3] p-10 rounded-3xl border border-slate-50 hover:shadow-lg transition-shadow border-l-4 border-l-[#D48BA1]">
              <div className="w-16 h-16 bg-[#D48BA1] rounded-2xl flex items-center justify-center mb-8 shadow-inner shadow-black/10">
                <ShieldCheck className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-2xl font-black text-slate-900 mb-4">Protected Health Records</h3>
              <p className="text-slate-600 font-medium leading-relaxed">Hospital-grade privacy, daily shift verification, and complete clinical audit trails.</p>
            </div>

            <div className="bg-[#F6F4F3] p-10 rounded-3xl border border-slate-50 hover:shadow-lg transition-shadow">
              <div className="w-16 h-16 bg-[#8ABD8A] rounded-2xl flex items-center justify-center mb-8 shadow-inner shadow-black/10">
                <Baby className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-2xl font-black text-slate-900 mb-4">Obstetric Registry</h3>
              <p className="text-slate-600 font-medium leading-relaxed">Comprehensive tracking of gestational progress and obstetric history across your facility.</p>
            </div>

            <div className="bg-[#F6F4F3] p-10 rounded-3xl border border-slate-50 hover:shadow-lg transition-shadow">
              <div className="w-16 h-16 bg-[#D48BA1] rounded-2xl flex items-center justify-center mb-8 shadow-inner shadow-black/10">
                <BookOpen className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-2xl font-black text-slate-900 mb-4">Digital MCH Book</h3>
              <p className="text-slate-600 font-medium leading-relaxed">Give parents a stunning digital maternal and child health record book synced in real-time.</p>
            </div>
          </div>
        </div>
      </section>


      {/* Institutional access */}
      <section id="institutions" className="py-24 bg-[#F6F4F3]">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto">
            <PartnerCardClient />
          </div>
        </div>
      </section>

      {/* Contact Us Section */}
      <section id="contact" className="py-24 bg-white border-t border-slate-100">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <ContactFormClient />
        </div>
      </section>
      
      {/* Footer */}
      <footer className="bg-[#F6F4F3] py-16 border-t border-slate-200">
         <div className="container mx-auto px-4 text-center">
            <h2 className="text-2xl font-black text-slate-900 mb-4">MaternalCare Plus</h2>
            <p className="text-slate-500 font-bold mb-8 italic">&ldquo;Warm, Modern Maternal Healthcare&rdquo;</p>
            <p className="text-slate-400 font-bold text-sm tracking-widest uppercase">© 2026 MaternalCare Plus · Care Portal</p>
         </div>
      </footer>
    </div>
  )
}
