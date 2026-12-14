import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Category, Extracted, Mail } from './types'
import { db } from './lib/db'
import { bootAuth, currentProvider, GOOGLE_ID, MS_ID, NeedsSignIn, signIn, signOut } from './lib/auth'
import { cloudPull, cloudPush } from './lib/cloud'
import { provider, syncAll, aiPass, senderMap, uniDomain, migrateLabels, retimeAll, type SyncReport, type SyncState } from './lib/sync'
import { clashes, getSlots, groupFit, myGroups, sameGroup, mentionsNextClass, suggestTime, withTimetable } from './lib/timetable'
import { macChrome, openInCalendar, reminderInput } from './lib/reminders'
import type { ClassSlot } from './types'
import { aiErrorText, aiOn, summarize } from './lib/ai'
import { ruleClassify } from './lib/classify'
import { dateTitle, dateTitleFor, guessDates, kindLabel, prettyWhen, relDay, whenToDate } from './lib/dates'
import { locale, reasonText, t, usePrefs, type Key } from './lib/i18n'
import { Settings } from './Settings'
import { ReminderSheet } from './ReminderSheet'
import { demoMails } from './lib/demo'

const DEMO = new URLSearchParams(location.search).has('demo')

type Tab = Category | 'all'
const TABS: { id: Tab; label: Key; hint: Key }[] = [
  { id: 'study', label: 'tabStudy', hint: 'hintStudy' },
  { id: 'cs', label: 'tabCs', hint: 'hintCs' },
  { id: 'other', label: 'tabOther', hint: 'hintOther' },
  { id: 'all', label: 'tabAll', hint: 'hintAll' },
]
export const catLabel = (c: Category) => t(c === 'study' ? 'tabStudy' : c === 'cs' ? 'tabCs' : 'tabOther')

function timeAgo(ts: number) {
  const m = Math.round((Date.now() - ts) / 60000)
  if (m < 1) return t('justNow')
  if (m < 60) return t('minsAgo', { n: m })
  const h = Math.round(m / 60)
  if (h < 24) return t('hoursAgo', { n: h })
  return new Date(ts).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })
}
function shortDate(ts: number) {
  const d = new Date(ts), now = new Date()
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' })
  return d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' })
}
const initials = (name: string) => name.replace(/^(dr|eng|prof)\.?\s+/i, '').split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase()

