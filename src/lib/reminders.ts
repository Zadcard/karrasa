import type { Extracted } from '../types'
import { whenToDate } from './dates'

const utc = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const dateOnly = (s: string) => s.slice(0, 10).replace(/-/g, '')

export interface ReminderInput { title: string; e: Extracted; alarmMins: number[]; notes: string }

function range(r: ReminderInput) {
  const start = whenToDate(r.e)
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  return { start, end }
}

/** Link to our serverless /api/ics: iPhone Safari and Android both open text/calendar responses as "add to calendar". */
export function icsUrl(r: ReminderInput) {
  const { start, end } = range(r)
  const p = new URLSearchParams({ title: r.title, notes: r.notes.slice(0, 600), alarms: r.alarmMins.join(',') })
  if (r.e.allDay) { p.set('date', dateOnly(r.e.when)) } else { p.set('start', utc(start)); p.set('end', utc(end)) }
  return `/api/ics?${p}`
}

export function googleCalUrl(r: ReminderInput) {
  const { start, end } = range(r)
  const dates = r.e.allDay
    ? `${dateOnly(r.e.when)}/${dateOnly(new Date(start.getTime() + 864e5).toISOString())}`
    : `${utc(start)}/${utc(end)}`
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: r.title, dates, details: r.notes.slice(0, 1000) })
}
