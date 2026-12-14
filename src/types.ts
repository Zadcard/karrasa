export type Category = 'study' | 'cs' | 'other'
export type ProviderId = 'google' | 'microsoft'
export type DateKind = 'quiz' | 'exam' | 'deadline' | 'task' | 'lecture' | 'event' | 'other'

export interface Extracted {
  title: string
  kind: DateKind
  /** local date-time "YYYY-MM-DDTHH:mm" or date "YYYY-MM-DD" */
  when: string
  allDay: boolean
  guessed?: boolean
}

export interface Mail {
  id: string
  provider: ProviderId
  folder: 'inbox' | 'spam'
  fromName: string
  fromEmail: string
  subject: string
  snippet: string
  date: number
  seen: boolean
  webLink?: string
  category: Category
  catSource: 'rule' | 'ai' | 'user' | 'sender'
  catReason?: string
  dates: Extracted[]
  aiTried?: boolean
  body?: string
  summary?: string[]
  action?: string | null
}

export interface SenderRule {
  email: string
  category: Category
  label?: string
}
