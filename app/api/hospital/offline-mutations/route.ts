import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import {
  pregnancies,
  vitalSigns,
  appointments,
  labTests,
} from '@/lib/db/schema'
import { getAuthenticatedClinicalStaff } from '@/lib/clinical-auth'
import { ensureMCHSchema } from '@/lib/db/ensure-mch-schema'
import { recordFacilityCareEvent } from '@/lib/hospital-care-history'
import { notifyPregnancyUpdate } from '@/lib/pusher-notify'
import { eq, and } from 'drizzle-orm'

export const dynamic = 'force-dynamic'

type OfflineMutationType =
  | 'record_vitals'
  | 'record_anc_visit'
  | 'record_lab_scan'
  | 'schedule_visit'
  | 'update_standing_advice'
  | 'update_medical_info'

interface OfflineMutationItem {
  id: string
  type: OfflineMutationType
  payload: Record<string, any>
  queuedAt?: string
}

function parseIntOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = parseInt(String(value), 10)
  return Number.isFinite(n) ? n : null
}

function parseDecimalOrNull(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null
  return String(value)
}

function parseCommaList(value?: string | null): string[] {
  if (!value) return []
  return String(value)
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

function mergeUniqueList(
  existing: string[] | null | undefined,
  added: string[]
): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of [...(existing || []), ...added]) {
    const key = item.trim()
    if (!key) continue
    const lower = key.toLowerCase()
    if (seen.has(lower)) continue
    seen.add(lower)
    out.push(key)
  }
  return out
}

