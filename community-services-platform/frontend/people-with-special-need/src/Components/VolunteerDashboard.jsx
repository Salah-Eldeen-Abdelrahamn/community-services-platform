import React, { useState, useEffect, useRef, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPin,
  Filter,
  HeartHandshake,
  CheckCircle2,
  Clock,
  Navigation,
  RotateCcw,
  Sparkles,
  User,
  MessageCircle,
  LogOut
} from 'lucide-react';

const REGION_COORDS = {
  'القاهرة': [30.0444, 31.2357],
  'الجيزة': [30.0131, 31.2089],
  'الإسكندرية': [31.2001, 29.9187],
  'الإسماعيلية': [30.5965, 32.2715],
  'الدقهلية': [31.0409, 31.3785],
  'الشرقية': [30.5877, 31.5020]
};

const INITIAL_VOLUNTEER_REQUESTS = [
  {
    id: 'VOL-201',
    needyName: 'أ. سمير حسن',
    title: 'توصيل وصفة طبية من الصيدلية',
    details: 'أحتاج لشراء دواء يومي من صيدلية قريبة وتوصيله إلى المنزل.',
    category: 'مرافقة طبية',
    region: 'القاهرة',
    coords: [30.0566, 31.2296],
    distanceKm: 1.8,
    postedAt: 'منذ 10 دقائق',
    status: 'available' // 'available' | 'accepted' | 'in_progress'
  },
  {
    id: 'VOL-202',
    needyName: 'أ. هدى منصور',
    title: 'مساعدة في قراءة فواتير ومستندات',
    details: 'أرغب في شخص يقرأ لي تفاصيل فاتورة الكهرباء وبعض الأوراق الرسمية بوضوح.',
    category: 'قراءة ومرافقة',
    region: 'الجيزة',
    coords: [30.0276, 31.2101],
    distanceKm: 3.2,
    postedAt: 'منذ 25 دقيقة',
    status: 'available'
  },
  {
    id: 'VOL-203',
    needyName: 'أ. محمود فتحي',
    title: 'شراء مستلزمات غذائية أساسية',
    details: 'قائمة بسيطة من السوبرماركت (خبز، ألبان، فواكه) وتوصيلها.',
    category: 'تسوق وقضاء حوائج',
    region: 'الإسماعيلية',
    coords: [30.6042, 32.2723],
    distanceKm: 2.4,
    postedAt: 'منذ 40 دقيقة',
    status: 'available'
  },
  {
    id: 'VOL-204',
    needyName: 'أ. نادية كمال',
    title: 'ضبط إعدادات الهاتف وتطبيقات التواصل',
    details: 'مساعدة بسيطة في تكبير الخط وضبط مكالمات الفيديو مع العائلة.',
    category: 'دعم تقني ومنزلي',
    region: 'الإسكندرية',
    coords: [31.2156, 29.9553],
    distanceKm: 4.5,
    postedAt: 'منذ ساعة',
    status: 'available'
  },
  {
    id: 'VOL-205',
    needyName: 'أ. طارق سعيد',
    title: 'مرافقة لموعد تحاليل صباحي',
    details: 'مرافقة من المنزل إلى معمل التحاليل والعودة.',
    category: 'مرافقة طبية',
    region: 'القاهرة',
    coords: [30.0620, 31.2460],
    distanceKm: 2.9,
    postedAt: 'منذ ساعتين',
    status: 'available'
  }
];

const CATEGORIES = [
  'الكل',
  'تسوق وقضاء حوائج',
  'مرافقة طبية',
  'قراءة ومرافقة',
  'دعم تقني ومنزلي'
];

const REGIONS = [
  'الكل',
  'القاهرة',
  'الجيزة',
  'الإسكندرية',
  'الإسماعيلية'
];

