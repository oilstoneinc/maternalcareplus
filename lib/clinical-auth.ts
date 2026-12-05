import { currentUser } from '@clerk/nextjs/server'
import { db } from '@/lib/db'
import { users } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'

export async function getAuthenticatedClinicalStaff() {
  const user = await currentUser()
  if (!user) return null

  let dbUser = await db.query.users.findFirst({
    where: eq(users.clerkId, user.id),
  })

  if (!dbUser && user.emailAddresses?.[0]?.emailAddress) {
    const primaryEmail = user.emailAddresses[0].emailAddress.trim().toLowerCase()
    dbUser = await db.query.users.findFirst({
      where: eq(users.email, primaryEmail),
    })

    if (dbUser) {
      await db
        .update(users)
        .set({
          clerkId: user.id,
          isVerified: true,
          firstName: user.firstName || dbUser.firstName,
          lastName: user.lastName || dbUser.lastName,
          updatedAt: new Date(),
        })
        .where(eq(users.id, dbUser.id))

      dbUser = await db.query.users.findFirst({
        where: eq(users.clerkId, user.id),
      })
    }
  }

  if (
    !dbUser ||
    (dbUser.role !== 'midwife' &&
      dbUser.role !== 'hospital_staff' &&
      dbUser.role !== 'admin')
  ) {
    return null
  }

  return { user, dbUser }
}

