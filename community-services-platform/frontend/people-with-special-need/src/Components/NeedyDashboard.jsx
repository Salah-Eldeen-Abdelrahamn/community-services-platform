import React, { useState, useEffect, useRef } from 'react';
import {
  PlusCircle,
  Mic,
  MicOff,
  Send,
  Clock,
  CheckCircle2,
  UserCheck,
  Star,
  AlertCircle,
  Volume2,
  X,
  MessageSquarePlus,
  Sparkles,
  PhoneCall,
  MessageCircle,
  LogOut,
  User
} from 'lucide-react';

const INITIAL_REQUESTS = [
  {
    id: 'REQ-104',
    title: 'مساعدة في شراء مستلزمات صيدلية',
    details: 'أحتاج لشراء دواء ضغط من صيدلية العزبي القريبة وتوصيله للمنزل.',
    category: 'تسوق وقضاء حوائج',
    status: 'in_progress', // 'pending' | 'in_progress' | 'accepted' | 'completed'
    createdAt: 'منذ 25 دقيقة',
    volunteer: {
      name: 'أحمد محمود',
      phone: '01012345678',
      rating: 4.9
    },
    userRating: null,
    userReview: ''
  },
  {
    id: 'REQ-103',
    title: 'قراءة مستندات رسمية وتلخيصها',
    details: 'لدي أوراق خاصة بالتأمينات أحتاج من يقرأها لي بوضوح.',
    category: 'قراءة ومرافقة',
    status: 'completed',
    createdAt: 'أمس، 4:30 م',
    volunteer: {
      name: 'سارة عبد الرحمن',
      phone: '01198765432',
      rating: 5.0
    },
    userRating: null,
    userReview: ''
  },
  {
    id: 'REQ-102',
    title: 'مرافقة لموعد طبي في المستشفى الجامعي',
    details: 'مرافقة من مدخل المستشفى حتى عيادة العيون في الدور الثاني.',
    category: 'مرافقة طبية',
    status: 'completed',
    createdAt: 'منذ 3 أيام',
    volunteer: {
      name: 'كريم طارق',
      phone: '01234567890',
      rating: 4.8
    },
    userRating: 5,
    userReview: 'متطوع خلوق جداً وصبور، جزاه الله خيراً.'
  }
];

const CATEGORIES = [
  'تسوق وقضاء حوائج',
  'مرافقة طبية',
  'قراءة ومرافقة',
  'دعم تقني ومنزلي',
  'أخرى'
];

