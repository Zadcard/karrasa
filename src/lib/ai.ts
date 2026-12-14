import type { Category, Extracted, Mail } from '../types'
import { ymd } from './dates'
import { getLang } from './i18n'
import { timetableForPrompt } from './timetable'

const LANG_NAME = () => (getLang() === 'ar' ? 'Egyptian Arabic (عامية مصرية)' : 'clear, simple English')

export const aiKey = () => localStorage.getItem('gemini_key') || ''
export const aiModel = () => localStorage.getItem('gemini_model') || 'gemini-flash-latest'
export const aiOn = () => !!aiKey()

const ABOUT = () => `The reader is ${localStorage.getItem('about') || 'a Computer Science undergraduate at an Egyptian university'}.
Today is ${ymd(new Date())} (${new Date().toLocaleDateString('en-US', { weekday: 'long' })}), timezone Africa/Cairo.${timetableForPrompt()}`

const DATE_RULES = () => `"dates": every concrete upcoming date the student should act on (quiz, exam, deadline, task, lecture change, event).
Each item: {"title": short title in ${LANG_NAME()} naming the course if known e.g. "Data Structures quiz", "kind": one of quiz|exam|deadline|task|lecture|event|other,
"when": "YYYY-MM-DDTHH:mm" if a time is known else "YYYY-MM-DD", "allDay": true if no time}. Resolve relative dates ("next Sunday") from the email's sent date. Empty array if none.`

async function call(prompt: string): Promise<unknown> {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${aiModel()}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': aiKey() },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
    }),
  })
  if (r.status === 429) throw new Error('RATE')
  if (!r.ok) throw new Error(`Gemini ${r.status}: ${(await r.text()).slice(0, 300)}`)
  const j = await r.json()
  const text = j.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('') || ''
  return JSON.parse(text.replace(/^```(json)?|```$/g, ''))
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
