# كرّاسة: دليل التشغيل (مجاني بالكامل)

كرّاسة تطبيق ويب (PWA) بتثبته على الموبايل من المتصفح. بيقرا إيميل الجامعة من Gmail (قراءة بس)، يفرزه، يلخّص، ويحط تذكيرات في تقويم الموبايل.
كل البيانات بتتخزن على موبايلك بس. مفيش سيرفر بيشوف رسايلك.

## 1) ارفع الكود على Vercel
1. ارفع الفولدر ده على GitHub في repo خاص.
2. من [vercel.com/new](https://vercel.com/new) اعمل Import للـ repo. Vercel هيعرف لوحده إنه Vite.
3. اعمل Deploy مرة. هتاخد رابط زي `https://karrasa-xxx.vercel.app`. احفظه، هنحتاجه في الخطوة الجاية.

## 2) اعمل تسجيل دخول Google (مرة واحدة)
1. ادخل [console.cloud.google.com](https://console.cloud.google.com) **بإيميل الجامعة نفسه** (ده بيزوّد فرصة إن الجامعة تسمح بالتطبيق) واعمل Project جديد.
2. **APIs & Services > Library**: دوّر على **Gmail API** ودوس Enable.
3. **Google Auth Platform > Branding / Audience** (أو OAuth consent screen في الواجهة القديمة):
   - لو ظهرلك اختيار **Internal** اختاره (يعني التطبيق جوه الجامعة بس، ومش محتاج Test users).
   - لو مفيش غير **External**: اختاره، وخليه في **Testing**، وفي Test users ضيف إيميل الجامعة بتاعك.
4. **Data Access / Scopes**: ضيف `https://www.googleapis.com/auth/gmail.readonly`.
5. **Clients > Create client > Web application**:
   - Authorized JavaScript origins: `https://الرابط-بتاعك.vercel.app`
   - Authorized redirect URIs: `https://الرابط-بتاعك.vercel.app/` (بالشرطة في الآخر)
6. انسخ الـ **Client ID**.
7. في Vercel: **Settings > Environment Variables** ضيف `VITE_GOOGLE_CLIENT_ID` = الـ Client ID، وبعدين **Redeploy**.

> لما تدخل أول مرة ممكن Google تقولك "Google hasn't verified this app". ده طبيعي لأنه تطبيقك إنت. دوس Advanced ثم Continue.

## 3) الذكاء الاصطناعي (مجاني)
1. من [aistudio.google.com/apikey](https://aistudio.google.com/apikey) اعمل API key (بحساب Gmail الشخصي عادي).
2. في التطبيق: الإعدادات > مفتاح Gemini > الصقه > "جرّب المفتاح".
3. اكتب تعريف بسيط عن نفسك (سنتك والمواد) عشان الفرز يبقى أدق، ودوس "افرز الرسايل القديمة".

الحد المجاني بيكفي جداً لإيميل طالب. لو وصلت للحد، التطبيق بيستنى ويكمل لوحده، والفرز بالكلمات المفتاحية شغال دايماً حتى من غير AI.

## 4) ثبّته على الموبايل
- **iPhone**: افتح الرابط في Safari > زرار المشاركة > Add to Home Screen.
- **Android**: افتح الرابط في Chrome > القايمة > Install app.

## لو الجامعة مانعة التطبيق
لو ظهرت رسالة زي `admin_policy_enforced` أو "Access blocked: your institution's admin needs to review":
1. جرّب تعمل الـ Project بإيميل الجامعة واختار **Internal** (خطوة 2.3). ده غالباً بيحل المشكلة.
2. لو لسه ممنوع: من Gmail الجامعة > Settings > Forwarding، حوّل كل الإيميلات لـ Gmail شخصي، وادخل كرّاسة بالـ Gmail الشخصي (ساعتها في الإعدادات حط دومين الجامعة في التعريف). لو التحويل نفسه مقفول، اطلب من IT الكلية يسمحوا بالتطبيق.

## حاجات لازم تعرفها
- **نسيان حاجة**: التطبيق بيجيب **كل** الرسايل في آخر 120 يوم (تقدر تغيرها)، ويدوّر في السبام كمان، وبيكتب تحت اللوجو عدد اللي اتجاب. لو رسالة كلمة "كويز" أو "تسليم" فيها، الـ AI مش مسموحله ينزّلها لـ"الباقي".
- **الفرز بيتعلم منك**: افتح أي رسالة في مكان غلط، اختار مكانها الصح، وعلّم "كل رسايل الشخص ده تروح هنا".
- **تسجيل الدخول**: Google بتدي التطبيقات اللي من غير سيرفر صلاحية لمدة ساعة. لما تخلص هيظهر شريط فوق، دوسة واحدة وترجع من غير باسورد.
- **التذكيرات**: على iPhone "ضيفه لتقويم الموبايل" بيفتح Calendar على طول بتنبيهين. على Android بيفتح Google Calendar. التنبيه بتاع "قبلها بيوم" بيوصلك حتى لو التطبيق مقفول لأنه جوه تقويم الموبايل نفسه.

## تشغيل على الكمبيوتر
```
npm install
cp .env.example .env.local   # وحط الـ Client ID، وضيف http://localhost:5173 في Google
npm run dev
```
افتح `/?demo` عشان تشوف الشكل ببيانات تجريبية من غير تسجيل دخول.
