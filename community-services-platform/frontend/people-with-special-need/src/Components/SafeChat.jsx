import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  ShieldAlert,
  ShieldCheck,
  ArrowRight,
  Lock,
  RefreshCw,
  CheckCircle2,
  X,
  AlertTriangle,
  User
} from 'lucide-react';

const REPORT_REASONS = [
  'تأخر غير مبرر أو عدم الالتزام بالموعد',
  'سلوك أو أسلوب تواصل غير لائق',
  'طلب معلومات شخصية أو مالية حساسة',
  'مشكلة تقنية أو تعذر إتمام المساعدة',
  'سبب آخر'
];

export default function SafeChat({ request, currentUser, onBack }) {
  // التحقق من أن الطلب في حالة مقبولة/جاري التنفيذ فقط
  const isChatAllowed =
    request &&
    (request.status === 'in_progress' || request.status === 'accepted');

  const chatStorageKey = request ? `safe_chat_messages_${request.id}` : null;

  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [lastSynced, setLastSynced] = useState(new Date());
  const [isSyncing, setIsSyncing] = useState(false);

  // حالات نافذة الإبلاغ عن مشكلة
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitted, setReportSubmitted] = useState(false);

  const messagesEndRef = useRef(null);

  const senderRole = currentUser?.role || 'ذو احتياج';
  const senderName = currentUser?.fullName || 'مستخدم';
  const peerName =
    senderRole === 'متطوع'
      ? request?.needyName || 'صاحب الطلب'
      : request?.volunteer?.name || 'المتطوع';

  // دالة تحميل الرسائل من التخزين المشترك
  const loadMessages = (showSpinner = false) => {
    if (!chatStorageKey) return;
    if (showSpinner) setIsSyncing(true);

    try {
      const raw = localStorage.getItem(chatStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        setMessages((prev) =>
          JSON.stringify(prev) !== JSON.stringify(parsed) ? parsed : prev
        );
      } else {
        // رسالة ترحيبية تلقائية من النظام عند بدء المحادثة لأول مرة
        const welcomeMsg = [
          {
            id: 'sys-1',
            senderRole: 'system',
            senderName: 'نظام التواصل الآمن',
            text: 'تم فتح قناة التواصل الآمن بعد قبول الطلب. يرجى الالتزام بالآداب العامة وعدم مشاركة كلمات المرور أو البيانات البنكية.',
            timestamp: new Date().toLocaleTimeString('ar-EG', {
              hour: '2-digit',
              minute: '2-digit'
            })
          }
        ];
        localStorage.setItem(chatStorageKey, JSON.stringify(welcomeMsg));
        setMessages(welcomeMsg);
      }
      setLastSynced(new Date());
    } catch (err) {
      console.error('Failed to sync messages:', err);
    } finally {
      if (showSpinner) {
        setTimeout(() => setIsSyncing(false), 300);
      }
    }
  };

  // التحديث التلقائي كل 3 ثوانٍ (Polling)
  useEffect(() => {
    if (!isChatAllowed) return;

    loadMessages(false);

    const intervalId = setInterval(() => {
      loadMessages(false);
    }, 3000);

    return () => clearInterval(intervalId);
  }, [isChatAllowed, chatStorageKey]);

  // التمرير التلقائي لآخر رسالة
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // إرسال رسالة جديدة
  const handleSendMessage = (e) => {
    e.preventDefault();
    const trimmed = newMessage.trim();
    if (!trimmed || !chatStorageKey) return;

    const msgObj = {
      id: `msg-${Date.now()}`,
      senderRole,
      senderName,
      text: trimmed,
      timestamp: new Date().toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit'
      })
    };

    const currentRaw = localStorage.getItem(chatStorageKey);
    const existing = currentRaw ? JSON.parse(currentRaw) : [];
    const updated = [...existing, msgObj];

    localStorage.setItem(chatStorageKey, JSON.stringify(updated));
    setMessages(updated);
    setNewMessage('');
    setLastSynced(new Date());
  };

  // إرسال بلاغ عن مشكلة
  const handleSubmitReport = (e) => {
    e.preventDefault();
    const reportRecord = {
      id: `REP-${Date.now()}`,
      requestId: request?.id,
      reportedBy: senderName,
      reporterRole: senderRole,
      against: peerName,
      reason: selectedReason,
      details: reportDetails.trim(),
      createdAt: new Date().toISOString()
    };

    const existingReports = JSON.parse(
      localStorage.getItem('safety_reports_db') || '[]'
    );
    localStorage.setItem(
      'safety_reports_db',
      JSON.stringify([reportRecord, ...existingReports])
    );

    setReportSubmitted(true);
    setReportDetails('');
  };

  // شاشة الحماية إذا لم يكن الطلب مقبولاً
  if (!isChatAllowed) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans"
      >
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 shadow-lg text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">
            المحادثة غير متاحة حالياً
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            لحماية خصوصية المستخدمين، تُفتح صفحة الشات والتواصل الآمن فقط بعد
            قبول الطلب وأثناء تنفيذه.
          </p>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة إلى لوحة التحكم</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-slate-100 flex flex-col font-sans"
    >
      {/* الشريط العلوي للشات */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20 shadow-xs">
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="رجوع"
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              >
                <ArrowRight className="w-5 h-5" />
              </button>
            )}

            <div className="w-10 h-10 rounded-full bg-teal-100 text-teal-800 font-extrabold flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-base font-extrabold text-slate-900">
                  {peerName}
                </h1>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                  <ShieldCheck className="w-3 h-3" />
                  تواصل آمن
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate max-w-[200px] sm:max-w-xs">
                الطلب: {request.title}
              </p>
            </div>
          </div>

          {/* زر الإبلاغ عن مشكلة + مؤشر التحديث التلقائي */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadMessages(true)}
              title="تحديث الرسائل الآن"
              className="hidden sm:inline-flex items-center gap-1 text-[11px] text-slate-500 bg-slate-50 hover:bg-slate-100 border border-slate-200 px-2.5 py-1.5 rounded-xl transition"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-teal-600' : ''}`}
              />
              <span>
                تحديث تلقائي ({lastSynced.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' })})
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setReportSubmitted(false);
                setIsReportOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold text-xs transition"
            >
              <ShieldAlert className="w-4 h-4 text-red-600" />
              <span>إبلاغ عن مشكلة</span>
            </button>
          </div>
        </div>
      </header>

      {/* منطقة الرسائل */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-5 overflow-y-auto space-y-3">
        {messages.map((msg) => {
          // رسالة نظام
          if (msg.senderRole === 'system') {
            return (
              <div key={msg.id} className="flex justify-center my-2">
                <div className="bg-amber-50/90 border border-amber-200/80 text-amber-900 text-xs px-4 py-2.5 rounded-2xl max-w-md text-center leading-relaxed">
                  {msg.text}
                </div>
              </div>
            );
          }

          const isMine = msg.senderRole === senderRole;

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
            >
              <div
                className={`max-w-[80%] sm:max-w-[70%] px-4 py-3 rounded-2xl shadow-xs text-sm leading-relaxed ${
                  isMine
                    ? 'bg-teal-600 text-white rounded-br-xs'
                    : 'bg-white text-slate-800 border border-slate-200 rounded-bl-xs'
                }`}
              >
                <div
                  className={`text-[11px] font-bold mb-1 ${
                    isMine ? 'text-teal-100' : 'text-slate-500'
                  }`}
                >
                  {isMine ? 'أنت' : msg.senderName}
                </div>
                <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                <div
                  className={`text-[10px] mt-1.5 text-left ${
                    isMine ? 'text-teal-100/80' : 'text-slate-400'
                  }`}
                >
                  {msg.timestamp}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </main>

      {/* شريط إرسال الرسالة */}
      <footer className="bg-white border-t border-slate-200 sticky bottom-0">
        <form
          onSubmit={handleSendMessage}
          className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-2.5"
        >
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="اكتب رسالتك هنا للتنسيق حول الطلب..."
            className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
          />
          <button
            type="submit"
            disabled={!newMessage.trim()}
            className="px-5 py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 text-white font-bold text-sm flex items-center gap-2 transition shrink-0"
          >
            <span>إرسال</span>
            <Send className="w-4 h-4 rotate-180" />
          </button>
        </form>
      </footer>

      {/* ================= نافذة الإبلاغ عن أي مشكلة ================= */}
      {isReportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-red-700">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                <h2 id="report-modal-title" className="text-lg font-extrabold">
                  الإبلاغ عن مشكلة
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsReportOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {reportSubmitted ? (
              <div className="py-6 text-center space-y-3">
                <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  تم استلام بلاغك بنجاح
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  سيقوم فريق الأمان والدعم بمراجعة المحادثة والطلب فوراً لاتخاذ
                  الإجراء المناسب.
                </p>
                <button
                  type="button"
                  onClick={() => setIsReportOpen(false)}
                  className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-sm mt-2 transition"
                >
                  إغلاق
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitReport} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    سبب الإبلاغ
                  </label>
                  <div className="space-y-2">
                    {REPORT_REASONS.map((reason) => (
                      <label
                        key={reason}
                        className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                          selectedReason === reason
                            ? 'border-red-500 bg-red-50/60 text-red-900'
                            : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="reportReason"
                          value={reason}
                          checked={selectedReason === reason}
                          onChange={() => setSelectedReason(reason)}
                          className="accent-red-600"
                        />
                        <span>{reason}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="report-notes"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    تفاصيل إضافية (اختياري)
                  </label>
                  <textarea
                    id="report-notes"
                    rows={3}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="اشرح باختصار ما حدث لمساعدتنا في حل المشكلة..."
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:border-red-500"
                  />
                </div>

                <div className="flex gap-2.5 pt-1">
                  <button
                    type="submit"
                    className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm rounded-xl transition"
                  >
                    إرسال البلاغ
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsReportOpen(false)}
                    className="py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm rounded-xl transition"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
