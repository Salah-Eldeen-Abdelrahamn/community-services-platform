# منصة الخدمات المجتمعية — Back-End

Back-End لمشروع مادة هندسة البرمجيات (ربط ذوي الاحتياجات بالمتطوعين).
**Stack:** Node.js + Express + Sequelize + **SQL Server** + JWT.
الـ API مطابق للـ `API_CONTRACT.md` مع إضافات بسيطة موضحة تحت.

---

## 1) المتطلبات

| الأداة | ملاحظات |
|---|---|
| Node.js 18 أو أحدث | `node -v` للتأكد |
| SQL Server (Express كفاية) + SSMS | SQL Server 2016 أو أحدث |
| Postman | لتجربة الـ API |

> ملحوظة: الخطة الأصلية كانت PostgreSQL، لكن المشروع متظبط على **SQL Server** (`dialect: mssql` عن طريق مكتبة `tedious`، بتتثبت مع `npm install`).

---

## 2) إزاي نربط الداتا بيس بـ SQL Server (للزميل المسؤول)

### أ) تجهيز SQL Server (مرة واحدة)
1. **Mixed Mode Authentication:** في SSMS: كليك يمين على السيرفر ← Properties ← Security ← اختار **SQL Server and Windows Authentication mode** ← OK ← اعمل **Restart** للسيرفس.
   > الـ Back-End بيدخل بـ **SQL Authentication** (يوزر + باسورد)، مش Windows Authentication.
2. **فعّل حساب `sa`** وحط له باسورد: Security ← Logins ← `sa` ← Properties: حط Password، وفي Status خلّي Login = **Enabled**.
   (أو اعمل Login تاني بصلاحية `dbcreator` أو `sysadmin` واستخدمه في `DB_USER`).
3. **فعّل TCP/IP:** افتح **SQL Server Configuration Manager** ← SQL Server Network Configuration ← Protocols for ... ← **TCP/IP = Enabled** ← Restart للسيرفس.
   (البورت الافتراضي `1433`؛ ولو Express بيستخدم Named Instance زي `SQLEXPRESS` استخدم `DB_INSTANCE` وشغّل خدمة **SQL Server Browser**.)

### ب) ضبط ملف `dev.env`
```env
DB_HOST=localhost
DB_PORT=1433
DB_INSTANCE=            # لو Express: SQLEXPRESS  (وساعتها DB_PORT بيتتجاهل)
DB_NAME=community_services_dev
DB_USER=sa
DB_PASSWORD=الباسورد_بتاعك
DB_ENCRYPT=false
DB_TRUST_SERVER_CERT=true
```

### ج) الجداول
**مش لازم تعمل الداتا بيس أو الجداول بإيدك**: السيرفر بيعمل الداتا بيس لو مش موجودة (الـ user محتاج صلاحية `dbcreator`)، وبعدين Sequelize بينشئ الجداول تلقائياً (`DB_SYNC=true`). تقدر تشوفها من SSMS ← Databases ← `community_services_dev` ← Tables.

لو ظهر `Failed to connect` / `ECONNREFUSED` ← راجع إن السيرفس شغال وإن TCP/IP مفعّل والبورت صح. ولو `Login failed for user` ← راجع اليوزر والباسورد والـ Mixed Mode.

---

## 3) ملفات الـ env

| الملف | الاستخدام | الأمر |
|---|---|---|
| `example.env` | نموذج بدون أسرار (بيترفع على GitHub) | — |
| `dev.env` | بيئة التطوير (DB باسم `community_services_dev`) | `npm run dev` |
| `prod.env` | بيئة التسليم النهائي (DB باسم `community_services`) | `npm run start:prod` |

السيرفر بيختار الملف حسب `NODE_ENV`: `development` ← `dev.env`، `production` ← `prod.env`.
لو بتبدأ من GitHub (الملفات `dev.env` و`prod.env` متعمولها gitignore): `cp example.env dev.env` وعدّل القيم.

