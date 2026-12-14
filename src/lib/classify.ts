import type { Category, SenderRule } from '../types'

const STUDY = [
  /\bquiz(zes)?\b/i, /\bmid-?term\b/i, /\bfinal exam\b/i, /\bexam\b/i, /\bassignment/i, /\bhome ?work\b/i, /\bhw ?\d/i,
  /\bproject\b/i, /\bdeadline\b/i, /\bdue\b/i, /\bsubmi(t|ssion)/i, /\blab\b/i, /\bsheet\b/i, /\btutorial\b/i,
  /\bsection\b/i, /\blecture\b/i, /\bgrades?\b/i, /\bmarks\b/i, /\bclassroom\b/i, /\bmoodle\b/i, /\bcourse\b/i,
  /\bsyllabus\b/i, /\boffice hours?\b/i, /\bpostpone/i, /\bcancel+ed\b/i, /\bmakeup\b/i, /\bTA\b/,
  /كويز/, /امتحان/, /ميد ?ترم/, /تسليم/, /شيت/, /سكشن/, /محاضر/, /درجات/, /مشروع/, /تكليف/, /واجب/, /معمل/, /تأجيل|الغاء|إلغاء/,
]
const CS = [
  /\bintern(ship)?s?\b/i, /\bhackathon/i, /\bICPC\b/i, /\bcompetitive programming\b/i, /\bkaggle\b/i, /\bmachine learning\b/i,
  /\b(AI|ML|LLM)\b/, /\bdeep learning\b/i, /\bcyber ?security\b/i, /\bcloud\b/i, /\bsoftware\b/i, /\bdeveloper/i, /\bGDG\b/,
  /\bgoogle\b/i, /\bmicrosoft\b/i, /\bAWS\b/, /\bscholarship/i, /\bresearch\b/i, /\bbootcamp\b/i, /\bopen source\b/i,
  /\btech talk\b/i, /\bcoding\b/i, /\bprogramming\b/i, /\bcomputer science\b/i, /\bdata science\b/i,
  /تدريب صيفي|منحة|برمجة|هاكاثون|ذكاء اصطناعي|أمن سيبراني/,
]
const NOISE = [
  /\bcelebrat/i, /\bceremony\b/i, /\bsports?\b/i, /\btournament\b/i, /\bsurvey\b/i, /\bnewsletter\b/i, /\bfestival\b/i,
  /\bblood donation\b/i, /\bcongratulat/i, /\bunsubscribe\b/i, /\btrip\b/i, /\bwebinar\b/i, /\bgala\b/i,
  /احتفال|حفل|دعوة|تهنئة|رحلة|مسابقة رياضية|دوري|استبيان|استطلاع|ندوة|معرض|مهرجان|تبرع/,
]
const NOREPLY = /no-?reply|newsletter|news@|events?@|info@|marketing|notification|mailer|bulk|announce/i

export const KEYWORD_REASON = 'فيه كلام عن مذاكرة أو تسليم'
const score = (t: string, rs: RegExp[]) => rs.reduce((n, r) => n + (r.test(t) ? 1 : 0), 0)

export function ruleClassify(
  m: { fromEmail: string; subject: string; snippet: string },
  senders: Map<string, SenderRule>,
  uniDomain: string,
): { category: Category; source: 'rule' | 'sender'; reason: string } {
  const s = senders.get(m.fromEmail)
  if (s) return { category: s.category, source: 'sender', reason: s.label ? `من ${s.label}` : 'إنت حددت الراسل ده' }
  const text = `${m.subject}\n${m.snippet}`
  const st = score(text, STUDY), cs = score(text, CS), nz = score(text, NOISE)
  const bulk = NOREPLY.test(m.fromEmail)
  const fromUni = !!uniDomain && m.fromEmail.endsWith(uniDomain)
  if (st >= 1 && st >= nz && !(bulk && st === 1 && nz > 0)) return { category: 'study', source: 'rule', reason: KEYWORD_REASON }
  if (cs >= 1 && cs > nz) return { category: 'cs', source: 'rule', reason: 'شكله ليه علاقة بالـ CS' }
  // A real person at the university who isn't sending an obvious event blast: keep it visible rather than risk missing it.
  if (fromUni && !bulk && nz === 0) return { category: 'study', source: 'rule', reason: 'من حد في الجامعة' }
  return { category: 'other', source: 'rule', reason: nz ? 'شكله إيفنت أو إعلان عام' : 'مش باين إنه يخصك' }
}