export default function VolunteerDashboard({ user, onLogout, onOpenChat }) {
  const [requests, setRequests] = useState(INITIAL_VOLUNTEER_REQUESTS);
  const [selectedRegion, setSelectedRegion] = useState('الكل');
  const [selectedCategory, setSelectedCategory] = useState('الكل');
  const [activeTab, setActiveTab] = useState('available'); // 'available' | 'accepted'
  const [focusedRequestId, setFocusedRequestId] = useState(null);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      const matchesTab =
        activeTab === 'available'
          ? req.status === 'available'
          : req.status === 'accepted' || req.status === 'in_progress';
      const matchesRegion = selectedRegion === 'الكل' || req.region === selectedRegion;
      const matchesCategory = selectedCategory === 'الكل' || req.category === selectedCategory;
      return matchesTab && matchesRegion && matchesCategory;
    });
  }, [requests, activeTab, selectedRegion, selectedCategory]);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [30.0444, 31.2357],
      zoom: 11,
      zoomControl: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    markersLayerRef.current = markersLayer;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !markersLayer) return;

    markersLayer.clearLayers();

    const bounds = [];

    filteredRequests.forEach((req) => {
      if (!Array.isArray(req.coords) || req.coords.length !== 2) return;

      const isFocused = req.id === focusedRequestId;
      const isAccepted = req.status === 'accepted' || req.status === 'in_progress';

      const marker = L.circleMarker(req.coords, {
        radius: isFocused ? 11 : 8,
        fillColor: isAccepted ? '#0d9488' : '#4f46e5',
        color: '#ffffff',
        weight: 2.5,
        opacity: 1,
        fillOpacity: 0.9
      });

      marker.bindPopup(`
        <div style="direction: rtl; text-align: right; min-width: 170px; font-family: sans-serif;">
          <div style="font-weight: 700; font-size: 13px; margin-bottom: 4px;">${req.title}</div>
          <div style="font-size: 11px; color: #475569;">${req.region} • ${req.category}</div>
          <div style="font-size: 11px; color: #0f766e; margin-top: 3px;">يبعد ~ ${req.distanceKm} كم</div>
        </div>
      `);

      marker.on('click', () => {
        setFocusedRequestId(req.id);
      });

      marker.addTo(markersLayer);
      bounds.push(req.coords);
    });

    if (bounds.length > 0) {
      if (selectedRegion !== 'الكل' && REGION_COORDS[selectedRegion]) {
        map.setView(REGION_COORDS[selectedRegion], 12, { animate: true });
      } else if (bounds.length === 1) {
        map.setView(bounds[0], 13, { animate: true });
      } else {
        map.fitBounds(bounds, { padding: [35, 35], maxZoom: 13 });
      }
    } else if (selectedRegion !== 'الكل' && REGION_COORDS[selectedRegion]) {
      map.setView(REGION_COORDS[selectedRegion], 12, { animate: true });
    }
  }, [filteredRequests, selectedRegion, focusedRequestId]);

  const handleFocusOnMap = (req) => {
    setFocusedRequestId(req.id);
    if (mapInstanceRef.current && Array.isArray(req.coords)) {
      mapInstanceRef.current.setView(req.coords, 14, { animate: true });
    }
  };

  const handleAcceptRequest = (requestId) => {
    setRequests((prev) =>
      prev.map((req) =>
        req.id === requestId
          ? {
              ...req,
              status: 'accepted',
              acceptedBy: user?.fullName || 'متطوع'
            }
          : req
      )
    );
  };

  const resetFilters = () => {
    setSelectedRegion('الكل');
    setSelectedCategory('الكل');
    setFocusedRequestId(null);
  };

  const availableCount = requests.filter((r) => r.status === 'available').length;
  const acceptedCount = requests.filter(
    (r) => r.status === 'accepted' || r.status === 'in_progress'
  ).length;

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-14">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <HeartHandshake className="w-6 h-6 text-teal-600" />
              <span>لوحة تحكم المتطوعين</span>
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              استعرض الطلبات القريبة منك، صفِّ حسب المنطقة والتصنيف، وبادر بالمساعدة
            </p>
          </div>

          <div className="flex items-center gap-3">
            {user?.fullName && (
              <div className="hidden sm:flex items-center gap-2 bg-teal-50 text-teal-800 px-3.5 py-1.5 rounded-xl text-sm font-bold border border-teal-200">
                <User className="w-4 h-4" />
                <span>{user.fullName}</span>
              </div>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>تسجيل الخروج</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        <section className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
              <Filter className="w-4 h-4 text-teal-600" />
              <span>تصفية الطلبات</span>
            </div>

            {(selectedRegion !== 'الكل' || selectedCategory !== 'الكل') && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-teal-700 bg-slate-100 hover:bg-teal-50 px-3 py-1.5 rounded-lg transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة ضبط الفلاتر</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="region-filter" className="block text-xs font-bold text-slate-600 mb-1.5">
                المنطقة / المحافظة
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-teal-600 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="region-filter"
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                  className="w-full pr-10 pl-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                >
                  {REGIONS.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg === 'الكل' ? 'كل المناطق' : reg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="category-filter" className="block text-xs font-bold text-slate-600 mb-1.5">
                تصنيف المساعدة
              </label>
              <div className="relative">
                <Sparkles className="w-4 h-4 text-indigo-600 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="category-filter"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full pr-10 pl-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat === 'الكل' ? 'كل التصنيفات' : cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    active
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cat === 'الكل' ? 'جميع التصنيفات' : cat}
                </button>
              );
            })}
          </div>
        </section>

        <div className="flex items-center gap-2 bg-slate-200/70 p-1.5 rounded-2xl w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('available')}
            className={`px-4 py-2 rounded-xl text-sm font-extrabold transition ${
              activeTab === 'available'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            الطلبات المتاحة ({availableCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('accepted')}
            className={`px-4 py-2 rounded-xl text-sm font-extrabold transition ${
              activeTab === 'accepted'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            الطلبات التي أساعد بها ({acceptedCount})
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 space-y-4" aria-label="قائمة الطلبات">
            {filteredRequests.length === 0 ? (
              <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center space-y-3">
                <p className="text-slate-700 font-bold text-base">
                  لا توجد طلبات مطابقة للفلاتر المحددة حالياً.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition"
                >
                  عرض جميع الطلبات
                </button>
              </div>
            ) : (
              filteredRequests.map((req) => {
                const isFocused = req.id === focusedRequestId;
                const isAccepted = req.status === 'accepted' || req.status === 'in_progress';
                const canOpenChat = isAccepted && typeof onOpenChat === 'function';

                return (
                  <article
                    key={req.id}
                    className={`bg-white rounded-2xl p-5 border transition shadow-xs ${
                      isFocused
                        ? 'border-teal-500 ring-2 ring-teal-500/20'
                        : 'border-slate-200/90 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 px-2.5 py-1 rounded-lg">
                          {req.category}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200 px-2.5 py-1 rounded-lg">
                          <MapPin className="w-3.5 h-3.5" />
                          {req.region}
                        </span>
                        <span className="text-xs text-slate-500 font-medium">
                          • يبعد ~ {req.distanceKm} كم
                        </span>
                      </div>

                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Clock className="w-3.5 h-3.5" />
                        {req.postedAt}
                      </span>
                    </div>

                    <h2 className="text-lg font-extrabold text-slate-900 mb-1">
                      {req.title}
                    </h2>
                    <p className="text-xs font-semibold text-slate-500 mb-2">
                      مقدم الطلب: {req.needyName}
                    </p>
                    <p className="text-sm text-slate-600 leading-relaxed mb-4">
                      {req.details}
                    </p>

                    <div className="pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => handleFocusOnMap(req)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-teal-700 bg-slate-100 hover:bg-teal-50 px-3 py-2 rounded-xl transition"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>تحديد على الخريطة</span>
                      </button>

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

                        {req.status === 'available' ? (
                          <button
                            type="button"
                            onClick={() => handleAcceptRequest(req.id)}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 active:scale-[0.99] text-white font-extrabold text-sm shadow-sm transition"
                          >
                            <HeartHandshake className="w-4 h-4" />
                            <span>أقدر أساعد</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-100 text-emerald-900 font-bold text-xs border border-emerald-300">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>تم قبول الطلب (جاري المساعدة)</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </section>

          <aside className="lg:col-span-5 bg-white rounded-2xl p-4 border border-slate-200/90 shadow-sm lg:sticky lg:top-24">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  خريطة الطلبات القريبة
                </h2>
                <p className="text-xs text-slate-500">
                  اضغط على أي نقطة لعرض تفاصيل الطلب المختصر
                </p>
              </div>
              <span className="text-xs font-bold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg">
                {filteredRequests.length} نقاط
              </span>
            </div>

            <div
              ref={mapContainerRef}
              className="w-full h-80 sm:h-96 rounded-xl overflow-hidden border border-slate-200 z-0"
            />

            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-indigo-600 inline-block" />
                  طلب متاح
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-teal-600 inline-block" />
                  طلب مقبول
                </span>
              </div>
              <span>Leaflet + OpenStreetMap</span>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
