import React, { useState } from 'react';
import { 
  User, 
  HeartHandshake, 
  MapPin, 
  Sparkles, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  Plus, 
  X, 
  CheckCircle2,
  ArrowLeft,
  AlertCircle
} from 'lucide-react';

const SUGGESTED_SKILLS = [
  'القيادة والتوصيل',
  'التدريس والدعم التعليمي',
  'الإسعافات الأولية',
  'الترجمة ولغة الإشارة',
  'التسوق وقضاء الحوائج',
  'الدعم النفسي والاستماع',
  'البرمجة والدعم التقني',
  'التنظيم وإدارة الفعاليات'
];

const REGIONS = [
  'القاهرة',
  'الجيزة',
  'الإسكندرية',
  'الإسماعيلية',
  'الدقهلية',
  'الشرقية',
  'أسيوط',
  'أسوان',
  'أخرى...'
];

const STORAGE_KEY = 'registered_users_db';

export default function AuthPlatform({ onAuthSuccess }) {
  const [isLogin, setIsLogin] = useState(false);
  const [role, setRole] = useState('volunteer'); // 'volunteer' | 'needy'
  const [showPassword, setShowPassword] = useState(false);
  const [submittedData, setSubmittedData] = useState(null);
  const [errors, setErrors] = useState({});
  const [authError, setAuthError] = useState('');

  // Form states
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    region: '',
    customRegion: '',
    skills: []
  });
  const [skillInput, setSkillInput] = useState('');

  const getSavedUsers = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (authError) setAuthError('');
  };

  const toggleSkill = (skill) => {
    setFormData((prev) => {
      const exists = prev.skills.includes(skill);
      const updatedSkills = exists
        ? prev.skills.filter((s) => s !== skill)
        : [...prev.skills, skill];
      return { ...prev, skills: updatedSkills };
    });
    if (errors.skills) {
      setErrors((prev) => ({ ...prev, skills: '' }));
    }
  };

  const handleAddCustomSkill = (e) => {
    e.preventDefault();
    const trimmed = skillInput.trim();
    if (trimmed && !formData.skills.includes(trimmed)) {
      setFormData((prev) => ({
        ...prev,
        skills: [...prev.skills, trimmed]
      }));
      setSkillInput('');
      if (errors.skills) {
        setErrors((prev) => ({ ...prev, skills: '' }));
      }
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.email.trim() || !formData.email.includes('@')) {
      newErrors.email = 'يرجى إدخال بريد إلكتروني صحيح';
    }
    if (!formData.password || formData.password.length < 6) {
      newErrors.password = 'كلمة المرور يجب أن تكون 6 أحرف على الأقل';
    }

    if (!isLogin) {
      if (!formData.fullName.trim()) {
        newErrors.fullName = 'الاسم الكامل مطلوب';
      }

      if (role === 'volunteer') {
        const finalRegion = formData.region === 'أخرى...' ? formData.customRegion.trim() : formData.region;
        if (!finalRegion) {
          newErrors.region = 'يرجى تحديد منطقتك الجغرافية';
        }
        if (formData.skills.length === 0) {
          newErrors.skills = 'يرجى اختيار مهارة واحدة على الأقل';
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setAuthError('');
    if (!validateForm()) return;

    const normalizedEmail = formData.email.trim().toLowerCase();
    const savedUsers = getSavedUsers();

    if (isLogin) {
      // التحقق من وجود الحساب ومطابقة كلمة المرور
      const matchedUser = savedUsers.find(
        (u) => u.email.toLowerCase() === normalizedEmail
      );

      if (!matchedUser) {
        setAuthError('هذا البريد الإلكتروني غير مسجل. يرجى إنشاء حساب أولاً.');
        return;
      }

      if (matchedUser.password !== formData.password) {
        setAuthError('كلمة المرور غير صحيحة. حاول مرة أخرى.');
        return;
      }

      const loginPayload = {
        mode: 'تسجيل دخول',
        fullName: matchedUser.fullName,
        email: matchedUser.email,
        role: matchedUser.role,
        ...(matchedUser.region && { region: matchedUser.region }),
        ...(matchedUser.skills && { skills: matchedUser.skills })
      };

      if (onAuthSuccess) {
        onAuthSuccess(loginPayload);
      } else {
        setSubmittedData(loginPayload);
      }
      return;
    }

    // حالة إنشاء حساب جديد: منع تكرار البريد الإلكتروني
    const emailExists = savedUsers.some(
      (u) => u.email.toLowerCase() === normalizedEmail
    );
    if (emailExists) {
      setAuthError('هذا البريد الإلكتروني مسجل بالفعل. انتقل إلى تسجيل الدخول.');
      return;
    }

    const finalRegion = formData.region === 'أخرى...' ? formData.customRegion.trim() : formData.region;
    const roleLabel = role === 'volunteer' ? 'متطوع' : 'ذو احتياج';

    const newUserRecord = {
      fullName: formData.fullName.trim(),
      email: normalizedEmail,
      password: formData.password,
      role: roleLabel,
      ...(role === 'volunteer' && {
        region: finalRegion,
        skills: formData.skills
      })
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify([...savedUsers, newUserRecord]));

    const registerPayload = {
      mode: 'إنشاء حساب جديد',
      fullName: newUserRecord.fullName,
      email: newUserRecord.email,
      role: newUserRecord.role,
      ...(newUserRecord.region && { region: newUserRecord.region }),
      ...(newUserRecord.skills && { skills: newUserRecord.skills })
    };

    if (onAuthSuccess) {
      onAuthSuccess(registerPayload);
    } else {
      setSubmittedData(registerPayload);
    }
  };

  const resetForm = () => {
    setSubmittedData(null);
    setErrors({});
    setAuthError('');
  };

  // شاشة التأكيد الاحتياطية في حال عدم تمرير onAuthSuccess
  if (submittedData) {
    return (
      <div dir="rtl" className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg border border-slate-100 p-8 text-center">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">
            تمت العملية بنجاح!
          </h2>
          <p className="text-slate-500 text-sm mb-6">
            بيانات النموذج المُرسلة ({submittedData.mode}):
          </p>

          <div className="bg-slate-50 rounded-xl p-4 text-right space-y-3 mb-6 border border-slate-200/60 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">الاسم:</span>
              <span className="font-semibold text-slate-800">{submittedData.fullName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">البريد الإلكتروني:</span>
              <span className="font-semibold text-slate-800">{submittedData.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">نوع الحساب:</span>
              <span className={`font-semibold px-2.5 py-0.5 rounded-full text-xs ${
                submittedData.role === 'متطوع' 
                  ? 'bg-teal-100 text-teal-700' 
                  : 'bg-indigo-100 text-indigo-700'
              }`}>
                {submittedData.role}
              </span>
            </div>
            {submittedData.region && (
              <div className="flex justify-between">
                <span className="text-slate-500">المنطقة:</span>
                <span className="font-semibold text-slate-800">{submittedData.region}</span>
              </div>
            )}
            {submittedData.skills && (
              <div className="pt-2 border-t border-slate-200">
                <span className="text-slate-500 block mb-2">المهارات المسجلة:</span>
                <div className="flex flex-wrap gap-1.5">
                  {submittedData.skills.map((skill, idx) => (
                    <span key={idx} className="bg-teal-50 text-teal-700 border border-teal-200 px-2.5 py-1 rounded-lg text-xs font-medium">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={resetForm}
            className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-900 text-white font-medium rounded-xl transition flex items-center justify-center gap-2"
          >
            <span>العودة للنموذج</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-gradient-to-br from-slate-50 via-teal-50/30 to-indigo-50/30 flex items-center justify-center p-4 font-sans">
      <div className="max-w-lg w-full bg-white rounded-3xl shadow-xl shadow-slate-200/60 border border-slate-100 overflow-hidden">
        
        {/* أزرار التبديل العلوية */}
        <div className="grid grid-cols-2 bg-slate-100/80 p-1.5 m-6 mb-2 rounded-2xl">
          <button
            type="button"
            onClick={() => { setIsLogin(false); setErrors({}); setAuthError(''); }}
            className={`py-2.5 text-sm font-bold rounded-xl transition-all ${
              !isLogin 
                ? 'bg-white text-slate-800 shadow-sm' 
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            إنشاء حساب جديد
          </button>
          <button
            type="button"
            onClick={() => { setIsLogin(true); setErrors({}); setAuthError(''); }}
            className={`py-2.5 text-sm font-bold rounded-xl transition-all ${
              isLogin 
                ? 'bg-white text-slate-800 shadow-sm' 
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            تسجيل الدخول
          </button>
        </div>

        {/* رأس النموذج */}
        <div className="px-8 pt-4 pb-2 text-center">
          <h1 className="text-2xl font-extrabold text-slate-800">
            {isLogin ? 'مرحباً بعودتك' : 'انضم إلى مجتمع العطاء'}
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            {isLogin 
              ? 'سجل دخولك لمتابعة طلباتك ومبادراتك التطوعية' 
              : 'اختر نوع حسابك وابدأ رحلة التكافل الاجتماعي'}
          </p>
        </div>

        {/* النموذج */}
        <form onSubmit={handleSubmit} className="p-8 pt-4 space-y-5">
          
          {/* رسالة خطأ المصادقة */}
          {authError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium flex items-center gap-2">
              <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
              <span>{authError}</span>
            </div>
          )}

          {/* اختيار نوع الحساب (يظهر فقط في إنشاء حساب) */}
          {!isLogin && (
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2.5">
                نوع الحساب
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole('volunteer')}
                  className={`p-3.5 rounded-2xl border-2 text-right transition-all flex flex-col gap-2 ${
                    role === 'volunteer'
                      ? 'border-teal-600 bg-teal-50/50 text-teal-900'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600'
                  }`}
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    role === 'volunteer' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-500'
                  }`}>
                    <HeartHandshake className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-sm">متطوع</div>
                    <div className="text-xs opacity-75">أرغب بتقديم المساعدة</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setRole('needy')}
                  className={`p-3.5 rounded-2xl border-2 text-right transition-all flex flex-col gap-2 ${
                    role === 'needy'
                      ? 'border-indigo-600 bg-indigo-50/50 text-indigo-900'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600'
                  }`}
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    role === 'needy' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'
                  }`}>
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-sm">ذو احتياج</div>
                    <div className="text-xs opacity-75">أبحث عن دعم أو مساعدة</div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* الاسم الكامل */}
          {!isLogin && (
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                الاسم الكامل
              </label>
              <div className="relative">
                <User className="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleInputChange}
                  placeholder="أدخل اسمك الثلاثي"
                  className={`w-full pr-11 pl-4 py-3 bg-slate-50 border rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 transition ${
                    errors.fullName 
                      ? 'border-red-400 focus:ring-red-200' 
                      : 'border-slate-200 focus:border-teal-500 focus:ring-teal-100'
                  }`}
                />
              </div>
              {errors.fullName && <p className="text-red-500 text-xs mt-1">{errors.fullName}</p>}
            </div>
          )}

          {/* البريد الإلكتروني */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              البريد الإلكتروني
            </label>
            <div className="relative">
              <Mail className="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder="name@example.com"
                dir="ltr"
                className={`w-full pr-11 pl-4 py-3 bg-slate-50 border rounded-xl text-sm text-right focus:bg-white focus:outline-none focus:ring-2 transition ${
                  errors.email 
                    ? 'border-red-400 focus:ring-red-200' 
                    : 'border-slate-200 focus:border-teal-500 focus:ring-teal-100'
                }`}
              />
            </div>
            {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
          </div>

          {/* كلمة المرور */}
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="block text-sm font-semibold text-slate-700">
                كلمة المرور
              </label>
              {isLogin && (
                <a href="#forgot" onClick={(e) => e.preventDefault()} className="text-xs text-teal-600 hover:underline font-medium">
                  نسيت كلمة المرور؟
                </a>
              )}
            </div>
            <div className="relative">
              <Lock className="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                placeholder="••••••••"
                className={`w-full pr-11 pl-11 py-3 bg-slate-50 border rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 transition ${
                  errors.password 
                    ? 'border-red-400 focus:ring-red-200' 
                    : 'border-slate-200 focus:border-teal-500 focus:ring-teal-100'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="text-slate-400 hover:text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password}</p>}
          </div>

          {/* الحقول الإضافية للمتطوع فقط */}
          {!isLogin && role === 'volunteer' && (
            <div className="pt-3 border-t border-slate-100 space-y-5 animate-fadeIn">
              
              {/* اختيار المنطقة */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  المنطقة / المحافظة
                </label>
                <div className="relative">
                  <MapPin className="w-5 h-5 text-teal-600 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <select
                    name="region"
                    value={formData.region}
                    onChange={handleInputChange}
                    className={`w-full pr-11 pl-4 py-3 bg-slate-50 border rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 transition appearance-none ${
                      errors.region 
                        ? 'border-red-400 focus:ring-red-200' 
                        : 'border-slate-200 focus:border-teal-500 focus:ring-teal-100'
                    }`}
                  >
                    <option value="">اختر منطقتك...</option>
                    {REGIONS.map((reg) => (
                      <option key={reg} value={reg}>{reg}</option>
                    ))}
                  </select>
                </div>
                {formData.region === 'أخرى...' && (
                  <input
                    type="text"
                    name="customRegion"
                    value={formData.customRegion}
                    onChange={handleInputChange}
                    placeholder="اكتب اسم منطقتك أو مدينتك..."
                    className="mt-2 w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-teal-500"
                  />
                )}
                {errors.region && <p className="text-red-500 text-xs mt-1">{errors.region}</p>}
              </div>

              {/* اختيار المهارات */}
              <div>
                <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mb-2">
                  <Sparkles className="w-4 h-4 text-teal-600" />
                  <span>المهارات ومجالات التطوع</span>
                </label>
                
                {/* المهارات المختارة */}
                {formData.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-3 p-2.5 bg-teal-50/60 rounded-xl border border-teal-100">
                    {formData.skills.map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex items-center gap-1 bg-teal-600 text-white text-xs font-medium px-2.5 py-1 rounded-lg"
                      >
                        {skill}
                        <button
                          type="button"
                          onClick={() => toggleSkill(skill)}
                          className="hover:bg-teal-700 rounded-full p-0.5"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* إضافة مهارة مخصصة */}
                <div className="flex gap-2 mb-2.5">
                  <input
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddCustomSkill(e)}
                    placeholder="أضف مهارة أخرى (مثال: تصميم، سباكة...)"
                    className="flex-1 px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:border-teal-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomSkill}
                    className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-medium flex items-center gap-1 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة</span>
                  </button>
                </div>

                {/* المهارات المقترحة */}
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_SKILLS.map((skill) => {
                    const isSelected = formData.skills.includes(skill);
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => toggleSkill(skill)}
                        className={`text-xs px-2.5 py-1.5 rounded-lg border transition ${
                          isSelected
                            ? 'bg-teal-100/70 border-teal-300 text-teal-800 font-semibold'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-teal-300 hover:bg-slate-50'
                        }`}
                      >
                        {isSelected ? '✓ ' : '+ '}{skill}
                      </button>
                    );
                  })}
                </div>
                {errors.skills && <p className="text-red-500 text-xs mt-1.5">{errors.skills}</p>}
              </div>

            </div>
          )}

          {/* زر الإرسال */}
          <button
            type="submit"
            className={`w-full py-3.5 px-4 text-white font-bold rounded-xl shadow-md transition-all mt-2 ${
              !isLogin && role === 'needy'
                ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200'
                : 'bg-teal-600 hover:bg-teal-700 shadow-teal-200'
            }`}
          >
            {isLogin 
              ? 'تسجيل الدخول' 
              : role === 'volunteer' 
                ? 'تسجيل كمتطوع' 
                : 'إنشاء حساب ذو احتياج'}
          </button>

        </form>
      </div>
    </div>
  );
}
