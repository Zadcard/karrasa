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
  /** worked out from the user's weekly timetable ("quiz in the next lecture"), or set by hand */
  src?: 'timetable' | 'user'
  /** the group this date is for, when the email says */
  group?: string | null
  /** the room or hall the email names, if any */
  room?: string | null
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

export type SlotKind = 'lecture' | 'section' | 'lab'
/** One weekly class in the user's timetable. day: 0 = Sunday … 6 = Saturday; times are "HH:mm". */
export interface ClassSlot {
  id: string
  course: string
  kind: SlotKind
  day: number
  start: string
  end: string
  group?: string
  room?: string
}
