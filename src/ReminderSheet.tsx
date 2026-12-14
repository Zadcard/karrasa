import { useEffect, useState } from 'react'
import type { Extracted, Mail } from './types'
import { icsUrl, googleCalUrl } from './lib/reminders'
import { t, type Key } from './lib/i18n'
import { dateTitle } from './lib/dates'

const ALERTS: { v: string; label: Key }[] = [
  { v: '1440,60', label: 'alert1' },
  { v: '2880,1440', label: 'alert2' },
  { v: '60', label: 'alert3' },
  { v: '0', label: 'alert4' },
]
const isAndroid = /android/i.test(navigator.userAgent)

export function ReminderSheet({ mail, e, onClose }: { mail: Mail; e: Extracted; onClose: () => void }) {
  const [title, setTitle] = useState(dateTitle(e))
  const [date, setDate] = useState(e.when.slice(0, 10))
  const [time, setTime] = useState(e.allDay ? '' : e.when.slice(11, 16))
  const [alerts, setAlerts] = useState(ALERTS[0].v)

  useEffect(() => {
    const k = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onClose() }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [onClose])

  const input = () => ({
    title: title || t('reminder'),
    e: { ...e, when: time ? `${date}T${time}` : date, allDay: !time },
    alarmMins: alerts.split(',').map(Number),
    notes: `${mail.subject}\n${mail.fromName}\n${mail.webLink || ''}`,
  })

  const ics = <a className={`btn wide ${isAndroid ? '' : 'primary'}`} href={icsUrl(input())} onClick={onClose}>{isAndroid ? t('addOther') : t('addPhone')}</a>
  const gcal = <a className={`btn wide ${isAndroid ? 'primary' : ''}`} href={googleCalUrl(input())} target="_blank" rel="noreferrer" onClick={onClose}>{t('addGoogle')}</a>

  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={t('remTitle')} onClick={(ev) => ev.stopPropagation()}>
        <h3>{t('remTitle')}</h3>
        <label>{t('remName')}<input dir="auto" value={title} onChange={(ev) => setTitle(ev.target.value)} /></label>
        <div className="two">
          <label>{t('remDay')}<input type="date" value={date} onChange={(ev) => setDate(ev.target.value)} /></label>
          <label>{t('remTime')}<input type="time" value={time} onChange={(ev) => setTime(ev.target.value)} /></label>
        </div>
        <label>{t('remAlert')}
          <select value={alerts} onChange={(ev) => setAlerts(ev.target.value)}>
            {ALERTS.map((a) => <option key={a.v} value={a.v}>{t(a.label)}</option>)}
          </select>
        </label>
        <div className="sheet-actions">
          {isAndroid ? <>{gcal}{ics}</> : <>{ics}{gcal}</>}
          <button className="link" onClick={onClose}>{t('cancel')}</button>
        </div>
      </div>
    </div>
  )
}