أهم المتغيرات:

| المتغير | معناه |
|---|---|
| `PORT` | بورت السيرفر (5000) |
| `DB_*` | بيانات الاتصال بـ SQL Server (`DB_INSTANCE` لـ Named Instance، `DB_ENCRYPT`/`DB_TRUST_SERVER_CERT` للـ TLS) |
| `DB_SYNC` | `true` = ينشئ الجداول الناقصة عند التشغيل |
| `DB_SYNC_ALTER` | `true` = يعدّل الجداول الموجودة لو الموديلات اتغيرت (استخدمه بحذر) |
| `DB_LOGGING` | `true` = يطبع كل SQL query |
| `JWT_SECRET` / `JWT_EXPIRES_IN` | سر وصلاحية التوكن (**غيّر السر في التسليم**) |
| `AI_ENABLED` / `AI_SERVICE_URL` / `AI_TIMEOUT_MS` | ربط خدمة الـ AI (FastAPI) |
| `MATCH_TOP_N` | عدد المتطوعين المرشحين لكل طلب (10) |
| `ADMIN_*` | بيانات حساب الأدمن اللي بيتعمل بالـ seed |

---

## 4) تشغيل المشروع

```bash
npm install
npm run seed        # ينشئ الأدمن + بيانات تجريبية (آمن تكراره)
npm run dev         # تطوير (nodemon) -> dev.env
# أو
npm run start:prod  # بيئة prod.env
```

لو تمام هتشوف:
```
[db] connected to "community_services_dev" on localhost:1433
[db] tables are ready
[server] development (dev.env) -> http://localhost:5000/api/v1
```
تأكد: افتح `http://localhost:5000/api/v1/health`.

| الأمر | الوظيفة |
|---|---|
| `npm run seed` | أدمن + مستخدمين وطلب تجريبي |
| `npm run seed:admin` | الأدمن بس (للتسليم) |
| `npm run db:reset` | **يمسح كل الجداول** ويعملها من جديد (ممنوع في production) |
| `npm run test:smoke` | اختبار آلي لكل السيناريو (السيرفر لازم يكون شغال) |

### حسابات الـ seed
| الدور | الإيميل | الباسورد |
|---|---|---|
| أدمن | `admin@example.com` | `Admin12345!` (من `ADMIN_PASSWORD`) |
| ذو احتياج | `needy@example.com` | `Password123!` |
| متطوع | `volunteer@example.com` | `Password123!` |
| متطوع 2 | `volunteer2@example.com` | `Password123!` |

---

## 5) تجربة الـ API على Postman

1. **Import** ← الملف `postman/community-services.postman_collection.json`.
2. المتغير `baseUrl` جاهز: `http://localhost:5000/api/v1`.
3. شغّل فولدر **1 - Auth** وجرّب الـ 4 Logins (Needy / Volunteer / Volunteer 2 / Admin) — كل واحد بيحفظ التوكن بتاعه تلقائياً في متغير، وباقي الـ requests بتستخدمه.
4. اتبع الترتيب ده (الـ `requestId` بيتحفظ تلقائياً):

| # | الخطوة | الدور |
|---|---|---|
| 1 | Create request | ذو احتياج (الـ AI بيحدد التصنيف والاستعجال) |
| 2 | List available requests (فلاتر) | متطوع |
| 3 | Smart matching | ذو احتياج |
| 4 | Accept request ← بيظهر الموقع الدقيق والتليفون | متطوع |
| 5 | Chat: Send / List messages | الاتنين |
| 6 | Complete request | ذو احتياج |
| 7 | Review volunteer | ذو احتياج |
| 8 | Report a problem | أي طرف |
| 9 | فولدر Admin | أدمن |

> جرّب كمان **Create SUSPICIOUS request**: الطلب بياخد `flagged` وميظهرش للمتطوعين، وبيظهر للأدمن في `/admin/requests?status=flagged`.

