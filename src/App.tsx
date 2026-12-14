import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Category, Extracted, Mail } from './types'
import { db } from './lib/db'
import { bootAuth, currentProvider, GOOGLE_ID, MS_ID, NeedsSignIn, signIn, signOut } from './lib/auth'
import { provider, syncAll, aiPass, senderMap, uniDomain, type SyncReport, type SyncState } from './lib/sync'
import { aiOn, summarize } from './lib/ai'
import { ruleClassify } from './lib/classify'
import { guessDates, KIND_AR, prettyWhen, relDay, whenToDate } from './lib/dates'
import { Settings } from './Settings'
import { demoMails } from './lib/demo'

const DEMO = new URLSearchParams(location.search).has('demo')
import { ReminderSheet } from './ReminderSheet'

type Tab = Category | 'all'
const TABS: { id: Tab; label: string; hint: string }[] = [
  { id: 'study', label: 'للدراسة', hint: 'كويزات وتسليمات وكل حاجة من الدكاترة والمعيدين' },
  { id: 'cs', label: 'يستاهل', hint: 'فرص وحاجات CS ممكن تفيدك' },
  { id: 'other', label: 'الباقي', hint: 'إيفنتات وإعلانات عامة. موجودة لو احتجتها' },
  { id: 'all', label: 'الكل', hint: 'كل رسايلك من غير فلترة' },
]
export const CAT_AR: Record<Category, string> = { study: 'للدراسة', cs: 'يستاهل', other: 'الباقي' }

function timeAgo(t: number) {
  const m = Math.round((Date.now() - t) / 60000)
  if (m < 1) return 'دلوقتي'
  if (m < 60) return `من ${m} دقيقة`
  const h = Math.round(m / 60)
  if (h < 24) return `من ${h} ساعة`
  return new Date(t).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })
}
function shortDate(t: number) {
  const d = new Date(t), now = new Date()
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' })
  return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })
}

