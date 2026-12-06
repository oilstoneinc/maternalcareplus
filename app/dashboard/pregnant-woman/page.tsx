import { currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { requireRole } from '@/lib/clerk'
import { getPatientDashboardData } from '@/app/actions'
import { getMCHBookDataForPregnantWoman, serializeMCHBookData } from '@/lib/mch-book-data'
import PregnantWomanClient from './pregnant-woman-client'
import { DashboardData } from '@/types'

export default async function PregnantWomanDashboard() {
  await requireRole('pregnant_woman')
  const user = await currentUser()
  if (!user) redirect('/sign-in')

  const [data, mchResult] = await Promise.all([
    getPatientDashboardData() as Promise<DashboardData | null>,
    getMCHBookDataForPregnantWoman(user.id).catch(() => ({ dbUser: null, book: null })),
  ])

  const safeMchBook = mchResult?.book ? serializeMCHBookData(mchResult.book) : null

  const plainUser = {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    imageUrl: user.imageUrl,
    emailAddress: user.emailAddresses[0]?.emailAddress || '',
  }

  return <PregnantWomanClient user={plainUser} data={data} mchBook={safeMchBook} />
}
