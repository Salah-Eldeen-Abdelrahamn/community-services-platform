import React, { useState, useEffect } from 'react';
import {
  Shield,
  Users,
  ClipboardList,
  AlertTriangle,
  CheckCircle2,
  LogOut,
  RefreshCw
} from 'lucide-react';
import { adminAPI } from '../services/api';

const FALLBACK_STATS = {
  totalUsers: 48,
  volunteersCount: 29,
  needyCount: 19,
  activeRequests: 11,
  completedRequests: 34,
  openReports: 2
};

const FALLBACK_REPORTS = [
  {
    id: 'REP-1',
    requestId: 'REQ-104',
    reportedBy: 'سارة عبد الرحمن',
    against: 'أحمد محمود',
    reason: 'تأخر غير مبرر أو عدم الالتزام بالموعد',
    details: 'تأخر عن الموعد المحدد لمدة 30 دقيقة.',
    status: 'pending'
  }
];

export default function AdminDashboard({ user, onLogout }) {
  const [stats, setStats] = useState(FALLBACK_STATS);
  const [reports, setReports] = useState(FALLBACK_REPORTS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadAdminData = async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, reportsRes] = await Promise.all([
        adminAPI.getStats(),
        adminAPI.getReports()
      ]);
      if (statsRes?.stats || statsRes) setStats(statsRes.stats || statsRes);
      if (Array.isArray(reportsRes?.reports || reportsRes)) {
        setReports(reportsRes.reports || reportsRes);
      }
    } catch (err) {
      // يبقي البيانات الافتراضية شغالة أثناء التطوير إذا لم يكن الباك إند متصلاً بعد
      setError('تعذر الاتصال بالخادم المباشر، يتم عرض بيانات تجريبية.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleMarkReviewed = async (reportId) => {
    setReports((prev) =>
      prev.map((r) => (r.id === reportId ? { ...r, status: 'reviewed' } : r))
    );
    try {
      await adminAPI.updateReportStatus(reportId, 'reviewed');
    } catch {
      // يمكن إظهار تنبيه خطأ هنا عند الربط الفعلي
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-14">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Shield className="w-6 h-6 text-indigo-700" />
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">لوحة تحكم الأدمن</h1>
              <p className="text-xs text-slate-500">
                مرحباً {user?.fullName || 'مشرف النظام'} — متابعة الإحصائيات ومراجعة البلاغات
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadAdminData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-red-50 hover:bg-red-100 text-red-700"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>خروج</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {error && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
            {error}
          </div>
        )}

        {/* بطاقات الإحصائيات */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500">إجمالي المستخدمين</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.totalUsers}</p>
              <p className="text-xs text-slate-500 mt-1">
                متطوعون: {stats.volunteersCount} • ذوو احتياج: {stats.needyCount}
              </p>
            </div>
            <Users className="w-8 h-8 text-indigo-600" />
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500">الطلبات</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1">
                {stats.activeRequests + stats.completedRequests}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                قيد التنفيذ: {stats.activeRequests} • مكتملة: {stats.completedRequests}
              </p>
            </div>
            <ClipboardList className="w-8 h-8 text-teal-600" />
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500">البلاغات المفتوحة</p>
              <p className="text-2xl font-extrabold text-red-700 mt-1">{stats.openReports}</p>
              <p className="text-xs text-slate-500 mt-1">تحتاج إلى مراجعة الأمان</p>
            </div>
            <AlertTriangle className="w-8 h-8 text-red-600" />
          </div>
        </section>

        {/* جدول مراجعة البلاغات */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-extrabold text-slate-900">مراجعة البلاغات</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs">
                <tr>
                  <th className="py-3 px-4">رقم الطلب</th>
                  <th className="py-3 px-4">المُبلّغ</th>
                  <th className="py-3 px-4">الطرف الآخر</th>
                  <th className="py-3 px-4">السبب</th>
                  <th className="py-3 px-4">الحالة</th>
                  <th className="py-3 px-4">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((rep) => (
                  <tr key={rep.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-bold text-slate-800">{rep.requestId}</td>
                    <td className="py-3.5 px-4">{rep.reportedBy}</td>
                    <td className="py-3.5 px-4">{rep.against}</td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{rep.reason}</div>
                      {rep.details && <div className="text-xs text-slate-500">{rep.details}</div>}
                    </td>
                    <td className="py-3.5 px-4">
                      {rep.status === 'reviewed' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          تمت المراجعة
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                          قيد المراجعة
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {rep.status !== 'reviewed' && (
                        <button
                          type="button"
                          onClick={() => handleMarkReviewed(rep.id)}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                        >
                          تحديد كتمت المراجعة
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
