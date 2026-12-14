import type { Mail } from '../types'
import { ymd } from './dates'
import { getLang } from './i18n'
import { withTimetable } from './timetable'

const day = (n: number, h = 10) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 0, 0, 0); return d }
const nextDow = (dow: number) => { const d = new Date(); d.setDate(d.getDate() + (((dow - d.getDay() + 7) % 7) || 7)); return ymd(d) }
const at = (n: number, h: number) => `${ymd(day(n))}T${String(h).padStart(2, '0')}:00`

/** Sample inbox shown at /?demo so the design can be checked without signing in. */
export function demoMails(): Mail[] {
  const ar = getLang() === 'ar'
  const L = (en: string, a: string) => (ar ? a : en)
  const base = { provider: 'google' as const, folder: 'inbox' as const, catSource: 'ai' as const, seen: false }
  const list: Mail[] = [
    { ...base, id: 'd1', fromName: 'Eng. Mariam Adel', fromEmail: 'mariam.adel@cis.uni.edu.eg', subject: 'Data Structures: Quiz 2 next Tuesday',
      snippet: 'Dear students, Quiz 2 will be held next Tuesday at 10am in Hall 3. It covers trees and heaps (lectures 5 to 7).', date: +day(0, 9),
      category: 'study', catReason: L('A TA announcing a quiz date', 'معيدة بتبلغ بميعاد كويز'), dates: [{ title: L('Data Structures quiz', 'كويز Data Structures'), kind: 'quiz', when: at(2, 10), allDay: false }],
      body: 'Dear students,\n\nQuiz 2 will be held next Tuesday at 10am in Hall 3. It covers trees and heaps (lectures 5 to 7). Bring your student ID.\n\nBest,\nMariam',
      summary: ar ? ['كويز 2 في Data Structures يوم التلات الساعة 10 الصبح في مدرج 3', 'المنهج: Trees و Heaps، محاضرات 5 لـ 7', 'لازم تجيب الكارنيه'] : ['Data Structures Quiz 2 is on Tuesday at 10am in Hall 3', 'Covers trees and heaps, lectures 5 to 7', 'Bring your student ID'], action: L('Review lectures 5 to 7 before Tuesday', 'ذاكر محاضرات 5 لـ 7 قبل التلات') },
    { ...base, id: 'd2', fromName: 'Dr. Ahmed Fathy', fromEmail: 'a.fathy@cis.uni.edu.eg', subject: 'OS Project, phase 1 submission',
      snippet: 'Phase 1 of the scheduler project is due Thursday 11:59pm on the course page. Teams of 3.', date: +day(-1, 14),
      category: 'study', catReason: L('The course professor about a project deadline', 'دكتور المادة بيتكلم عن تسليم مشروع'), dates: [{ title: L('OS project, phase 1', 'تسليم مشروع OS (Phase 1)'), kind: 'deadline', when: at(4, 23), allDay: false }], seen: true },
    { ...base, id: 'd3', fromName: 'Eng. Omar Khaled', fromEmail: 'omar.khaled@cis.uni.edu.eg', subject: 'Networks section moved to Sunday',
      snippet: 'This week\'s section is moved to Sunday 12pm in Lab 4 because of the holiday.', date: +day(-1, 11),
      category: 'study', catReason: L('A section was rescheduled', 'تغيير ميعاد سكشن'), dates: [{ title: '', kind: 'lecture', when: at(6, 12), allDay: false }] },
    { ...base, id: 'd4', fromName: 'GDG on Campus', fromEmail: 'gdg@uni.edu.eg', subject: 'Applications open: Google Solution Challenge team formation',
      snippet: 'Build a project with Google tech, mentors from Google, deadline to register is in two weeks.', date: +day(-2, 18),
      category: 'cs', catReason: L('A tech competition worth joining', 'فرصة مسابقة تقنية مفيدة لطالب CS'), dates: [{ title: L('Solution Challenge sign-up closes', 'آخر ميعاد تسجيل Solution Challenge'), kind: 'deadline', when: ymd(day(12)), allDay: true }] },
    { ...base, id: 'd5', fromName: 'Career Center', fromEmail: 'careers@uni.edu.eg', subject: 'Summer internship: backend engineering at a fintech startup',
      snippet: 'Paid 8-week internship for 3rd year CS students. Apply with your CV.', date: +day(-3, 12), category: 'cs', catReason: L('A summer internship in your field', 'تدريب صيفي في مجالك'), dates: [], seen: true },
    { ...base, id: 'd6', fromName: 'Student Activities', fromEmail: 'events@uni.edu.eg', subject: 'Invitation: Annual sports day and celebration',
      snippet: 'Join us for the annual sports day with music, food and prizes for all faculties.', date: +day(-1, 9), category: 'other', catReason: L('A general event, not about your courses', 'إيفنت عام ملوش علاقة بدراستك'), dates: [] },
    { ...base, id: 'd7', fromName: 'Faculty of Commerce', fromEmail: 'commerce-news@uni.edu.eg', subject: 'Seminar: Modern accounting standards',
      snippet: 'The Faculty of Commerce invites all students to a seminar on accounting.', date: +day(-4, 10), category: 'other', catReason: L('A seminar for another faculty', 'ندوة لكلية تانية'), dates: [], seen: true },
    { ...base, id: 'd8', folder: 'spam', fromName: 'Dr. Ahmed Fathy', fromEmail: 'a.fathy@cis.uni.edu.eg', subject: 'Midterm grades are out',
      snippet: 'You can find the midterm grades on the portal. Objections until Sunday.', date: +day(-2, 20), category: 'study', catReason: L('Midterm grades', 'درجات الميدترم'), dates: [] },
    { ...base, id: 'd9', fromName: 'Eng. Nour Hassan', fromEmail: 'nour.hassan@cis.uni.edu.eg', subject: 'CS315x: Quiz in the next lecture',
      snippet: 'Dear students, there will be a short quiz on chapters 3 and 4 in the next lecture. Please be on time.', date: +day(0, 8), category: 'study', catReason: L('A quiz in one of your courses', 'كويز في مادة من موادك'), dates: [] },
    { ...base, id: 'd10', fromName: 'Dr. Hany Saleh', fromEmail: 'hany.saleh@cis.uni.edu.eg', subject: 'MA211: Extra problem session for Group 3',
      snippet: 'Group 3 will have an extra problem session on Tuesday at 3pm in Hall 2.', date: +day(0, 7), category: 'study', catReason: L('An extra session for your course', 'سيشن زيادة لمادة من موادك'),
      dates: [{ title: L('MA211 extra session', 'سيشن MA211 زيادة'), kind: 'lecture', when: `${nextDow(2)}T15:00`, allDay: false, group: '3' }] },
    { ...base, id: 'd11', fromName: 'Eng. Nour Hassan', fromEmail: 'nour.hassan@cis.uni.edu.eg', subject: 'CS315x: Project discussions for Group 3 and Group 5',
      snippet: 'Project discussions will be on Wednesday in Room 204. Each team gets 10 minutes.', date: +day(0, 6), category: 'study', catReason: L('Project discussion schedule', 'مواعيد مناقشة المشروع'),
      dates: [{ title: L('CS315x project discussion', 'مناقشة مشروع CS315x'), kind: 'task', when: nextDow(3), allDay: true }] },
  ]
  return list.map((m) => ({ ...m, dates: withTimetable(`${m.subject}\n${m.snippet}`, m.date, m.dates) }))
}