export default function App() {
  const { lang } = usePrefs()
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
      setReport(await syncAll(setSync, reload))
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
      await migrateLabels()
      setAuthError(await bootAuth())
      setReport((await db.get<SyncReport>('last_sync')) || null)
      await reload()
      let ok = false
      if (currentProvider()) { try { await provider().profile(); ok = true } catch { ok = false } }
      // settings saved from another device or browser on the same account
      if (ok && await cloudPull() && !sessionStorage.getItem('cloud_reload')) { sessionStorage.setItem('cloud_reload', '1'); location.reload(); return }
      setSignedIn(ok)
      setReady(true)
      if (ok) runSync()
    })()
  }, [reload, runSync])

  // demo text follows the language switch
  useEffect(() => { if (DEMO && ready) db.putMails(demoMails()).then(reload) }, [lang, ready, reload])

  // save setting changes to the account now and then, and when the app goes to the background
  useEffect(() => {
    if (!signedIn || DEMO) return
    const id = setInterval(cloudPush, 20000)
    const f = () => { if (document.visibilityState === 'hidden') cloudPush() }
    document.addEventListener('visibilitychange', f)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', f) }
  }, [signedIn])

  // refresh when the app comes back to the foreground
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'visible' && signedIn && !['fetching', 'listing', 'ai'].includes(sync.phase)) runSync() }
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
      .flatMap((m) => m.dates.map((e) => ({ m, e, ts: whenToDate(e).getTime() })))
      .filter((x) => x.ts > now && x.ts < now + 45 * 864e5)
      .sort((a, b) => a.ts - b.ts).slice(0, 12)
  }, [mails])

  const [tip, setTip] = useState(false)
  const quickRemind = (m: Mail, e: Extracted) => {
    openInCalendar(reminderInput(e, m))
    if (macChrome() && !localStorage.getItem('ics_tip')) setTip(true)
  }

  const update = async (m: Mail) => { await db.putMail(m); setMails((ms) => ms.map((x) => (x.id === m.id ? m : x))) }
  const openMail = (id: string) => { setSettings(false); setOpenId(id) }
  const pickTab = (id: Tab) => { setTab(id); setOpenId(null); setSettings(false); window.scrollTo({ top: 0 }) }

  if (!ready) return <div className="splash"><Wordmark /></div>
  if (!signedIn && !mails.length) return <Login error={authError} />

  const open = openId ? mails.find((m) => m.id === openId) : null
  const busy = ['listing', 'fetching'].includes(sync.phase)
  const reading = !!open || settings

  return (
    <div className="shell" data-reading={reading || undefined}>
      <aside className="side">
        <Wordmark />
        <nav className="side-nav">
          {TABS.map((x) => (
            <button key={x.id} className={`side-item tab-${x.id}`} aria-current={tab === x.id && !settings} onClick={() => pickTab(x.id)}>
              <span className="side-dot" aria-hidden />
              <span className="side-label">{t(x.label)}</span>
              {counts[x.id] > 0 && <b className="count">{counts[x.id]}</b>}
            </button>
          ))}
        </nav>
        {upcoming.length > 0 && (
          <section className="side-up" aria-label={t('upcoming')}>
            <h2>{t('upcoming')}</h2>
            <ol>
              {upcoming.slice(0, 6).map(({ m, e }, i) => (
                <li key={m.id + i}>
                  <button className={`up-row due-${e.kind} ${notMine(m, e) ? 'not-mine' : ''}`} onClick={() => openMail(m.id)}>
                    <span className="up-when">{relDay(e)}{notMine(m, e) && <> <span className="up-tag">{t('groupOtherShort')}</span></>}</span>
                    <span className="up-title" dir="auto">{dateTitleFor(e, m.subject)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}
        <div className="side-foot">
          <SyncLine sync={sync} report={report} onSync={runSync} />
          <button className="side-item" aria-current={settings} onClick={() => { setSettings(true); setOpenId(null) }}>
            <GearIcon /> <span className="side-label">{t('settings')}</span>
          </button>
        </div>
      </aside>

      <main className="pane-list">
        {!signedIn && <ExpiredBanner />}
        <header className="top">
          <Wordmark />
          <button className="icon-btn" aria-label={t('settings')} onClick={() => setSettings(true)}><GearIcon /></button>
        </header>
        <div className="mobile-only"><SyncLine sync={sync} report={report} onSync={runSync} /></div>
        {upcoming.length > 0 && (
          <section className="upcoming mobile-only" aria-label={t('upcoming')}>
            <h2>{t('upcoming')}</h2>
            <div className="strip">
              {upcoming.map(({ m, e }, i) => (
                <button key={m.id + i} className={`due due-${e.kind} ${notMine(m, e) ? 'not-mine' : ''}`} onClick={() => openMail(m.id)}>
                  <span className="due-when">{relDay(e)}</span>
                  {notMine(m, e) && <span className="up-tag">{t('groupOtherShort')}</span>}
                  <span className="due-title" dir="auto">{dateTitleFor(e, m.subject)}</span>
                  <span className="due-time">{prettyWhen(e)}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        <div className="list-head">
          <h2 className="list-title desk-only">{t(TABS.find((x) => x.id === tab)!.label)}</h2>
          <input className="search" type="search" placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
          <p className="tab-hint">{t(TABS.find((x) => x.id === tab)!.hint)}</p>
          {sync.phase === 'fetching' && !!sync.total && (
            <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={sync.total} aria-valuenow={sync.done}>
              <span style={{ width: `${Math.round(((sync.done || 0) / sync.total) * 100)}%` }} />
            </div>
          )}
        </div>
        <ul className="list">
          {visible.map((m) => <Row key={m.id} m={m} active={m.id === openId} onOpen={() => openMail(m.id)} />)}
        </ul>
        {!visible.length && <p className="empty">{busy || (sync.phase === 'ai' && !mails.length) ? t('firstSync') : tab === 'study' ? t('emptyStudy') : t('emptyOther')}</p>}
      </main>

      <section className="pane-read">
        {open ? (
          <MailView key={open.id} mail={open} onBack={() => setOpenId(null)} onOpenSettings={() => { setOpenId(null); setSettings(true); setTimeout(() => document.getElementById('timetable')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80) }} onUpdate={update} onRemind={(e) => setReminder({ mail: open, e })} onQuickRemind={(e) => quickRemind(open, e)} reloadAll={reload} />
        ) : settings ? (
          <Settings onBack={async () => { await retimeAll(); setSettings(false); reload(); cloudPush() }}
            onRunAi={async () => { setSettings(false); await aiPass(setSync, reload); setSync({ phase: 'done' }); reload() }}
            onSignOut={async () => { await signOut(); await db.clearAll(); location.reload() }} />
        ) : (
          <div className="read-empty"><Wordmark /><p>{t('pickMail')}</p></div>
        )}
      </section>

      <nav className="tabs">
        {TABS.map((x) => (
          <button key={x.id} className={`tab tab-${x.id}`} aria-current={tab === x.id} onClick={() => pickTab(x.id)}>
            <span>{t(`short_${x.id}` as Key)}</span>
            {counts[x.id] > 0 && <b className="count">{counts[x.id]}</b>}
          </button>
        ))}
      </nav>
      {tip && (
        <div className="toast" role="status">
          <p>{t('macChromeTip')}</p>
          <button className="btn small" onClick={() => { localStorage.setItem('ics_tip', '1'); setTip(false) }}>{t('gotIt')}</button>
        </div>
      )}
      {reminder && <ReminderSheet mail={reminder.mail} e={reminder.e} onClose={() => setReminder(null)} />}
    </div>
  )
}

function GearIcon() {
  return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><path fill="currentColor" d="M12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7Zm7.4-2.5.1-1-.1-1 2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3h-4l-.4 2.9c-.6.3-1.2.6-1.7 1l-2.5-1-2 3.5L6.5 11l-.1 1 .1 1-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.9c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5-2.1-1.6Z" /></svg>
}

function Wordmark() {
  return <h1 className="wordmark"><span className="mark">{t('appName')}</span></h1>
}

function ExpiredBanner() {
  return <button className="banner" onClick={() => signIn(currentProvider() || 'google')}>{t('sessionExpired')}</button>
}

function Login({ error }: { error: string | null }) {
  return (
    <main className="login">
      <Wordmark />
      <p className="login-lead">{t('tagline')}</p>
      {error && <p className="err">{error}</p>}
      <div className="login-actions">
        {GOOGLE_ID && <button className="btn primary" onClick={() => signIn('google')}>{t('signInGoogle')}</button>}
        {MS_ID && <button className="btn" onClick={() => signIn('microsoft')}>{t('signInMicrosoft')}</button>}
        {!GOOGLE_ID && !MS_ID && <p className="err">{t('missingClient')}</p>}
      </div>
      <a className="link" href="/?demo">{t('seeDemo')}</a>
      <p className="fine">{t('readOnlyNote')}</p>
    </main>
  )
}

function SyncLine({ sync, report, onSync }: { sync: SyncState; report: SyncReport | null; onSync: () => void }) {
  const busy = ['listing', 'fetching', 'ai'].includes(sync.phase)
  let text: string
  if (sync.phase === 'listing') text = sync.message || t('syncListing')
  else if (sync.phase === 'fetching') text = t('syncFetching', { done: sync.done || 0, total: sync.total || 0 })
  else if (sync.phase === 'ai') text = t('syncAi', { done: sync.done || 0, total: sync.total || 0 })
  else if (sync.phase === 'error') text = sync.message || t('syncStopped')
  else if (report) {
    text = t('syncDone', { count: report.inboxLocal, days: report.windowDays, ago: timeAgo(report.at) })
    if (report.spamFound) text += t('syncSpamFound', { n: report.spamFound })
  } else text = t('syncNever')
  return (
    <div className={`syncline ${sync.phase === 'error' ? 'is-err' : ''}`}>
      <span className={`dot ${busy ? 'spin' : sync.phase === 'error' ? 'bad' : 'ok'}`} aria-hidden />
      <span className="sync-text" aria-live="polite">{text}</span>
      <button className="link" onClick={onSync} disabled={busy}>{t('refresh')}</button>
    </div>
  )
}

const notMine = (m: Mail, e: Extracted) => groupFit(`${m.subject}\n${m.body || m.snippet}`, e.group)?.fit === 'other'

function GroupChip({ text, big }: { text: string; big?: boolean }) {
  const g = groupFit(text)
  if (!g) return null
  const mine = g.groups.filter((x) => myGroups().some((m) => sameGroup(x, m)))
  return <span className={`chip group-${g.fit} ${big ? 'big' : ''}`}>{g.fit === 'mine' ? `${t('groupMine')} (${mine.join(', ')})` : t('groupOther', { g: g.groups.join(', ') })}</span>
}

const kindName = (s: ClassSlot) => t(s.kind === 'lab' ? 'ttLab' : s.kind === 'section' ? 'ttSection' : 'ttLecture').toLowerCase()

function DateRow({ e, text, onRemind, onChange }: { e: Extracted; text: string; onRemind: (e: Extracted) => void; onChange: (e: Extracted) => void }) {
  const hit = clashes(e, text)
  const sug = e.src === 'user' ? null : suggestTime(e, text)
  const unsure = e.src !== 'user' && (e.allDay || !!e.guessed || !!sug)
  // 'edit' changes the saved time; 'remind' picks the time and adds it to the calendar in one go
  const [mode, setMode] = useState<null | 'edit' | 'remind'>(null)
  const [date, setDate] = useState(e.when.slice(0, 10))
  const [time, setTime] = useState(e.allDay ? '' : e.when.slice(11, 16))
  const g = e.group ? groupFit(text, e.group) : null
  const withWhen = (d: string, tm: string): Extracted => ({ ...e, when: tm ? `${d}T${tm}` : d, allDay: !tm, guessed: false, src: 'user' })
  const setWhen = (d: string, tm: string) => onChange(withWhen(d, tm))
  const open = (m: 'edit' | 'remind') => { setDate(e.when.slice(0, 10)); setTime(sug?.time || (e.allDay ? '' : e.when.slice(11, 16))); setMode(m) }
  const save = () => {
    const ne = withWhen(date, time)
    onChange(ne)
    if (mode === 'remind') onRemind(ne)
    setMode(null)
  }
  return (
    <div className={`date-row due-${e.kind} ${g?.fit === 'other' ? 'not-mine' : ''}`}>
      <div className="date-main">
        <div className="date-title" dir="auto">{dateTitle(e)}{g && <> <span className={`chip group-${g.fit}`}>{g.fit === 'mine' ? t('groupMine') : t('groupOther', { g: e.group! })}</span></>}</div>
        <div className="date-when">{prettyWhen(e)}{e.src === 'timetable' ? ' ' + t('fromTimetable') : e.guessed && ' ' + t('guessed')}{e.allDay && e.src !== 'user' && ` · ${t('noTimeGiven')}`}</div>
        {hit.map((s) => <div key={s.id} className="date-warn">{t('clashWith', { course: s.course, kind: kindName(s), from: s.start, to: s.end })}</div>)}
        {sug && !(e.when.slice(11, 16) === sug.time) && !mode && (
          <div className="date-sug">
            <span>{t(sug.reason === 'room' ? 'suggestRoom' : sug.reason === 'course' ? 'suggestCourse' : 'suggestAfter', { time: sug.time, course: sug.slot.course, kind: kindName(sug.slot) })}</span>
            <button className="link" onClick={() => setWhen(e.when.slice(0, 10), sug.time)}>{t('useTime', { time: sug.time })}</button>
          </div>
        )}
        {mode && (
          <div className="date-edit">
            {mode === 'remind' && <span className="date-edit-hint">{t('confirmTime')}</span>}
            <input type="date" value={date} onChange={(ev) => setDate(ev.target.value)} aria-label={t('remDay')} />
            <input type="time" value={time} onChange={(ev) => setTime(ev.target.value)} aria-label={t('remTime')} />
            <button className={`btn small ${mode === 'remind' ? 'primary' : ''}`} onClick={save}>{mode === 'remind' ? <><BellIcon /> {t('addToCal')}</> : t('save')}</button>
            <button className="link" onClick={() => setMode(null)}>{t('cancel')}</button>
          </div>
        )}
      </div>
      {!mode && (
        <div className="date-actions">
          <button className="btn small" onClick={() => (unsure ? open('remind') : onRemind(e))}><BellIcon /> {t('remind')}</button>
          <button className="link" onClick={() => open('edit')}>{t('edit')}</button>
        </div>
      )}
    </div>
  )
}

function Row({ m, active, onOpen }: { m: Mail; active: boolean; onOpen: () => void }) {
  const next = m.dates.map((e) => ({ e, ts: whenToDate(e).getTime() })).filter((x) => x.ts > Date.now() - 3 * 3600e3).sort((a, b) => a.ts - b.ts)[0]
  return (
    <li>
      <button className={`row cat-${m.category} ${m.seen ? '' : 'unseen'}`} aria-current={active || undefined} onClick={onOpen}>
        <span className="avatar" aria-hidden>{initials(m.fromName)}</span>
        <span className="row-body">
          <span className="row-head">
            <span className="from" dir="auto">{m.fromName}</span>
            <time>{shortDate(m.date)}</time>
          </span>
          <span className="subject" dir="auto"><span className="hl">{m.subject}</span></span>
          <span className="snippet" dir="auto">{m.snippet}</span>
          {(next || m.folder === 'spam' || groupFit(`${m.subject}\n${m.snippet}`)) && (
            <span className="chips">
              {next && <span className={`chip due-${next.e.kind}`}>{kindLabel(next.e.kind)}: {relDay(next.e)}</span>}
              <GroupChip text={`${m.subject}\n${m.snippet}`} />
              {m.folder === 'spam' && <span className="chip warn">{t('wasSpam')}</span>}
            </span>
          )}
        </span>
      </button>
    </li>
  )
}

function MailView({ mail, onBack, onOpenSettings, onUpdate, onRemind, onQuickRemind, reloadAll }: {
  mail: Mail; onBack: () => void; onOpenSettings: () => void; onQuickRemind: (e: Extracted) => void; onUpdate: (m: Mail) => Promise<void>; onRemind: (e: Extracted) => void; reloadAll: () => Promise<void>
}) {
  const [loading, setLoading] = useState(false)
  const [summing, setSumming] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [always, setAlways] = useState(false)

  useEffect(() => { window.scrollTo({ top: 0 }); document.querySelector('.pane-read')?.scrollTo({ top: 0 }) }, [])
  useEffect(() => {
    if (!mail.seen) onUpdate({ ...mail, seen: true })
    if (mail.body !== undefined || DEMO) return
    setLoading(true)
    provider().body(mail.id).then((body) => {
      const dates = withTimetable(`${mail.subject}\n${body}`, mail.date, mail.dates.length || aiOn() ? mail.dates : guessDates(`${mail.subject}\n${body}`, mail.date))
      onUpdate({ ...mail, seen: true, body, dates })
    }).catch((e) => setErr(e instanceof NeedsSignIn ? t('needSignInBody') : String(e).slice(0, 160)))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const doSummarize = async () => {
    if (!aiOn()) { setErr(t('needKey')); return }
    setSumming(true); setErr(null)
    try {
      const r = await summarize(mail, mail.body || mail.snippet)
      await onUpdate({ ...mail, summary: r.summary, action: r.action, dates: withTimetable(`${mail.subject}\n${mail.body || mail.snippet}`, mail.date, r.dates?.length ? r.dates : mail.dates) })
    } catch (e) { setErr(aiErrorText(e)) }
    setSumming(false)
  }

  const text = `${mail.subject}\n${mail.body || mail.snippet}`
  const needsTimetable = mail.category !== 'other' && mentionsNextClass(text) && !mail.dates.some((d) => d.src === 'timetable')

  const setCat = async (c: Category) => {
    await onUpdate({ ...mail, category: c, catSource: 'user', catReason: 'r_user' })
    if (always) await applySender(mail, c, reloadAll)
  }

  return (
    <article className="mail">
      <div className="mail-bar">
        <button className="link back" onClick={onBack}><span className="flip" aria-hidden>←</span> {t('back')}</button>
        {mail.webLink && <a className="link" href={mail.webLink} target="_blank" rel="noreferrer">{mail.provider === 'microsoft' ? t('openOutlook') : t('openGmail')}</a>}
      </div>
      <h2 className={`mail-subject cat-${mail.category}`} dir="auto"><span className="hl">{mail.subject}</span></h2>
      <div className="mail-meta">
        <span className="avatar big" aria-hidden>{initials(mail.fromName)}</span>
        <div>
          <p className="mail-from"><b dir="auto">{mail.fromName}</b> <span dir="ltr">{mail.fromEmail}</span></p>
          <p className="mail-date">{new Date(mail.date).toLocaleString(locale(), { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}</p>
        </div>
      </div>
      {mail.folder === 'spam' && <p className="note warn">{t('wasSpamLong')}</p>}
      <GroupChip text={`${mail.subject}\n${mail.body || mail.snippet}`} big />

      <section className="sum">
        {mail.summary ? (
          <>
            <h3>{t('summary')}</h3>
            <ul>{mail.summary.map((s, i) => <li key={i} dir="auto">{s}</li>)}</ul>
            {mail.action && <p className="action" dir="auto">{t('yourAction')} {mail.action}</p>}
          </>
        ) : (
          <button className="btn primary wide" onClick={doSummarize} disabled={summing || loading}>
            <SparkIcon /> {summing ? t('summarizing') : t('summarize')}
          </button>
        )}
        {err && <p className="err">{err}</p>}
      </section>

      {mail.dates.length > 0 && (
        <section className="dates">
          <h3>{t('datesInMail')}</h3>
          {mail.dates.map((e, i) => (
            <DateRow key={i + e.when} e={e} text={text} onRemind={(x) => onQuickRemind(x)}
              onChange={(ne) => onUpdate({ ...mail, dates: mail.dates.map((x, j) => (j === i ? ne : x)) })} />
          ))}
        </section>
      )}
      {needsTimetable && (
        <p className="note tt-hint">{t(getSlots().length ? 'ttNoMatch' : 'ttHint')} <button className="link" onClick={onOpenSettings}>{t('ttOpen')}</button></p>
      )}
      <button className="link add-date" onClick={() => onRemind({ title: mail.subject.slice(0, 60), kind: 'task', when: new Date(Date.now() + 864e5).toISOString().slice(0, 10), allDay: true })}>
        {t('addOtherDate')}
      </button>

      <div className="body" dir="auto">{loading ? t('loadingMail') : mail.body || mail.snippet}</div>

      <section className="sort">
        <h3>{t('whereBelongs')}</h3>
        <p className="why" dir="auto">{reasonText(mail.catReason)}</p>
        <div className="seg" role="radiogroup" aria-label={t('whereBelongs')}>
          {(['study', 'cs', 'other'] as Category[]).map((c) => (
            <button key={c} role="radio" aria-checked={mail.category === c} className={`seg-${c}`} onClick={() => setCat(c)}>{catLabel(c)}</button>
          ))}
        </div>
        <label className="check">
          <input type="checkbox" checked={always} onChange={(e) => setAlways(e.target.checked)} />
          <span dir="auto">{t('alwaysSender', { name: mail.fromName })}</span>
        </label>
      </section>
    </article>
  )
}

function SparkIcon() {
  return <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M12 2l1.8 5.4L19 9l-5.2 1.6L12 16l-1.8-5.4L5 9l5.2-1.6L12 2Zm6 11 .9 2.6 2.6.9-2.6.9L18 20l-.9-2.6-2.6-.9 2.6-.9L18 13ZM6 14l.7 2 2 .7-2 .7L6 19.5l-.7-2-2-.7 2-.7L6 14Z" /></svg>
}
function BellIcon() {
  return <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden><path fill="currentColor" d="M12 22a2.5 2.5 0 0 0 2.4-2h-4.8a2.5 2.5 0 0 0 2.4 2Zm7-6V11a7 7 0 0 0-5.5-6.8V3a1.5 1.5 0 0 0-3 0v1.2A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z" /></svg>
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
