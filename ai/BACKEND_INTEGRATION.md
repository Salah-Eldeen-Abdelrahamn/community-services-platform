# دليل ربط الـ Back-End بخدمة الـ AI

الملف ده كل اللي الـ Back-End محتاجه عشان يربط مع جزء الـ AI **من غير ما يرجع لمسؤول الـ AI**. الـ AI عبارة عن 4 روابط HTTP (n8n Webhooks)، كل واحد بيستقبل JSON ويرجّع JSON.

---

## 1. الملخص السريع

| متى تستدعي؟ | الرابط | تبعت إيه | تستقبل إيه |
|---|---|---|---|
| ذو الاحتياج نشر طلب | `/webhook/analyze-request` | `title`, `description` | `is_safe`, `category`, `urgency_level`, `confidence_score` |
| وصلت رسالة شات جديدة | `/webhook/check-content` | `text` | `is_safe`, `reason` |
| الطلب اتحفظ وسليم | `/webhook/match-volunteers` | تصنيف + مكان الطلب + قائمة المتطوعين | `recommended_volunteer_ids` (أفضل 10) |
| الأدمن طلب التقرير الأسبوعي | `/webhook/weekly-summary` | طلبات الأسبوع + نشاط المتطوعين | `html` (صفحة التقرير) |

**Base URL:**
```
https://teamproject1.app.n8n.cloud/webhook
```

كل الاستدعاءات: `POST` + الـ header `Content-Type: application/json`.

---

## 2. متغيرات البيئة (.env)

```env
AI_BASE_URL=https://teamproject1.app.n8n.cloud/webhook
AI_API_KEY=
```

- `AI_API_KEY` سيبه فاضي دلوقتي (الـ Webhooks مفتوحة حالياً). لو الـ AI Engineer فعّل `Header Auth` هيديك قيمة، وهتلاقي الكود تحت بيبعتها تلقائياً في `x-api-key`.
- **الاستدعاء من السيرفر فقط.** ممنوع الرابط يظهر في كود الـ Front-End.

---

## 3. كود جاهز: `services/aiClient.js` (Node 18+)

انسخه زي ما هو. فيه timeout وفallback لكل دالة، فالموقع مايقفش لو الـ AI تأخر.

```js
// services/aiClient.js
const BASE = process.env.AI_BASE_URL;
const KEY = process.env.AI_API_KEY;

async function callAI(path, body, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${BASE}/${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(KEY ? { 'x-api-key': KEY } : {}),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`AI ${path} responded ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// 1) تحليل الطلب
const FALLBACK_ANALYSIS = {
  is_safe: true,
  category: 'أخرى',
  urgency_level: 'متوسط',
  confidence_score: 0, // 0 = الـ AI ماحللش الطلب
};

async function analyzeRequest({ title, description }) {
  try {
    return await callAI('analyze-request', { title, description }, 15000);
  } catch (err) {
    console.error('[AI] analyze-request failed:', err.message);
    return FALLBACK_ANALYSIS;
  }
}

// 2) فحص رسالة شات
async function checkContent(text) {
  try {
    return await callAI('check-content', { text }, 8000);
  } catch (err) {
    console.error('[AI] check-content failed:', err.message);
    return { is_safe: true, reason: 'AI unavailable' };
  }
}

// 3) ترشيح المتطوعين -> مصفوفة IDs (الأفضل أولاً)
async function matchVolunteers({ category, lat, lng, volunteers }) {
  const valid = volunteers
    .filter((v) => Number.isFinite(Number(v.lat)) && Number.isFinite(Number(v.lng)))
    .map((v) => ({
      user_id: v.user_id,
      skills: v.skills || [],
      lat: Number(v.lat),
      lng: Number(v.lng),
      rating: Number(v.rating) || 3, // متطوع جديد من غير تقييمات = 3
    }));
  if (valid.length === 0) return [];
  try {
    const out = await callAI(
      'match-volunteers',
      { request_category: category, request_lat: Number(lat), request_lng: Number(lng), volunteers: valid },
      8000
    );
    return out.recommended_volunteer_ids || [];
  } catch (err) {
    console.error('[AI] match-volunteers failed:', err.message);
    return [];
  }
}

