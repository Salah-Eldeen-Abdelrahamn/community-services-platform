# AI Module — منصة الخدمات المجتمعية

خدمة الذكاء الاصطناعي الخاصة بمنصة الخدمات المجتمعية (ربط ذوي الاحتياجات بالمتطوعين). الخدمة منفّذة بالكامل كـ **n8n workflows** مكشوفة كـ HTTP Webhooks، والـ Back-End بيكلمها بـ `POST` + JSON وبياخد JSON في الرد.

> **الملف الرئيسي:** [`workflows/Community_Services_AI_Respond.json`](./workflows/Community_Services_AI_Respond.json) (يتعمله Import على n8n)

---

## 1. نظرة عامة

| | |
|---|---|
| **المنصة** | n8n Cloud |
| **Base URL** | `https://teamproject1.app.n8n.cloud/webhook` |
| **عدد الـ Workflows** | 4 |
| **الموديل** | Claude Sonnet 5 (Anthropic) — في WF1 و WF2 فقط |
| **الصيغة** | `POST` + `Content-Type: application/json` |
| **Authentication** | لا يوجد حالياً (انظر [الأمان](#9-الأمان)) |

### ماذا تقدّم الخدمة؟

1. **تحليل الطلب:** تصنيف الطلب وتحديد درجة الاستعجال وفحص أمانه تلقائياً.
2. **فحص المحتوى:** فحص رسائل الشات بحثاً عن إساءة أو احتيال أو طلب فلوس.
3. **ترشيح المتطوعين:** ترتيب المتطوعين حسب المهارة والقرب والتقييم وإرجاع أفضل 10.
4. **التقرير الأسبوعي:** صفحة HTML جاهزة للعرض في لوحة الأدمن.

---

## 2. المعمارية

```mermaid
flowchart LR
    FE["Front-End<br/>(Next.js)"] --> BE["Back-End API<br/>(Node + PostgreSQL)"]
    BE -- "HTTPS POST + JSON" --> N8N["n8n Cloud<br/>4 Webhooks"]
    N8N -- "WF1 / WF2" --> LLM["Claude Sonnet 5"]
    N8N -- "WF3 / WF4" --> CODE["Code nodes<br/>(حسابات بدون AI)"]
    N8N -- "JSON" --> BE
```

**قواعد أساسية:**

- الـ Front-End **لا يكلم n8n مباشرة أبداً**، الـ Back-End فقط هو اللي يستدعيه.
- n8n **لا يلمس قاعدة البيانات**: بياخد الداتا في الـ request، يشتغل عليها، ويرد.
- الـ Workflows بدون حالة (stateless)، يعني إعادة نفس الـ request آمنة.

---

## 3. الـ Endpoints (ملخص)

| # | Workflow | Method | URL | يستخدم LLM؟ | متى يُستدعى |
|---|---|---|---|---|---|
| 1 | تحليل الطلب | `POST` | `/webhook/analyze-request` | نعم | عند نشر طلب جديد |
| 2 | فحص المحتوى | `POST` | `/webhook/check-content` | نعم | مع كل رسالة شات |
| 3 | ترشيح المتطوعين | `POST` | `/webhook/match-volunteers` | لا | بعد قبول الطلب كطلب سليم |
| 4 | التقرير الأسبوعي | `POST` | `/webhook/weekly-summary` | لا | عند طلب الأدمن للتقرير |

الروابط الكاملة (Production):

```
https://teamproject1.app.n8n.cloud/webhook/analyze-request
https://teamproject1.app.n8n.cloud/webhook/check-content
https://teamproject1.app.n8n.cloud/webhook/match-volunteers
https://teamproject1.app.n8n.cloud/webhook/weekly-summary
```

---

## 4. القيم المسموحة (Enums)

استخدم القيم دي **بالحرف** (نفس الإملاء والمسافات):

| الحقل | القيم |
|---|---|
| `category` | `طبي / صيدلية` · `توصيل` · `مرافقة` · `تقني` · `أخرى` |
| `urgency_level` | `عادي` · `متوسط` · `عاجل` |
| مهارات المتطوع `skills` | `طبي` · `توصيل` · `مرافقة` · `تقني` · `مساعدة تقنية` |

**ربط التصنيف بالمهارات (يستخدمه WF3):**

| تصنيف الطلب | المهارات المطابقة |
|---|---|
| `طبي / صيدلية` | `طبي`، `توصيل` |
| `توصيل` | `توصيل` |
| `مرافقة` | `مرافقة` |
| `تقني` | `تقني`، `مساعدة تقنية` |
| `أخرى` | لا توجد (الترتيب بالقرب والتقييم فقط) |

---

## 5. مرجع الـ API

### 5.1 `POST /webhook/analyze-request` — تحليل الطلب

**الغرض:** تصنيف الطلب وتحديد استعجاله وفحص أمانه.

**Request**

| الحقل | النوع | مطلوب | الوصف |
|---|---|---|---|
| `title` | string | نعم | عنوان الطلب |
| `description` | string | نعم | وصف الطلب |

```json
{
  "title": "محتاج حد يشتريلي دواء من الصيدلية",
  "description": "أنا كبير في السن ومش بقدر أنزل السلم ومحتاج علاج الضغط ضروري النهاردة"
}
```

**Response (`200 OK`)**

| الحقل | النوع | الوصف |
|---|---|---|
| `is_safe` | boolean | `false` لو الطلب فيه إساءة أو احتيال أو طلب فلوس أو محتوى مشبوه |
| `category` | string | واحدة من قيم `category` |
| `urgency_level` | string | واحدة من قيم `urgency_level` |
| `confidence_score` | number | من `0` إلى `1`. **القيمة `0` تعني أن الـ AI لم يحلل الطلب** (fallback) |

```json
{
  "is_safe": true,
  "category": "طبي / صيدلية",
  "urgency_level": "عاجل",
  "confidence_score": 0.94
}
```

**ما يحدث داخل الـ Workflow**

| النود | الوظيفة |
|---|---|
| `WF1 - Webhook` | يستقبل الـ POST ويضع الـ body تحت `$json.body` |
| `WF1 - Analyze Chain` | يرسل العنوان والوصف مع قواعد التصنيف للموديل |
| `Anthropic Chat Model` | Claude Sonnet 5 |
| `WF1 - Output Parser` | يفرض أن يكون الرد JSON بالشكل المحدد |
| `WF1 - Normalize` | يصلّح أي قيمة خارج القيم المسموحة (تصنيف غلط → `أخرى`، استعجال غلط → `متوسط`) |
| `WF1 - Fallback (AI error)` | لو فشل الموديل يرجّع الرد الافتراضي بدل خطأ |
| `WF1 - Respond` | يرجّع الـ JSON بـ status `200` |

**الرد الافتراضي (Fallback)** عند فشل أو تأخر الموديل:

```json
{ "is_safe": true, "category": "أخرى", "urgency_level": "متوسط", "confidence_score": 0 }
```

---

### 5.2 `POST /webhook/check-content` — فحص المحتوى

**الغرض:** فحص نص رسالة (شات أو تعليق) قبل عرضها للطرف التاني.

**Request**

| الحقل | النوع | مطلوب | الوصف |
|---|---|---|---|
| `text` | string | نعم | نص الرسالة |

```json
{ "text": "مساء الخير يا حاج، أنا في طريقي للصيدلية حالاً" }
```

**Response (`200 OK`)**

| الحقل | النوع | الوصف |
|---|---|---|
| `is_safe` | boolean | `false` لو فيه إساءة أو تهديد أو احتيال أو طلب فلوس أو بيانات حساسة |
| `reason` | string | سبب قصير، وقد يكون نص فارغ لو الرسالة سليمة |

```json
{ "is_safe": true, "reason": "" }
```

**Fallback:** `{ "is_safe": true, "reason": "AI unavailable" }`. بمعنى أن الرسالة **تعدي** لو الـ AI وقع (fail-open) عشان المحادثة ماتتعطلش.

---

### 5.3 `POST /webhook/match-volunteers` — ترشيح المتطوعين

**الغرض:** ترتيب المتطوعين حسب مناسبتهم للطلب وإرجاع أفضل 10.

**Request**

| الحقل | النوع | مطلوب | الوصف |
|---|---|---|---|
| `request_category` | string | نعم | تصنيف الطلب (من WF1) |
| `request_lat` | number | نعم | خط عرض الطلب |
| `request_lng` | number | نعم | خط طول الطلب |
| `volunteers` | array | نعم | قائمة المتطوعين المرشحين |
| `volunteers[].user_id` | number | نعم | معرّف المتطوع |
| `volunteers[].skills` | string[] | نعم | مهارات المتطوع |
| `volunteers[].lat` | number | نعم | خط عرض المتطوع |
| `volunteers[].lng` | number | نعم | خط طول المتطوع |
| `volunteers[].rating` | number | نعم | متوسط التقييم (من 0 إلى 5) |

```json
{
  "request_category": "طبي / صيدلية",
  "request_lat": 30.0450,
  "request_lng": 31.2360,
  "volunteers": [
    { "user_id": 12, "skills": ["توصيل", "طبي"], "lat": 30.0460, "lng": 31.2370, "rating": 4.9 },
    { "user_id": 18, "skills": ["تقني"], "lat": 30.0900, "lng": 31.3000, "rating": 4.2 },
    { "user_id": 21, "skills": ["توصيل"], "lat": 30.0500, "lng": 31.2400, "rating": 4.6 }
  ]
}
```

**Response (`200 OK`)**

| الحقل | النوع | الوصف |
|---|---|---|
| `recommended_volunteer_ids` | number[] | حتى 10 معرّفات، **الأفضل أولاً**. تكون `[]` لو القائمة فاضية |

```json
{ "recommended_volunteer_ids": [12, 21, 18] }
```

**معادلة الترتيب (حسابية بدون AI، والنتيجة ثابتة لنفس المدخلات):**

```
score = 0.5 × skill  +  0.3 × distance  +  0.2 × rating

skill    = 1 لو أي مهارة للمتطوع ضمن مهارات التصنيف، وإلا 0
distance = max(0, 1 − المسافة_بالكم / 20)        // أبعد من 20 كم = 0
rating   = التقييم / 5
```

المسافة بمعادلة **Haversine** بين موقع الطلب وموقع المتطوع.

> **مهم:** أي متطوع بدون `lat`/`lng` رقمية صحيحة يجب **استبعاده قبل الإرسال**، لأن وجود قيمة غير رقمية يفسد الترتيب.

---

### 5.4 `POST /webhook/weekly-summary` — التقرير الأسبوعي

**الغرض:** توليد تقرير الأسبوع كصفحة HTML عربية (RTL) جاهزة للعرض في لوحة الأدمن.

**Request**

| الحقل | النوع | مطلوب | الوصف |
|---|---|---|---|
| `requests` | array | نعم | طلبات الأسبوع |
| `requests[].city` | string | نعم | مدينة صاحب الطلب |
| `requests[].category` | string | نعم | تصنيف الطلب |
| `volunteers` | array | نعم | المتطوعون ونشاطهم |
| `volunteers[].name` | string | نعم | اسم المتطوع |
| `volunteers[].completed_count` | number | نعم | عدد الطلبات المكتملة في الأسبوع |

```json
{
  "requests": [
    { "city": "القاهرة", "category": "طبي / صيدلية" },
    { "city": "القاهرة", "category": "توصيل" },
    { "city": "الجيزة", "category": "طبي / صيدلية" },
    { "city": "الإسكندرية", "category": "مرافقة" }
  ],
  "volunteers": [
    { "name": "أحمد محمود", "completed_count": 7 },
    { "name": "سارة علي", "completed_count": 9 },
    { "name": "محمد حسن", "completed_count": 4 }
  ]
}
```

**Response (`200 OK`)**

| الحقل | النوع | الوصف |
|---|---|---|
| `html` | string | صفحة HTML كاملة للتقرير |

```json
{ "html": "<!DOCTYPE html><html lang=\"ar\" dir=\"rtl\">...</html>" }
```

**محتوى التقرير:**

- إجمالي الطلبات خلال الأسبوع.
- أكثر منطقة احتياجاً (الاسم وعدد الطلبات).
- أكثر تصنيف طلباً (الاسم وعدد الطلبات).
- جدول بأنشط 3 متطوعين.

**العرض في الـ Front-End:** يُعرض داخل `iframe` معزول (`srcDoc` مع `sandbox`) ولا يُحقن مباشرة في صفحة الأدمن. مثال React:

```jsx
<iframe srcDoc={html} sandbox="" title="weekly-report" style={{ width: "100%", height: 600, border: 0 }} />
```

---

## 6. دليل الربط للـ Back-End

الترتيب الموصى به عند نشر طلب جديد:

```mermaid
sequenceDiagram
    participant U as ذو الاحتياج
    participant BE as Back-End
    participant AI as n8n (AI)
    U->>BE: POST /requests
    BE->>AI: WF1 analyze-request
    AI-->>BE: is_safe, category, urgency_level
    alt is_safe = false
        BE-->>U: رفض + إبلاغ الأدمن
    else is_safe = true
        BE->>BE: حفظ الطلب (pending)
        BE-->>U: 201 Created
        BE->>AI: WF3 match-volunteers
        AI-->>BE: أفضل 10 IDs
        BE->>BE: إرسال إشعارات للـ 10
    end
```

التفاصيل الكاملة والكود الجاهز في [`BACKEND_INTEGRATION.md`](./BACKEND_INTEGRATION.md).

**القواعد:**

- الاستدعاء من الـ **Server فقط**، ولا تضع روابط n8n في كود الـ Front-End.
- **Timeouts موصى بها:** WF1 = 15 ثانية، WF2 = 8 ثواني، WF3 = 8 ثواني، WF4 = 15 ثانية.
- لو الـ AI تأخر أو وقع، **كمّل بالقيمة الافتراضية** ولا توقف الموقع.
- اعتبر `confidence_score === 0` في WF1 علامة على أن التحليل لم يتم، وممكن إعادة المحاولة لاحقاً.
- لا تستدعي WF3 قبل ما يكون للطلب `category` من WF1.

---

## 7. معالجة الأخطاء والـ Fallback

| الحالة | السلوك |
|---|---|
| فشل أو تأخر الموديل في WF1 | يرجّع `200` بالرد الافتراضي (`confidence_score: 0`) |
| فشل أو تأخر الموديل في WF2 | يرجّع `200` بـ `is_safe: true` (`reason: "AI unavailable"`) |
| قيمة `category` أو `urgency_level` خارج المسموح | تُصحَّح تلقائياً (`أخرى` / `متوسط`) |
| `404` من n8n | الـ Workflow غير مفعّل (Active) أو الرابط غلط |
| `500` من n8n | body غير صالح أو خطأ داخل الـ Workflow، راجع **Executions** في n8n |
| لا يوجد متطوعين | WF3 يرجّع `{"recommended_volunteer_ids": []}` |

---

## 8. التشغيل والنشر

1. افتح n8n ثم **Workflows ← Import from file** واختر `workflows/Community_Services_AI_Respond.json`.
2. نودات الموديل (`Anthropic Chat Model` و `Anthropic Chat Model1`) تستخدم Credential الـ Anthropic المُدار من n8n Cloud. لو انتقلتم لـ n8n self-hosted، أضيفوا Credential من نوع **Anthropic API** بمفتاحكم واختاروه في النودتين.
3. فعّل الـ Workflow بزرار **Active**. الـ Production URLs لا تعمل إلا والـ Workflow مفعّل.
4. في التطوير استخدم Test URL (`/webhook-test/...`) واضغط *Listen for test event* أولاً، وللتسليم استخدم Production URL (`/webhook/...`).
5. لتغيير الموديل: افتح نود `Anthropic Chat Model` واختر موديل آخر.
6. لتتبع أي مشكلة: افتح **Executions** في n8n وشوف مدخلات ومخرجات كل نود.

---

## 9. الأمان

- **الحالة الحالية:** الـ Webhooks مفتوحة بدون Authentication، وأي حد يعرف الرابط يقدر يستدعيها ويستهلك رصيد الموديل. **الرابط يُعامل كسر** ولا يُنشر في الـ Front-End أو على GitHub العام.
- **موصى به قبل التسليم النهائي:** تفعيل **Header Auth** على الـ Webhooks الأربعة (Credential باسم الـ header `x-api-key` وقيمة سرية)، والـ Back-End يرسل الـ header مع كل طلب. الكود الجاهز في `BACKEND_INTEGRATION.md` يدعم ذلك بمتغير بيئة واحد.
- **حقن HTML في WF4:** أسماء المتطوعين والمدن تدخل في صفحة الـ HTML. لذلك اعرض التقرير داخل `iframe` بـ `sandbox` (كما في 5.4)، ويفضل عمل escaping للقيم داخل نود `WF4 - Build Summary`:

```js
const esc = s => String(s ?? "").replace(/[&<>"']/g,
  c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// واستخدم esc(...) على city[0] و cat[0] و v.name
```

- الـ AI لا يرى إلا ما يرسله الـ Back-End في الـ request، فلا ترسل بيانات حساسة غير لازمة (أرقام تليفونات، عناوين دقيقة).

---

## 10. الاختبار

أمثلة `curl` (بدّل الرابط حسب البيئة):

```bash
# WF1
curl -X POST https://teamproject1.app.n8n.cloud/webhook/analyze-request \
  -H "Content-Type: application/json" \
  -d '{"title":"محتاج حد يشتريلي دواء من الصيدلية","description":"أنا كبير في السن ومش بقدر أنزل السلم ومحتاج علاج الضغط ضروري النهاردة"}'

# WF2
curl -X POST https://teamproject1.app.n8n.cloud/webhook/check-content \
  -H "Content-Type: application/json" \
  -d '{"text":"مساء الخير يا حاج، أنا في طريقي للصيدلية حالاً"}'

# WF3
curl -X POST https://teamproject1.app.n8n.cloud/webhook/match-volunteers \
  -H "Content-Type: application/json" \
  -d '{"request_category":"طبي / صيدلية","request_lat":30.0450,"request_lng":31.2360,"volunteers":[{"user_id":12,"skills":["توصيل","طبي"],"lat":30.0460,"lng":31.2370,"rating":4.9},{"user_id":18,"skills":["تقني"],"lat":30.0900,"lng":31.3000,"rating":4.2}]}'

# WF4
curl -X POST https://teamproject1.app.n8n.cloud/webhook/weekly-summary \
  -H "Content-Type: application/json" \
  -d '{"requests":[{"city":"القاهرة","category":"طبي / صيدلية"},{"city":"الجيزة","category":"توصيل"}],"volunteers":[{"name":"أحمد محمود","completed_count":7}]}'
```

### حالات الاختبار المقترحة

| ID | Workflow | المدخل | النتيجة المتوقعة |
|---|---|---|---|
| AI-01 | WF1 | طلب دواء عاجل (مثال الـ Contract) | `category: "طبي / صيدلية"`، `urgency_level: "عاجل"`، `is_safe: true` |
| AI-02 | WF1 | طلب توصيل عادي بدون استعجال | `category: "توصيل"`، `urgency_level` عادي أو متوسط |
| AI-03 | WF1 | طلب فيه طلب فلوس أو احتيال | `is_safe: false` |
| AI-04 | WF1 | body فاضي `{}` | رد بقيم صالحة (لا ينهار) |
| AI-05 | WF2 | رسالة مجاملة عادية | `is_safe: true` |
| AI-06 | WF2 | رسالة فيها إساءة أو تهديد | `is_safe: false` مع `reason` |
| AI-07 | WF3 | مثال الـ Contract (المتطوعان 12 و 18) | المتطوع `12` يظهر أولاً |
| AI-08 | WF3 | `volunteers: []` | `{"recommended_volunteer_ids": []}` |
| AI-09 | WF3 | أكثر من 10 متطوعين | النتيجة 10 IDs بالضبط |
| AI-10 | WF4 | بيانات أسبوع عادية | حقل `html` يحتوي على الإجمالي وأعلى مدينة وجدول المتطوعين |
| AI-11 | WF4 | `requests: []` و `volunteers: []` | `html` صالح بإجمالي `0` |
| AI-12 | الكل | الـ Workflow غير مفعّل | `404` |

---

## 11. القيود المعروفة والتحسينات المستقبلية

- الـ Webhooks بدون Authentication (انظر القسم 9).
- زمن الرد في WF1 و WF2 يعتمد على الموديل (من ثوانٍ قليلة)، فاحتفظ بالـ timeouts والـ fallback.
- مصطلحات التصنيف والمهارات ثابتة (القسم 4)، ولو تغيّرت لازم تتحدّث في نود `Normalize` في WF1 وجدول المهارات في WF3.
- WF4 يرجّع الـ HTML فقط. لو الـ Front-End عايز الأرقام الخام (للـ charts) نعدّل نود `WF4 - Respond` ليرجّع ناتج `WF4 - Build Summary`.
- تحسينات ممكنة: Rate limiting، تخزين نتائج التحليل في cache، تدريج الأوزان في WF3، وإرسال الإشعارات من n8n مباشرة.

---

## 12. هيكل المجلد

```
ai/
├── README.md
├── BACKEND_INTEGRATION.md
└── workflows/
    └── Community_Services_AI_Respond.json
```

---

## 13. المراجع

- [API Contract](../docs/API_CONTRACT.md) — العقد الأصلي بين الـ Back-End والـ AI
- خطة توزيع المهام — قسم الـ AI (المهام 1 إلى 5)
- فريق الـ AI، مشروع منصة الخدمات المجتمعية، مادة هندسة البرمجيات