export default function App() {
  const [ready, setReady] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [signedIn, setSignedIn] = useState(false)
  const [mails, setMails] = useState<Mail[]>([])
  const [tab, setTab] = useState<Tab>('study')
  const [openId, setOpenId] = useState<string | null>(null)
  const [settings, setSettings] = useState(false)
  const [sync, setSync] = useState<SyncState>({ phase: 'idle' })
  const [report, setReport] = useState<SyncReport | null>(null)
  const [q, setQ] = useState('')
  const [reminder, setReminder] = useState<{ mail: Mail; e: Extracted } | null>(null)

  const reload = useCallback(async () => setMails(await db.allMails()), [])

  const runSync = useCallback(async () => {
    if (DEMO) return
    try {
      setReport(await syncAll(setSync))
    } catch (e) {
      if (e instanceof NeedsSignIn) { setSignedIn(false); setSync({ phase: 'idle' }); return }
      setSync({ phase: 'error', message: String(e).slice(0, 200) })
    }
    reload()
  }, [reload])

  useEffect(() => {
    (async () => {
      if (DEMO) {
        await db.putMails(demoMails())
        setReport({ at: Date.now(), inboxServer: 7, inboxLocal: 7, spamFound: 1, windowDays: 120, newCount: 8 })
        await reload(); setSignedIn(true); setReady(true); return
      }
      await db.dropOldDemo()
      setAuthError(await bootAuth())
      setReport((await db.get<SyncReport>('last_sync')) || null)
      await reload()
      let ok = false
      if (currentProvider()) { try { await provider().profile(); ok = true } catch { ok = false } }
      setSignedIn(ok)
      setReady(true)
      if (ok) runSync()
    })()
  }, [reload, runSync])

  // refresh when the app comes back to the foreground
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'visible' && signedIn && sync.phase !== 'fetching' && sync.phase !== 'listing') runSync() }
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [signedIn, sync.phase, runSync])

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase()
    return mails.filter((m) => (tab === 'all' || m.category === tab) &&
      (!term || `${m.subject} ${m.fromName} ${m.fromEmail} ${m.snippet}`.toLowerCase().includes(term)))
  }, [mails, tab, q])

  const counts = useMemo(() => {
    const c: Record<Tab, number> = { study: 0, cs: 0, other: 0, all: 0 }
    for (const m of mails) if (!m.seen) { c[m.category]++; c.all++ }
    return c
  }, [mails])

  const upcoming = useMemo(() => {
    const now = Date.now() - 3 * 3600e3
    return mails.filter((m) => m.category !== 'other')
      .flatMap((m) => m.dates.map((e) => ({ m, e, t: whenToDate(e).getTime() })))
      .filter((x) => x.t > now && x.t < now + 45 * 864e5)
      .sort((a, b) => a.t - b.t).slice(0, 12)
  }, [mails])

  const update = async (m: Mail) => { await db.putMail(m); setMails((ms) => ms.map((x) => (x.id === m.id ? m : x))) }

  if (!ready) return <div className="splash"><Wordmark /></div>
  if (!signedIn && !mails.length) return <Login error={authError} />

  const open = openId ? mails.find((m) => m.id === openId) : null

  return (
    <div className="app">
      {!signedIn && (
        <button className="banner" onClick={() => signIn(currentProvider() || 'google')}>
          الجلسة خلصت. دوس هنا عشان تدخل تاني وتجيب الجديد
        </button>
      )}
      {open ? (
        <MailView mail={open} onBack={() => setOpenId(null)} onUpdate={update} onRemind={(e) => setReminder({ mail: open, e })} reloadAll={reload} />
      ) : settings ? (
        <Settings onBack={() => { setSettings(false); reload() }} onRunAi={async () => { setSettings(false); await aiPass(setSync); setSync({ phase: 'done' }); reload() }}
          onSignOut={async () => { await signOut(); await db.clearAll(); location.reload() }} />
      ) : (
        <>
          <header className="top">
            <Wordmark />
            <button className="icon-btn" aria-label="الإعدادات" onClick={() => setSettings(true)}>
              <svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7Zm7.4-2.5.1-1-.1-1 2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3h-4l-.4 2.9c-.6.3-1.2.6-1.7 1l-2.5-1-2 3.5L6.5 11l-.1 1 .1 1-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.9c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5-2.1-1.6Z" /></svg>
            </button>
          </header>
          <SyncLine sync={sync} report={report} onSync={runSync} />
          {upcoming.length > 0 && (
            <section className="upcoming" aria-label="جاي قريب">
              <h2>جاي قريب</h2>
              <div className="strip">
                {upcoming.map(({ m, e }, i) => (
                  <button key={m.id + i} className={`due due-${e.kind}`} onClick={() => setOpenId(m.id)}>
                    <span className="due-when">{relDay(e)}</span>
                    <span className="due-title">{e.title || KIND_AR[e.kind]}</span>
                    <span className="due-time">{prettyWhen(e)}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
          <div className="search">
            <input type="search" placeholder="دوّر في الرسايل" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <p className="tab-hint">{TABS.find((t) => t.id === tab)!.hint}</p>
          <ul className="list">
            {visible.map((m) => <Row key={m.id} m={m} onOpen={() => setOpenId(m.id)} />)}
          </ul>
          {!visible.length && <Empty tab={tab} syncing={sync.phase === 'listing' || sync.phase === 'fetching'} />}
          <nav className="tabs">
            {TABS.map((t) => (
              <button key={t.id} className={`tab tab-${t.id}`} aria-current={tab === t.id} onClick={() => { setTab(t.id); window.scrollTo({ top: 0 }) }}>
                <span>{t.label}</span>
                {counts[t.id] > 0 && <b className="count">{counts[t.id]}</b>}
              </button>
            ))}
          </nav>
        </>
      )}
      {reminder && <ReminderSheet mail={reminder.mail} e={reminder.e} onClose={() => setReminder(null)} />}
    </div>
  )
}

function Wordmark() {
  return <h1 className="wordmark"><span className="mark">كرّاسة</span></h1>
}

function Login({ error }: { error: string | null }) {
  return (
    <main className="login">
      <Wordmark />
      <p className="login-lead">إيميل الجامعة، متقسم: اللي يخص دراستك فوق، والباقي على جنب.</p>
      {error && <p className="err">{error}</p>}
      <div className="login-actions">
        {GOOGLE_ID && <button className="btn primary" onClick={() => signIn('google')}>ادخل بحساب الجامعة (Google)</button>}
        {MS_ID && <button className="btn" onClick={() => signIn('microsoft')}>ادخل بحساب Microsoft</button>}
        {!GOOGLE_ID && !MS_ID && <p className="err">لسه محتاج تحط VITE_GOOGLE_CLIENT_ID في إعدادات Vercel. الخطوات في SETUP.md.</p>}
      </div>
      <a className="link" href="/?demo">شوف شكله بمثال الأول</a>
      <p className="fine">التطبيق بيقرا بس، مش بيبعت ولا بيمسح حاجة. الرسايل بتتخزن على موبايلك بس.</p>
    </main>
  )
}

function SyncLine({ sync, report, onSync }: { sync: SyncState; report: SyncReport | null; onSync: () => void }) {
  const busy = ['listing', 'fetching', 'ai'].includes(sync.phase)
  let text: string
  if (sync.phase === 'listing') text = sync.message || 'بجيب الجديد'
  else if (sync.phase === 'fetching') text = `بنزّل ${sync.done}/${sync.total}`
  else if (sync.phase === 'ai') text = `بفرز بالذكاء الاصطناعي ${sync.done}/${sync.total}`
  else if (sync.phase === 'error') text = sync.message || 'التحديث وقف'
  else if (report) {
    text = `كل رسايل آخر ${report.windowDays} يوم عندك (${report.inboxLocal}). آخر تحديث ${timeAgo(report.at)}`
    if (report.spamFound) text += `. ولقيت ${report.spamFound} في السبام`
  } else text = 'لسه ما اتحدّثش'
  return (
    <div className={`syncline ${sync.phase === 'error' ? 'is-err' : ''}`}>
      <span className={`dot ${busy ? 'spin' : sync.phase === 'error' ? 'bad' : 'ok'}`} aria-hidden />
      <span className="sync-text">{text}</span>
      <button className="link" onClick={onSync} disabled={busy}>حدّث</button>
    </div>
  )
}

function Row({ m, onOpen }: { m: Mail; onOpen: () => void }) {
  const next = m.dates.map((e) => ({ e, t: whenToDate(e).getTime() })).filter((x) => x.t > Date.now() - 3 * 3600e3).sort((a, b) => a.t - b.t)[0]
  return (
    <li>
      <button className={`row cat-${m.category} ${m.seen ? '' : 'unseen'}`} onClick={onOpen}>
        <div className="row-head">
          <span className="from">{m.fromName}</span>
          <time>{shortDate(m.date)}</time>
        </div>
        <div className="subject" dir="auto"><span className="hl">{m.subject}</span></div>
        <div className="snippet" dir="auto">{m.snippet}</div>
        {(next || m.folder === 'spam') && (
          <div className="chips">
            {next && <span className={`chip due-${next.e.kind}`}>{KIND_AR[next.e.kind]}: {relDay(next.e)}</span>}
            {m.folder === 'spam' && <span className="chip warn">كان في السبام</span>}
          </div>
        )}
      </button>
    </li>
  )
}

function Empty({ tab, syncing }: { tab: Tab; syncing: boolean }) {
  if (syncing) return <p className="empty">بجيب رسايلك. أول مرة بتاخد دقيقة.</p>
  return <p className="empty">{tab === 'study' ? 'مفيش حاجة للدراسة هنا دلوقتي. استمتع.' : 'مفيش رسايل هنا.'}</p>
}

function MailView({ mail, onBack, onUpdate, onRemind, reloadAll }: {
  mail: Mail; onBack: () => void; onUpdate: (m: Mail) => Promise<void>; onRemind: (e: Extracted) => void; reloadAll: () => Promise<void>
}) {
  const [loading, setLoading] = useState(false)
  const [summing, setSumming] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [always, setAlways] = useState(false)

  useEffect(() => { window.scrollTo({ top: 0 }) }, [mail.id])
  useEffect(() => {
    if (!mail.seen) onUpdate({ ...mail, seen: true })
    if (mail.body !== undefined) return
    setLoading(true)
    provider().body(mail.id).then((body) => {
      const dates = mail.dates.length || aiOn() ? mail.dates : guessDates(`${mail.subject}\n${body}`, mail.date)
      onUpdate({ ...mail, seen: true, body, dates })
    }).catch((e) => setErr(e instanceof NeedsSignIn ? 'محتاج تدخل تاني عشان أجيب الرسالة كاملة.' : String(e).slice(0, 160)))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mail.id])

  const doSummarize = async () => {
    if (!aiOn()) { setErr('حط مفتاح Gemini من الإعدادات الأول (مجاني).'); return }
    setSumming(true); setErr(null)
    try {
      const r = await summarize(mail, mail.body || mail.snippet)
      await onUpdate({ ...mail, summary: r.summary, action: r.action, dates: r.dates?.length ? r.dates : mail.dates })
    } catch (e) { setErr(String(e).includes('RATE') ? 'وصلت لحد Gemini المجاني للدقيقة. استنى دقيقة وجرب تاني.' : String(e).slice(0, 200)) }
    setSumming(false)
  }

  const setCat = async (c: Category) => {
    await onUpdate({ ...mail, category: c, catSource: 'user', catReason: 'إنت اللي حطيتها هنا' })
    if (always) await applySender(mail, c, reloadAll)
  }

  return (
    <article className="mail">
      <div className="mail-bar">
        <button className="link back" onClick={onBack}>رجوع</button>
        {mail.webLink && <a className="link" href={mail.webLink} target="_blank" rel="noreferrer">{mail.provider === 'microsoft' ? 'افتح في Outlook' : 'افتح في Gmail'}</a>}
      </div>
      <h2 className={`mail-subject cat-${mail.category}`} dir="auto"><span className="hl">{mail.subject}</span></h2>
      <p className="mail-from"><b>{mail.fromName}</b> <span dir="ltr">{mail.fromEmail}</span></p>
      <p className="mail-date">{new Date(mail.date).toLocaleString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}</p>
      {mail.folder === 'spam' && <p className="chip warn">الرسالة دي كانت في السبام. أنا جبتهالك عشان ما تفوتكش.</p>}

      <section className="sum">
        {mail.summary ? (
          <>
            <h3>الخلاصة</h3>
            <ul>{mail.summary.map((s, i) => <li key={i} dir="auto">{s}</li>)}</ul>
            {mail.action && <p className="action" dir="auto">المطلوب منك: {mail.action}</p>}
          </>
        ) : (
          <button className="btn primary wide" onClick={doSummarize} disabled={summing || loading}>
            {summing ? 'بلخّص...' : 'لخّصلي'}
          </button>
        )}
        {err && <p className="err">{err}</p>}
      </section>

      {mail.dates.length > 0 && (
        <section className="dates">
          <h3>مواعيد في الرسالة</h3>
          {mail.dates.map((e, i) => (
            <div key={i} className={`date-row due-${e.kind}`}>
              <div>
                <div className="date-title">{e.title || KIND_AR[e.kind]}</div>
                <div className="date-when">{prettyWhen(e)}{e.guessed && ' (متخمّن، اتأكد منه)'}</div>
              </div>
              <button className="btn small" onClick={() => onRemind(e)}>حط تذكير</button>
            </div>
          ))}
        </section>
      )}
      <button className="link add-date" onClick={() => onRemind({ title: mail.subject.slice(0, 60), kind: 'task', when: new Date(Date.now() + 864e5).toISOString().slice(0, 10), allDay: true })}>
        + تذكير بميعاد تاني
      </button>

      <div className="body" dir="auto">{loading ? 'بحمّل الرسالة...' : mail.body || mail.snippet}</div>

      <section className="sort">
        <h3>مكانها الصح فين؟</h3>
        <p className="why">{mail.catReason}</p>
        <div className="seg" role="radiogroup">
          {(['study', 'cs', 'other'] as Category[]).map((c) => (
            <button key={c} role="radio" aria-checked={mail.category === c} className={`seg-${c}`} onClick={() => setCat(c)}>{CAT_AR[c]}</button>
          ))}
        </div>
        <label className="check">
          <input type="checkbox" checked={always} onChange={(e) => setAlways(e.target.checked)} />
          كل رسايل {mail.fromName} تروح هنا على طول
        </label>
      </section>
    </article>
  )
}

async function applySender(mail: Mail, c: Category, reloadAll: () => Promise<void>) {
  await db.putSender({ email: mail.fromEmail, category: c, label: mail.fromName })
  const senders = await senderMap()
  const all = await db.allMails()
  const changed = all.filter((m) => m.fromEmail === mail.fromEmail && m.catSource !== 'user').map((m) => {
    const r = ruleClassify(m, senders, uniDomain())
    return { ...m, category: r.category, catSource: r.source, catReason: r.reason }
  })
  await db.putMails(changed)
  await reloadAll()
}
