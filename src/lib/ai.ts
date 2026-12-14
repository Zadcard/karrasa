import type { Category, ClassSlot, Extracted, Mail, SlotKind } from '../types'
import { ymd } from './dates'
import { getLang, t } from './i18n'
import { myGroups, sensibleTime, timetableForPrompt } from './timetable'

const LANG_NAME = () => (getLang() === 'ar' ? 'Egyptian Arabic (عامية مصرية)' : 'clear, simple English')

export const aiKey = () => localStorage.getItem('gemini_key') || ''
export const aiModel = () => localStorage.getItem('gemini_model') || 'gemini-flash-latest'
export const aiOn = () => !!aiKey()

const ABOUT = () => `The reader is ${localStorage.getItem('about') || 'a Computer Science undergraduate at an Egyptian university'}.
Today is ${ymd(new Date())} (${new Date().toLocaleDateString('en-US', { weekday: 'long' })}), timezone Africa/Cairo.${timetableForPrompt()}${myGroups().length ? `\nThe student's group: ${myGroups().join(', ')}. Emails often say which group something is for.` : ''}`

const DATE_RULES = () => `"dates": every concrete upcoming date the student should act on (quiz, exam, deadline, task, lecture change, event).
Each item: {"title": short title in ${LANG_NAME()} naming the course if known e.g. "Data Structures quiz", "kind": one of quiz|exam|deadline|task|lecture|event|other,
"when": "YYYY-MM-DDTHH:mm" if a time is known else "YYYY-MM-DD", "allDay": true if no time,
"group": the group it is for if the email says (e.g. "3" or "2B"), else null, "room": the room or hall it says (e.g. "B201"), else null,
"guessed": true if you inferred the time rather than reading it}. Resolve relative dates ("next Sunday") from the email's sent date.
If a date has a day but no time: when the timetable has a class that day in the same room, use that class's start time; otherwise when it has that course that day, use that class's start time; set "guessed": true either way.
Times written without am/pm follow university hours: 8 to 11 are morning, 12 is noon, 1 to 7 are afternoon (e.g. "2:30" is 14:30). Empty array if none.`

type Part = { text: string } | { inlineData: { mimeType: string; data: string } }

// Backups when the chosen model is busy (503) or out of free quota (429); each model has its own free quota.
// Taken from the models this key can actually use, so renamed or retired models don't break it.
const STATIC_FALLBACKS = ['gemini-flash-lite-latest', 'gemini-2.5-flash', 'gemini-2.5-flash-lite']
async function fallbackModels(): Promise<string[]> {
  try {
    const c = JSON.parse(localStorage.getItem('gemini_models') || 'null') as { at: number; key: string; list: string[] } | null
    if (c && c.key === aiKey().slice(-6) && Date.now() - c.at < 864e5) return c.list
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': aiKey() } })
    if (!r.ok) return STATIC_FALLBACKS
    const j = await r.json() as { models?: { name: string; supportedGenerationMethods?: string[] }[] }
    const ver = (n: string) => Number(n.match(/(\d+(?:\.\d+)?)/)?.[1] || 0)
    const list = (j.models || [])
      .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''))
      .filter((n) => /flash/.test(n) && !/image|tts|audio|live|embed|thinking|exp|robotics|computer/.test(n))
      .sort((x, y) => Number(/-latest$/.test(y)) - Number(/-latest$/.test(x)) || Number(/preview/.test(x)) - Number(/preview/.test(y)) || ver(y) - ver(x))
      .slice(0, 5)
    const out = list.length ? list : STATIC_FALLBACKS
    localStorage.setItem('gemini_models', JSON.stringify({ at: Date.now(), key: aiKey().slice(-6), list: out }))
    return out
  } catch { return STATIC_FALLBACKS }
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Thinking makes answers several times slower and isn't needed for sorting or reading a timetable.
const thinking = (model: string) => (/2\.5|2\.0|1\.5/.test(model) ? { thinkingBudget: 0 } : { thinkingLevel: 'low' })
const noThinking = new Set<string>()

async function once(model: string, prompt: string, extra: Part[]) {
  const r = await post(model, prompt, extra, !noThinking.has(model))
  if (r.status === 400 && !noThinking.has(model)) {
    const body = await r.clone().text()
    if (/thinking/i.test(body)) { noThinking.add(model); return post(model, prompt, extra, false) }
  }
  return r
}

async function post(model: string, prompt: string, extra: Part[], think: boolean) {
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': aiKey() },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [...extra, { text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2, ...(think ? { thinkingConfig: thinking(model) } : {}) },
    }),
  })
}

async function call(prompt: string, extra: Part[] = []): Promise<unknown> {
  const models = [aiModel(), ...(await fallbackModels()).filter((m) => m !== aiModel())].slice(0, 4)
  let last = ''
  const trail: string[] = []
  for (const [i, model] of models.entries()) {
    const tries = i === 0 ? 2 : 1
    for (let attempt = 0; attempt < tries; attempt++) {
      const r = await once(model, prompt, extra)
      if (r.ok) {
        const j = await r.json()
        const text = j.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('') || ''
        if (!text) { trail.push(`${model}: empty (${j.candidates?.[0]?.finishReason || j.promptFeedback?.blockReason || '?'})`); last = last || 'EMPTY'; break }
        return JSON.parse(text.replace(/^```(json)?|```$/g, ''))
      }
      const body = (await r.text()).slice(0, 160)
      const msg = (() => { try { return JSON.parse(body).error?.message as string } catch { return body } })() || ''
      trail.push(`${model}: ${r.status} ${msg.slice(0, 90)}`)
      if (r.status === 503 || r.status === 500 || r.status === 504) { last = 'BUSY'; if (attempt < tries - 1) await sleep(1500); continue }
      if (r.status === 429) { last = 'RATE'; break }
      // a backup this key can't use: try the next one
      if (i > 0 && (r.status === 404 || r.status === 403 || r.status === 400)) break
      throw new Error(`Gemini ${r.status}: ${msg}`)
    }
  }
  throw new Error(`${last || 'BUSY'}|${trail.join(' ; ')}`)
}

