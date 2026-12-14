import type { SenderRule } from '../types'
import { currentProvider, getToken } from './auth'
import { db } from './db'

/**
 * Keeps your settings, timetable, group, fixed senders and Gemini key in your own Google account,
 * in the Drive "app data" space: a hidden folder only this app can see, which doesn't use your Drive's visible files.
 * Sign in on another phone or browser with the same account and everything comes back.
 */
const KEYS = ['gemini_key', 'gemini_model', 'timetable', 'my_groups', 'about', 'calendar', 'alert_default', 'lang', 'theme', 'sync_spam', 'window_days', 'ics_tip']
const FILE = 'karrasa-settings.json'
const LAST = 'cloud_last' // what this device last saw in the cloud, to tell local changes from remote ones
const API = 'https://www.googleapis.com'

interface Snapshot { keys: Record<string, string>; senders: SenderRule[] }

async function snapshot(): Promise<Snapshot> {
  const keys: Record<string, string> = {}
  for (const k of KEYS) { const v = localStorage.getItem(k); if (v !== null && v !== '') keys[k] = v }
  const senders = (await db.senders()).sort((a, b) => a.email.localeCompare(b.email))
  return { keys, senders }
}
const canon = (s: Snapshot) => JSON.stringify([Object.keys(s.keys || {}).sort().map((k) => [k, s.keys[k]]), (s.senders || []).map((r) => [r.email, r.category, r.label || ''])])
const same = (a: Snapshot, b: Snapshot) => canon(a) === canon(b)

let fileId: string | null = null
let off = false // Drive refused (API off or permission missing): stop trying until next start

async function drive(path: string, init: RequestInit = {}) {
  const r = await fetch(API + path, { ...init, headers: { Authorization: `Bearer ${await getToken()}`, ...(init.headers || {}) } })
  if (r.status === 401 || r.status === 403) { off = true; throw new Error(`Drive ${r.status}: ${(await r.text()).slice(0, 200)}`) }
  if (!r.ok) throw new Error(`Drive ${r.status}`)
  return r
}

async function findFile() {
  if (fileId) return fileId
  const q = encodeURIComponent(`name='${FILE}'`)
  const j = await (await drive(`/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id)&pageSize=1`)).json()
  fileId = j.files?.[0]?.id || null
  return fileId
}

async function read(): Promise<Snapshot | null> {
  const id = await findFile()
  if (!id) return null
  return (await drive(`/drive/v3/files/${id}?alt=media`)).json()
}

async function write(s: Snapshot) {
  const body = JSON.stringify({ ...s, at: Date.now() })
  const id = await findFile()
  if (id) {
    await drive(`/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body })
  } else {
    const b = 'karrasa' + Math.random().toString(36).slice(2)
    const multipart = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: FILE, parents: ['appDataFolder'] })}\r\n`
      + `--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`
    const j = await (await drive('/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body: multipart })).json()
    fileId = j.id
  }
  const { keys, senders } = s
  localStorage.setItem(LAST, JSON.stringify({ keys, senders }))
}

async function apply(s: Snapshot) {
  for (const k of KEYS) {
    if (s.keys[k] !== undefined) localStorage.setItem(k, s.keys[k])
  }
  const have = new Set((await db.senders()).map((x) => x.email))
  for (const r of s.senders || []) if (!have.has(r.email)) await db.putSender(r)
  for (const e of have) if (!(s.senders || []).some((r) => r.email === e)) await db.delSender(e)
  localStorage.setItem(LAST, JSON.stringify({ keys: s.keys, senders: s.senders || [] }))
}

const lastSeen = (): Snapshot | null => { try { return JSON.parse(localStorage.getItem(LAST) || 'null') } catch { return null } }

/**
 * At start: bring this device up to date with the cloud copy. Returns true when something changed here
 * (the app then reloads once so the new language, timetable and key take effect).
 */
export async function cloudPull(): Promise<boolean> {
  if (currentProvider() !== 'google' || off) return false
  try {
    const remote = await read()
    const local = await snapshot()
    const last = lastSeen()
    if (!remote) { await write(local); return false }
    const remoteSnap: Snapshot = { keys: remote.keys || {}, senders: remote.senders || [] }
    if (same(remoteSnap, local)) { localStorage.setItem(LAST, JSON.stringify(local)); return false }
    if (last && !same(last, local) && same(last, remoteSnap)) { await write(local); return false } // only this device changed
    if (last && !same(last, local)) {
      // both changed since last time: keep the cloud copy but don't lose keys only this device has
      const merged: Snapshot = { keys: { ...local.keys, ...remoteSnap.keys }, senders: remoteSnap.senders }
      await apply(merged); await write(merged); return true
    }
    // a fresh device, or only the cloud changed
    const merged: Snapshot = { keys: { ...local.keys, ...remoteSnap.keys }, senders: remoteSnap.senders.length ? remoteSnap.senders : local.senders }
    await apply(merged)
    if (!same(merged, remoteSnap)) await write(merged)
    return true
  } catch (e) {
    console.warn('[cloud] pull', e)
    return false
  }
}

let pushing = false
/** Saves this device's settings to the cloud when they changed. Cheap to call often. */
export async function cloudPush() {
  if (currentProvider() !== 'google' || off || pushing) return
  pushing = true
  try {
    const local = await snapshot()
    const last = lastSeen()
    if (!last || !same(last, local)) await write(local)
  } catch (e) {
    console.warn('[cloud] push', e)
  } finally { pushing = false }
}

/** Whether cloud saving works for this sign-in (false when Drive refused). */
export const cloudOn = () => currentProvider() === 'google' && !off
