import { useEffect, useState } from 'react'
import type { ClassSlot, SenderRule, SlotKind } from './types'
import { db } from './lib/db'
import { aiErrorText, aiOn, imageForAi, readTimetable, testAi } from './lib/ai'
import { catLabel } from './App'
import { locale, setLang, setTheme, t, usePrefs, type Lang, type Theme } from './lib/i18n'
import { getSlots, myGroups, newSlot, saveSlots, setMyGroups } from './lib/timetable'
import { cloudOn, cloudPush } from './lib/cloud'
import { currentProvider, googleSignIn } from './lib/auth'
import { alertPref, calPref, setAlertPref, setCalPref, type CalPref } from './lib/reminders'

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.v} role="radio" aria-checked={value === o.v} className="seg-plain" onClick={() => onChange(o.v)}>{o.label}</button>
      ))}
    </div>
  )
}

// Egyptian week: Saturday first
const WEEK = [6, 0, 1, 2, 3, 4, 5]
const dayName = (d: number) => new Date(2026, 11, 13 + d).toLocaleDateString(locale(), { weekday: 'long' })

const ALERT_OPTS: { v: string; label: 'alert1' | 'alert2' | 'alert3' | 'alert4' }[] = [
  { v: '1440,60', label: 'alert1' }, { v: '2880,1440', label: 'alert2' }, { v: '60', label: 'alert3' }, { v: '0', label: 'alert4' },
]

function Reminders() {
  const [cal, setCal] = useState<CalPref>(calPref())
  const [alert, setAlert] = useState(alertPref())
  return (
    <div className="card">
      <h3>{t('remindersTitle')}</h3>
      <span className="field-label">{t('calendarApp')}</span>
      <Seg<CalPref> label={t('calendarApp')} value={cal} onChange={(v) => { setCal(v); setCalPref(v) }}
        options={[{ v: 'apple', label: t('calApple') }, { v: 'google', label: t('calGoogle') }]} />
      <label>{t('defaultAlert')}
        <select value={alert} onChange={(e) => { setAlert(e.target.value); setAlertPref(e.target.value) }}>
          {ALERT_OPTS.map((a) => <option key={a.v} value={a.v}>{t(a.label)}</option>)}
        </select>
      </label>
    </div>
  )
}

