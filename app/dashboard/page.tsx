import { redirect } from 'next/navigation'
import { getUserRole, requireAuth } from '@/lib/clerk'

export const dynamic = 'force-dynamic'

export default async function DashboardEntryPage() {
  await requireAuth()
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