// 4) التقرير الأسبوعي -> نص HTML
async function weeklySummary({ requests, volunteers }) {
  const out = await callAI('weekly-summary', { requests, volunteers }, 15000);
  return out.html;
}

module.exports = { analyzeRequest, checkContent, matchVolunteers, weeklySummary };
```

---

## 4. نقاط الربط (4 أماكن في الكود)

> أسماء الجداول والأعمدة في الأمثلة **افتراضية**، عدّلها حسب الداتابيز عندكم.

### 4.1 عند `POST /requests` (نشر طلب)

الترتيب: تحليل ← فحص الأمان ← حفظ ← رد ← ترشيح المتطوعين (بعد الرد، من غير ما المستخدم يستنى).

```js
const { analyzeRequest, matchVolunteers } = require('../services/aiClient');

async function createRequest(req, res) {
  const { title, description, latitude, longitude } = req.body;
  if (!title?.trim() || !description?.trim()) {
    return res.status(400).json({ status: 'error', message: 'العنوان والوصف مطلوبين' });
  }

  const ai = await analyzeRequest({ title, description });

  // الطلب مش سليم: ماتنشرهوش للمتطوعين، واحفظه "مُبلّغ عنه" للأدمن
  if (ai.is_safe === false) {
    await db.query(
      `INSERT INTO requests (needy_id, title, description, latitude, longitude, status)
       VALUES ($1,$2,$3,$4,$5,'flagged')`,
      [req.user.id, title, description, latitude, longitude]
    );
    return res.status(422).json({ status: 'error', message: 'تعذر نشر الطلب لأنه يخالف سياسة الاستخدام' });
  }

  const { rows } = await db.query(
    `INSERT INTO requests
       (needy_id, title, description, latitude, longitude, category, urgency_level, ai_confidence, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending') RETURNING *`,
    [req.user.id, title, description, latitude, longitude, ai.category, ai.urgency_level, ai.confidence_score]
  );
  const created = rows[0];

  res.status(201).json({
    status: 'success',
    data: {
      request_id: created.id,
      title: created.title,
      category: created.category,
      urgency_level: created.urgency_level,
      status: created.status,
      created_at: created.created_at,
    },
  });

  // بعد الرد: ترشيح المتطوعين وإرسال الإشعارات
  notifyBestVolunteers(created).catch((e) => console.error('[notify]', e));
}

async function notifyBestVolunteers(request) {
  const { rows: volunteers } = await db.query(
    `SELECT u.id AS user_id, u.skills, u.latitude AS lat, u.longitude AS lng,
            COALESCE(AVG(rv.rating), 3) AS rating
       FROM users u
       LEFT JOIN reviews rv ON rv.volunteer_id = u.id
      WHERE u.role = 'volunteer' AND u.is_banned = false
        AND u.latitude IS NOT NULL AND u.longitude IS NOT NULL
      GROUP BY u.id`
  );

  const ids = await matchVolunteers({
    category: request.category,
    lat: request.latitude,
    lng: request.longitude,
    volunteers,
  });

  for (const volunteerId of ids) {
    await sendNotification(volunteerId, `طلب مساعدة جديد (${request.urgency_level}): ${request.title}`);
  }
}
```

**ملاحظات:**

- لو `ai.confidence_score === 0` يبقى الـ AI ماحللش (تصنيف `أخرى` واستعجال `متوسط`). احفظ الطلب عادي، وممكن تعيد التحليل بعدين.
- مهارات المتطوع لازم تتخزن من القائمة دي بالحرف: `طبي` · `توصيل` · `مرافقة` · `تقني` · `مساعدة تقنية`. خلّي الـ Front-End يعرضها كاختيارات ثابتة مش كتابة حرة.

### 4.2 عند `POST /requests/:id/messages` (رسالة شات)

```js
const { checkContent } = require('../services/aiClient');

