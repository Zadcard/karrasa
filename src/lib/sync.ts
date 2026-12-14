import type { Mail, SenderRule } from '../types'
import { db } from './db'
import { currentProvider } from './auth'
import { gmail } from './providers/gmail'
import { graph } from './providers/graph'
import type { Provider } from './providers/types'
import { ruleClassify, isKeywordReason } from './classify'
import { t } from './i18n'
import { aiOn, classifyBatch } from './ai'
import { guessDates } from './dates'

export const provider = (): Provider => (currentProvider() === 'microsoft' ? graph : gmail)

export interface SyncState {
  phase: 'idle' | 'listing' | 'fetching' | 'ai' | 'done' | 'error'
  done?: number
  total?: number
  message?: string
}
export interface SyncReport { at: number; inboxServer: number | null; inboxLocal: number; spamFound: number; windowDays: number; newCount: number }

export const windowDays = () => Number(localStorage.getItem('window_days') || 120)
export const syncSpam = () => localStorage.getItem('sync_spam') !== '0'
export const uniDomain = () => (localStorage.getItem('email') || '').split('@')[1] || ''

export async function senderMap() {
  return new Map((await db.senders()).map((s): [string, SenderRule] => [s.email, s]))
}

/** onChunk fires after each saved batch so the list fills in while the first sync is still running. */
export async function syncAll(onState: (s: SyncState) => void, onChunk?: () => void): Promise<SyncReport> {
  const p = provider()
  if (!localStorage.getItem('email')) localStorage.setItem('email', (await p.profile()).email)
  const days = windowDays()
  const since = Date.now() - days * 864e5
  const known = await db.mailIds()
  const senders = await senderMap()
  const folders: ('inbox' | 'spam')[] = syncSpam() ? ['inbox', 'spam'] : ['inbox']
  let newCount = 0, inboxLocal = 0, spamFound = 0

  for (const folder of folders) {
    onState({ phase: 'listing', message: t(folder === 'spam' ? 'syncSpam' : 'syncListing') })
    const ids = await p.listIds(folder, since)
    if (folder === 'inbox') inboxLocal = ids.length
    else spamFound = ids.length
    const fresh = ids.filter((id) => !known.has(id))
    onState({ phase: 'fetching', done: 0, total: fresh.length })
    // fetch in chunks so progress is saved even if the phone locks mid-sync
    for (let i = 0; i < fresh.length; i += 60) {
      const raws = await p.fetchMeta(folder, fresh.slice(i, i + 60), (n) => onState({ phase: 'fetching', done: i + n, total: fresh.length }))
      const mails: Mail[] = raws.map((r) => {
        const c = ruleClassify(r, senders, uniDomain())
        return {
          id: r.id, provider: currentProvider()!, folder, fromName: r.fromName, fromEmail: r.fromEmail, subject: r.subject,
          snippet: r.snippet, date: r.date, seen: !r.unread, webLink: r.webLink,
          category: c.category, catSource: c.source, catReason: c.reason,
          dates: !aiOn() && c.category === 'study' ? guessDates(`${r.subject}\n${r.snippet}`, r.date) : [],
        }
      })
      await db.putMails(mails)
      newCount += mails.length
      onChunk?.()
    }
  }

  const inboxServer = await p.folderTotal('inbox').catch(() => null)
  const report: SyncReport = { at: Date.now(), inboxServer, inboxLocal, spamFound, windowDays: days, newCount }
  await db.set('last_sync', report)
  if (aiOn()) await aiPass(onState, onChunk)
  onState({ phase: 'done' })
  return report
}

/** Ask Gemini to classify everything it hasn't seen yet. Free tier is rate limited, so go in small batches with a pause. */
export async function aiPass(onState: (s: SyncState) => void, onChunk?: () => void) {
  const todo = (await db.allMails()).filter((m) => !m.aiTried && m.catSource !== 'user' && m.catSource !== 'sender')
  for (let i = 0; i < todo.length; i += 20) {
    onState({ phase: 'ai', done: i, total: todo.length })
    const batch = todo.slice(i, i + 20)
    let res
    try { res = await classifyBatch(batch) } catch (e) {
      if (String(e).includes('RATE')) { await new Promise((r) => setTimeout(r, 30000)); i -= 20; continue }
      onState({ phase: 'error', message: t('errAi', { e: String(e).slice(0, 160) }) }); return
    }
    const byId = new Map(res.map((r) => [r.id, r]))
    for (const m of batch) {
      const r = byId.get(m.id)
      m.aiTried = true
      if (r && ['study', 'cs', 'other'].includes(r.category)) {
        // Never let AI demote something the keyword rules flagged as coursework: a false alarm beats a missed quiz.
        if (!(m.category === 'study' && r.category === 'other' && isKeywordReason(m.catReason))) { m.category = r.category; m.catSource = 'ai'; m.catReason = r.reason }
        if (r.dates?.length) m.dates = r.dates
      }
    }
    await db.putMails(batch)
    onChunk?.()
    if (i + 20 < todo.length) await new Promise((r) => setTimeout(r, 7000))
  }
}
