import { getToken } from '../auth'

export async function api<T>(url: string, init: RequestInit = {}, tries = 4): Promise<T> {
  const token = await getToken()
  const r = await fetch(url, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` } })
  if ((r.status === 429 || r.status >= 500) && tries > 0) {
    const wait = Number(r.headers.get('Retry-After')) * 1000 || (5 - tries) * 1500
    await new Promise((res) => setTimeout(res, wait))
    return api<T>(url, init, tries - 1)
  }
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`)
  return r.json() as Promise<T>
}

export async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>, onDone?: (k: number) => void) {
  const out: R[] = new Array(items.length)
  let i = 0, done = 0
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const k = i++
      out[k] = await fn(items[k])
      onDone?.(++done)
    }
  }))
  return out
}
