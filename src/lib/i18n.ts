import { useSyncExternalStore } from 'react'

export type Lang = 'en' | 'ar'
export type Theme = 'system' | 'light' | 'dark'

const en = {
  appName: 'Karrasa',
  tagline: 'Your university inbox, sorted: coursework up top, everything else out of the way.',
  signInGoogle: 'Sign in with your university Google account',
  signInMicrosoft: 'Sign in with Microsoft',
  missingClient: 'Google sign-in is not configured yet. See SETUP.md.',
  seeDemo: 'Try it with sample mail first',
  readOnlyNote: 'Read-only: Karrasa never sends or deletes anything. Your mail is stored on this device only.',
  sessionExpired: 'Your Google session ended. Tap to sign in again and fetch new mail.',

  tabStudy: 'Coursework', tabCs: 'Worth a look', tabOther: 'Everything else', tabAll: 'All mail',
  short_study: 'Courses', short_cs: 'Worth a look', short_other: 'Other', short_all: 'All',
  hintStudy: 'Quizzes, deadlines and anything from your professors and TAs.',
  hintCs: 'Internships, competitions and CS opportunities.',
  hintOther: 'Events and general announcements, kept here in case you need them.',
  hintAll: 'Every message, unfiltered.',

  syncListing: 'Checking for new mail…', syncSpam: 'Checking spam too…',
  syncFetching: 'Downloading {done} of {total}', syncAi: 'Sorting with AI {done} of {total}',
  syncStopped: 'Sync stopped', syncNever: 'Not synced yet',
  syncDone: 'All {count} messages from the last {days} days are here. Updated {ago}.',
  syncSpamFound: ' Found {n} in spam.',
  refresh: 'Refresh',
  firstSync: 'Downloading your mail. The first sync takes a minute or two.',

  upcoming: 'Coming up', search: 'Search mail', settings: 'Settings',
  emptyStudy: 'Nothing for your courses right now.', emptyOther: 'No messages here.',
  pickMail: 'Pick a message to read it here.',
  wasSpam: 'Was in spam',
  wasSpamLong: 'This message was in your spam folder. Karrasa pulled it out so you don\'t miss it.',

  back: 'Back', openGmail: 'Open in Gmail', openOutlook: 'Open in Outlook',
  summarize: 'Summarize', summarizing: 'Summarizing…', summary: 'Summary', yourAction: 'What you need to do:',
  datesInMail: 'Dates in this email', remind: 'Remind me', guessed: '(guessed, double-check)', addOtherDate: '+ Add a reminder for another date',
  loadingMail: 'Loading message…',
  whereBelongs: 'Where does this belong?', alwaysSender: 'Always put mail from {name} here',
  setYou: 'You put it here',
  needKey: 'Add your free Gemini key in Settings first.',
  rateLimited: 'Gemini\'s free per-minute limit was hit. Wait a minute and try again.',
  aiBusy: 'Gemini is busy right now (Google\'s side). Karrasa tried a few times and a backup model. Try again in a minute.',
  aiBadKey: 'Gemini didn\'t accept this key. Copy it again from AI Studio.',
  aiDetails: 'Details:', aiEmpty: 'Gemini answered with nothing. Try again, or try a clearer picture.',
  aiNoFree: 'Google turned off the free tier for this key\'s project. Create a new key while signed in to your personal Gmail.',
  needSignInBody: 'Sign in again to load the full message.',

  remTitle: 'Add a phone reminder', remName: 'Title', remDay: 'Day', remTime: 'Time (optional)', remAlert: 'Alert me',
  alert1: '1 day and 1 hour before', alert2: '2 days and 1 day before', alert3: '1 hour before', alert4: 'At the time',
  addApple: 'Add to Apple Calendar',
  remindersTitle: 'Reminders', calendarApp: 'Remind me adds to', calApple: 'Apple Calendar', calGoogle: 'Google Calendar', defaultAlert: 'Alert me',
  edit: 'Edit', save: 'Save', addedCal: 'Opening Calendar…',
  macChromeTip: 'Chrome saves the event as a file. Click it in Downloads to add it to Calendar. To skip this next time, right-click it there and choose “Always open files of this type”. Safari opens Calendar directly.',
  gotIt: 'Got it',
  myGroup: 'My group', myGroupPh: 'e.g. 3, or 3, 3B for lecture and section groups', myGroupHelp: 'Karrasa marks emails meant for another group.',
  groupMine: 'Your group', groupOther: 'Group {g}, not yours', groupOtherShort: 'Not your group',
  clashWith: 'Clashes with your {course} {kind}, {from}–{to}',
  cloudOk: 'Your settings, timetable, group and Gemini key are saved to this Google account. Sign in on any phone or browser and they come back.', cloudOff: 'Settings are only on this device for now.', cloudSignIn: 'Sign in again to save them to your account',
  suggestRoom: 'Likely at {time}: you have {course} {kind} in that room that day', confirmTime: 'Pick the time, then add it', addToCal: 'Add to calendar', noTimeGiven: 'The email gives no time',
  suggestCourse: 'Likely at {time}, your {course} {kind} that day', suggestAfter: 'Maybe {time}, right after your {course} {kind}',
  useTime: 'Use {time}',
  addPhone: 'Add to phone calendar', addGoogle: 'Add to Google Calendar', addOther: 'Add to another calendar (.ics)', cancel: 'Cancel',
  reminder: 'Reminder',

  setTitle: 'Settings', account: 'Account', appearance: 'Appearance', language: 'Language', theme: 'Theme',
  themeSystem: 'Match device', themeLight: 'Light', themeDark: 'Dark',
  aiTitle: 'AI (free)', aiHelp: 'Create a free key at Google AI Studio and paste it here. It stays on this device.',
  aiKey: 'Gemini API key', aiModel: 'Model', aboutMe: 'Describe yourself so sorting is more accurate',
  aboutPh: 'e.g. 3rd-year CS student taking Data Structures, OS and Networks',
  testKey: 'Test key', testing: 'Testing…', works: 'Working', sortOld: 'Sort existing mail',
  syncTitle: 'Sync', windowDays: 'Fetch mail from the last N days', checkSpam: 'Check spam too, so nothing slips through',
  fixedSenders: 'Senders with a fixed place', fixedHelp: 'Open a message and tick “Always put mail from … here” to add one.',
  remove: 'Remove', signOut: 'Sign out and clear this device',

  r_ai: 'Sorted by AI',
  ttTitle: 'My timetable', ttHelp: 'Add your weekly classes. When a TA writes “quiz in the next lecture”, Karrasa uses this to set the real date and time.',
  ttCourse: 'Course', ttType: 'Type', ttDay: 'Day', ttFrom: 'From', ttTo: 'To', ttRoom: 'Room', ttAdd: '+ Add a class',
  ttLecture: 'Lecture', ttSection: 'Section', ttLab: 'Lab',
  fromTimetable: '(from your timetable)',
  ttHint: 'This email talks about the next class. Add your timetable to get the exact date and time.',
  ttNoMatch: 'This email talks about the next class, but it doesn’t match a course in your timetable.',
  ttOpen: 'Open timetable',
  ttPhoto: 'Fill from a photo', ttPaste: 'Paste as text', ttReading: 'Reading your timetable…', ttRead: 'Read timetable',
  ttImportHelp: 'Use a screenshot of your Student Zone timetable or a photo of it. Gemini reads it and you check the classes before they are added.',
  ttPastePh: 'Copy your timetable from Student Zone and paste it here',
  ttNone: 'Couldn’t find any classes in that. Try a clearer screenshot.',
  ttFound: 'Found {n} classes.', ttCheck: 'Check them, then add them.',
  ttAddN: 'Add {n} classes', ttReplace: 'Replace my timetable', ttAppend: 'Add to it', ttCancel: 'Cancel',
  r_keyword: 'Mentions coursework or a deadline', r_cs: 'Looks CS-related', r_uni: 'From someone at your university',
  r_event: 'Looks like an event or general announcement', r_none: 'Doesn\'t look relevant to you', r_sender: 'You chose this sender', r_user: 'You put it here',

  k_quiz: 'Quiz', k_exam: 'Exam', k_deadline: 'Deadline', k_task: 'Task', k_lecture: 'Lecture', k_event: 'Event', k_other: 'Date',
  today: 'Today', tomorrow: 'Tomorrow', inDays: 'In {n} days',
  justNow: 'just now', minsAgo: '{n} min ago', hoursAgo: '{n} h ago',
  errAdmin: 'Your university blocks students from approving outside apps. See the workaround in SETUP.md.',
  errDenied: 'Sign-in was cancelled or refused.',
  errPolicy: 'Your university\'s Google Workspace blocks unverified apps. See the workaround in SETUP.md.',
  errGeneric: 'Sign-in failed: {e}',
  errAi: 'AI sorting stopped: {e}',
}
type Dict = typeof en

