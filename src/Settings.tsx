import { useEffect, useState } from 'react'
import type { SenderRule } from './types'
import { db } from './lib/db'
import { testAi } from './lib/ai'
import { CAT_AR } from './App'

export function Settings({ onBack, onRunAi, onSignOut }: { onBack: () => void; onRunAi: () => void; onSignOut: () => void }) {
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
      <div className="mail-bar"><button className="link back" onClick={() => { save(); onBack() }}>رجوع</button></div>
      <h2>الإعدادات</h2>
      <p className="fine">الحساب: <span dir="ltr">{localStorage.getItem('email')}</span></p>

      <h3>الذكاء الاصطناعي (مجاني)</h3>
      <p className="fine">اعمل مفتاح مجاني من <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio</a> وحطه هنا. المفتاح بيفضل على موبايلك بس.</p>
      <label>مفتاح Gemini<input dir="ltr" value={key} onChange={(e) => setKey(e.target.value)} placeholder="AIza..." autoComplete="off" /></label>
      <label>الموديل<input dir="ltr" value={model} onChange={(e) => setModel(e.target.value)} /></label>
      <label>عرّف نفسك عشان الفرز يبقى أدق
        <textarea rows={3} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="مثلاً: طالب CS سنة تالتة، واخد Data Structures و OS و Networks" />
      </label>
      <div className="row-btns">
        <button className="btn" onClick={async () => { save(); setTest('بجرب...'); try { await testAi(); setTest('شغال') } catch (e) { setTest(String(e).slice(0, 160)) } }}>جرّب المفتاح</button>
        <button className="btn" onClick={() => { save(); onRunAi() }}>افرز الرسايل القديمة</button>
      </div>
      {test && <p className="fine">{test}</p>}

      <h3>التحديث</h3>
      <label>هات رسايل آخر كام يوم<input type="number" min={7} value={days} onChange={(e) => setDays(e.target.value)} /></label>
      <label className="check"><input type="checkbox" checked={spam} onChange={(e) => setSpam(e.target.checked)} />دوّر في السبام كمان (عشان مفيش حاجة تقع)</label>

      <h3>راسلين ليهم مكان ثابت</h3>
      {!senders.length && <p className="fine">لما تفتح رسالة وتختار "كل رسايل الشخص ده تروح هنا" هيظهر هنا.</p>}
      <ul className="senders">
        {senders.map((s) => (
          <li key={s.email}>
            <span><b>{s.label}</b> <span dir="ltr">{s.email}</span></span>
            <span className={`chip cat-chip-${s.category}`}>{CAT_AR[s.category]}</span>
            <button className="link" onClick={async () => { await db.delSender(s.email); setSenders(await db.senders()) }}>شيل</button>
          </li>
        ))}
      </ul>

      <h3>الحساب</h3>
      <button className="btn danger" onClick={onSignOut}>اخرج وامسح البيانات من الموبايل</button>
    </section>
  )
}
