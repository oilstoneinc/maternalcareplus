import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import {
  hospitals,
  pregnancies,
  users,
  appointments,
  vitalSigns,
  labTests,
} from '@/lib/db/schema'
import { getAuthenticatedClinicalStaff } from '@/lib/clinical-auth'
import { ensureMCHSchema } from '@/lib/db/ensure-mch-schema'
import { eq, and, or, desc, asc, inArray } from 'drizzle-orm'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const auth = await getAuthenticatedClinicalStaff()
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { dbUser } = auth
    if (!dbUser.hospitalId) {
      return NextResponse.json({
        syncedAt: new Date().toISOString(),
        hospital: null,
        dbUser,
        patients: [],
        pregnancies: [],
        appointments: [],
        vitals: [],
        labs: [],
        careStaff: [],
      })
    }

    await ensureMCHSchema()

    const hospital = await db.query.hospitals.findFirst({
      where: eq(hospitals.id, dbUser.hospitalId),
    })

    const activePregnancies = await db.query.pregnancies.findMany({
      where: and(
        eq(pregnancies.hospitalId, dbUser.hospitalId),
        eq(pregnancies.status, 'active')
      ),
      orderBy: [desc(pregnancies.updatedAt)],
      limit: 150,
    })

    const patientIdsFromPreg = activePregnancies.map((p) => p.userId)
    const facilityPatients = await db.query.users.findMany({
      where: and(
        eq(users.role, 'pregnant_woman'),
        eq(users.hospitalId, dbUser.hospitalId)
      ),
      limit: 150,
    })

    const missingPatientIds = patientIdsFromPreg.filter(
      (id) => !facilityPatients.some((u) => u.id === id)
    )
    const extraPatients =
      missingPatientIds.length > 0
        ? await db.query.users.findMany({
            where: inArray(users.id, missingPatientIds),
          })
        : []

    const allPatients = [...facilityPatients, ...extraPatients]
    const patientMap = new Map(allPatients.map((p) => [p.id, p]))
    const pregnancyIds = activePregnancies.map((p) => p.id)

    const [recentAppointments, recentVitals, recentLabs, careStaff] =
      await Promise.all([
        db.query.appointments.findMany({
          where: eq(appointments.hospitalId, dbUser.hospitalId),
          orderBy: [desc(appointments.scheduledDate)],
          limit: 200,
        }),
        pregnancyIds.length > 0
          ? db.query.vitalSigns.findMany({
              where: inArray(vitalSigns.pregnancyId, pregnancyIds),
              orderBy: [desc(vitalSigns.recordedDate)],
              limit: 250,
            })
          : Promise.resolve([]),
        pregnancyIds.length > 0
          ? db.query.labTests.findMany({
              where: inArray(labTests.pregnancyId, pregnancyIds),
              orderBy: [desc(labTests.createdAt)],
              limit: 250,
            })
          : Promise.resolve([]),
        db.query.users.findMany({
          where: and(
            eq(users.hospitalId, dbUser.hospitalId),
            or(eq(users.role, 'midwife'), eq(users.role, 'hospital_staff'))
          ),
        }),
      ])

    const enrichedPregnancies = activePregnancies.map((preg) => {
      const patient = patientMap.get(preg.userId)
      return {
        ...preg,
        patientName: patient
          ? `${patient.firstName} ${patient.lastName}`.trim() || patient.email
          : 'Unknown Patient',
        patientPhone: patient?.phone ?? null,
        patientEmail: patient?.email ?? null,
        ghanaCardId: patient?.ghanaCardId ?? null,
      }
    })

    return NextResponse.json({
      syncedAt: new Date().toISOString(),
      hospital: hospital ?? null,
      dbUser: {
        id: dbUser.id,
        firstName: dbUser.firstName,
        lastName: dbUser.lastName,
        email: dbUser.email,
        role: dbUser.role,
        hospitalId: dbUser.hospitalId,
      },
      patients: allPatients,
      pregnancies: enrichedPregnancies,
      appointments: recentAppointments,
      vitals: recentVitals,
      labs: recentLabs,
      careStaff: careStaff.map((s) => ({
        id: s.id,
        firstName: s.firstName,
        lastName: s.lastName,
        email: s.email,
        role: s.role,
      })),
    })
  } catch (error) {
    console.error('[GET /api/hospital/sync] error:', error)
    return NextResponse.json(
      { error: 'Failed to generate hospital sync snapshot' },
      { status: 500 }
    )
  }
}

