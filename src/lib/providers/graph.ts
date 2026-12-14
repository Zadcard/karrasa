import type { Provider, RawMail } from './types'
import { api } from './http'
import { htmlToText } from './gmail'

const B = 'https://graph.microsoft.com/v1.0/me'
const fid = (f: 'inbox' | 'spam') => (f === 'spam' ? 'junkemail' : 'inbox')
type GMsg = { id: string; subject: string; bodyPreview: string; receivedDateTime: string; isRead: boolean; webLink: string; from?: { emailAddress: { name: string; address: string } } }

// Graph returns metadata while listing, so we keep it from listIds for fetchMeta.
const cache = new Map<string, RawMail>()

export const graph: Provider = {
  async profile() {
    const p = await api<{ mail: string | null; userPrincipalName: string }>(`${B}?$select=mail,userPrincipalName`)
    return { email: (p.mail || p.userPrincipalName).toLowerCase() }
  },
  async listIds(folder, since) {
    const ids: string[] = []
    const sel = 'id,subject,bodyPreview,receivedDateTime,isRead,webLink,from'
    let url: string | undefined = `${B}/mailFolders/${fid(folder)}/messages?$select=${sel}&$top=100&$orderby=receivedDateTime desc&$filter=receivedDateTime ge ${new Date(since).toISOString()}`
    while (url) {
      const r: { value: GMsg[]; '@odata.nextLink'?: string } = await api(url)
      for (const m of r.value) {
        ids.push(m.id)
        cache.set(m.id, {
          id: m.id, folder, fromName: m.from?.emailAddress.name || m.from?.emailAddress.address || '؟',
          fromEmail: (m.from?.emailAddress.address || '').toLowerCase(), subject: m.subject || '(من غير عنوان)',
          snippet: m.bodyPreview, date: Date.parse(m.receivedDateTime), unread: !m.isRead, webLink: m.webLink,
        })
      }
      url = r['@odata.nextLink']
    }
    return ids
  },
  async fetchMeta(_folder, ids, onProgress) {
    onProgress?.(ids.length)
    return ids.map((id) => cache.get(id)!).filter(Boolean)
  },
  async body(id) {
    const m = await api<{ body: { contentType: string; content: string } }>(`${B}/messages/${id}?$select=body`, {
      headers: { Prefer: 'outlook.body-content-type="text"' },
    })
    return m.body.contentType === 'html' ? htmlToText(m.body.content) : m.body.content.trim()
  },
  async folderTotal(folder) {
    const f = await api<{ totalItemCount: number }>(`${B}/mailFolders/${fid(folder)}?$select=totalItemCount`)
    return f.totalItemCount
  },
}