---

## 6) الـ Endpoints

Base URL: `http://localhost:5000/api/v1` — الحماية: `Authorization: Bearer <token>`.
كل الردود بالشكل: `{ "status": "success" | "error", "message"?, "data"? }`.

### Auth & Users
| Method | Path | الدور | الوصف |
|---|---|---|---|
| POST | `/auth/register` | عام | `role` = `needy` أو `volunteer` |
| POST | `/auth/login` | عام | |
| GET | `/users/me` | الكل | بياناتي |
| PUT | `/users/me` | الكل | تعديل (الاسم، التليفون، المدينة، الموقع، المهارات) |
| GET | `/users/:user_id/reviews` | الكل | تقييمات متطوع *(إضافة)* |

### Help Requests
| Method | Path | الدور | الوصف |
|---|---|---|---|
| POST | `/requests` | ذو احتياج | إنشاء طلب + تحليل AI |
| GET | `/requests?category=&urgency=&max_distance=` | متطوع | الطلبات المتاحة (+ `lat`,`lng` اختياري) |
| GET | `/requests/my` | ذو احتياج / متطوع | طلباتي *(إضافة)* |
| GET | `/requests/:id` | مشارك / أدمن | تفاصيل (الموقع الدقيق للمشاركين بعد القبول فقط) *(إضافة)* |
| GET | `/requests/:id/matches` | ذو احتياج / أدمن | أفضل المتطوعين (Smart Matching) *(إضافة)* |
| PUT | `/requests/:id/accept` | متطوع | قبول الطلب |
| PUT | `/requests/:id/complete` | ذو احتياج | إكمال الطلب *(إضافة)* |
| PUT | `/requests/:id/cancel` | ذو احتياج | إلغاء طلب لسه pending *(إضافة)* |

### Chat / Reviews / Reports
| Method | Path | الدور | الوصف |
|---|---|---|---|
| POST | `/requests/:id/messages` | طرفي الطلب | إرسال رسالة |
| GET | `/requests/:id/messages?after_id=` | طرفي الطلب / أدمن | جلب الرسائل (الفرونت بيعمل polling) *(إضافة)* |
| POST | `/requests/:id/review` | ذو احتياج | تقييم المتطوع (1–5) بعد الإكمال |
| POST | `/reports` | الكل ماعدا الأدمن | بلاغ `{request_id?, reported_user_id?, reason}` *(إضافة)* |

### Admin (`role = admin`)
| Method | Path | الوصف |
|---|---|---|
| GET | `/admin/stats` | إحصائيات |
| GET | `/admin/weekly-report` | تقرير الأسبوع النصي |
| GET | `/admin/users?role=&banned=&q=` | المستخدمين |
| PUT | `/admin/users/:id/ban` · `/unban` | حظر / فك حظر |
| GET | `/admin/reports?status=` | البلاغات |
| PUT | `/admin/reports/:id` | `{status: resolved/dismissed, admin_note, ban_reported_user}` |
| GET | `/admin/requests?status=flagged` | الطلبات المعلّمة |
| PUT | `/admin/requests/:id/moderate` | `{action: approve/reject}` |

### حالات الطلب
`pending` ← `accepted` ← `completed` (أو `cancelled`)، والطلب المشبوه: `flagged` ← الأدمن يعمل `pending` أو `rejected`.

---

## 7) الربط مع خدمة الـ AI

