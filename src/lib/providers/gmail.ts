import type { Provider, RawMail } from './types'
import { api, pool } from './http'

const B = 'https://gmail.googleapis.com/gmail/v1/users/me'
type Hdr = { name: string; value: string }
type Part = { mimeType: string; body?: { data?: string }; parts?: Part[] }

function parseFrom(v: string) {
  const m = v.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>/)
  return m ? { name: m[1].trim() || m[2], email: m[2].toLowerCase() } : { name: v, email: v.toLowerCase().trim() }
}
const b64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))
export const htmlToText = (h: string) => {
  const d = new DOMParser().parseFromString(h.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|tr|h\d)>/gi, '\n'), 'text/html')
  return (d.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim()
}
function findPart(p: Part, type: string): string | null {
  if (p.mimeType === type && p.body?.data) return b64(p.body.data)
  for (const c of p.parts || []) { const r = findPart(c, type); if (r) return r }
  return null
}

let email = ''
export const gmail: Provider = {
  async profile() {
    const p = await api<{ emailAddress: string }>(`${B}/profile`)
    email = p.emailAddress
    return { email }
  },
  async listIds(folder, since) {
    const ids: string[] = []
    let page: string | undefined
    const q = `after:${Math.floor(since / 1000)}`
    do {
      const u = new URLSearchParams({ labelIds: folder === 'spam' ? 'SPAM' : 'INBOX', maxResults: '500', q })
      if (folder === 'spam') u.set('includeSpamTrash', 'true')
      if (page) u.set('pageToken', page)
      const r = await api<{ messages?: { id: string }[]; nextPageToken?: string }>(`${B}/messages?${u}`)
      ids.push(...(r.messages || []).map((m) => m.id))
      page = r.nextPageToken
    } while (page)
    return ids
  },
  async fetchMeta(folder, ids, onProgress) {
    return pool(ids, 10, async (id): Promise<RawMail> => {
      const m = await api<{ id: string; threadId: string; snippet: string; internalDate: string; labelIds?: string[]; payload: { headers: Hdr[] } }>(
        `${B}/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`)
      const h = (n: string) => m.payload.headers.find((x) => x.name.toLowerCase() === n)?.value || ''
      const f = parseFrom(h('from'))
      const txt = document.createElement('textarea'); txt.innerHTML = m.snippet
      return {
        id: m.id, folder, fromName: f.name, fromEmail: f.email, subject: h('subject') || '(من غير عنوان)',
        snippet: txt.value, date: Number(m.internalDate), unread: !!m.labelIds?.includes('UNREAD'),
        webLink: `https://mail.google.com/mail/?authuser=${encodeURIComponent(email)}#all/${m.threadId}`,
      }
    }, onProgress)
  },
  async body(id) {
    const m = await api<{ payload: Part }>(`${B}/messages/${id}?format=full`)
    const plain = findPart(m.payload, 'text/plain')
    if (plain && plain.trim().length > 20) return plain.trim()
    const html = findPart(m.payload, 'text/html')
    return html ? htmlToText(html) : plain || ''
  },
  async folderTotal(folder) {
    const l = await api<{ messagesTotal: number }>(`${B}/labels/${folder === 'spam' ? 'SPAM' : 'INBOX'}`)
    return l.messagesTotal
  },
}
