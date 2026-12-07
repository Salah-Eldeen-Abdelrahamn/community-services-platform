# API Contract - منصة الخدمات المجتمعية (Community Services Platform)

**Base URL (Back-End):** `http://localhost:5000/api/v1`  
**Base URL (AI Service):** `http://localhost:8000/api/ai`  
**Content-Type:** `application/json`  
**Authentication:** `Authorization: Bearer <JWT_TOKEN>`

---

## 1. المصادقة والمستخدمين (Auth & Users) — Back-End

### أ. إنشاء حساب جديد
* **Endpoint:** `POST /auth/register`
* **Request Body:**
```json
{
  "full_name": "أحمد محمود",
  "email": "ahmed@example.com",
  "password": "Password123!",
  "phone": "01000000000",
  "role": "volunteer",
  "city": "القاهرة",
  "latitude": 30.0444,
  "longitude": 31.2357,
  "skills": ["توصيل", "مساعدة تقنية"]
}
```
* **Response (`201 Created`):**
```json
{
  "status": "success",
  "message": "تم إنشاء الحساب بنجاح",
  "data": {
    "user_id": 12,
    "full_name": "أحمد محمود",
    "role": "volunteer",
    "token": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

### ب. تسجيل الدخول
* **Endpoint:** `POST /auth/login`
* **Request Body:**
```json
{
  "email": "ahmed@example.com",
  "password": "Password123!"
}
```
* **Response (`200 OK`):**
```json
{
  "status": "success",
  "data": {
    "user_id": 12,
    "full_name": "أحمد محمود",
    "role": "volunteer",
    "token": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

---

## 2. إدارة الطلبات (Help Requests) — Back-End

### أ. نشر طلب مساعدة جديد (ذو الاحتياج)
* **Endpoint:** `POST /requests` (يتطلب Token)
* **Request Body:**
```json
{
  "title": "محتاج حد يشتريلي دواء من الصيدلية",
  "description": "أنا كبير في السن ومش بقدر أنزل السلم ومحتاج علاج الضغط ضروري النهاردة",
  "latitude": 30.0450,
  "longitude": 31.2360
}
```
* **Response (`201 Created`):**
```json
{
  "status": "success",
  "data": {
    "request_id": 45,
    "title": "محتاج حد يشتريلي دواء من الصيدلية",
    "category": "طبي / صيدلية",
    "urgency_level": "عاجل",
    "status": "pending",
    "created_at": "2026-12-07T03:00:00Z"
  }
}
```

### ب. عرض وتصفية الطلبات المتاحة (المتطوع)
* **Endpoint:** `GET /requests?category=طبي&urgency=عاجل&max_distance=5` (يتطلب Token)
* **Response (`200 OK`):**
```json
{
  "status": "success",
  "count": 1,
  "data": [
    {
      "request_id": 45,
      "title": "محتاج حد يشتريلي دواء من الصيدلية",
      "description": "أنا كبير في السن ومش بقدر أنزل السلم...",
      "category": "طبي / صيدلية",
      "urgency_level": "عاجل",
      "distance_km": 1.2,
      "needy_name": "الحاج محمود",
      "created_at": "2026-12-07T03:00:00Z"
    }
  ]
}
```

### ج. قبول طلب مساعدة (المتطوع)
* **Endpoint:** `PUT /requests/:request_id/accept` (يتطلب Token)
* **Response (`200 OK`):**
```json
{
  "status": "success",
  "message": "تم قبول الطلب بنجاح، تم تفعيل الشات وإظهار الموقع الدقيق",
  "data": {
    "request_id": 45,
    "status": "accepted",
    "exact_latitude": 30.0450,
    "exact_longitude": 31.2360,
    "needy_phone": "01100000000"
  }
}
```

---

## 3. الشات الداخلي والتقييمات (Chat & Reviews) — Back-End

### أ. إرسال رسالة في الشات
* **Endpoint:** `POST /requests/:request_id/messages` (يتطلب Token)
* **Request Body:**
```json
{
  "content": "مساء الخير يا حاج، أنا في طريقي للصيدلية حالاً"
}
```
* **Response (`201 Created`):**
```json
{
  "status": "success",
  "data": {
    "message_id": 101,
    "sender_id": 12,
    "content": "مساء الخير يا حاج، أنا في طريقي للصيدلية حالاً",
    "sent_at": "2026-12-07T03:05:00Z"
  }
}
```

### ب. تقييم المتطوع بعد إتمام الطلب
* **Endpoint:** `POST /requests/:request_id/review` (يتطلب Token)
* **Request Body:**
```json
{
  "rating": 5,
  "comment": "إنسان محترم جداً وسريع، ربنا يبارك فيه"
}
```

---

## 4. خدمات الذكاء الاصطناعي (AI Microservice) — ربط Back-End مع AI

### أ. تصنيف الطلب وتحديد الاستعجال وفحص الأمان
* **Endpoint:** `POST /api/ai/analyze-request`
* **Request Body:**
```json
{
  "title": "محتاج حد يشتريلي دواء من الصيدلية",
  "description": "أنا كبير في السن ومش بقدر أنزل السلم ومحتاج علاج الضغط ضروري النهاردة"
}
```
* **Response (`200 OK`):**
```json
{
  "is_safe": true,
  "category": "طبي / صيدلية",
  "urgency_level": "عاجل",
  "confidence_score": 0.94
}
```

### ب. ترشيح أفضل المتطوعين للطلب
* **Endpoint:** `POST /api/ai/match-volunteers`
* **Request Body:**
```json
{
  "request_category": "طبي / صيدلية",
  "request_lat": 30.0450,
  "request_lng": 31.2360,
  "volunteers": [
    { "user_id": 12, "skills": ["توصيل", "طبي"], "lat": 30.0460, "lng": 31.2370, "rating": 4.9 },
    { "user_id": 18, "skills": ["تقني"], "lat": 30.0900, "lng": 31.3000, "rating": 4.2 }
  ]
}
```
* **Response (`200 OK`):**
```json
{
  "recommended_volunteer_ids": [12, 18]
}
```
