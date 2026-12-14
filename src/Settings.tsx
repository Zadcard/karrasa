import { useEffect, useState } from 'react'
import type { ClassSlot, SenderRule, SlotKind } from './types'
import { db } from './lib/db'
import { testAi } from './lib/ai'
import { catLabel } from './App'
import { locale, setLang, setTheme, t, usePrefs, type Lang, type Theme } from './lib/i18n'
import { getSlots, newSlot, saveSlots } from './lib/timetable'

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

function Timetable() {
  const [slots, setSlots] = useState<ClassSlot[]>(getSlots)
  const put = (next: ClassSlot[]) => { setSlots(next); saveSlots(next) }
  const edit = (id: string, patch: Partial<ClassSlot>) => put(slots.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  return (
    <div className="card" id="timetable">
      <h3>{t('ttTitle')}</h3>
      <p className="fine">{t('ttHelp')}</p>
      {slots.length > 0 && (
        <ul className="tt">
          {slots.map((s) => (
            <li key={s.id} className="tt-row">
              <label className="tt-course">{t('ttCourse')}
                <input dir="auto" value={s.course} placeholder="CS315x" onChange={(e) => edit(s.id, { course: e.target.value })} />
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

      <div className="card">
        <h3>{t('aiTitle')}</h3>
        <p className="fine">{t('aiHelp')} <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a></p>
        <label>{t('aiKey')}<input dir="ltr" value={key} onChange={(e) => setKey(e.target.value)} placeholder="AIza…" autoComplete="off" /></label>
        <label>{t('aiModel')}<input dir="ltr" value={model} onChange={(e) => setModel(e.target.value)} /></label>
        <label>{t('aboutMe')}<textarea dir="auto" rows={3} value={about} onChange={(e) => setAbout(e.target.value)} placeholder={t('aboutPh')} /></label>
        <div className="row-btns">
          <button className="btn" onClick={async () => { save(); setTest(t('testing')); try { await testAi(); setTest(t('works')) } catch (e) { setTest(String(e).slice(0, 160)) } }}>{t('testKey')}</button>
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
        <button className="btn danger" onClick={onSignOut}>{t('signOut')}</button>
      </div>
    </section>
  )
}
