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
  const kept = dates.filter((d) => d.src !== 'timetable').map((d) => (d.src === 'user' ? d : { ...d, when: sensibleWhen(d.when) }))
  const r = resolveNextClass(text, sent)
  if (!r) return kept
  return [r, ...kept.filter((d) => !(d.kind === r.kind || d.kind === 'lecture' || (d.guessed && d.kind !== 'deadline')))]
}

/** For the AI prompt, so Gemini resolves "next lecture" the same way. */
export function timetableForPrompt() {
  const slots = getSlots().filter((s) => s.course.trim())
  if (!slots.length) return ''
  const day = (n: number) => new Date(2026, 11, 13 + n).toLocaleDateString('en-US', { weekday: 'long' })
  return `\nThe student's weekly timetable: ${slots.map((s) => `${s.course} ${s.kind} on ${day(s.day)} ${s.start}-${s.end}${s.room ? ` in room ${s.room}` : ''}`).join('; ')}.
When an email mentions the next lecture, section or lab of a course, use the next matching timetable slot after the email was sent, with its start time.`
}

// ---------- groups ----------
export const myGroups = () => (localStorage.getItem('my_groups') || '').split(/[,،\s]+/).map((g) => g.trim()).filter(Boolean)
export const setMyGroups = (v: string) => localStorage.setItem('my_groups', v)

const normG = (g: string) => g.toUpperCase().replace(/^(G|GROUP|GRP)\s*/i, '').replace(/\s+/g, '')
/** "1" matches "1A" (a lecture group holds its sections); "1A" doesn't match "1B". */
export function sameGroup(a: string, b: string) {
  const x = normG(a), y = normG(b)
  if (x === y) return true
  const nx = x.match(/^\d+/)?.[0], ny = y.match(/^\d+/)?.[0]
  return !!nx && nx === ny && (x === nx || y === ny)
}

/** Groups an email talks about: "Group 3", "G2", "Grp 1B", "جروب 3", "مجموعة 2". */
export function groupsIn(text: string): string[] {
  const out = new Set<string>()
  for (const m of text.matchAll(/\b(?:group|grp)s?\s*(?:no\.?|#|:)?\s*(\d{1,2}[A-Za-z]?)\b|\bG(\d{1,2}[A-Za-z]?)\b|(?:جروب|مجموعة|مجموعه)\s*(\d{1,2})/gi))
    out.add((m[1] || m[2] || m[3]).toUpperCase())
  return [...out]
}

/** 'mine' / 'other' when the email names groups and the user set theirs, else null. */
export function groupFit(text: string, explicit?: string | null): { fit: 'mine' | 'other'; groups: string[] } | null {
  const mine = myGroups()
  const groups = explicit ? [explicit] : groupsIn(text)
  if (!mine.length || !groups.length) return null
  return { fit: groups.some((g) => mine.some((m) => sameGroup(g, m))) ? 'mine' : 'other', groups }
}

// ---------- hours that make sense ----------
/** University hours: a bare 1:00–7:59 means afternoon (13:00–19:59); 8–11 is morning, 12 is noon. */
export function sensibleTime(hhmm: string) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm)
  if (!m) return hhmm
  const h = Number(m[1])
  return h >= 1 && h <= 7 ? `${h + 12}:${m[2]}` : `${m[1].padStart(2, '0')}:${m[2]}`
}
export const sensibleWhen = (when: string) => (when.length >= 16 ? when.slice(0, 11) + sensibleTime(when.slice(11, 16)) + when.slice(16) : when)

// ---------- rooms ----------
const normRoom = (r: string) => r.toUpperCase().replace(/^(ROOM|HALL|RM|قاعة|قاعه|مدرج)\s*/i, '').replace(/[\s#._-]+/g, '')

/** Your timetable classes whose room the email names ("Room B201", "Hall 5", "قاعة 3"). */
export function slotsInRoom(text: string, room?: string | null, slots = getSlots()): ClassSlot[] {
  const t = text.toUpperCase().replace(/[\s#._-]+/g, '')
  const want = room ? normRoom(room) : ''
  return slots.filter((s) => {
    if (!s.room?.trim()) return false
    const r = normRoom(s.room)
    if (!r) return false
    if (want && want === r) return true
    if (r.length >= 3 && /[A-Z\u0600-\u06FF]/.test(r) && t.includes(r)) return true
    // short or number-only rooms ("5", "112") only count after the word room/hall/قاعة
    const esc = s.room.trim().replace(/^(room|hall|rm|قاعة|قاعه|مدرج)\s*/i, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(?:room|hall|rm|lab|قاعة|قاعه|مدرج|معمل)\\s*(?:no\\.?|#|:)?\\s*${esc}(?![\\d])`, 'i').test(text)
  })
}

// ---------- clashes and suggested times ----------
const mins = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + (m || 0) }
const toHHMM = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`

/** Classes of yours that overlap a timed date (taken as one hour long). */
export function clashes(e: Extracted, text = '', slots = getSlots()): ClassSlot[] {
  if (e.allDay || e.when.length < 16 || e.src === 'timetable') return []
  // a quiz held in this course's own lecture isn't a clash
  const same = text ? coursesIn(text, slots) : []
  const d = new Date(e.when)
  const start = mins(e.when.slice(11, 16)), end = start + 60
  return slots.filter((s) => s.day === d.getDay() && mins(s.start) < end && start < mins(s.end) && !same.includes(s.course.trim()))
}

export interface Suggestion { time: string; reason: 'room' | 'course' | 'after'; slot: ClassSlot }

/** A likely time: this course's own class that day, or right after the class it clashes with. */
export function suggestTime(e: Extracted, text: string, slots = getSlots()): Suggestion | null {
  const day = new Date(e.when.slice(0, 10) + 'T12:00').getDay()
  const courses = coursesIn(text, slots)
  const own = slots.filter((s) => s.day === day && courses.includes(s.course.trim()) && (!myGroups().length || !s.group || myGroups().some((g) => sameGroup(g, s.group!))))
    .sort((a, b) => mins(a.start) - mins(b.start))
  const groupOk = (s: ClassSlot) => !myGroups().length || !s.group || myGroups().some((g) => sameGroup(g, s.group!))
  // no time given, but you have a class in that same room that day: it's most likely then
  if (e.allDay || e.guessed) {
    const room = slotsInRoom(text, e.room, slots).filter((s) => s.day === day && groupOk(s))
      .sort((a, b) => Number(courses.includes(b.course.trim())) - Number(courses.includes(a.course.trim())) || mins(a.start) - mins(b.start))
    if (room.length) return { time: room[0].start, reason: 'room', slot: room[0] }
  }
  const hit = clashes(e, text, slots)
  if (e.allDay && own.length) return { time: own[0].start, reason: 'course', slot: own[0] }
  if (hit.length) {
    const ownFree = own.find((s) => !hit.includes(s))
    if (ownFree) return { time: ownFree.start, reason: 'course', slot: ownFree }
    const last = hit.sort((a, b) => mins(b.end) - mins(a.end))[0]
    return { time: toHHMM(mins(last.end)), reason: 'after', slot: last }
  }
  return null
}
