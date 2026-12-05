import { drizzle, type NeonHttpDatabase } from 'drizzle-orm/neon-http'
import { neon } from '@neondatabase/serverless'
import * as schema from './schema'

type DbInstance = NeonHttpDatabase<typeof schema>

let cachedDb: DbInstance | null = null
let cachedUrl: string | null = null

function resolveDatabaseUrl(): string | null {
  const candidates = [
    process.env.NEON_DATABASE_URL,
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_PRISMA_URL,
  ]
  for (const raw of candidates) {
    if (!raw) continue
    const cleaned = raw.trim().replace(/^['"]|['"]$/g, '')
    if (cleaned && !cleaned.includes('dummy.neon.tech')) {
      return cleaned
    }
  }
  return null
}

function getDbInstance(): DbInstance {
  const url = resolveDatabaseUrl()
  if (!url) {
    throw new Error(
      'Database connection URL is not configured. Set NEON_DATABASE_URL (or DATABASE_URL) in your environment variables.'
    )
  }

  if (cachedDb && cachedUrl === url) {
    return cachedDb
  }

  const sql = neon(url)
  cachedDb = drizzle(sql, { schema })
  cachedUrl = url
  return cachedDb
}

export const db: DbInstance = new Proxy({} as DbInstance, {
  get(_target, prop) {
    const instance = getDbInstance()
    const value = Reflect.get(instance, prop, instance)
    return typeof value === 'function' ? value.bind(instance) : value
  },
})

export * from './schema'
