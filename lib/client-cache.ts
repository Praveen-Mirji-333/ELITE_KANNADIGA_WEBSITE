const MEMORY_PREFIX = 'ek_cache_v1:'

interface ClientCacheEntry<T> {
  data: T
  updatedAt: number
  ttlMs: number
}

const memoryStore = new Map<string, ClientCacheEntry<unknown>>()
const inflightRequests = new Map<string, Promise<unknown>>()
const preloadedUrls = new Set<string>()

export function preloadImageUrls(urls: Array<string | null | undefined>) {
  if (typeof window === 'undefined') return
  for (const raw of urls) {
    const url = raw?.trim()
    if (!url || preloadedUrls.has(url)) continue
    preloadedUrls.add(url)
    const img = new window.Image()
    img.decoding = 'async'
    img.src = url
  }
}

function readLocalCache<T>(key: string): ClientCacheEntry<T> | null {
  const mem = memoryStore.get(key) as ClientCacheEntry<T> | undefined
  if (mem) return mem

  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(`${MEMORY_PREFIX}${key}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as ClientCacheEntry<T>
    if (parsed && 'data' in parsed) {
      memoryStore.set(key, parsed)
      return parsed
    }
  } catch {
    // Ignore storage quota or JSON errors
  }
  return null
}

function writeLocalCache<T>(key: string, data: T, ttlMs: number) {
  const entry: ClientCacheEntry<T> = {
    data,
    updatedAt: Date.now(),
    ttlMs,
  }
  memoryStore.set(key, entry)
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(`${MEMORY_PREFIX}${key}`, JSON.stringify(entry))
    } catch {
      // Ignore storage quota errors
    }
  }
}

async function fetchFromServerCache<T>(key: string): Promise<T | null> {
  if (typeof window === 'undefined') return null
  try {
    const res = await fetch(`/api/cache?key=${encodeURIComponent(key)}`, {
      cache: 'no-store',
    })
    if (!res.ok) return null
    const json = (await res.json()) as { hit?: boolean; data?: T }
    return json.hit && json.data !== undefined ? json.data : null
  } catch {
    return null
  }
}

async function writeToServerCache<T>(key: string, data: T, ttlSeconds: number) {
  if (typeof window === 'undefined') return
  try {
    await fetch('/api/cache', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'set', key, data, ttlSeconds }),
    })
  } catch {
    // Non-blocking cache write
  }
}

export async function cachedFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: {
    ttlMs?: number
    extractImages?: (data: T) => Array<string | null | undefined>
  }
): Promise<T> {
  const ttlMs = options?.ttlMs ?? 60_000
  const ttlSeconds = Math.max(15, Math.round(ttlMs / 1000))

  const refresh = async (): Promise<T> => {
    const existing = inflightRequests.get(key) as Promise<T> | undefined
    if (existing) return existing

    const task = (async () => {
      try {
        // Check Redis / server cache first
        const serverHit = await fetchFromServerCache<T>(key)
        if (serverHit !== null) {
          writeLocalCache(key, serverHit, ttlMs)
          if (options?.extractImages) {
            preloadImageUrls(options.extractImages(serverHit))
          }
          return serverHit
        }

        // Fetch fresh from Supabase
        const fresh = await fetcher()
        writeLocalCache(key, fresh, ttlMs)
        void writeToServerCache(key, fresh, ttlSeconds)
        if (options?.extractImages) {
          preloadImageUrls(options.extractImages(fresh))
        }
        return fresh
      } finally {
        inflightRequests.delete(key)
      }
    })()

    inflightRequests.set(key, task)
    return task
  }

  const cached = readLocalCache<T>(key)
  if (cached) {
    if (options?.extractImages) {
      preloadImageUrls(options.extractImages(cached.data))
    }
    const isExpired = Date.now() - cached.updatedAt > cached.ttlMs
    if (isExpired) {
      // Stale-while-revalidate: return instant cached data & refresh in background
      void refresh()
    }
    return cached.data
  }

  return refresh()
}

function clearLocalCache(keys: string[], prefixes: string[] = []) {
  for (const k of keys) {
    memoryStore.delete(k)
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(`${MEMORY_PREFIX}${k}`)
      } catch {
        // Ignore
      }
    }
  }

  for (const p of prefixes) {
    for (const k of memoryStore.keys()) {
      if (k.startsWith(p)) memoryStore.delete(k)
    }
    if (typeof window !== 'undefined') {
      try {
        const toDelete: string[] = []
        for (let i = 0; i < window.localStorage.length; i++) {
          const storageKey = window.localStorage.key(i)
          if (storageKey && storageKey.startsWith(`${MEMORY_PREFIX}${p}`)) {
            toDelete.push(storageKey)
          }
        }
        for (const sk of toDelete) window.localStorage.removeItem(sk)
      } catch {
        // Ignore
      }
    }
  }
}

export function invalidateCacheKeys(keys: string[], prefixes: string[] = []) {
  clearLocalCache(keys, prefixes)

  if (typeof window !== 'undefined' && (keys.length > 0 || prefixes.length > 0)) {
    void fetch('/api/cache', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'invalidate', keys, prefixes }),
    }).catch(() => {})
  }
}

export async function invalidateCacheKeysAsync(keys: string[], prefixes: string[] = []): Promise<void> {
  clearLocalCache(keys, prefixes)

  if (typeof window !== 'undefined' && (keys.length > 0 || prefixes.length > 0)) {
    try {
      await fetch('/api/cache', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'invalidate', keys, prefixes }),
      })
    } catch {
      // Ignore
    }
  }
}