const ar: Dict = {
  appName: 'كرّاسة',
  tagline: 'إيميل الجامعة، متقسم: اللي يخص دراستك فوق، والباقي على جنب.',
  signInGoogle: 'ادخل بحساب الجامعة (Google)',
  signInMicrosoft: 'ادخل بحساب Microsoft',
  missingClient: 'تسجيل الدخول بـ Google لسه مش متظبط. الخطوات في SETUP.md.',
  seeDemo: 'شوف شكله بمثال الأول',
  readOnlyNote: 'التطبيق بيقرا بس، مش بيبعت ولا بيمسح حاجة. الرسايل بتتخزن على الجهاز ده بس.',
  sessionExpired: 'الجلسة خلصت. دوس هنا عشان تدخل تاني وتجيب الجديد.',

  tabStudy: 'للدراسة', tabCs: 'يستاهل', tabOther: 'الباقي', tabAll: 'الكل',
  short_study: 'للدراسة', short_cs: 'يستاهل', short_other: 'الباقي', short_all: 'الكل',
  hintStudy: 'كويزات وتسليمات وكل حاجة من الدكاترة والمعيدين.',
  hintCs: 'تدريبات ومسابقات وفرص CS.',
  hintOther: 'إيفنتات وإعلانات عامة، موجودة لو احتجتها.',
  hintAll: 'كل رسايلك من غير فلترة.',

  syncListing: 'بشوف الجديد…', syncSpam: 'ببص في السبام كمان…',
  syncFetching: 'بنزّل {done} من {total}', syncAi: 'بفرز بالذكاء الاصطناعي {done} من {total}',
  syncStopped: 'التحديث وقف', syncNever: 'لسه ما اتحدّثش',
  syncDone: 'كل الـ {count} رسالة بتوع آخر {days} يوم عندك. آخر تحديث {ago}.',
  syncSpamFound: ' ولقيت {n} في السبام.',
  refresh: 'حدّث',
  firstSync: 'بنزّل رسايلك. أول مرة بتاخد دقيقة أو اتنين.',

  upcoming: 'جاي قريب', search: 'دوّر في الرسايل', settings: 'الإعدادات',
  emptyStudy: 'مفيش حاجة للدراسة دلوقتي.', emptyOther: 'مفيش رسايل هنا.',
  pickMail: 'اختار رسالة عشان تقراها هنا.',
  wasSpam: 'كان في السبام',
  wasSpamLong: 'الرسالة دي كانت في السبام، وأنا جبتهالك عشان ما تفوتكش.',

  back: 'رجوع', openGmail: 'افتح في Gmail', openOutlook: 'افتح في Outlook',
  summarize: 'لخّصلي', summarizing: 'بلخّص…', summary: 'الخلاصة', yourAction: 'المطلوب منك:',
  datesInMail: 'مواعيد في الرسالة', remind: 'حط تذكير', guessed: '(متخمّن، اتأكد منه)', addOtherDate: '+ تذكير بميعاد تاني',
  loadingMail: 'بحمّل الرسالة…',
  whereBelongs: 'مكانها الصح فين؟', alwaysSender: 'كل رسايل {name} تروح هنا على طول',
  setYou: 'إنت اللي حطيتها هنا',
  needKey: 'حط مفتاح Gemini المجاني من الإعدادات الأول.',
  rateLimited: 'وصلت لحد Gemini المجاني في الدقيقة. استنى دقيقة وجرب تاني.',
  aiBusy: 'Gemini عليه ضغط دلوقتي (من عند جوجل). كرّاسة جربت كذا مرة وجربت موديل احتياطي. جرب تاني كمان دقيقة.',
  aiBadKey: 'Gemini مقبلش المفتاح ده. انسخه تاني من AI Studio.',
  aiDetails: 'التفاصيل:', aiEmpty: 'Gemini رد بحاجة فاضية. جرب تاني أو بصورة أوضح.',
  aiNoFree: 'جوجل قافلة الـ free tier على مشروع المفتاح ده. اعمل مفتاح جديد وإنت داخل بالـ Gmail الشخصي.',
  needSignInBody: 'محتاج تدخل تاني عشان أجيب الرسالة كاملة.',

  remTitle: 'حط تذكير على الموبايل', remName: 'العنوان', remDay: 'اليوم', remTime: 'الساعة (اختياري)', remAlert: 'نبّهني',
  alert1: 'قبلها بيوم وقبلها بساعة', alert2: 'قبلها بيومين وبيوم', alert3: 'قبلها بساعة بس', alert4: 'ساعتها',
  addApple: 'ضيفه لـ Apple Calendar',
  remindersTitle: 'التذكيرات', calendarApp: 'حط تذكير بيضيف على', calApple: 'Apple Calendar', calGoogle: 'Google Calendar', defaultAlert: 'نبّهني',
  edit: 'عدّل', save: 'احفظ', addedCal: 'بفتح الكالندر…',
  macChromeTip: 'Chrome بيحفظ الميعاد كفايل. دوس عليه في الـ Downloads عشان يتضاف للكالندر. وعشان ميسألكش تاني، كليك يمين عليه واختار “Always open files of this type”. Safari بيفتح الكالندر على طول.',
  gotIt: 'تمام',
  myGroup: 'جروبي', myGroupPh: 'مثلًا 3، أو 3, 3B لو جروب المحاضرة غير السكشن', myGroupHelp: 'كرّاسة هتعلّم الإيميلات اللي لجروب تاني.',
  groupMine: 'جروبك', groupOther: 'جروب {g}، مش جروبك', groupOtherShort: 'مش جروبك',
  clashWith: 'بيتعارض مع {kind} {course}، {from}–{to}',
  cloudOk: 'الإعدادات والجدول والجروب ومفتاح Gemini متسيفين على حساب جوجل ده. ادخل من أي موبايل أو براوزر وهتلاقيهم.', cloudOff: 'الإعدادات على الجهاز ده بس دلوقتي.', cloudSignIn: 'سجّل دخول تاني عشان تتحفظ على حسابك',
  suggestRoom: 'غالبًا الساعة {time}: عندك {kind} {course} في نفس القاعة اليوم ده', confirmTime: 'اختار الساعة وبعدين ضيفه', addToCal: 'ضيفه للكالندر', noTimeGiven: 'الإيميل مش كاتب الساعة',
  suggestCourse: 'غالبًا الساعة {time}، ميعاد {kind} {course} في اليوم ده', suggestAfter: 'ممكن الساعة {time}، بعد {kind} {course} على طول',
  useTime: 'خليها {time}',
  addPhone: 'ضيفه لتقويم الموبايل', addGoogle: 'ضيفه لـ Google Calendar', addOther: 'ضيفه لتقويم تاني (.ics)', cancel: 'إلغاء',
  reminder: 'تذكير',

  setTitle: 'الإعدادات', account: 'الحساب', appearance: 'الشكل', language: 'اللغة', theme: 'الألوان',
  themeSystem: 'زي الجهاز', themeLight: 'فاتح', themeDark: 'غامق',
  aiTitle: 'الذكاء الاصطناعي (مجاني)', aiHelp: 'اعمل مفتاح مجاني من Google AI Studio وحطه هنا. المفتاح بيفضل على الجهاز ده بس.',
  aiKey: 'مفتاح Gemini', aiModel: 'الموديل', aboutMe: 'عرّف نفسك عشان الفرز يبقى أدق',
  aboutPh: 'مثلاً: طالب CS سنة تالتة، واخد Data Structures و OS و Networks',
  testKey: 'جرّب المفتاح', testing: 'بجرب…', works: 'شغال', sortOld: 'افرز الرسايل القديمة',
  syncTitle: 'التحديث', windowDays: 'هات رسايل آخر كام يوم', checkSpam: 'دوّر في السبام كمان، عشان مفيش حاجة تقع',
  fixedSenders: 'راسلين ليهم مكان ثابت', fixedHelp: 'افتح رسالة وعلّم "كل رسايل … تروح هنا" عشان تضيف واحد.',
  remove: 'شيل', signOut: 'اخرج وامسح البيانات من الجهاز',

  r_ai: 'اتفرزت بالذكاء الاصطناعي',
  ttTitle: 'جدولي', ttHelp: 'ضيف محاضراتك وسكاشنك في الأسبوع. لما معيد يكتب "كويز في المحاضرة الجاية"، كرّاسة هتعرف الميعاد والساعة بالظبط.',
  ttCourse: 'المادة', ttType: 'النوع', ttDay: 'اليوم', ttFrom: 'من', ttTo: 'لحد', ttRoom: 'القاعة', ttAdd: '+ ضيف حصة',
  ttLecture: 'محاضرة', ttSection: 'سكشن', ttLab: 'لاب',
  fromTimetable: '(من جدولك)',
  ttHint: 'الإيميل ده بيتكلم عن الحصة الجاية. ضيف جدولك عشان تعرف الميعاد بالظبط.',
  ttNoMatch: 'الإيميل ده بيتكلم عن الحصة الجاية، بس مش لاقي المادة دي في جدولك.',
  ttOpen: 'افتح الجدول',
  ttPhoto: 'املاه من صورة', ttPaste: 'الصقه كنص', ttReading: 'بقرا جدولك…', ttRead: 'اقرا الجدول',
  ttImportHelp: 'ابعت سكرين شوت من جدول الـ Student Zone أو صورة ليه. Gemini هيقراه وإنت تراجع الحصص قبل ما تتضاف.',
  ttPastePh: 'انسخ جدولك من الـ Student Zone والصقه هنا',
  ttNone: 'ملقتش حصص في ده. جرب سكرين شوت أوضح.',
  ttFound: 'لقيت {n} حصة.', ttCheck: 'راجعهم وبعدين ضيفهم.',
  ttAddN: 'ضيف {n} حصة', ttReplace: 'بدّل جدولي', ttAppend: 'ضيفهم عليه', ttCancel: 'إلغاء',
  r_keyword: 'فيه كلام عن مذاكرة أو تسليم', r_cs: 'شكله ليه علاقة بالـ CS', r_uni: 'من حد في الجامعة',
  r_event: 'شكله إيفنت أو إعلان عام', r_none: 'مش باين إنه يخصك', r_sender: 'إنت حددت الراسل ده', r_user: 'إنت اللي حطيتها هنا',

  k_quiz: 'كويز', k_exam: 'امتحان', k_deadline: 'تسليم', k_task: 'تاسك', k_lecture: 'محاضرة', k_event: 'إيفنت', k_other: 'ميعاد',
  today: 'النهارده', tomorrow: 'بكرة', inDays: 'بعد {n} أيام',
  justNow: 'دلوقتي', minsAgo: 'من {n} دقيقة', hoursAgo: 'من {n} ساعة',
  errAdmin: 'الجامعة قافلة إن الطالب يوافق بنفسه على تطبيقات خارجية. شوف الحل البديل في SETUP.md.',
  errDenied: 'تسجيل الدخول اتلغى أو اترفض.',
  errPolicy: 'Google Workspace بتاع الجامعة مانع التطبيقات اللي مش متوثقة. شوف الحل البديل في SETUP.md.',
  errGeneric: 'حصلت مشكلة في تسجيل الدخول: {e}',
  errAi: 'الفرز بالذكاء الاصطناعي وقف: {e}',
}

