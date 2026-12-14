import { useState } from 'react'
import type { Extracted, Mail } from './types'
import { icsUrl, googleCalUrl } from './lib/reminders'

const ALERTS = [
  { v: '1440,60', label: 'قبلها بيوم وقبلها بساعة' },
  { v: '2880,1440', label: 'قبلها بيومين وبيوم' },
  { v: '60', label: 'قبلها بساعة بس' },
  { v: '0', label: 'ساعتها' },
]
const isAndroid = /android/i.test(navigator.userAgent)

export function ReminderSheet({ mail, e, onClose }: { mail: Mail; e: Extracted; onClose: () => void }) {
  const [title, setTitle] = useState(e.title)
  const [date, setDate] = useState(e.when.slice(0, 10))
  const [time, setTime] = useState(e.allDay ? '' : e.when.slice(11, 16))
  const [alerts, setAlerts] = useState(ALERTS[0].v)

  const input = () => ({
    title: title || 'تذكير',
    e: { ...e, when: time ? `${date}T${time}` : date, allDay: !time },
    alarmMins: alerts.split(',').map(Number),
    notes: `${mail.subject}\nمن: ${mail.fromName}\n${mail.webLink || ''}`,
  })

  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="حط تذكير" onClick={(ev) => ev.stopPropagation()}>
        <h3>حط تذكير على الموبايل</h3>
        <label>العنوان<input value={title} onChange={(ev) => setTitle(ev.target.value)} /></label>
        <div className="two">
          <label>اليوم<input type="date" value={date} onChange={(ev) => setDate(ev.target.value)} /></label>
          <label>الساعة (اختياري)<input type="time" value={time} onChange={(ev) => setTime(ev.target.value)} /></label>
        </div>
        <label>نبّهني
          <select value={alerts} onChange={(ev) => setAlerts(ev.target.value)}>
            {ALERTS.map((a) => <option key={a.v} value={a.v}>{a.label}</option>)}
          </select>
        </label>
        <div className="sheet-actions">
          {isAndroid ? (
            <>
              <a className="btn primary wide" href={googleCalUrl(input())} target="_blank" rel="noreferrer" onClick={onClose}>ضيفه لـ Google Calendar</a>
              <a className="btn wide" href={icsUrl(input())} onClick={onClose}>ضيفه لتقويم تاني (.ics)</a>
            </>
          ) : (
            <>
              <a className="btn primary wide" href={icsUrl(input())} onClick={onClose}>ضيفه لتقويم الموبايل</a>
              <a className="btn wide" href={googleCalUrl(input())} target="_blank" rel="noreferrer" onClick={onClose}>ضيفه لـ Google Calendar</a>
            </>
          )}
          <button className="link" onClick={onClose}>إلغاء</button>
        </div>
      </div>
    </div>
  )
}
