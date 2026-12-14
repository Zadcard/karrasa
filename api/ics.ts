// Vercel serverless function: turns query params into a calendar event with alarms.
// Served as text/calendar so the phone offers "Add to Calendar" straight away.
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const fold = (l: string) => l.match(/.{1,70}/gu)!.join('\r\n ')

export function GET(request: Request) {
  const q = new URL(request.url).searchParams
  const title = (q.get('title') || 'تذكير').slice(0, 200)
  const notes = (q.get('notes') || '').slice(0, 800)
  const alarms = (q.get('alarms') || '1440,60').split(',').map(Number).filter((n) => n >= 0 && n < 40000).slice(0, 4)
  const date = q.get('date'), start = q.get('start'), end = q.get('end')
  const ok = (v: string | null, re: RegExp) => !!v && re.test(v)
  if (!(ok(date, /^\d{8}$/) || (ok(start, /^\d{8}T\d{6}Z$/) && ok(end, /^\d{8}T\d{6}Z$/))))
    return new Response('bad date', { status: 400 })
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//uni-inbox//AR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:${crypto.randomUUID()}@uni-inbox`, `DTSTAMP:${stamp}`,
    ...(date ? [`DTSTART;VALUE=DATE:${date}`] : [`DTSTART:${start}`, `DTEND:${end}`]),
    `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(notes)}`,
    ...alarms.flatMap((m) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`,
      // all-day events start at midnight, so "1 day before" for them means the morning before (-PT15H = 9am previous day)
      `TRIGGER:-PT${date && m >= 1440 ? Math.round(m / 60) - 9 + 'H' : m + 'M'}`, 'END:VALARM']),
    'END:VEVENT', 'END:VCALENDAR',
  ]
  return new Response(lines.map(fold).join('\r\n') + '\r\n', {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="reminder.ics"', 'Cache-Control': 'no-store' },
  })
}
