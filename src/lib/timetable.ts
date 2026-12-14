import type { ClassSlot, DateKind, Extracted, SlotKind } from '../types'
import { kindLabel, ymd } from './dates'

const KEY = 'timetable'
export function getSlots(): ClassSlot[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] }
}
export const saveSlots = (s: ClassSlot[]) => localStorage.setItem(KEY, JSON.stringify(s))
export const newSlot = (prev?: ClassSlot): ClassSlot => ({
  id: Math.random().toString(36).slice(2, 10), course: prev?.course || '', kind: prev?.kind || 'lecture',
  day: prev?.day ?? 0, start: prev?.start || '09:00', end: prev?.end || '10:30',
})

// "quiz in the next lecture", "next week's section", "في المحاضرة الجاية"
const NEXT: { re: RegExp; kind: SlotKind }[] = [
  { re: /\bnext(?:\s+week'?s?)?\s+(?:lecture|class)\b|(?:ال)?محاضرة\s+(?:الجاية|الجايه|القادمة|القادمه|اللي\s+جاية)/i, kind: 'lecture' },
  { re: /\bnext(?:\s+week'?s?)?\s+(?:section|tutorial|tut)\b|(?:ال)?سكشن\s+(?:الجاي|القادم|اللي\s+جاي)/i, kind: 'section' },
  { re: /\bnext(?:\s+week'?s?)?\s+lab\b|(?:اللاب|المعمل)\s+(?:الجاي|القادم|اللي\s+جاي)/i, kind: 'lab' },
]

export const mentionsNextClass = (text: string) => NEXT.some((n) => n.re.test(text))

const norm = (s: string) => s.toLowerCase().replace(/[\s_-]+/g, '')
const codeOf = (s: string) => s.match(/[a-z]{2,4}\s?-?\d{3}[a-z]?/i)?.[0]

/** Which of the user's courses this text is about: by course code (CS315x) or by name. */
function coursesIn(text: string, slots: ClassSlot[]) {
  const t = norm(text)
  const names = [...new Set(slots.map((s) => s.course.trim()).filter(Boolean))]
  const hit = names.filter((n) => {
    const code = codeOf(n)
    return t.includes(norm(n)) || (code && t.includes(norm(code)))
  })
  if (hit.length) return hit
  return names.length === 1 ? names : []
}

function nextOccurrence(slot: ClassSlot, after: Date) {
  const [h, m] = slot.start.split(':').map(Number)
  const d = new Date(after)
  d.setHours(h, m || 0, 0, 0)
  d.setDate(d.getDate() + ((slot.day - after.getDay() + 7) % 7))
  if (d <= after) d.setDate(d.getDate() + 7)
  return d
}

/** Turns "next lecture" / "next section" in an email into the real date and time from the timetable. */
export function resolveNextClass(text: string, sent: number, slots = getSlots()): Extracted | null {
  if (!slots.length) return null
  const found = NEXT.map((n) => ({ ...n, m: n.re.exec(text) })).filter((n) => n.m).sort((a, b) => a.m!.index - b.m!.index)[0]
  if (!found) return null
  const courses = coursesIn(text, slots)
  if (!courses.length) return null
  const mine = slots.filter((s) => courses.includes(s.course.trim()))
  // sections and labs are often used interchangeably
  let pool = mine.filter((s) => s.kind === found.kind)
  if (!pool.length && found.kind !== 'lecture') pool = mine.filter((s) => s.kind !== 'lecture')
  if (!pool.length) return null
  const after = new Date(sent)
  const best = pool.map((s) => ({ s, d: nextOccurrence(s, after) })).sort((a, b) => +a.d - +b.d)[0]
  const idx = found.m!.index
  const near = text.slice(Math.max(0, idx - 160), idx + 160)
  const kind: DateKind = /quiz|كويز/i.test(near) ? 'quiz' : /exam|امتحان/i.test(near) ? 'exam'
    : /deadline|due|submi|deliver|تسليم/i.test(near) ? 'deadline' : 'lecture'
  return {
    title: `${best.s.course.trim()} ${kindLabel(kind)}`, kind, when: `${ymd(best.d)}T${best.s.start}`, allDay: false, src: 'timetable',
  }
}

/** Puts the timetable answer in place of the guess about the same class. Other dates (deadlines etc.) stay. */
export function withTimetable(text: string, sent: number, dates: Extracted[]): Extracted[] {
  const kept = dates.filter((d) => d.src !== 'timetable')
  const r = resolveNextClass(text, sent)
  if (!r) return kept
  return [r, ...kept.filter((d) => !(d.kind === r.kind || d.kind === 'lecture' || (d.guessed && d.kind !== 'deadline')))]
}

/** For the AI prompt, so Gemini resolves "next lecture" the same way. */
export function timetableForPrompt() {
  const slots = getSlots().filter((s) => s.course.trim())
  if (!slots.length) return ''
  const day = (n: number) => new Date(2026, 11, 13 + n).toLocaleDateString('en-US', { weekday: 'long' })
  return `\nThe student's weekly timetable: ${slots.map((s) => `${s.course} ${s.kind} on ${day(s.day)} ${s.start}-${s.end}`).join('; ')}.
When an email mentions the next lecture, section or lab of a course, use the next matching timetable slot after the email was sent, with its start time.`
}