async function sendMessage(req, res) {
  const { content } = req.body;
  const check = await checkContent(content);
  const flagged = check.is_safe === false;

  const { rows } = await db.query(
    `INSERT INTO messages (request_id, sender_id, content, is_flagged)
     VALUES ($1,$2,$3,$4) RETURNING *`,
    [req.params.request_id, req.user.id, content, flagged]
  );

  if (flagged) {
    // ضيفها لقائمة بلاغات الأدمن، وماتعرضهاش للطرف التاني
    await db.query(
      `INSERT INTO reports (request_id, reporter_id, reason, source)
       VALUES ($1,$2,$3,'auto-ai')`,
      [req.params.request_id, req.user.id, check.reason || 'محتوى مخالف']
    );
    return res.status(201).json({ status: 'success', message: 'تم إيقاف الرسالة لمراجعتها' });
  }

  res.status(201).json({ status: 'success', data: rows[0] });
}
```

### 4.3 المتطوعين في الترشيح

الاستعلام موجود جوه `notifyBestVolunteers` فوق. النقاط المهمة:

- ابعت المتطوعين **النشطين** فقط، ومحدّد موقعهم.
- لو عدد المتطوعين كبير جداً (آلاف) فلتر الأول بالمدينة أو بمسافة معقولة قبل الإرسال.

### 4.4 التقرير الأسبوعي (لوحة الأدمن)

```js
const { weeklySummary } = require('../services/aiClient');

// GET /admin/weekly-report
async function weeklyReport(req, res) {
  const { rows: requests } = await db.query(
    `SELECT n.city, r.category
       FROM requests r JOIN users n ON n.id = r.needy_id
      WHERE r.created_at >= now() - interval '7 days'
        AND r.category IS NOT NULL`
  );
  const { rows: volunteers } = await db.query(
    `SELECT v.full_name AS name, COUNT(*)::int AS completed_count
       FROM requests r JOIN users v ON v.id = r.volunteer_id
      WHERE r.status = 'completed' AND r.updated_at >= now() - interval '7 days'
      GROUP BY v.id, v.full_name
      ORDER BY completed_count DESC
      LIMIT 20`
  );

  try {
    const html = await weeklySummary({ requests, volunteers });
    res.json({ status: 'success', data: { html } });
  } catch (err) {
    res.status(502).json({ status: 'error', message: 'تعذر توليد التقرير الآن، حاول مرة أخرى' });
  }
}
```

**مدينة الطلب (`city`)** بتيجي من بيانات صاحب الطلب (`users.city`)، لأن جدول الطلبات نفسه مفيهوش مدينة.

الـ Front-End يعرض `html` كده (مهم الـ `sandbox`):

```jsx
<iframe srcDoc={html} sandbox="" title="weekly-report" style={{ width: '100%', height: 600, border: 0 }} />
```

---

## 5. شكل الداتا بالتفصيل

### ما ستبعته

| الـ Endpoint | الحقل | النوع | ملاحظات |
|---|---|---|---|
| analyze-request | `title` | string | مطلوب |
| analyze-request | `description` | string | مطلوب |
| check-content | `text` | string | مطلوب |
| match-volunteers | `request_category` | string | الناتج من analyze-request |
| match-volunteers | `request_lat` / `request_lng` | number | مكان الطلب |
| match-volunteers | `volunteers[].user_id` | number | |
| match-volunteers | `volunteers[].skills` | string[] | من القائمة الثابتة |
| match-volunteers | `volunteers[].lat` / `lng` | number | **لازم أرقام صحيحة** |
| match-volunteers | `volunteers[].rating` | number | 0 إلى 5 |
| weekly-summary | `requests[].city` / `category` | string | |
| weekly-summary | `volunteers[].name` | string | |
| weekly-summary | `volunteers[].completed_count` | number | |

### ما ستستقبله

| الـ Endpoint | الرد |
|---|---|
| analyze-request | `{ "is_safe": true, "category": "طبي / صيدلية", "urgency_level": "عاجل", "confidence_score": 0.94 }` |
| check-content | `{ "is_safe": true, "reason": "" }` |
| match-volunteers | `{ "recommended_volunteer_ids": [12, 21, 18] }` (حتى 10، الأفضل أولاً) |
| weekly-summary | `{ "html": "<!DOCTYPE html>..." }` |

### القيم المسموحة

- `category`: `طبي / صيدلية` · `توصيل` · `مرافقة` · `تقني` · `أخرى`
- `urgency_level`: `عادي` · `متوسط` · `عاجل`

---

## 6. اختبار سريع (قبل ما تكتب أي كود)

```bash
curl -X POST https://teamproject1.app.n8n.cloud/webhook/analyze-request \
  -H "Content-Type: application/json" \
  -d '{"title":"محتاج حد يشتريلي دواء من الصيدلية","description":"أنا كبير في السن ومش بقدر أنزل السلم ومحتاج علاج الضغط ضروري النهاردة"}'