/** Plain-language error for the UI instead of raw JSON. */
export function aiErrorText(e: unknown) {
  const s = String(e)
  const details = s.split('|')[1]
  const withDetails = (m: string) => (details ? `${m}\n${t('aiDetails')} ${details}` : m)
  if (s.includes('RATE')) return withDetails(t('rateLimited'))
  if (s.includes('BUSY')) return withDetails(t('aiBusy'))
  if (s.includes('EMPTY')) return withDetails(t('aiEmpty'))
  if (/Gemini 40[03]/.test(s) && /API key|API_KEY/i.test(s)) return t('aiBadKey')
  if (/free tier is not available/i.test(s)) return t('aiNoFree')
  return s.replace(/^Error:\s*/, '').slice(0, 200)
}

export interface AiClass { id: string; category: Category; reason: string; dates: Extracted[] }

export async function classifyBatch(mails: Mail[]): Promise<AiClass[]> {
  const items = mails.map((m) => ({ id: m.id, sent: ymd(new Date(m.date)), from: `${m.fromName} <${m.fromEmail}>`, subject: m.subject, preview: m.snippet.slice(0, 500) }))
  const res = await call(`${ABOUT()}
Sort each university email into exactly one category:
- "study": anything the student must know for their own courses: messages from professors/TAs, quizzes, exams, assignments, projects, labs, sections, grades, schedule changes, registration, fees or deadlines that affect them. When unsure between study and anything else, choose study. Missing one of these is much worse than a false alarm.
- "cs": genuinely useful for a CS student but not coursework: internships, hackathons, ICPC/competitions, tech talks, scholarships, research opportunities, tech company programs.
- "other": everything else: general events, celebrations, sports, surveys, newsletters, non-CS faculty news, marketing.
Return JSON: {"results":[{"id","category","reason": one short sentence in ${LANG_NAME()} saying why, ${DATE_RULES()}}]}
Emails:
${JSON.stringify(items)}`) as { results: AiClass[] }
  return res.results || []
}

export async function summarize(m: Mail, body: string): Promise<{ summary: string[]; action: string | null; dates: Extracted[] }> {
  return call(`${ABOUT()}
Summarise this email for the student in ${LANG_NAME()}, keeping technical terms and course names as written.
Return JSON: {"summary": 2 to 5 short bullet strings with the key facts, "action": one sentence of what the student must do and by when, or null if nothing,
${DATE_RULES()}}
Sent: ${new Date(m.date).toString()}
From: ${m.fromName} <${m.fromEmail}>
Subject: ${m.subject}

${body.slice(0, 12000)}`) as Promise<{ summary: string[]; action: string | null; dates: Extracted[] }>
}

export async function testAi() {
  await call('Return JSON {"ok": true}')
}

const DAY_NUM: Record<string, number> = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 }
const hhmm = (v: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(v || '')
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : ''
}

/** Reads a timetable photo/screenshot (or pasted text) into weekly classes. */
export async function readTimetable(input: { image?: { mimeType: string; data: string }; text?: string }): Promise<Omit<ClassSlot, 'id'>[]> {
  const res = await call(`This is a university student's weekly timetable${input.image ? ' (a photo or screenshot, possibly from the "Student Zone" portal)' : ''}.
List every weekly class in it. Return JSON {"classes":[{"course": the course code if shown (e.g. "CS315x"), otherwise a short course name,
"kind": "lecture" | "section" | "lab" (tutorials count as section), "day": English weekday name, "start": "HH:mm" 24-hour, "end": "HH:mm" 24-hour, "group": the group or section number shown for this class (e.g. "3", "G2", "2B") or null, "room": the room, hall or lab shown for this class (e.g. "B201", "Hall 5") or null}]}.
Read times carefully; a 12-hour time like 2:30 in an afternoon slot is 14:30. Skip breaks, empty slots and office hours. If nothing looks like a timetable, return {"classes":[]}.
${input.text ? `Timetable text:\n${input.text.slice(0, 15000)}` : ''}`, input.image ? [{ inlineData: input.image }] : []) as { classes?: { course?: string; kind?: string; day?: string; start?: string; end?: string; group?: string | null; room?: string | null }[] }
  return (res.classes || []).map((c) => ({
    course: (c.course || '').trim(),
    kind: (/lab|practical/i.test(c.kind || '') ? 'lab' : /section|tutorial|tut/i.test(c.kind || '') ? 'section' : 'lecture') as SlotKind,
    day: DAY_NUM[(c.day || '').toLowerCase()] ?? -1,
    start: sensibleTime(hhmm(c.start || '')), end: sensibleTime(hhmm(c.end || '')), group: (c.group || '').toString().trim() || undefined,
    room: (c.room || '').toString().trim() || undefined,
  })).filter((c) => c.course && c.day >= 0 && c.start)
}

/** Shrinks a photo so it uploads fast and stays within Gemini's request size. */
export async function imageForAi(file: File): Promise<{ mimeType: string; data: string }> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  const url = c.toDataURL('image/jpeg', 0.88)
  return { mimeType: 'image/jpeg', data: url.slice(url.indexOf(',') + 1) }
}
