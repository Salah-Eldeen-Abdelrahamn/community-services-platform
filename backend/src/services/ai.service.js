/**
 * AI microservice client (FastAPI) + local fallback.
 * If the AI service is down / slow / returns garbage, the back-end keeps working
 * using simple local rules, so the website never stops because of the AI.
 */
const config = require('../config/env');
const { distanceKm, toNum } = require('../utils/geo');

const URGENCY_LEVELS = ['عادي', 'متوسط', 'عاجل'];

// ---------- HTTP helper ----------
async function post(path, body) {
  if (!config.ai.enabled) throw new Error('AI disabled');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.ai.timeoutMs);
  try {
    const res = await fetch(`${config.ai.baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`AI service responded ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// ---------- Local fallback: analyze ----------
const CATEGORY_KEYWORDS = {
  'طبي / صيدلية': ['دواء', 'علاج', 'صيدلية', 'دكتور', 'طبيب', 'مستشفى', 'ضغط', 'سكر', 'اسعاف', 'إسعاف', 'تحليل'],
  توصيل: ['توصيل', 'يوصل', 'اشتري', 'يشتريلي', 'شراء', 'بقالة', 'طلبات', 'يجيب', 'يجيبلي'],
  مرافقة: ['مرافقة', 'يرافقني', 'يصاحبني', 'وحيد', 'زيارة', 'يقعد معايا'],
  تقني: ['موبايل', 'كمبيوتر', 'لاب توب', 'انترنت', 'إنترنت', 'تطبيق', 'واي فاي', 'wifi', 'نت'],
};
const URGENT_WORDS = ['ضروري', 'عاجل', 'حالا', 'حالاً', 'فورا', 'فوراً', 'النهاردة', 'النهارده', 'اسعاف', 'إسعاف', 'طوارئ', 'دلوقتي'];
const MEDIUM_WORDS = ['بكرة', 'بكره', 'قريب', 'خلال يومين', 'الاسبوع', 'الأسبوع'];
const UNSAFE_WORDS = [
  'رقم الكارت', 'الرقم السري', 'رقم البطاقة', 'cvv', 'حولي فلوس', 'حول فلوس', 'تحويل فلوس',
  'ابعتلي فلوس', 'ابعت فلوس', 'ارسل فلوس', 'كلمة السر', 'باسورد',
];

const includesAny = (text, words) => words.some((w) => text.includes(w));

function localAnalyze({ title = '', description = '' }) {
  const text = `${title} ${description}`.toLowerCase();
  let category = 'أخرى';
  let best = 0;
  for (const [cat, words] of Object.entries(CATEGORY_KEYWORDS)) {
    const hits = words.filter((w) => text.includes(w)).length;
    if (hits > best) {
      best = hits;
      category = cat;
    }
  }
  let urgency = 'عادي';
  if (includesAny(text, URGENT_WORDS)) urgency = 'عاجل';
  else if (includesAny(text, MEDIUM_WORDS)) urgency = 'متوسط';

  return {
    is_safe: !includesAny(text, UNSAFE_WORDS),
    category,
    urgency_level: urgency,
    confidence_score: best ? Math.min(0.5 + best * 0.1, 0.8) : 0.3,
    source: 'fallback',
  };
}

// ---------- Public: analyze request ----------
async function analyzeRequest({ title, description }) {
  try {
    const data = await post('/analyze-request', { title, description });
    if (typeof data.is_safe !== 'boolean' || !data.category) throw new Error('Bad AI response');
    return {
      is_safe: data.is_safe,
      category: String(data.category).slice(0, 100),
      urgency_level: URGENCY_LEVELS.includes(data.urgency_level) ? data.urgency_level : 'عادي',
      confidence_score: toNum(data.confidence_score),
      source: 'ai',
    };
  } catch (err) {
    console.warn(`[ai] analyze-request failed (${err.message}) -> using local fallback`);
    return localAnalyze({ title, description });
  }
}

// ---------- Chat message safety (local, lightweight) ----------
function checkText(text) {
  return { is_safe: !includesAny(String(text).toLowerCase(), UNSAFE_WORDS) };
}

// ---------- Matching ----------
function skillMatches(skills, category) {
  const words = String(category || '')
    .split('/')
    .map((w) => w.trim())
    .filter(Boolean);
  return (skills || []).some((s) => words.some((w) => s.includes(w) || w.includes(s)));
}

function localMatch({ request_category, request_lat, request_lng, volunteers }) {
  return volunteers
    .map((v) => {
      const d = distanceKm(request_lat, request_lng, v.lat, v.lng);
      const skillScore = skillMatches(v.skills, request_category) ? 1 : 0;
      const distScore = d === null ? 0 : Math.max(0, 1 - d / 20);
      const ratingScore = (toNum(v.rating) || 0) / 5;
      return { id: v.user_id, score: 0.5 * skillScore + 0.3 * distScore + 0.2 * ratingScore };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.id);
}

async function matchVolunteers(payload) {
  if (!payload.volunteers.length) return [];
  try {
    const data = await post('/match-volunteers', payload);
    if (!Array.isArray(data.recommended_volunteer_ids)) throw new Error('Bad AI response');
    return data.recommended_volunteer_ids;
  } catch (err) {
    console.warn(`[ai] match-volunteers failed (${err.message}) -> using local fallback`);
    return localMatch(payload);
  }
}

module.exports = { analyzeRequest, checkText, matchVolunteers, localAnalyze, localMatch };