export default function NeedyDashboard({ user, onLogout, onOpenChat }) {
  const [requests, setRequests] = useState(INITIAL_REQUESTS);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [requestText, setRequestText] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [formError, setFormError] = useState('');

  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [speechError, setSpeechError] = useState('');
  const recognitionRef = useRef(null);

  const [ratingModalReq, setRatingModalReq] = useState(null);
  const [selectedStars, setSelectedStars] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'ar-EG';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = () => {
      setIsListening(true);
      setSpeechError('');
    };

    recognition.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalChunk += transcript + ' ';
        } else {
          interimChunk += transcript;
        }
      }

      if (finalChunk) {
        setRequestText((prev) => (prev ? `${prev.trim()} ${finalChunk}` : finalChunk));
      }
      setInterimTranscript(interimChunk);
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      setInterimTranscript('');
      if (event.error === 'not-allowed') {
        setSpeechError('تم رفض إذن الميكروفون. يرجى السماح للمتصفح باستخدام الميكروفون.');
      } else if (event.error === 'no-speech') {
        setSpeechError('لم يتم التقاط أي صوت. حاول التحدث بوضوح بالقرب من الميكروفون.');
      } else {
        setSpeechError('حدث خطأ أثناء التسجيل الصوتي. يمكنك الكتابة يدوياً.');
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimTranscript('');
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) return;

    if (isListening) {
      recognitionRef.current.stop();
    } else {
      setSpeechError('');
      try {
        recognitionRef.current.start();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleCreateRequest = (e) => {
    e.preventDefault();
    const cleanedText = requestText.trim();

    if (!cleanedText) {
      setFormError('يرجى كتابة تفاصيل الطلب أو تسجيله صوتياً أولاً.');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
    }

    const newRequest = {
      id: `REQ-${100 + requests.length + 1}`,
      title: cleanedText.length > 45 ? `${cleanedText.slice(0, 45)}...` : cleanedText,
      details: cleanedText,
      category,
      status: 'pending',
      createdAt: 'الآن',
      volunteer: null,
      userRating: null,
      userReview: ''
    };

    setRequests([newRequest, ...requests]);
    setRequestText('');
    setInterimTranscript('');
    setFormError('');
    setIsModalOpen(false);
  };

  const simulateNextStage = (id) => {
    setRequests((prev) =>
      prev.map((req) => {
        if (req.id !== id) return req;
        if (req.status === 'pending') {
          return {
            ...req,
            status: 'in_progress',
            volunteer: {
              name: 'يوسف إبراهيم',
              phone: '01099887766',
              rating: 4.9
            }
          };
        }
        if (req.status === 'in_progress' || req.status === 'accepted') {
          return {
            ...req,
            status: 'completed'
          };
        }
        return req;
      })
    );
  };

  const handleSaveRating = (e) => {
    e.preventDefault();
    if (!ratingModalReq) return;

    setRequests((prev) =>
      prev.map((req) =>
        req.id === ratingModalReq.id
          ? { ...req, userRating: selectedStars, userReview: reviewComment.trim() }
          : req
      )
    );
    setRatingModalReq(null);
    setSelectedStars(5);
    setReviewComment('');
  };

  const openRatingModal = (req) => {
    setRatingModalReq(req);
    setSelectedStars(5);
    setReviewComment('');
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-bold bg-amber-100 text-amber-900 border border-amber-300">
            <Clock className="w-4 h-4" />
            بانتظار متطوع
          </span>
        );
      case 'in_progress':
      case 'accepted':
        return (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-bold bg-blue-100 text-blue-900 border border-blue-300">
            <UserCheck className="w-4 h-4" />
            جاري التنفيذ
          </span>
        );
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
            <CheckCircle2 className="w-4 h-4" />
            مكتمل
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-16">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              لوحة التحكم الخاصة بك
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              اطلب المساعدة بسهولة وتابع حالة طلباتك لحظة بلحظة
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="bg-indigo-50 text-indigo-800 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold border border-indigo-100 flex items-center gap-1.5">
              <User className="w-4 h-4" />
              <span>{user?.fullName || 'حساب ذو احتياج'}</span>
            </div>

            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>خروج</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 space-y-8">
        <section
          aria-label="إنشاء طلب مساعدة جديد"
          className="bg-gradient-to-l from-indigo-700 to-indigo-600 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-indigo-200/70"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                هل تحتاج إلى مساعدة الآن؟
              </h2>
              <p className="text-indigo-100 text-base sm:text-lg leading-relaxed">
                يمكنك كتابة طلبك نصياً أو التحدث مباشرة عبر الميكروفون وسيقوم أقرب متطوع بالاستجابة لك.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="shrink-0 bg-white hover:bg-indigo-50 active:scale-[0.99] text-indigo-800 font-extrabold text-lg px-7 py-5 rounded-2xl shadow-lg flex items-center justify-center gap-3 transition-all focus:outline-none focus:ring-4 focus:ring-white/50"
            >
              <PlusCircle className="w-7 h-7 text-indigo-600" />
              <span>إنشاء طلب مساعدة</span>
            </button>
          </div>
        </section>

        <section aria-label="قائمة طلبات المساعدة">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-extrabold text-slate-800">
              طلباتي ({requests.length})
            </h2>
            <span className="text-xs text-slate-500">
              يتم تحديث الحالة تلقائياً فور قبول المتطوع
            </span>
          </div>

          <div className="space-y-4">
            {requests.map((req) => {
              const canOpenChat =
                (req.status === 'in_progress' || req.status === 'accepted') &&
                typeof onOpenChat === 'function';

              return (
                <article
                  key={req.id}
                  className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/90 shadow-sm hover:shadow-md transition"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold bg-slate-100 text-slate-700 px-3 py-1 rounded-lg">
                        {req.category}
                      </span>
                      <span className="text-xs text-slate-400">• {req.createdAt}</span>
                    </div>
                    {getStatusBadge(req.status)}
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 mb-1.5">
                    {req.title}
                  </h3>
                  <p className="text-slate-600 text-sm sm:text-base leading-relaxed mb-4">
                    {req.details}
                  </p>

                  <div className="grid grid-cols-3 gap-2 mb-4" aria-hidden="true">
                    <div className="h-2 rounded-full bg-emerald-500" />
                    <div
                      className={`h-2 rounded-full ${
                        req.status === 'in_progress' ||
                        req.status === 'accepted' ||
                        req.status === 'completed'
                          ? 'bg-emerald-500'
                          : 'bg-slate-200'
                      }`}
                    />
                    <div
                      className={`h-2 rounded-full ${
                        req.status === 'completed' ? 'bg-emerald-500' : 'bg-slate-200'
                      }`}
                    />
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    {req.volunteer ? (
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-full bg-teal-100 text-teal-800 font-extrabold flex items-center justify-center text-base">
                          {req.volunteer.name.charAt(0)}
                        </div>
                        <div>
                          <div className="text-sm font-bold text-slate-800 flex items-center gap-2">
                            <span>المتطوع: {req.volunteer.name}</span>
                            <span className="inline-flex items-center gap-0.5 text-xs bg-amber-50 text-amber-700 px-2 py-0.5 rounded-md border border-amber-200">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                              {req.volunteer.rating}
                            </span>
                          </div>
                          <a
                            href={`tel:${req.volunteer.phone}`}
                            className="inline-flex items-center gap-1.5 text-sm text-teal-700 font-semibold hover:underline mt-0.5"
                          >
                            <PhoneCall className="w-3.5 h-3.5" />
                            <span dir="ltr">{req.volunteer.phone}</span>
                          </a>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-amber-800 font-medium">
                        جاري البحث عن أقرب متطوع متاح في منطقتك...
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      {canOpenChat && (
                        <button
                          type="button"
                          onClick={() => onOpenChat(req)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>محادثة آمنة</span>
                        </button>
                      )}

                      {req.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => simulateNextStage(req.id)}
                          className="text-xs px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition"
                        >
                          {req.status === 'pending'
                            ? 'محاكاة: قبول متطوع'
                            : 'محاكاة: إنهاء الطلب'}
                        </button>
                      )}

                      {req.status === 'completed' && req.userRating === null && (
                        <button
                          type="button"
                          onClick={() => openRatingModal(req)}
                          className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm shadow-sm flex items-center gap-2 transition"
                        >
                          <Star className="w-4 h-4 fill-white" />
                          <span>تقييم المتطوع</span>
                        </button>
                      )}

                      {req.status === 'completed' && req.userRating !== null && (
                        <div className="bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl text-right">
                          <div className="flex items-center gap-1">
                            <span className="text-xs font-bold text-slate-600 ml-1">تقييمك:</span>
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`w-4 h-4 ${
                                  star <= req.userRating
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-300'
                                }`}
                              />
                            ))}
                          </div>
                          {req.userReview && (
                            <p className="text-xs text-slate-500 mt-1">"{req.userReview}"</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <MessageSquarePlus className="w-6 h-6 text-indigo-600" />
                <h2 id="modal-title" className="text-xl font-extrabold text-slate-900">
                  طلب مساعدة جديد
                </h2>
              </div>
              <button
                type="button"
                aria-label="إغلاق النافذة"
                onClick={() => {
                  if (isListening && recognitionRef.current) recognitionRef.current.stop();
                  setIsModalOpen(false);
                }}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateRequest} className="mt-5 space-y-5">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">
                  نوع المساعدة المطلوبة
                </label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition ${
                        category === cat
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-indigo-50/70 border border-indigo-100 rounded-2xl p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-indigo-950 flex items-center gap-1.5">
                      <Volume2 className="w-4 h-4 text-indigo-600" />
                      <span>الإملاء الصوتي المباشر</span>
                    </div>
                    <p className="text-xs text-indigo-800/80 mt-0.5">
                      اضغط على زر الميكروفون وتحدث وسيتم تحويل صوتك لنص تلقائياً
                    </p>
                  </div>

                  {speechSupported ? (
                    <button
                      type="button"
                      onClick={toggleListening}
                      className={`shrink-0 px-4 py-3 rounded-2xl font-bold text-sm flex items-center gap-2 transition shadow-sm ${
                        isListening
                          ? 'bg-red-600 hover:bg-red-700 text-white animate-pulse'
                          : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      }`}
                    >
                      {isListening ? (
                        <>
                          <MicOff className="w-5 h-5" />
                          <span>إيقاف التسجيل</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-5 h-5" />
                          <span>تحدث الآن</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="text-xs text-amber-800 bg-amber-100 px-3 py-1.5 rounded-lg font-medium">
                      المتصفح لا يدعم الإملاء الصوتي
                    </span>
                  )}
                </div>

                {isListening && (
                  <div className="mt-3 p-3 bg-white rounded-xl border border-indigo-200 text-sm text-indigo-900 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping shrink-0" />
                    <span>
                      {interimTranscript || 'جاري الاستماع... تفضل بالتحدث بوضوح'}
                    </span>
                  </div>
                )}

                {speechError && (
                  <div className="mt-2.5 flex items-center gap-1.5 text-xs text-red-600 font-medium">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{speechError}</span>
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="request-details" className="text-sm font-bold text-slate-700">
                    تفاصيل الطلب (كتابة أو تعديل النص المسجل)
                  </label>
                  {requestText && (
                    <button
                      type="button"
                      onClick={() => setRequestText('')}
                      className="text-xs text-slate-500 hover:text-red-600"
                    >
                      مسح النص
                    </button>
                  )}
                </div>
                <textarea
                  id="request-details"
                  rows={4}
                  value={requestText}
                  onChange={(e) => {
                    setRequestText(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="اكتب هنا ما تحتاج إليه بالتفصيل، أو استخدم زر التحدث أعلاه..."
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-base focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600 leading-relaxed"
                />
                {formError && (
                  <p className="text-red-600 text-xs font-semibold mt-1.5">{formError}</p>
                )}
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-3.5 px-5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-base rounded-2xl shadow-md shadow-indigo-200 flex items-center justify-center gap-2 transition"
                >
                  <Send className="w-5 h-5" />
                  <span>إرسال طلب المساعدة</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isListening && recognitionRef.current) recognitionRef.current.stop();
                    setIsModalOpen(false);
                  }}
                  className="py-3.5 px-5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-base rounded-2xl transition"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {ratingModalReq && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rating-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-100 text-center">
            <div className="w-14 h-14 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-3">
              <Sparkles className="w-7 h-7" />
            </div>
            <h2 id="rating-modal-title" className="text-xl font-extrabold text-slate-900">
              تقييم تجربة المساعدة
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              كيف كانت تجربتك مع المتطوع{' '}
              <span className="font-bold text-slate-800">
                {ratingModalReq.volunteer?.name}
              </span>
              ؟
            </p>

            <form onSubmit={handleSaveRating} className="mt-5 space-y-5">
              <div className="flex items-center justify-center gap-2" role="radiogroup" aria-label="التقييم بالنجوم">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={`${star} نجوم`}
                    onClick={() => setSelectedStars(star)}
                    className="p-1.5 rounded-xl hover:scale-110 transition focus:outline-none focus:ring-2 focus:ring-amber-400"
                  >
                    <Star
                      className={`w-9 h-9 ${
                        star <= selectedStars
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>

              <div className="text-right">
                <label htmlFor="review-text" className="block text-sm font-bold text-slate-700 mb-1.5">
                  رسالة شكر أو ملاحظة (اختياري)
                </label>
                <textarea
                  id="review-text"
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="اكتب رأيك في سرعة الاستجابة وحسن التعامل..."
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:bg-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="submit"
                  className="flex-1 py-3 bg-amber-500 hover:bg-amber-600 text-white font-extrabold rounded-2xl shadow-sm transition"
                >
                  إرسال التقييم
                </button>
                <button
                  type="button"
                  onClick={() => setRatingModalReq(null)}
                  className="py-3 px-5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl transition"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
