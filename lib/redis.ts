import Redis from 'ioredis'

interface MemoryEntry {
  value: string
  expiresAt: number
}

const globalForCache = globalThis as unknown as {
  __ekRedisClient?: Redis | null
  __ekMemoryCache?: Map<string, MemoryEntry>
}

const memoryCache: Map<string, MemoryEntry> =
  globalForCache.__ekMemoryCache ?? new Map<string, MemoryEntry>()
globalForCache.__ekMemoryCache = memoryCache

function getRedisClient(): Redis | null {
  const redisUrl = process.env.REDIS_URL?.trim()
  if (!redisUrl) return null

  if (globalForCache.__ekRedisClient) {
    return globalForCache.__ekRedisClient
  }

  try {
    const client = new Redis(redisUrl, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      connectTimeout: 2500,
      lazyConnect: true,
    })
    client.on('error', () => {
      // Fallback gracefully to in-memory cache if Redis is unavailable
    })
    globalForCache.__ekRedisClient = client
    return client
  } catch {
    return null
  }
}

function hasUpstashConfig(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  )
}

async function upstashCommand<T = unknown>(command: unknown[]): Promise<T | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim()
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  if (!url || !token) return null

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
      cache: 'no-store',
    })
    if (!res.ok) return null
    const json = (await res.json()) as { result?: T }
    return json.result ?? null
  } catch {
    return null
  }
}

export function getCacheBackendName(): 'redis' | 'upstash' | 'memory' {
  if (process.env.REDIS_URL?.trim()) return 'redis'
  if (hasUpstashConfig()) return 'upstash'
  return 'memory'
}

export async function cacheGet<T = unknown>(key: string): Promise<T | null> {
  // 1. Standard Redis (ioredis)
  const redis = getRedisClient()
  if (redis) {
    try {
      if (redis.status === 'wait') await redis.connect()
      const raw = await redis.get(key)
      if (raw) return JSON.parse(raw) as T
    } catch {
      // Fall through to memory cache
    }
  }

  // 2. Upstash REST Redis
  if (hasUpstashConfig()) {
    const raw = await upstashCommand<string>(['GET', key])
    if (raw) {
      try {
        return JSON.parse(raw) as T
      } catch {
        return null
      }
    }
  }

  // 3. Server in-memory fallback
  const entry = memoryCache.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key)
    return null
  }
  try {
    return JSON.parse(entry.value) as T
  } catch {
    return null
  }
}

export async function cacheSet<T = unknown>(
  key: string,
  value: T,
  ttlSeconds = 120
): Promise<void> {
  const serialized = JSON.stringify(value)

  // Always update local memory cache for ultra-fast reads
  memoryCache.set(key, {
    value: serialized,
    expiresAt: Date.now() + ttlSeconds * 1000,
  })

  // 1. Standard Redis
  const redis = getRedisClient()
  if (redis) {
    try {
      if (redis.status === 'wait') await redis.connect()
      await redis.set(key, serialized, 'EX', ttlSeconds)
    } catch {
      // Ignore Redis write error; memory cache already populated
    }
  }

  // 2. Upstash REST Redis
  if (hasUpstashConfig()) {
    await upstashCommand(['SET', key, serialized, 'EX', ttlSeconds])
  }
}

export async function cacheDel(key: string): Promise<void> {
  memoryCache.delete(key)

  const redis = getRedisClient()
  if (redis) {
    try {
      if (redis.status === 'wait') await redis.connect()
      await redis.del(key)
    } catch {
      // Ignore
    }
  }

  if (hasUpstashConfig()) {
    await upstashCommand(['DEL', key])
  }
}

export async function cacheDelPrefix(prefix: string): Promise<void> {
  for (const k of memoryCache.keys()) {
    if (k.startsWith(prefix)) memoryCache.delete(k)
  }

  const redis = getRedisClient()
  if (redis) {
    try {
      if (redis.status === 'wait') await redis.connect()
      const keys = await redis.keys(`${prefix}*`)
      if (keys.length > 0) await redis.del(...keys)
    } catch {
      // Ignore
    }
  }

  if (hasUpstashConfig()) {
    const keys = await upstashCommand<string[]>(['KEYS', `${prefix}*`])
    if (Array.isArray(keys) && keys.length > 0) {
      await upstashCommand(['DEL', ...keys])
    }
  }
}