- بعد إنشاء أي طلب، الباك بيستدعي `POST {AI_SERVICE_URL}/analyze-request` ويحفظ `category` و`urgency_level`، ولو `is_safe=false` الطلب بيتعلّم `flagged` وبيتعمل بلاغ تلقائي للأدمن.
- `GET /requests/:id/matches` بيستدعي `POST {AI_SERVICE_URL}/match-volunteers` بنفس شكل الـ contract.
- **لو الـ AI واقف أو اتأخر** (`AI_TIMEOUT_MS`) أو رجّع رد غلط، الباك بيكمل بـ **fallback محلي** (كلمات مفتاحية + ترتيب بالمهارة والقرب والتقييم) فالموقع مبيقفش. الكود في `src/services/ai.service.js`.
- لفصل الـ AI تماماً: `AI_ENABLED=false`.
- فحص رسائل الشات بيتم محلياً (كلمات مشبوهة) وبيعمل بلاغ تلقائي، لأن الـ contract مفيهوش endpoint مخصص للشات.

---

## 8) الخصوصية والأمان

- العنوان الدقيق ورقم التليفون **مش بيظهروا** في قائمة الطلبات أو لأي متطوع لسه ما قبلش الطلب، ويظهروا بعد `accept` فقط.
- الشات بيفتح بعد القبول فقط، ولطرفي الطلب بس، وبيتقفل بعد إكمال الطلب.
- قبول الطلب بـ `UPDATE ... WHERE status = 'pending'` ذري (Atomic) عشان متطوعين اتنين مياخدوش نفس الطلب.
- الباسوردات متشفرة (bcrypt)، والمسارات محمية بـ JWT وصلاحيات حسب الدور، والحسابات المحظورة بتتمنع من الدخول.
- `helmet` و`cors` متفعلين.

---

## 9) هيكل المشروع

```
community-services-backend/
├── dev.env / prod.env / example.env
├── package.json
├── postman/community-services.postman_collection.json
└── src/
    ├── server.js            # نقطة التشغيل (DB + sync + listen)
    ├── app.js               # Express app
    ├── config/              # env.js (اختيار dev/prod) + database.js (Sequelize)
    ├── models/              # User, HelpRequest, Message, Review, Report + العلاقات
    ├── controllers/         # auth, request, chat, review, report, admin
    ├── routes/              # تعريف المسارات والصلاحيات
    ├── middlewares/         # auth (JWT + roles), error handler
    ├── services/ai.service.js
    ├── utils/               # AppError, catchAsync, geo (المسافة), validate
    └── scripts/             # seed, resetDb, smokeTest
```

الجداول: `users`, `help_requests`, `messages`, `reviews`, `reports`.
كل الـ queries مكتوبة بـ Sequelize (`findAll`, `findOne`, `create`, `update`, `increment`, `count`, transactions)؛ والاستعلامان الخامان (T-SQL مع `TOP`) في `weeklyReport` لحساب أكثر المناطق وأنشط المتطوعين (JOIN + GROUP BY).

---

## 10) مشاكل شائعة

| المشكلة | الحل |
|---|---|
| `Failed to connect to localhost:1433` | شغّل سيرفس SQL Server، وفعّل **TCP/IP** من Configuration Manager، وراجع `DB_PORT` |
| `Login failed for user 'sa'` | فعّل **Mixed Mode** وفعّل `sa` وحط باسورد، وراجع `DB_USER` و`DB_PASSWORD` |
| Express بـ `SQLEXPRESS` ومش بيتوصل | حط `DB_INSTANCE=SQLEXPRESS` وشغّل خدمة **SQL Server Browser** |
| `CREATE DATABASE permission denied` | اليوزر محتاج `dbcreator`، أو اعمل الداتا بيس يدوي من SSMS بنفس اسم `DB_NAME` |
| `self signed certificate` | خلّي `DB_TRUST_SERVER_CERT=true` |
| `EADDRINUSE :5000` | غيّر `PORT` أو اقفل البرنامج اللي شاغل البورت |
| `JWT_SECRET is missing` | ملف الـ env مش موجود، اعمل `cp example.env dev.env` |
| الجداول قديمة بعد تعديل موديل | `DB_SYNC_ALTER=true` مرة، أو `npm run db:reset` (في التطوير بس) |
| 401 في Postman | شغّل Login الأول والتوكن هيتحفظ تلقائياً |
