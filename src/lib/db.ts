import { openDB, type DBSchema } from 'idb'
import type { Mail, SenderRule } from '../types'

interface Schema extends DBSchema {
  mails: { key: string; value: Mail; indexes: { date: number } }
  senders: { key: string; value: SenderRule }
  kv: { key: string; value: unknown }
}

// demo data lives in its own database so it never mixes with real mail
const DB_NAME = new URLSearchParams(location.search).has('demo') ? 'uni-inbox-demo' : 'uni-inbox'
const dbp = openDB<Schema>(DB_NAME, 1, {
  upgrade(db) {
    const m = db.createObjectStore('mails', { keyPath: 'id' })
    m.createIndex('date', 'date')
    db.createObjectStore('senders', { keyPath: 'email' })
    db.createObjectStore('kv')
  },
})

export const db = {
  async allMails() {
    const all = await (await dbp).getAllFromIndex('mails', 'date')
    return all.reverse()
  },
  async getMail(id: string) { return (await dbp).get('mails', id) },
  async putMail(m: Mail) { await (await dbp).put('mails', m) },
  async putMails(ms: Mail[]) {
    const tx = (await dbp).transaction('mails', 'readwrite')
    await Promise.all([...ms.map((m) => tx.store.put(m)), tx.done])
  },
  async mailIds() { return new Set(await (await dbp).getAllKeys('mails')) },
  async senders() { return (await dbp).getAll('senders') },
  async putSender(s: SenderRule) { await (await dbp).put('senders', s) },
  async delSender(email: string) { await (await dbp).delete('senders', email) },
  async get<T>(k: string) { return (await (await dbp).get('kv', k)) as T | undefined },
  async set(k: string, v: unknown) { await (await dbp).put('kv', v, k) },
  /** Older builds wrote demo mails (ids d1..d8) into the real database: remove them. */
  async dropOldDemo() {
    const d = await dbp
    await Promise.all(['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8'].map((id) => d.delete('mails', id)))
  },
  async clearAll() {
    const d = await dbp
    await Promise.all([d.clear('mails'), d.clear('senders'), d.clear('kv')])
  },
}