export type Key = keyof Dict
const dicts: Record<Lang, Dict> = { en, ar }

let lang: Lang = (localStorage.getItem('lang') as Lang) || 'en'
let theme: Theme = (localStorage.getItem('theme') as Theme) || 'system'
const listeners = new Set<() => void>()
let version = 0

function apply() {
  const html = document.documentElement
  html.lang = lang
  html.dir = lang === 'ar' ? 'rtl' : 'ltr'
  html.dataset.theme = theme
  document.title = dicts[lang].appName
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#121826' : '#f3f5fa')
}
apply()
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply)

const emit = () => { version++; apply(); listeners.forEach((l) => l()) }
export const getLang = () => lang
export const getTheme = () => theme
export function setLang(l: Lang) { lang = l; localStorage.setItem('lang', l); emit() }
export function setTheme(t: Theme) { theme = t; localStorage.setItem('theme', t); emit() }

export function t(k: Key, vars?: Record<string, string | number>) {
  let s: string = dicts[lang][k] ?? en[k]
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.replaceAll(`{${a}}`, String(b))
  return s
}
export const locale = () => (lang === 'ar' ? 'ar-EG' : 'en-GB')

/** Re-render on language or theme change. */
export function usePrefs() {
  useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => version)
  return { lang, theme }
}

/** Stored reasons are keys like "r_keyword"; AI reasons are free text. */
export const reasonText = (r?: string) => {
  if (r && r.startsWith('r_') && r in en) return t(r as Key)
  // AI reasons written while the app was in Arabic: don't mix languages, show a neutral line instead
  if (r && lang === 'en' && /[\u0600-\u06FF]/.test(r)) return t('r_ai')
  return r || ''
}
