export interface RawMail {
  id: string
  folder: 'inbox' | 'spam'
  fromName: string
  fromEmail: string
  subject: string
  snippet: string
  date: number
  unread: boolean
  webLink?: string
}

export interface Provider {
  profile(): Promise<{ email: string }>
  /** Every message id in the folder received after `since`, newest first. Must page to the end: nothing may be skipped. */
  listIds(folder: 'inbox' | 'spam', since: number): Promise<string[]>
  /** Metadata for the given ids (Graph gets it during listing, Gmail needs one call per message). */
  fetchMeta(folder: 'inbox' | 'spam', ids: string[], onProgress?: (n: number) => void): Promise<RawMail[]>
  body(id: string): Promise<string>
  folderTotal(folder: 'inbox' | 'spam'): Promise<number | null>
}
