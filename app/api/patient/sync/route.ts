import { NextResponse } from 'next/server'
import { currentUser } from '@clerk/nextjs/server'
import { db } from '@/lib/db'
import {
  users,
  pregnancies,
  hospitals,
  appointments,
  vitalSigns,
  labTests,
  partnerAccess,
} from '@/lib/db/schema'
import { eq, and, desc, asc } from 'drizzle-orm'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const clerkUser = await currentUser()
    if (!clerkUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let dbUser = await db.query.users.findFirst({
      where: eq(users.clerkId, clerkUser.id),
    })

    if (!dbUser && clerkUser.emailAddresses?.[0]?.emailAddress) {
      const email = clerkUser.emailAddresses[0].emailAddress.trim().toLowerCase()
      dbUser = await db.query.users.findFirst({
        where: eq(users.email, email),
      })
    }

    if (!dbUser || (dbUser.role !== 'pregnant_woman' && dbUser.role !== 'father')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    let pregnancy: any = null
    let permissions = {
      canViewAppointments: true,
      canViewLabResults: true,
      canViewProgress: true,
    }
    let motherName: string | null = null

    if (dbUser.role === 'pregnant_woman') {
      pregnancy = await db.query.pregnancies.findFirst({
        where: and(eq(pregnancies.userId, dbUser.id), eq(pregnancies.status, 'active')),
      })
      motherName = `${dbUser.firstName} ${dbUser.lastName}`.trim()
    } else {
      const access = await db.query.partnerAccess.findFirst({
        where: and(eq(partnerAccess.partnerId, dbUser.id), eq(partnerAccess.isActive, true)),
      })
      if (access) {
        permissions = {
          canViewAppointments: access.canViewAppointments ?? true,
          canViewLabResults: access.canViewLabResults ?? true,
          canViewProgress: access.canViewProgress ?? true,
        }
        pregnancy = await db.query.pregnancies.findFirst({
          where: eq(pregnancies.id, access.pregnancyId),
        })
        const mother = await db.query.users.findFirst({
          where: eq(users.id, access.pregnantWomanId),
        })
        if (mother) {
          motherName = `${mother.firstName} ${mother.lastName}`.trim()
        }
      }
    }

    if (!pregnancy) {
      return NextResponse.json({
        syncedAt: new Date().toISOString(),
        role: dbUser.role,
        userName: `${dbUser.firstName} ${dbUser.lastName}`.trim(),
        motherName,
        pregnancy: null,
        hospital: null,
        careContact: null,
        appointments: [],
        vitals: [],
        labs: [],
      })
    }

    const [hospital, careContact, upcomingAppointments, recentVitals, recentLabs] =
      await Promise.all([
        db.query.hospitals.findFirst({ where: eq(hospitals.id, pregnancy.hospitalId) }),
        pregnancy.midwifeId
          ? db.query.users.findFirst({ where: eq(users.id, pregnancy.midwifeId) })
          : Promise.resolve(null),
        permissions.canViewAppointments
          ? db.query.appointments.findMany({
              where: eq(appointments.pregnancyId, pregnancy.id),
              orderBy: [asc(appointments.scheduledDate)],
              limit: 20,
            })
          : Promise.resolve([]),
        permissions.canViewProgress
          ? db.query.vitalSigns.findMany({
              where: eq(vitalSigns.pregnancyId, pregnancy.id),
              orderBy: [desc(vitalSigns.recordedDate)],
              limit: 15,
            })
          : Promise.resolve([]),
        permissions.canViewLabResults
          ? db.query.labTests.findMany({
              where: eq(labTests.pregnancyId, pregnancy.id),
              orderBy: [desc(labTests.resultDate)],
              limit: 20,
            })
          : Promise.resolve([]),
      ])

    return NextResponse.json({
      syncedAt: new Date().toISOString(),
      role: dbUser.role,
      userName: `${dbUser.firstName} ${dbUser.lastName}`.trim(),
      motherName,
      pregnancy: {
        id: pregnancy.id,
        lmp: pregnancy.lmp,
        edd: pregnancy.edd,
        gestationalAge: pregnancy.gestationalAge,
        bloodType: pregnancy.bloodType,
        rhesusFactor: pregnancy.rhesusFactor,
        allergies: pregnancy.allergies || [],
        medications: pregnancy.medications || [],
        standingAdvice: (pregnancy.mchData as Record<string, unknown>)?.standingAdvice || null,
      },
      hospital: hospital
        ? {
            name: hospital.name,
            phone: hospital.phone,
            address: hospital.address,
            city: hospital.city,
            region: hospital.region,
          }
        : null,
      careContact: careContact
        ? {
            name: `${careContact.firstName} ${careContact.lastName}`.trim(),
            phone: careContact.phone,
          }
        : null,
      appointments: upcomingAppointments,
      vitals: recentVitals,
      labs: recentLabs,
    })
  } catch (error) {
    console.error('[GET /api/patient/sync] error:', error)
    return NextResponse.json({ error: 'Failed to sync patient health card' }, { status: 500 })
  }
}