function Timetable() {
  const [slots, setSlots] = useState<ClassSlot[]>(getSlots)
  const put = (next: ClassSlot[]) => { setSlots(next); saveSlots(next) }
  const edit = (id: string, patch: Partial<ClassSlot>) => put(slots.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [found, setFound] = useState<Omit<ClassSlot, 'id'>[] | null>(null)
  const [pasting, setPasting] = useState(false)
  const [pasted, setPasted] = useState('')
  const [groups, setGroups] = useState(myGroups().join(', '))

  const read = async (input: Parameters<typeof readTimetable>[0] | Promise<Parameters<typeof readTimetable>[0]>) => {
    if (!aiOn()) { setErr(t('needKey')); return }
    setBusy(true); setErr(null); setFound(null)
    try {
      const r = await readTimetable(await input)
      if (r.length) { setFound(r); setPasting(false) } else setErr(t('ttNone'))
    } catch (e) { setErr(aiErrorText(e)) }
    setBusy(false)
  }
  const accept = (replace: boolean) => {
    const add = (found || []).map((c) => ({ ...newSlot(), ...c }))
    // the timetable usually shows the student's own groups: use them if none set yet
    const gs = [...new Set(add.map((c) => c.group).filter(Boolean) as string[])]
    if (!myGroups().length && gs.length && gs.length <= 3) { setMyGroups(gs.join(', ')); setGroups(gs.join(', ')) }
    put(replace ? add : [...slots, ...add]); setFound(null)
  }

  return (
    <div className="card" id="timetable">
      <h3>{t('ttTitle')}</h3>
      <p className="fine">{t('ttHelp')}</p>
      <label>{t('myGroup')}
        <input dir="auto" value={groups} placeholder={t('myGroupPh')} onChange={(e) => { setGroups(e.target.value); setMyGroups(e.target.value) }} />
      </label>
      <p className="fine">{t('myGroupHelp')}</p>
      <div className="tt-import">
        <label className="btn primary tt-photo">
          <input type="file" accept="image/*" hidden disabled={busy}
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) read(imageForAi(f).then((image) => ({ image }))) }} />
          {busy ? t('ttReading') : t('ttPhoto')}
        </label>
        <button className="btn" disabled={busy} onClick={() => setPasting((v) => !v)}>{t('ttPaste')}</button>
      </div>
      <p className="fine">{t('ttImportHelp')}</p>
      {pasting && (
        <div className="tt-paste">
          <textarea dir="auto" rows={5} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder={t('ttPastePh')} />
          <button className="btn" disabled={busy || !pasted.trim()} onClick={() => read({ text: pasted })}>{busy ? t('ttReading') : t('ttRead')}</button>
        </div>
      )}
      {err && <p className="err" aria-live="polite">{err}</p>}
      {found && (
        <div className="tt-found" aria-live="polite">
          <p><b>{t('ttFound', { n: found.length })}</b> {t('ttCheck')}</p>
          <ul>
            {found.map((c, i) => (
              <li key={i}><b dir="auto">{c.course}</b><span>{t(c.kind === 'lab' ? 'ttLab' : c.kind === 'section' ? 'ttSection' : 'ttLecture')}</span><span>{dayName(c.day)}</span><span dir="ltr">{c.start}{c.end && `–${c.end}`}</span><span>{[c.group ? `G${c.group.replace(/^G/i, '')}` : '', c.room].filter(Boolean).join(' ')}</span></li>
            ))}
          </ul>
          <div className="row-btns">
            {slots.length ? (
              <>
                <button className="btn primary" onClick={() => accept(true)}>{t('ttReplace')}</button>
                <button className="btn" onClick={() => accept(false)}>{t('ttAppend')}</button>
              </>
            ) : <button className="btn primary" onClick={() => accept(true)}>{t('ttAddN', { n: found.length })}</button>}
            <button className="link" onClick={() => setFound(null)}>{t('ttCancel')}</button>
          </div>
        </div>
      )}
      {slots.length > 0 && (
        <ul className="tt">
          {slots.map((s) => (
            <li key={s.id} className="tt-row">
              <label className="tt-course">{t('ttCourse')}
                <input dir="auto" value={s.course} placeholder="CS315x" onChange={(e) => edit(s.id, { course: e.target.value })} />
              </label>
              <label>{t('ttRoom')}
                <input dir="auto" value={s.room || ''} placeholder="B201" onChange={(e) => edit(s.id, { room: e.target.value })} />
              </label>
              <label>{t('ttType')}
                <select value={s.kind} onChange={(e) => edit(s.id, { kind: e.target.value as SlotKind })}>
                  <option value="lecture">{t('ttLecture')}</option>
                  <option value="section">{t('ttSection')}</option>
                  <option value="lab">{t('ttLab')}</option>
                </select>
              </label>
              <label>{t('ttDay')}
                <select value={s.day} onChange={(e) => edit(s.id, { day: Number(e.target.value) })}>
                  {WEEK.map((d) => <option key={d} value={d}>{dayName(d)}</option>)}
                </select>
              </label>
              <label>{t('ttFrom')}<input type="time" value={s.start} onChange={(e) => edit(s.id, { start: e.target.value })} /></label>
              <label>{t('ttTo')}<input type="time" value={s.end} onChange={(e) => edit(s.id, { end: e.target.value })} /></label>
              <button className="link tt-del" aria-label={t('remove')} onClick={() => put(slots.filter((x) => x.id !== s.id))}>{t('remove')}</button>
            </li>
          ))}
        </ul>
      )}
      <button className="btn" onClick={() => put([...slots, newSlot(slots[slots.length - 1])])}>{t('ttAdd')}</button>
    </div>
  )
}

function CloudStatus() {
  const [on, setOn] = useState<boolean | null>(null)
  useEffect(() => { cloudPush().then(() => setOn(cloudOn())) }, [])
  if (on === null) return null
  return on
    ? <p className="note cloud-ok">{t('cloudOk')}</p>
    : <p className="note">{t('cloudOff')} <button className="link" onClick={googleSignIn}>{t('cloudSignIn')}</button></p>
}

