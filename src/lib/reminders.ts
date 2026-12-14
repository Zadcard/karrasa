import type { Extracted } from '../types'
import { dateTitle, whenToDate } from './dates'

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

export type CalPref = 'apple' | 'google'
const isAndroid = () => /android/i.test(navigator.userAgent)
export const calPref = (): CalPref => (localStorage.getItem('calendar') as CalPref) || (isAndroid() ? 'google' : 'apple')
export const setCalPref = (v: CalPref) => localStorage.setItem('calendar', v)
export const alertPref = () => localStorage.getItem('alert_default') || '1440,60'
export const setAlertPref = (v: string) => localStorage.setItem('alert_default', v)
/** Chrome on a Mac saves .ics files instead of opening Calendar; Safari opens them directly. */
export const macChrome = () => /Macintosh/.test(navigator.userAgent) && /Chrome\//.test(navigator.userAgent) && !/Edg\//.test(navigator.userAgent)

export function reminderInput(e: Extracted, mail: { subject: string; fromName: string; webLink?: string }, title?: string, alarms = alertPref()): ReminderInput {
  return { title: title || dateTitle(e), e, alarmMins: alarms.split(',').map(Number), notes: `${mail.subject}\n${mail.fromName}\n${mail.webLink || ''}` }
}

/** One tap: straight into the calendar the user picked. */
export function openInCalendar(r: ReminderInput, pref = calPref()) {
  if (pref === 'google') window.open(googleCalUrl(r), '_blank', 'noopener')
  else location.href = icsUrl(r)
}
