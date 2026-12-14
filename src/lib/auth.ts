import type { PublicClientApplication, AccountInfo } from '@azure/msal-browser'
import type { ProviderId } from '../types'

// OAuth client IDs are public (they appear in every sign-in URL), so the karrasa client is the default.
export const GOOGLE_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || '125330267967-8rm2sn4k2hnu2e26rclkdt9m33hl8a27.apps.googleusercontent.com'
export const MS_ID = import.meta.env.VITE_MS_CLIENT_ID as string | undefined
const redirectUri = () => window.location.origin + '/'

export function currentProvider(): ProviderId | null {
  return (localStorage.getItem('provider') as ProviderId) || null
}

/* ---------- Google: OAuth 2.0 implicit flow by full-page redirect (works inside an installed iPhone PWA, popups don't) ---------- */
const G_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly'

export function googleSignIn() {
  const state = crypto.randomUUID()
  sessionStorage.setItem('g_state', state)
  const p = new URLSearchParams({
    client_id: GOOGLE_ID!, redirect_uri: redirectUri(), response_type: 'token',
    scope: G_SCOPE, include_granted_scopes: 'true', state,
  })
  const hint = localStorage.getItem('email')
  if (hint) p.set('login_hint', hint)
  localStorage.setItem('provider', 'google')
  window.location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + p)
}

function captureGoogleRedirect() {
  if (!location.hash.includes('access_token')) return
  const h = new URLSearchParams(location.hash.slice(1))
  const ok = h.get('state') && h.get('state') === sessionStorage.getItem('g_state')
  history.replaceState(null, '', location.pathname)
  if (!ok) return
  localStorage.setItem('g_token', h.get('access_token')!)
  localStorage.setItem('g_exp', String(Date.now() + (Number(h.get('expires_in')) - 60) * 1000))
}

/* ---------- Microsoft: MSAL with redirect ---------- */
let msal: PublicClientApplication | null = null
const MS_SCOPES = ['Mail.Read', 'User.Read']

async function getMsal() {
  if (!msal) {
    const { PublicClientApplication } = await import('@azure/msal-browser') // only loaded for Microsoft accounts
    msal = new PublicClientApplication({
      auth: { clientId: MS_ID!, authority: 'https://login.microsoftonline.com/organizations', redirectUri: redirectUri() },
      cache: { cacheLocation: 'localStorage' },
    })
    await msal.initialize()
  }
  return msal
}

export async function microsoftSignIn() {
  localStorage.setItem('provider', 'microsoft')
  const m = await getMsal()
  await m.loginRedirect({ scopes: MS_SCOPES, loginHint: localStorage.getItem('email') || undefined })
}

/** Run once at app start: finishes any sign-in that just redirected back. Returns an auth error message if there was one. */
export async function bootAuth(): Promise<string | null> {
  const err = new URLSearchParams(location.hash.slice(1)).get('error') || new URLSearchParams(location.search).get('error')
  captureGoogleRedirect()
  if (currentProvider() === 'microsoft' && MS_ID) {
    try {
      const m = await getMsal()
      const r = await m.handleRedirectPromise()
      if (r?.account) m.setActiveAccount(r.account)
    } catch (e) {
      return describeAuthError(String(e))
    }
  }
  return err ? describeAuthError(err) : null
}

export function describeAuthError(e: string) {
  if (/AADSTS65001|AADSTS90094|admin|consent/i.test(e))
    return 'الجامعة قافلة إن الطالب يوافق بنفسه على تطبيقات خارجية. شوف الحل البديل في دليل الإعداد (تحويل الإيميل لـ Gmail شخصي).'
  if (/access_denied/i.test(e)) return 'تسجيل الدخول اتلغى أو اترفض. لو الحساب مش متضاف كـ Test user في Google Cloud، ضيفه وجرب تاني.'
  if (/org_internal|admin_policy_enforced/i.test(e)) return 'Google Workspace بتاع الجامعة مانع التطبيقات اللي مش متوثقة. شوف الحل البديل في دليل الإعداد.'
  return 'حصلت مشكلة في تسجيل الدخول: ' + e
}

export class NeedsSignIn extends Error {}

export async function getToken(): Promise<string> {
  const p = currentProvider()
  if (p === 'google') {
    const t = localStorage.getItem('g_token')
    if (t && Number(localStorage.getItem('g_exp')) > Date.now()) return t
    throw new NeedsSignIn()
  }
  if (p === 'microsoft') {
    const m = await getMsal()
    const acc: AccountInfo | null = m.getActiveAccount() || m.getAllAccounts()[0] || null
    if (!acc) throw new NeedsSignIn()
    try {
      return (await m.acquireTokenSilent({ scopes: MS_SCOPES, account: acc })).accessToken
    } catch (e) {
      if ((e as Error).name === 'InteractionRequiredAuthError') throw new NeedsSignIn()
      throw e
    }
  }
  throw new NeedsSignIn()
}

export function isSignedInish() {
  const p = currentProvider()
  if (p === 'google') return !!localStorage.getItem('g_token')
  if (p === 'microsoft') return Object.keys(localStorage).some((k) => k.includes('login.windows.net') || k.includes('msal'))
  return false
}

export function signIn(p: ProviderId) { return p === 'google' ? googleSignIn() : microsoftSignIn() }

export async function signOut() {
  const p = currentProvider()
  localStorage.removeItem('g_token'); localStorage.removeItem('g_exp'); localStorage.removeItem('provider')
  if (p === 'microsoft' && MS_ID) {
    const m = await getMsal()
    await m.clearCache()
  }
}
