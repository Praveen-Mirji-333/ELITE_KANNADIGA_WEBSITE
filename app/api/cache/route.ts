import { NextRequest, NextResponse } from 'next/server'
import {
  cacheDel,
  cacheDelPrefix,
  cacheGet,
  cacheSet,
  getCacheBackendName,
} from '../../../lib/redis'

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get('key')?.trim()
  if (!key) {
    return NextResponse.json({ hit: false, error: 'Missing cache key' }, { status: 400 })
  }

  const data = await cacheGet(key)
  if (data === null) {
    return NextResponse.json(
      { hit: false, backend: getCacheBackendName() },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  }

  return NextResponse.json(
    { hit: true, data, backend: getCacheBackendName() },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
      },
    }
  )
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const action = body?.action

    if (action === 'set') {
      const key = typeof body.key === 'string' ? body.key.trim() : ''
      if (!key) {
        return NextResponse.json({ success: false, error: 'Missing key' }, { status: 400 })
      }
      const ttlSeconds =
        typeof body.ttlSeconds === 'number' && body.ttlSeconds > 0
          ? Math.min(body.ttlSeconds, 3600)
          : 120
      await cacheSet(key, body.data, ttlSeconds)
      return NextResponse.json({ success: true, backend: getCacheBackendName() })
    }

    if (action === 'invalidate') {
      const keys: string[] = Array.isArray(body.keys) ? body.keys : []
      const prefixes: string[] = Array.isArray(body.prefixes) ? body.prefixes : []
      await Promise.all([
        ...keys.map((k) => cacheDel(k)),
        ...prefixes.map((p) => cacheDelPrefix(p)),
      ])
      return NextResponse.json({ success: true, backend: getCacheBackendName() })
    }

    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 })
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Cache operation failed' },
      { status: 500 }
    )
  }
}