export function Settings({ onBack, onRunAi, onSignOut }: { onBack: () => void; onRunAi: () => void; onSignOut: () => void }) {
  const { lang, theme } = usePrefs()
  const [key, setKey] = useState(localStorage.getItem('gemini_key') || '')
  const [model, setModel] = useState(localStorage.getItem('gemini_model') || 'gemini-flash-latest')
  const [about, setAbout] = useState(localStorage.getItem('about') || '')
  const [days, setDays] = useState(localStorage.getItem('window_days') || '120')
  const [spam, setSpam] = useState(localStorage.getItem('sync_spam') !== '0')
  const [senders, setSenders] = useState<SenderRule[]>([])
  const [test, setTest] = useState<string | null>(null)

  useEffect(() => { db.senders().then(setSenders) }, [])
  const save = () => {
    localStorage.setItem('gemini_key', key.trim())
    localStorage.setItem('gemini_model', model.trim() || 'gemini-flash-latest')
    localStorage.setItem('about', about.trim())
    localStorage.setItem('window_days', String(Math.max(7, Number(days) || 120)))
    localStorage.setItem('sync_spam', spam ? '1' : '0')
  }

  return (
    <section className="settings">
      <div className="mail-bar"><button className="link back" onClick={() => { save(); onBack() }}><span className="flip" aria-hidden>←</span> {t('back')}</button></div>
      <h2>{t('setTitle')}</h2>

      <div className="card">
        <h3>{t('appearance')}</h3>
        <span className="field-label">{t('language')}</span>
        <Seg<Lang> label={t('language')} value={lang} onChange={setLang} options={[{ v: 'en', label: 'English' }, { v: 'ar', label: 'العربية' }]} />
        <span className="field-label">{t('theme')}</span>
        <Seg<Theme> label={t('theme')} value={theme} onChange={setTheme}
          options={[{ v: 'system', label: t('themeSystem') }, { v: 'light', label: t('themeLight') }, { v: 'dark', label: t('themeDark') }]} />
      </div>

      <Timetable />
      <Reminders />

      <div className="card">
        <h3>{t('aiTitle')}</h3>
        <p className="fine">{t('aiHelp')} <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a></p>
        <label>{t('aiKey')}<input dir="ltr" value={key} onChange={(e) => setKey(e.target.value)} placeholder="AIza…" autoComplete="off" /></label>
        <label>{t('aiModel')}<input dir="ltr" value={model} onChange={(e) => setModel(e.target.value)} /></label>
        <label>{t('aboutMe')}<textarea dir="auto" rows={3} value={about} onChange={(e) => setAbout(e.target.value)} placeholder={t('aboutPh')} /></label>
        <div className="row-btns">
          <button className="btn" onClick={async () => { save(); setTest(t('testing')); try { await testAi(); setTest(t('works')) } catch (e) { setTest(aiErrorText(e)) } }}>{t('testKey')}</button>
          <button className="btn" onClick={() => { save(); onRunAi() }}>{t('sortOld')}</button>
        </div>
        {test && <p className="fine" aria-live="polite">{test}</p>}
      </div>

      <div className="card">
        <h3>{t('syncTitle')}</h3>
        <label>{t('windowDays')}<input type="number" min={7} value={days} onChange={(e) => setDays(e.target.value)} /></label>
        <label className="check"><input type="checkbox" checked={spam} onChange={(e) => setSpam(e.target.checked)} /><span>{t('checkSpam')}</span></label>
      </div>

      <div className="card">
        <h3>{t('fixedSenders')}</h3>
        {!senders.length && <p className="fine">{t('fixedHelp')}</p>}
        <ul className="senders">
          {senders.map((s) => (
            <li key={s.email}>
              <span><b dir="auto">{s.label}</b> <span dir="ltr">{s.email}</span></span>
              <span className={`chip cat-chip-${s.category}`}>{catLabel(s.category)}</span>
              <button className="link" onClick={async () => { await db.delSender(s.email); setSenders(await db.senders()) }}>{t('remove')}</button>
            </li>
          ))}
        </ul>
      </div>

      <div className="card">
        <h3>{t('account')}</h3>
        <p className="fine" dir="ltr">{localStorage.getItem('email')}</p>
        {currentProvider() === 'google' && <CloudStatus />}
        <button className="btn danger" onClick={onSignOut}>{t('signOut')}</button>
      </div>
    </section>
  )
}