async function resolvePregnancyId(rawId: string): Promise<string | null> {
  const direct = await db.query.pregnancies.findFirst({
    where: eq(pregnancies.id, rawId),
  })
  if (direct) return direct.id

  const byUser = await db.query.pregnancies.findFirst({
    where: and(
      eq(pregnancies.userId, rawId),
      eq(pregnancies.status, 'active')
    ),
  })
  return byUser?.id ?? null
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedClinicalStaff()
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { dbUser } = auth
    await ensureMCHSchema()

    const body = await req.json().catch(() => null)
    const mutations: OfflineMutationItem[] = Array.isArray(body?.mutations)
      ? body.mutations
      : []

    if (mutations.length === 0) {
      return NextResponse.json({ results: [] })
    }

    const results: Array<{
      id: string
      status: 'synced' | 'error'
      error?: string
    }> = []

    for (const item of mutations) {
      try {
        const payload = item.payload || {}
        const recordedAt = item.queuedAt ? new Date(item.queuedAt) : new Date()
        const safeRecordedAt = Number.isNaN(recordedAt.getTime())
          ? new Date()
          : recordedAt

        if (item.type === 'record_vitals') {
          const pregnancyId = await resolvePregnancyId(String(payload.pregnancyId || ''))
          if (!pregnancyId) {
            results.push({ id: item.id, status: 'error', error: 'Pregnancy not found' })
            continue
          }

          const bpSys = parseIntOrNull(payload.bpSystolic)
          const bpDia = parseIntOrNull(payload.bpDiastolic)
          const baseNotes = String(payload.notes || 'Vitals recorded offline').trim()
          const offlineNote = `${baseNotes} [Offline sync ${safeRecordedAt.toISOString()}]`

          await db.insert(vitalSigns).values({
            pregnancyId,
            recordedDate: safeRecordedAt,
            weight: parseDecimalOrNull(payload.weight),
            bloodPressureSystolic: bpSys,
            bloodPressureDiastolic: bpDia,
            heartRate: parseIntOrNull(payload.heartRate),
            temperature: parseDecimalOrNull(payload.temperature),
            recordedBy: dbUser.id,
            notes: offlineNote,
          })

          await notifyPregnancyUpdate(
            pregnancyId,
            'Your clinic has synced new vital signs.',
            'vitals-update'
          ).catch(() => undefined)

          await recordFacilityCareEvent({
            pregnancyId,
            staffUserId: dbUser.id,
            staffHospitalId: dbUser.hospitalId,
            action: 'vitals',
            summary: baseNotes || 'Vital signs recorded (offline sync)',
          })

          results.push({ id: item.id, status: 'synced' })
          continue
        }

        if (item.type === 'record_anc_visit') {
          const pregnancyId = await resolvePregnancyId(String(payload.pregnancyId || ''))
          if (!pregnancyId) {
            results.push({ id: item.id, status: 'error', error: 'Pregnancy not found' })
            continue
          }

          const existingPregnancy = await db.query.pregnancies.findFirst({
            where: eq(pregnancies.id, pregnancyId),
          })

          const hospitalId = String(
            payload.hospitalId || dbUser.hospitalId || existingPregnancy?.hospitalId || ''
          )
          const gestationalAge = parseIntOrNull(payload.gestationalAge)
          const bpSys = parseIntOrNull(payload.bpSystolic)
          const bpDia = parseIntOrNull(payload.bpDiastolic)
          const fhr = parseIntOrNull(payload.fhr)
          const heartRate = parseIntOrNull(payload.heartRate)

          const pregnancyUpdate: Partial<typeof pregnancies.$inferInsert> = {}
          if (payload.medicalHistory) pregnancyUpdate.medicalHistory = payload.medicalHistory
          if (payload.allergies) pregnancyUpdate.allergies = parseCommaList(payload.allergies)
          if (payload.medications) {
            pregnancyUpdate.medications = parseCommaList(payload.medications)
          } else if (payload.prescribedMedications && existingPregnancy) {
            const added = parseCommaList(payload.prescribedMedications)
            if (added.length > 0) {
              pregnancyUpdate.medications = mergeUniqueList(
                existingPregnancy.medications,
                added
              )
            }
          }
          if (gestationalAge !== null) pregnancyUpdate.gestationalAge = gestationalAge
          if (Object.keys(pregnancyUpdate).length > 0) {
            await db
              .update(pregnancies)
              .set(pregnancyUpdate)
              .where(eq(pregnancies.id, pregnancyId))
          }

          await db.insert(vitalSigns).values({
            pregnancyId,
            recordedDate: safeRecordedAt,
            weight: parseDecimalOrNull(payload.weight),
            bloodPressureSystolic: bpSys,
            bloodPressureDiastolic: bpDia,
            heartRate: heartRate ?? fhr,
            recordedBy: dbUser.id,
            notes: `${payload.notes || 'ANC clinic visit'} [Offline sync]`,
          })

          const bpText =
            bpSys !== null && bpDia !== null ? `${bpSys}/${bpDia}` : null

          await db.insert(appointments).values({
            pregnancyId,
            hospitalId,
            midwifeId: dbUser.id,
            scheduledDate: safeRecordedAt,
            actualDate: safeRecordedAt,
            gestationalAge: gestationalAge ?? undefined,
            weight: parseDecimalOrNull(payload.weight),
            bloodPressure: bpText,
            fundalHeight: parseDecimalOrNull(payload.fundalHeight),
            fetalHeartRate: fhr ?? undefined,
            presentation: payload.presentation || null,
            findings: payload.findings || null,
            recommendations: payload.recommendations || null,
            hemoglobin: parseDecimalOrNull(payload.hemoglobin),
            proteinuria: payload.proteinuria || null,
            edema: payload.edema || null,
            nextVisitDate: payload.nextVisitDate ? new Date(payload.nextVisitDate) : null,
            status: 'completed',
            notes: payload.notes ? `${payload.notes} [Offline sync]` : '[Offline sync]',
          })

          if (payload.nextVisitDate) {
            await db.insert(appointments).values({
              pregnancyId,
              hospitalId,
              midwifeId: dbUser.id,
              scheduledDate: new Date(payload.nextVisitDate),
              status: 'scheduled',
            })
          }

          await notifyPregnancyUpdate(
            pregnancyId,
            'A new Antenatal Clinic (ANC) checkup was synced by your hospital.'
          ).catch(() => undefined)

          await recordFacilityCareEvent({
            pregnancyId,
            staffUserId: dbUser.id,
            staffHospitalId: hospitalId || dbUser.hospitalId,
            action: 'anc_visit',
            summary: `ANC visit synced${gestationalAge != null ? ` at ${gestationalAge} weeks` : ''}`,
          })

          results.push({ id: item.id, status: 'synced' })
          continue
        }

        if (item.type === 'record_lab_scan') {
          const pregnancyId = await resolvePregnancyId(String(payload.pregnancyId || ''))
          const testName = String(payload.testName || '').trim()
          if (!pregnancyId || !testName) {
            results.push({
              id: item.id,
              status: 'error',
              error: 'Missing pregnancy or test name',
            })
            continue
          }

          const isScan = payload.testType === 'scan'
          const status = payload.status || (payload.resultValue ? 'completed' : 'pending')

          await db.insert(labTests).values({
            pregnancyId,
            testName: isScan ? `Scan: ${testName}` : testName,
            testCode: isScan ? 'SCAN' : 'LAB',
            orderedDate: safeRecordedAt,
            sampleDate: payload.sampleDate ? new Date(payload.sampleDate) : safeRecordedAt,
            resultDate: payload.resultDate
              ? new Date(payload.resultDate)
              : payload.resultValue
                ? safeRecordedAt
                : null,
            resultValue: payload.resultValue || null,
            normalRange: payload.normalRange || null,
            interpretation: payload.interpretation || null,
            status,
            orderedBy: dbUser.id,
            performedBy: dbUser.id,
            attachmentUrl: payload.attachmentUrl || null,
            attachmentName: payload.attachmentName || null,
          })

          await notifyPregnancyUpdate(
            pregnancyId,
            isScan
              ? 'A new ultrasound/imaging scan was synced to your record.'
              : 'New lab results were synced to your record.',
            'labs-update'
          ).catch(() => undefined)

          await recordFacilityCareEvent({
            pregnancyId,
            staffUserId: dbUser.id,
            staffHospitalId: dbUser.hospitalId,
            action: 'lab_scan',
            summary: isScan ? `Imaging: ${testName}` : `Lab: ${testName}`,
          })

          results.push({ id: item.id, status: 'synced' })
          continue
        }

        if (item.type === 'schedule_visit') {
          const pregnancyId = await resolvePregnancyId(String(payload.pregnancyId || ''))
          if (!pregnancyId || !payload.scheduledDate) {
            results.push({
              id: item.id,
              status: 'error',
              error: 'Missing pregnancy or scheduled date',
            })
            continue
          }

          const preg = await db.query.pregnancies.findFirst({
            where: eq(pregnancies.id, pregnancyId),
          })
          const hospitalId = String(dbUser.hospitalId || preg?.hospitalId || '')
          await db.insert(appointments).values({
            pregnancyId,
            hospitalId,
            midwifeId: dbUser.id,
            scheduledDate: new Date(payload.scheduledDate),
            status: 'scheduled',
            notes: payload.notes ? `${payload.notes} [Offline sync]` : '[Offline sync]',
          })

          await recordFacilityCareEvent({
            pregnancyId,
            staffUserId: dbUser.id,
            staffHospitalId: hospitalId,
            action: 'appointment_scheduled',
            summary: `Next visit scheduled for ${new Date(payload.scheduledDate).toLocaleDateString()}`,
          })

          results.push({ id: item.id, status: 'synced' })
          continue
        }

        if (item.type === 'update_standing_advice') {
          const pregnancyId = await resolvePregnancyId(String(payload.pregnancyId || ''))
          if (!pregnancyId) {
            results.push({ id: item.id, status: 'error', error: 'Pregnancy not found' })
            continue
          }
          const preg = await db.query.pregnancies.findFirst({
            where: eq(pregnancies.id, pregnancyId),
          })
          const prevMch = (preg?.mchData as Record<string, unknown>) || {}
          await db
            .update(pregnancies)
            .set({
              mchData: { ...prevMch, standingAdvice: String(payload.advice || '').trim() },
              updatedAt: new Date(),
            })
            .where(eq(pregnancies.id, pregnancyId))

          results.push({ id: item.id, status: 'synced' })
          continue
        }

        if (item.type === 'update_medical_info') {
          const pregnancyId = await resolvePregnancyId(String(payload.pregnancyId || ''))
          if (!pregnancyId) {
            results.push({ id: item.id, status: 'error', error: 'Pregnancy not found' })
            continue
          }
          const preg = await db.query.pregnancies.findFirst({
            where: eq(pregnancies.id, pregnancyId),
          })
          const update: Partial<typeof pregnancies.$inferInsert> = {
            updatedAt: new Date(),
          }
          if (payload.medicalHistory !== undefined) {
            update.medicalHistory = String(payload.medicalHistory || '').trim() || null
          }
          if (payload.allergies !== undefined) {
            update.allergies = parseCommaList(payload.allergies)
          }
          if (payload.medications !== undefined) {
            update.medications = parseCommaList(payload.medications)
          } else if (payload.addMedications && preg) {
            update.medications = mergeUniqueList(
              preg.medications,
              parseCommaList(payload.addMedications)
            )
          }
          await db.update(pregnancies).set(update).where(eq(pregnancies.id, pregnancyId))

          results.push({ id: item.id, status: 'synced' })
          continue
        }

        results.push({
          id: item.id,
          status: 'error',
          error: `Unsupported mutation type: ${item.type}`,
        })
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Mutation sync failed'
        results.push({ id: item.id, status: 'error', error: message })
      }
    }

    return NextResponse.json({ results })
  } catch (error) {
    console.error('[POST /api/hospital/offline-mutations] error:', error)
    return NextResponse.json(
      { error: 'Failed to process offline mutations' },
      { status: 500 }
    )
  }
}