```
المتوقع: `category: "طبي / صيدلية"` و`urgency_level: "عاجل"`.

```bash
curl -X POST https://teamproject1.app.n8n.cloud/webhook/match-volunteers \
  -H "Content-Type: application/json" \
  -d '{"request_category":"طبي / صيدلية","request_lat":30.0450,"request_lng":31.2360,"volunteers":[{"user_id":12,"skills":["توصيل","طبي"],"lat":30.0460,"lng":31.2370,"rating":4.9},{"user_id":18,"skills":["تقني"],"lat":30.0900,"lng":31.3000,"rating":4.2}]}'
```
المتوقع: `{"recommended_volunteer_ids":[12,18]}`.

---

## 7. أسئلة متوقعة

**الـ AI وقع أو اتأخر، أعمل إيه؟**
الـ Workflows نفسها بترجّع رد افتراضي (`confidence_score: 0`)، والكود بتاعك فوق فيه timeout وfallback. الطلب يتنشر عادي بتصنيف `أخرى`، والشات يكمّل.

**أستدعي الـ AI من الـ Front-End؟**
لا. من السيرفر بس.

**كل قد إيه بيرد؟**
WF1 و WF2 بيعتمدوا على الموديل (ثواني قليلة)، لذلك الـ timeouts أعلاه. WF3 سريع جداً (حسابات). WF4 بيرجّع الـ HTML في ثواني.

**جالي `404`؟**
الـ Workflow مش مفعّل (Active) في n8n أو الرابط فيه غلط. كلّم مسؤول الـ AI.

**جالي `500`؟**
غالباً الـ body ناقص أو غلط الشكل. راجع الجداول في القسم 5.

**المتطوع بدون lat/lng أو تقييم؟**
الـ lat/lng لازم تفلتره (الكود فوق بيعمل كده). التقييم لو مفيش، ابعت `3`.

**الطلب طلع `is_safe: false`؟**
ماتنشرهوش للمتطوعين، واحفظه بحالة `flagged` وخليه يظهر في لوحة الأدمن.

**WF3 رجّع `[]`؟**
يبقى مفيش متطوعين صالحين اتبعتوا (قائمة فاضية أو كلهم من غير موقع).

---

## 8. Checklist قبل ما تقول خلصت

- [ ] `AI_BASE_URL` في `.env`، والاستدعاءات من السيرفر فقط.
- [ ] `services/aiClient.js` اتنسخ واشتغل.
- [ ] `POST /requests` بيستدعي WF1 وبيحفظ `category` و`urgency_level`.
- [ ] الطلب `is_safe: false` بيتحفظ `flagged` ومبيتعرضش للمتطوعين.
- [ ] ترشيح المتطوعين بيشتغل بعد الرد ومبيعطّلش المستخدم.
- [ ] رسائل الشات بتتفحص، والرسالة `is_safe: false` بتتحجب وبتروح للأدمن.
- [ ] مهارات المتطوعين متخزنة من القائمة الثابتة.
- [ ] التقرير الأسبوعي بيتعرض داخل `iframe` بـ `sandbox`.
- [ ] جربت الـ 4 curl أعلاه ونجحوا.
