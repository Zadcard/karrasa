import type { DateKind, Extracted } from '../types'
import { getLang, locale, t, type Key } from './i18n'

const MONTHS: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  يناير: 0, فبراير: 1, مارس: 2, ابريل: 3, أبريل: 3, مايو: 4, يونيو: 5, يوليو: 6, اغسطس: 7, أغسطس: 7, سبتمبر: 8, اكتوبر: 9, أكتوبر: 9, نوفمبر: 10, ديسمبر: 11 }
const DAYS: Record<string, number> = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
  الأحد: 0, الاحد: 0, الاثنين: 1, الإثنين: 1, التلات: 2, الثلاثاء: 2, الاربع: 3, الأربعاء: 3, الاربعاء: 3, الخميس: 4, الجمعة: 5, السبت: 6 }

const pad = (n: number) => String(n).padStart(2, '0')
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function kindOf(t: string): DateKind {
  if (/quiz|كويز/i.test(t)) return 'quiz'
  if (/exam|midterm|final|امتحان|ميد/i.test(t)) return 'exam'
  if (/deadline|due|submi|تسليم/i.test(t)) return 'deadline'
  if (/assignment|task|project|sheet|تكليف|مشروع|شيت/i.test(t)) return 'task'
  if (/lecture|section|lab|محاضر|سكشن/i.test(t)) return 'lecture'
  return 'other'
}
export const kindLabel = (k: DateKind) => t(`k_${k}` as Key)
export const hasArabic = (s?: string | null) => !!s && /[\u0600-\u06FF]/.test(s)
/** Titles saved by older versions (or by AI while the app was in Arabic) fall back to the kind label in English mode. */
export const dateTitle = (e: Extracted) => (e.title && !(getLang() === 'en' && hasArabic(e.title)) ? e.title : kindLabel(e.kind))

/** Offline fallback when AI is off: finds explicit dates in text. Results are marked guessed so the user confirms them. */
export function guessDates(text: string, received: number): Extracted[] {
  const out: Extracted[] = []
  const base = new Date(received)
  const add = (d: Date, idx: number) => {
    if (isNaN(+d)) return
    if (d < new Date(base.getFullYear(), base.getMonth(), base.getDate() - 1)) d.setFullYear(d.getFullYear() + 1)
    // look only inside the sentence holding the date, so one sentence's time/kind doesn't leak into another
    const from = Math.max(text.lastIndexOf('.', idx - 1), text.lastIndexOf('\n', idx - 1), idx - 120) + 1
    const ends = ['.', '\n'].map((c) => text.indexOf(c, idx)).filter((n) => n > 0)
    const ctx = text.slice(from, Math.min(idx + 80, ...ends.map((n) => n + 0), text.length))
    const tm = ctx.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|ص|م)\b/i)
    let when = ymd(d), allDay = true
    if (tm) {
      let h = Number(tm[1]) % 12
      if (/pm|م/i.test(tm[3])) h += 12
      when += `T${pad(h)}:${tm[2] || '00'}`; allDay = false
    }
    const k = kindOf(ctx)
    if (!out.some((o) => o.when === when)) out.push({ title: '', kind: k, when, allDay, guessed: true })
  }
  for (const m of text.matchAll(/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/g)) {
    const [dd, mm] = [Number(m[1]), Number(m[2])]
    if (dd > 31 || mm > 12 || mm < 1) continue
    const y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : base.getFullYear()
    add(new Date(y, mm - 1, dd), m.index!)
  }
  const mon = Object.keys(MONTHS).join('|')
  for (const m of text.matchAll(new RegExp(`(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${mon})[a-z]*|(${mon})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?`, 'gi'))) {
    const day = Number(m[1] || m[4]); const mo = MONTHS[(m[2] || m[3]).toLowerCase().slice(0, /[a-z]/i.test(m[2] || m[3]) ? 3 : 20)]
    if (mo !== undefined && day <= 31) add(new Date(base.getFullYear(), mo, day), m.index!)
  }
  for (const m of text.matchAll(new RegExp(`(?:next |this |on |يوم )?(${Object.keys(DAYS).join('|')})`, 'gi'))) {
    const target = DAYS[m[1].toLowerCase()]; if (target === undefined) continue
    const d = new Date(base); d.setDate(d.getDate() + ((target - d.getDay() + 7) % 7 || 7))
    add(d, m.index!)
  }
  return out.slice(0, 4)
}

export function whenToDate(e: Extracted) {
  return e.allDay ? new Date(e.when + 'T09:00') : new Date(e.when)
}

export function prettyWhen(e: Extracted) {
  const d = whenToDate(e)
  const day = d.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'short' })
  const sep = locale() === 'ar-EG' ? '، ' : ', '
  return e.allDay ? day : day + sep + d.toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' })
}

export function relDay(e: Extracted) {
  const d = whenToDate(e); const now = new Date()
  const diff = Math.round((new Date(ymd(d)).getTime() - new Date(ymd(now)).getTime()) / 864e5)
  if (diff === 0) return t('today')
  if (diff === 1) return t('tomorrow')
  if (diff > 1 && diff < 7) return t('inDays', { n: diff })
  return d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' })
}

/** For lists: a date without its own title borrows the email subject so "Task" alone never shows. */
export const dateTitleFor = (e: Extracted, subject: string) => {
  const own = dateTitle(e)
  return own !== kindLabel(e.kind) ? own : `${own}: ${subject}`
}
