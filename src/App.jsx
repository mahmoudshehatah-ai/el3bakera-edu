import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  BookOpen,
  ShoppingCart,
  Search,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  X,
  Plus,
  Minus,
  Trash2,
  Edit3,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Package,
  Tag,
  Lock,
  Upload,
  Download,
  Phone,
  MessageCircle,
  Sparkles,
  FileText,
  AlertCircle,
  Eye,
  EyeOff,
  ArrowRight,
  Layers,
  Image as ImageIcon,
  Sliders,
  Truck,
  Database,
  Star,
  UserCheck,
  Bell,
  Calendar,
  ArrowUp,
  ArrowDown,
  Pin,
  Send,
  CreditCard,
  RotateCcw
} from 'lucide-react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signOut
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  getDocs
} from 'firebase/firestore';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerSrc;

// ============================================================================
// تهيئة Firebase الآمنة المربوطة بمشروع el3bakera-edu
// ============================================================================
const ADMIN_EMAILS = ['mahmoudelzaaty7@gmail.com', 'mahmoudshehatahmohamed@gmail.com'];
const isAuthorizedAdminEmail = (email) =>
  Boolean(email && ADMIN_EMAILS.includes(String(email).toLowerCase()));

const PRIMARY_APP_ID = 'el3bakera-edu';

const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "AIzaSyD_du5VY8nJGDJ169Fof9EAlI9x2W2d-14",
  authDomain: "el3bakera-edu.firebaseapp.com",
  projectId: "el3bakera-edu",
  storageBucket: "el3bakera-edu.firebasestorage.app",
  messagingSenderId: "74663879858",
  appId: "1:74663879858:web:4327c0ea1b825dd6c615ab"
};

function resolveFirebaseConfig() {
  try {
    const saved = localStorage.getItem('el3bakera_custom_firebase_config');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object' && parsed.apiKey && parsed.projectId) {
        return parsed;
      }
    }
  } catch {}
  return DEFAULT_FIREBASE_CONFIG;
}

const activeFirebaseConfig = resolveFirebaseConfig();
let app = null;
let auth = null;
let db = null;

if (activeFirebaseConfig && activeFirebaseConfig.apiKey) {
  try {
    app = getApps().length ? getApp() : initializeApp(activeFirebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  } catch (err) {
    console.warn('Firebase init skipped:', err);
  }
}

// ============================================================================
// غلاف حماية لمنع الشاشة البيضاء
// ============================================================================
class PlatformErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || String(error || '') };
  }
  componentDidCatch(error) {
    console.error('Platform runtime error:', error);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div dir="rtl" className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-md w-full text-center space-y-4 shadow-xl">
            <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />
            <h2 className="text-xl font-black text-slate-900">حدث تعارض مؤقت في البيانات المخزنة</h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              اضغط على الزر بالأسفل لإعادة تشغيل المنصة بسلاسة دون فقدان نسختك الاحتياطية.
            </p>
            <button
              onClick={() => {
                try {
                  localStorage.clear();
                  indexedDB.deleteDatabase('el3bakera_persistent_db');
                } catch {}
                window.location.reload();
              }}
              className="w-full py-3.5 rounded-xl bg-blue-600 text-white font-black text-sm hover:bg-blue-700 cursor-pointer"
            >
              إعادة تشغيل المنصة الآن
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// عارض PDF مدمج داخل الصفحة للهاتف والكمبيوتر عبر PDF.js
// ============================================================================
function InlinePdfCanvasViewer({ pdfUrl, fullscreen }) {
  const canvasRef = useRef(null);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let cancelled = false;
    if (!pdfUrl) {
      setErrorMsg('لا يوجد ملف PDF متاح');
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setPageNum(1);

    const loadingTask = pdfjsLib.getDocument(pdfUrl);
    loadingTask.promise
      .then((doc) => {
        if (cancelled) return;
        setPdfDoc(doc);
        setNumPages(doc.numPages || 1);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setErrorMsg('تعذر تحميل ملف PDF داخل العارض');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pdfUrl]);

  useEffect(() => {
    let cancelled = false;
    if (!pdfDoc || !canvasRef.current) return;

    pdfDoc.getPage(pageNum).then((page) => {
      if (cancelled || !canvasRef.current) return;
      const containerWidth =
        canvasRef.current.parentElement?.clientWidth || window.innerWidth - 48;
      const baseViewport = page.getViewport({ scale: 1 });
      const fitScale = Math.max(0.6, Math.min(2.2, (containerWidth / baseViewport.width) * scale));
      const viewport = page.getViewport({ scale: fitScale });
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      canvas.height = viewport.height;
      canvas.width = viewport.width;

      page.render({
        canvasContext: ctx,
        viewport
      });
    });

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNum, scale]);

  if (loading) {
    return (
      <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs font-bold text-slate-700">
        جاري تحميل صفحات عينة PDF داخل النافذة...
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-center text-xs font-bold text-rose-800">
        {errorMsg}
      </div>
    );
  }

  return (
    <div className="space-y-2.5 bg-slate-900/95 p-3 rounded-2xl border border-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-2 text-white text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={pageNum <= 1}
            onClick={() => setPageNum((p) => Math.max(1, p - 1))}
            className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-40 font-black cursor-pointer"
          >
            السابق
          </button>
          <span className="font-black px-2">
            صفحة {pageNum} من {numPages}
          </span>
          <button
            type="button"
            disabled={pageNum >= numPages}
            onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
            className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-40 font-black cursor-pointer"
          >
            التالي
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.7, Number((s - 0.15).toFixed(2))))}
            className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 font-black cursor-pointer"
          >
            -
          </button>
          <span className="px-1.5 font-bold">{Math.round(scale * 100)}%</span>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(2.0, Number((s + 0.15).toFixed(2))))}
            className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 font-black cursor-pointer"
          >
            +
          </button>
        </div>
      </div>

      <div
        className={`overflow-auto rounded-xl bg-slate-950 flex justify-center p-2 ${
          fullscreen ? 'max-h-[72vh]' : 'max-h-[420px]'
        }`}
      >
        <canvas ref={canvasRef} className="rounded shadow-lg bg-white max-w-full" />
      </div>
    </div>
  );
}

// ============================================================================
// البيانات والإعدادات الافتراضية لمنصة العباقرة
// ============================================================================
const DEFAULT_LOGO_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <rect width="120" height="120" rx="28" fill="#0f172a"/>
    <circle cx="60" cy="60" r="44" fill="none" stroke="#facc15" stroke-width="3" stroke-dasharray="6 4"/>
    <path d="M60 28 L92 44 L60 60 L28 44 Z" fill="#facc15"/>
    <path d="M40 52 V72 C40 80 80 80 80 72 V52 L60 62 Z" fill="#38bdf8"/>
    <text x="60" y="99" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#ffffff" text-anchor="middle">العباقرة</text>
  </svg>`
)}`;

const DEFAULT_BULK_TIERS = [
  {
    id: 'tier_2',
    minItems: 2,
    title: 'عرض مذكرتين فأكثر',
    description: 'خصم تلقائي عند طلب مذكرتين أو أكثر في السلة',
    conditionsText: 'يسري تلقائياً عند وجود مذكرتين أو أكثر في السلة',
    discountType: 'percent',
    discountValue: 15,
    maxDiscount: 150,
    couponAndBulkMode: 'highest_only',
    enabled: true
  },
  {
    id: 'tier_3',
    minItems: 3,
    title: 'عرض 3 مذكرات فأكثر',
    description: 'توفير أكبر عند اختيار 3 مذكرات أو أكثر',
    conditionsText: 'يسري تلقائياً عند وجود 3 مذكرات أو أكثر في السلة',
    discountType: 'percent',
    discountValue: 20,
    maxDiscount: 220,
    couponAndBulkMode: 'highest_only',
    enabled: true
  },
  {
    id: 'tier_4',
    minItems: 4,
    title: 'عرض 4 مذكرات فأكثر',
    description: 'خصم مضاعف للطلبات الكبيرة (4 مذكرات أو أكثر)',
    conditionsText: 'يسري تلقائياً عند وجود 4 مذكرات أو أكثر في السلة',
    discountType: 'fixed',
    discountValue: 120,
    maxDiscount: 0,
    couponAndBulkMode: 'highest_only',
    enabled: false
  }
];

const DEFAULT_CHECKOUT_FIELDS = [
  {
    id: 'fld_teacher',
    key: 'teacherName',
    label: 'اسم المعلم بالكامل',
    placeholder: 'اسم المعلم بالكامل',
    type: 'text',
    required: true,
    visible: true
  },
  {
    id: 'fld_phone1',
    key: 'phone1',
    label: 'رقم الهاتف الأساسي (واتساب)',
    placeholder: 'رقم الهاتف الأساسي (واتساب)',
    type: 'text',
    required: true,
    visible: true
  },
  {
    id: 'fld_series',
    key: 'seriesName',
    label: 'اسم السلسلة',
    placeholder: 'اسم السلسلة (اختياري)',
    type: 'text',
    required: false,
    visible: true
  },
  {
    id: 'fld_phone2',
    key: 'phone2',
    label: 'رقم هاتف إضافي',
    placeholder: 'رقم هاتف إضافي (اختياري)',
    type: 'text',
    required: false,
    visible: true
  },
  {
    id: 'fld_logo',
    key: 'textLogo',
    label: 'الشعار النصي المطلوب طباعته',
    placeholder: 'الشعار النصي المطلوب طباعته على المذكرة',
    type: 'text',
    required: false,
    visible: true
  },
  {
    id: 'fld_notes',
    key: 'notes',
    label: 'ملاحظات إضافية للتصميم',
    placeholder: 'ملاحظات إضافية للتصميم...',
    type: 'textarea',
    required: false,
    visible: true
  }
];

const DEFAULT_PAYMENT_METHODS = [
  {
    id: 'pm_vf',
    label: 'فودافون كاش',
    value: '01068481536',
    visible: true
  },
  {
    id: 'pm_instapay',
    label: 'إنستا باي (InstaPay)',
    value: '',
    visible: false
  },
  {
    id: 'pm_wepay',
    label: 'وي باي (WE Pay)',
    value: '',
    visible: false
  }
];

const DEFAULT_WHATSAPP_TEMPLATE = `السلام عليكم، أرغب في طلب المذكرات التالية مخصصة باسمي من *{platformName}*:

*رقم الطلب:* {orderId}
{fieldsSummary}

*━━━━━━━━━━━━━━━━━━━━*
*📚 المذكرات المطلوبة:*
{items}
*━━━━━━━━━━━━━━━━━━━━*

*الإجمالي قبل الخصم:* {subtotal} ج.م
{discountLine}*الصافي المطلوب:* {total} ج.م
{paymentSummary}
{nextCouponLine}`;

const DEFAULT_SETTINGS = {
  platformName: 'العباقرة للمذكرات التعليمية',
  platformTagline: 'مذكرات دراسية احترافية مخصصة باسمك وشعارك وهويتك',
  logoImage: '',
  heroImage: '',
  heroBgImage: '',
  heroOverlayOpacity: 75,
  heroBadge: '✨ جاهزة للطباعة الفورية باسمك وشعارك',
  heroTitle: 'مذكرتك التعليمية الجاهزة... باسمك وشعارك وهويتك الاحترافية',
  heroSubtitle:
    'نوفر للمعلمين مذكرات دراسية منسقة ومحدثة وفق أحدث المناهج بصيغة PDF عالية الدقة، مع إضافة اسم المعلم، رقم الهاتف، والشعار الخاص به على الغلاف وجميع الصفحات.',
  statsVisible: true,
  statsItems: [
    { id: 'st_1', value: '+50', label: 'مذكرة وبنك أسئلة', color: 'amber' },
    { id: 'st_2', value: '+500', label: 'معلم يثق بنا', color: 'emerald' },
    { id: 'st_3', value: '100%', label: 'تخصيص باسمك وشعارك', color: 'sky' }
  ],
  discountBadgeEnabled: true,
  showDiscountPercent: true,
  showDiscountAmount: true,
  discountBadgePosition: 'top-left',
  discountBadgeBg: '#10b981',
  discountBadgeText: '#ffffff',
  generalNoticeEnabled: true,
  generalNoticeTitle: 'تنبيه هام للمعلمين قبل تأكيد الطلب:',
  generalNoticeText:
    '• يتم تسليم المذكرة بصيغة PDF عالية الدقة جاهزة للطباعة ببيانات المعلم الخاصة دون أي بيانات تخصنا.\n• تُوضع العلامة المائية باسم المعلم أو اسم السلسلة الخاص به على كافة الصفحات، وغير متاح إرسال المذكرات بدونها.',
  generalNoticePosition: 'bottom',
  generalNoticeBg: '#f8fafc',
  generalNoticeTextColor: '#334155',
  generalNoticeBorder: '#cbd5e1',
  tipNoticeEnabled: true,
  tipShowOnCard: true,
  tipNoticePosition: 'below-desc',
  tipNoticeBg: '#fffbeb',
  tipNoticeTextColor: '#78350f',
  tipNoticeBorder: '#fde68a',
  promoEnabled: true,
  promoText: 'عرض خاص للمعلمين: خصم 15% على جميع المذكرات بمناسبة إطلاق المنصة',
  promoCouponCode: 'M20',
  promoBgColor: '#0654d0',
  promoTextColor: '#fde047',
  whatsappNumber: '201068481536',
  supportWhatsappNumber: '201068481536',
  supportLabel: 'التواصل مع الإدارة / خدمة العملاء',
  vodafoneCashNumber: '01068481536',
  paymentMethods: DEFAULT_PAYMENT_METHODS,
  paymentNoteEnabled: true,
  paymentNoteText:
    'يرجى إرسال صورة إيصال التحويل أو الشعار الخاص بك على الواتساب مباشرة بعد تأكيد الطلب.',
  whatsappMessageTemplate: DEFAULT_WHATSAPP_TEMPLATE,
  deliveredRevenueRecorded: 0,
  deliveredRevenueOffset: 0,
  deliveredCountRecorded: 0,
  nextOrderCouponEnabled: true,
  nextOrderCouponMinItems: 1,
  nextOrderCouponDiscountType: 'percent',
  nextOrderCouponValue: 10,
  nextOrderCouponMaxDiscount: 150,
  nextOrderCouponLabel: 'كوبون خصم لطلبك القادم (صالح لمرة واحدة):',
  adminPin: '7906',
  bulkDiscountEnabled: true,
  bulkDiscountMinItems: 2,
  bulkDiscountPercent: 15,
  bulkDiscountMaxAmount: 150,
  bulkIncludeBundles: false,
  couponAndBulkMode: 'highest_only',
  bulkTiers: DEFAULT_BULK_TIERS,
  homeLatestCount: 6,
  pinnedProductIds: [],
  homeFeaturedProductIds: [],
  whatsNewEnabled: true,
  whatsNewTitle: 'ما الجديد على منصة العباقرة',
  whatsNewSubtitle: 'أحدث الإضافات والتحديثات والمذكرات التي انضمت للمنصة مؤخراً',
  whatsNewItems: [
    {
      id: 'wn_1',
      badge: 'إضافة حديثة',
      title: 'تحديث بنوك المراجعة وبوكليتات الامتحانات',
      desc: 'مراجعة شاملة مطابقة لأحدث المواصفات مع إمكانية التخصيص الكامل باسمك وشعارك.',
      dateText: 'محدّث الآن'
    },
    {
      id: 'wn_2',
      badge: 'عروض للمعلمين',
      title: 'عروض تعدد المذكرات التلقائية داخل السلة',
      desc: 'احصل على خصم تلقائي عند طلب أكثر من مذكرة مع إمكانية إضافة شعارك النصي أو إرساله عبر واتساب.',
      dateText: 'ساري حالياً'
    }
  ],
  stages: [
    { id: 'stg_prim', name: 'المرحلة الابتدائية' },
    { id: 'stg_prep', name: 'المرحلة الإعدادية' },
    { id: 'stg_sec', name: 'المرحلة الثانوية' }
  ],
  grades: [
    { id: 'grd_p4', stageId: 'stg_prim', name: 'الصف الرابع الابتدائي' },
    { id: 'grd_p5', stageId: 'stg_prim', name: 'الصف الخامس الابتدائي' },
    { id: 'grd_p6', stageId: 'stg_prim', name: 'الصف السادس الابتدائي' },
    { id: 'grd_1795789580001', stageId: 'stg_prep', name: 'الصف الأول الإعدادي' },
    { id: 'grd_1795789580002', stageId: 'stg_prep', name: 'الصف الثاني الإعدادي' },
    { id: 'grd_1795789580003', stageId: 'stg_prep', name: 'الصف الثالث الإعدادي' },
    { id: 'grd_sec1', stageId: 'stg_sec', name: 'الصف الأول الثانوي' },
    { id: 'grd_sec2', stageId: 'stg_sec', name: 'الصف الثاني الثانوي' },
    { id: 'grd_1795789612785', stageId: 'stg_sec', name: 'الصف الثالث الثانوي' }
  ],
  categories: [
    {
      id: 'cat_term1',
      name: 'مذكرات الفصل الدراسي الأول',
      subtitle: 'شرح وتدريبات وبنوك مراجعة شاملة',
      coverImage: ''
    },
    {
      id: 'cat_term2',
      name: 'مذكرات الفصل الدراسي الثاني',
      subtitle: 'منسقة ومحدثة وفق أحدث مواصفات الوزارة',
      coverImage: ''
    },
    {
      id: 'cat_courses',
      name: 'كورسات التأسيس والمراجعات النهائية',
      subtitle: 'بناء مهارات الطلاب من الصفر حتى الإتقان',
      coverImage: ''
    }
  ],
  socialLinks: [
    { id: 'soc_fb', label: 'صفحة الفيسبوك', url: 'https://www.facebook.com/share/17bS2p2v12/' },
    { id: 'soc_wa', label: 'جروب الواتساب', url: 'https://chat.whatsapp.com/I8vT9t7k8t60H5H7s5X2yG' },
    { id: 'soc_tg', label: 'قناة التيليجرام', url: 'https://t.me/el3bakera_edu' }
  ],
  trustVisible: true,
  trustHeading: 'لماذا يثق بنا المعلمون؟',
  trustSubheading: 'جودة تعليمية وتخصيص احترافي 100%',
  trustFeatures: [
    {
      id: 'tr_1',
      title: 'محتوى متكامل ومطابق لأحدث المواصفات',
      desc: 'مذكرات منسقة باحترافية وتشمل أسئلة الكتاب المدرسي والتقييمات.'
    },
    {
      id: 'tr_2',
      title: 'تخصيص كامل باسمك ورقم هاتفك وشعارك',
      desc: 'نضع بياناتك الخاصة على الغلاف وجميع الصفحات كعلامة مائية احترافية.'
    },
    {
      id: 'tr_3',
      title: 'جاهزة للطباعة الفورية بصيغة PDF',
      desc: 'ملفات عالية الدقة ومُراجعة لغوياً وفنياً لتوفير وقتك ومجهودك.'
    }
  ],
  upcomingVisible: true,
  upcomingHeading: 'مذكرات وبنوك أسئلة قيد التجهيز والإصدار قريباً',
  upcomingSubheading: 'نعمل حالياً على إعداد وتنسيق هذه الإصدارات لتكون متاحة للحجز والتخصيص قريباً',
  upcomingNotebooks: [
    {
      id: 'up_1',
      title: 'مذكرة المراجعة النهائية للصف الأول الثانوي',
      stage: 'المرحلة الثانوية',
      status: 'قيد المراجعة النهائية والتنسيق',
      expectedDate: 'قريباً جداً',
      showDate: true
    },
    {
      id: 'up_2',
      title: 'بنك الأسئلة الشامل للصف السادس الابتدائي',
      stage: 'المرحلة الابتدائية',
      status: 'جاري التجهيز والإخراج الفني',
      expectedDate: 'خلال أيام',
      showDate: true
    }
  ],
  testimonialsTitle: 'آراء وتقييمات المعلمين في مذكراتنا',
  testimonials: [
    {
      id: 'rev_1',
      teacherName: 'أ/ محمود عبد الرحمن',
      role: 'معلم أول لغة عربية',
      text: 'مذكرات منسقة باحترافية عالية جداً وتغني الطالب عن أي مصدر خارجي، والتخصيص بالاسم والشعار ممتاز.',
      image: ''
    },
    {
      id: 'rev_2',
      teacherName: 'أ/ سارة السيد',
      role: 'معلمة لغة عربية للمرحلة الإعدادية',
      text: 'سرعة في التسليم وجودة طباعة مبهرة، وبنوك المراجعة شاملة لكل أسئلة التقييمات والكتاب المدرسي.',
      image: ''
    }
  ],
  checkoutFields: DEFAULT_CHECKOUT_FIELDS,
  checkoutFormConfig: {
    cartTitle: 'سلة الطلبات والتخصيص',
    teacherSectionTitle: 'بيانات المعلم التي ستُطبع على المذكرة:',
    showTeacherNameField: true,
    showPrimaryPhoneField: true,
    showSeriesField: true,
    showSecondPhoneField: true,
    showTextLogoField: true,
    showNotesField: true,
    couponSectionEnabled: true,
    whatsappAlertText:
      'تنبيه: إذا كان لديك شعار مصوّر (لوجو)، يرجى إرساله على الواتساب مباشرة بعد تأكيد الطلب، ويمكنك كتابة شعارك النصي أو اسم السلسلة هنا.'
  }
};

const DEFAULT_PRODUCTS = [
  {
    id: 'nb_1795789801',
    title: 'بنك مراجعة الصف الثالث الإعدادي',
    subject: 'اللغة العربية',
    stageId: 'stg_prep',
    gradeId: 'grd_1795789580003',
    categoryId: 'cat_term1',
    pagesCount: 109,
    price: 199,
    oldPrice: 250,
    badgeText: 'الخيار الأفضل للمراجعة وتهيئة الطالب قبل الامتحان',
    tipText: 'ملاحظة: للمراجعة المُثلى اطلبها مع بوكليت الاختبارات',
    description:
      'بنك المراجعة يشمل: تدريبات مكثفة تحاكي أسئلة الامتحان بعدد صفحات 109 صفحة، ويضم أسئلة الكتاب المدرسي وكتاب التقييمات منسقة بشكل احترافي، المذكرة مجابة بالكامل.',
    driveSampleUrl: 'https://drive.google.com/drive/folders/1-sample-prep3',
    samplePdfUrl: '',
    coverImage: '',
    coverUrl: '',
    sampleImages: [],
    hidden: false
  },
  {
    id: 'nb_1795789802',
    title: 'بنك مراجعة الصف الثاني الإعدادي',
    subject: 'اللغة العربية',
    stageId: 'stg_prep',
    gradeId: 'grd_1795789580002',
    categoryId: 'cat_term1',
    pagesCount: 106,
    price: 149,
    oldPrice: 200,
    badgeText: 'الخيار الأفضل للمراجعة وتهيئة الطالب قبل الامتحان',
    tipText: 'ملاحظة: للمراجعة المُثلى اطلبها مع بوكليت الاختبارات',
    description:
      'بنك المراجعة يشمل: تدريبات مكثفة تحاكي أسئلة الامتحان بعدد صفحات 106 صفحة، ويضم أسئلة الكتاب المدرسي وكتاب التقييمات منسقة بشكل احترافي، المذكرة مجابة بالكامل.',
    driveSampleUrl: 'https://drive.google.com/drive/folders/1-sample-prep2',
    samplePdfUrl: '',
    coverImage: '',
    coverUrl: '',
    sampleImages: [],
    hidden: false
  },
  {
    id: 'nb_1795789803',
    title: 'بوكليت الاختبارات الشاملة للصف الثاني الإعدادي',
    subject: 'اللغة العربية',
    stageId: 'stg_prep',
    gradeId: 'grd_1795789580002',
    categoryId: 'cat_term1',
    pagesCount: 48,
    price: 99,
    oldPrice: 150,
    badgeText: 'الخيار الأمثل لتدريب الطالب على الامتحان',
    tipText: 'ملاحظة: يضم أحدث النماذج الاسترشادية مجابة بالكامل',
    description:
      'البوكليت يشمل: 16 امتحانًا شاملًا بعدد صفحات 48 صفحة، تضم النماذج الاسترشادية منسقة بشكل احترافي، المذكرة مجابة بالكامل.',
    driveSampleUrl: 'https://drive.google.com/drive/folders/1-sample-prep2-booklet',
    samplePdfUrl: '',
    coverImage: '',
    coverUrl: '',
    sampleImages: [],
    hidden: false
  },
  {
    id: 'nb_1795789804',
    title: 'بنك مراجعة الصف الأول الإعدادي',
    subject: 'اللغة العربية',
    stageId: 'stg_prep',
    gradeId: 'grd_1795789580001',
    categoryId: 'cat_term1',
    pagesCount: 98,
    price: 149,
    oldPrice: 200,
    badgeText: 'الخيار الأفضل للمراجعة وتهيئة الطالب قبل الامتحان',
    tipText: 'ملاحظة: شاملة أسئلة التقييمات الأسبوعية والكتاب المدرسي',
    description:
      'بنك المراجعة يشمل: تدريبات مكثفة تحاكي أسئلة الامتحان بعدد صفحات 98 صفحة، ويضم أسئلة الكتاب المدرسي وكتاب التقييمات منسقة بشكل احترافي.',
    driveSampleUrl: 'https://drive.google.com/drive/folders/1-sample-prep1',
    samplePdfUrl: '',
    coverImage: '',
    coverUrl: '',
    sampleImages: [],
    hidden: false
  },
  {
    id: 'nb_1795789805',
    title: 'بوكليت الامتحانات النهائية للصف الثالث الإعدادي',
    subject: 'اللغة العربية',
    stageId: 'stg_prep',
    gradeId: 'grd_1795789580003',
    categoryId: 'cat_term1',
    pagesCount: 52,
    price: 99,
    oldPrice: 150,
    badgeText: 'الخيار الأمثل لتدريب الطالب على الامتحان',
    tipText: 'ملاحظة: تدريبات مكثفة على نظام البوكليت الجديد',
    description:
      'بوكليت الامتحانات النهائية للصف الثالث الإعدادي: يضم 18 امتحانًا شاملًا وفق أحدث مواصفات الورقة الامتحانية مجابة بالكامل.',
    driveSampleUrl: 'https://drive.google.com/drive/folders/1-sample-prep3-booklet',
    samplePdfUrl: '',
    coverImage: '',
    coverUrl: '',
    sampleImages: [],
    hidden: false
  },
  {
    id: 'nb_1795789806',
    title: 'منهج الترم الثاني للصف الثالث الثانوي',
    subject: 'اللغة العربية',
    stageId: 'stg_sec',
    gradeId: 'grd_1795789612785',
    categoryId: 'cat_term2',
    pagesCount: 140,
    price: 249,
    oldPrice: 300,
    badgeText: 'الاختيار الأمثل للمعلم لشرح وتدريبات الصف الثالث الثانوي',
    tipText: 'ملاحظة: متاحة بالنسخة المحلولة ونسخة الطالب',
    description:
      'مذكرة الشرح والتدريبات المتكاملة للصف الثالث الثانوي: تشمل شرحًا مبسطًا وتدريبات متدرجة على كافة فروع المادة وفق أحدث مواصفات الثانوية العامة.',
    driveSampleUrl: 'https://drive.google.com/drive/folders/1-sample-sec3',
    samplePdfUrl: '',
    coverImage: '',
    coverUrl: '',
    sampleImages: [],
    hidden: false
  }
];

const DEFAULT_BUNDLES = [
  {
    id: 'bnd_prep_master',
    title: 'باقة مراجعات التقفيل الشاملة للمرحلة الإعدادية',
    subtitle:
      'تشمل بنوك المراجعة وبوكليتات الامتحانات النهائية للصفوف الأول والثاني والثالث الإعدادي مخصصة بالكامل باسمك وشعارك.',
    price: 649,
    originalPrice: 895,
    badge: 'وفر 246 ج.م',
    productIds: ['nb_1795789801', 'nb_1795789802', 'nb_1795789803', 'nb_1795789804', 'nb_1795789805'],
    coverImage: ''
  }
];

const DEFAULT_COUPONS = [
  { id: 'cp_m20', code: 'M20', discountPercent: 15, maxDiscount: 200, usageCount: 0, active: true },
  { id: 'cp_next15', code: 'NEXT15', discountPercent: 15, maxDiscount: 200, usageCount: 0, active: true },
  { id: 'cp_vip7906', code: 'VIP7906', discountPercent: 20, maxDiscount: 250, usageCount: 0, active: true }
];

// ============================================================================
// دوال المساعدة والتنقية والأيقونات والتخزين الذكي
// ============================================================================
function safeText(val, fallback = '') {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string' || typeof val === 'number') return String(val);
  if (typeof val === 'object') {
    return val.name || val.title || val.label || fallback;
  }
  return fallback;
}

function extractOrderDetails(ord) {
  const extra = ord?.extraFields && typeof ord.extraFields === 'object' ? ord.extraFields : {};
  const extraEntries = Object.entries(extra);

  const findExtraByHint = (hints) => {
    for (const [k, v] of extraEntries) {
      const lowerK = String(k || '').toLowerCase();
      if (hints.some((h) => lowerK.includes(h)) && String(v || '').trim()) {
        return String(v).trim();
      }
    }
    return '';
  };

  const teacherName =
    String(ord?.teacherName || '').trim() ||
    findExtraByHint(['teacher', 'name', 'اسم']) ||
    'غير محدد';

  const seriesName =
    String(ord?.seriesName || '').trim() ||
    findExtraByHint(['series', 'سلسلة']) ||
    'غير محدد';

  const phone1 =
    String(ord?.phone1 || '').trim() ||
    findExtraByHint(['phone1', 'primary', 'هاتف', 'تليفون', 'واتساب']) ||
    'غير محدد';

  const phonesList = [];
  if (String(ord?.phone1 || '').trim()) phonesList.push(String(ord.phone1).trim());
  if (String(ord?.phone2 || '').trim()) phonesList.push(String(ord.phone2).trim());
  for (const [k, v] of extraEntries) {
    const valStr = String(v || '').trim();
    if (!valStr) continue;
    const lowerK = String(k || '').toLowerCase();
    if (
      (lowerK.includes('phone') || lowerK.includes('tel') || lowerK.includes('هاتف')) &&
      !phonesList.includes(valStr)
    ) {
      phonesList.push(valStr);
    }
  }
  if (phonesList.length === 0 && phone1 !== 'غير محدد') {
    phonesList.push(phone1);
  }

  const logoImage =
    String(ord?.logoDataUrl || ord?.logoImage || ord?.logoUrl || '').trim() ||
    findExtraByHint(['logo', 'شعار']) ||
    '';

  const textLogo =
    String(ord?.textLogo || '').trim() ||
    (!logoImage.startsWith('data:image') && !logoImage.startsWith('http') && !logoImage.startsWith('/')
      ? logoImage
      : '') ||
    'غير محدد';

  const logoImgSrc =
    logoImage.startsWith('data:image') || logoImage.startsWith('http') || logoImage.startsWith('/')
      ? logoImage
      : '';

  const notes =
    String(ord?.notes || '').trim() ||
    findExtraByHint(['note', 'comment', 'ملاحظ']) ||
    '';

  return {
    teacherName,
    seriesName,
    phone1,
    phonesList,
    textLogo,
    logoImgSrc,
    notes
  };
}

function renderSocialIcon(labelOrUrl = '') {
  const txt = String(labelOrUrl || '').toLowerCase();
  if (txt.includes('whatsapp') || txt.includes('wa.me') || txt.includes('واتساب')) {
    return <MessageCircle className="w-4 h-4 text-emerald-500 shrink-0" />;
  }
  if (txt.includes('facebook') || txt.includes('fb.com') || txt.includes('فيسبوك')) {
    return (
      <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-black text-xs inline-flex items-center justify-center shrink-0 leading-none">
        f
      </span>
    );
  }
  if (txt.includes('telegram') || txt.includes('t.me') || txt.includes('تيليجرام')) {
    return <Send className="w-4 h-4 text-sky-500 shrink-0" />;
  }
  return <ExternalLink className="w-4 h-4 text-amber-500 shrink-0" />;
}

function formatOrderDateSafe(rawDate) {
  if (!rawDate) return 'تاريخ غير محدد';
  try {
    const parsed =
      typeof rawDate === 'object' && typeof rawDate.toDate === 'function'
        ? rawDate.toDate()
        : new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) return 'تاريخ غير محدد';
    return parsed.toLocaleString('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return 'تاريخ غير محدد';
  }
}

function isLogoRecordOrder(ord) {
  if (!ord) return true;
  const idStr = String(ord.id || '').toLowerCase();
  const typeStr = String(ord.recordType || ord.type || '').toLowerCase();
  if (idStr.includes('_logo_') || typeStr.includes('logo')) return true;
  const hasItems = Array.isArray(ord.items) && ord.items.length > 0;
  const hasTeacherOrPhone = Boolean(
    String(ord.teacherName || '').trim() || String(ord.phone1 || '').trim()
  );
  if (!hasItems && !hasTeacherOrPhone && (ord.logoDataUrl || ord.logoUrl || ord.isLogoOnly)) {
    return true;
  }
  return false;
}

function normalizeItems(rawList, fallbackList, prefix) {
  if (!Array.isArray(rawList) || rawList.length === 0) return fallbackList;
  return rawList.map((item, idx) => {
    if (typeof item === 'string') {
      return { id: `${prefix}_${idx}`, name: item };
    }
    const resolvedName = safeText(item.name || item.title || item.label, `عنصر ${idx + 1}`);
    return {
      ...item,
      id: item.id || `${prefix}_${idx}`,
      name: resolvedName
    };
  });
}

function compressImageFile(file, maxWidth = 650, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function isDirectOrLocalAssetUrl(url) {
  const trimmed = String(url || '').trim();
  return (
    trimmed.startsWith('http') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('images/') ||
    trimmed.startsWith('samples/')
  );
}

function resolveDirectImageUrl(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  if (trimmed.startsWith('images/') || trimmed.startsWith('samples/')) {
    return `/${trimmed}`;
  }
  const driveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveMatch && driveMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
  }
  const openIdMatch = trimmed.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
  if (openIdMatch && openIdMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${openIdMatch[1]}`;
  }
  return trimmed;
}

async function saveMediaAssetToCloud(dbInstance, appId, assetId, dataUrl) {
  if (!dbInstance) return;
  const mediaCol = collection(dbInstance, 'artifacts', appId, 'public', 'data', 'config');
  const docId = `media_${assetId}`;
  const cleanVal = String(dataUrl || '').trim();
  if (!cleanVal || isDirectOrLocalAssetUrl(cleanVal)) {
    try {
      await deleteDoc(doc(mediaCol, docId));
    } catch {}
    return;
  }
  if (cleanVal.length > 750000) {
    throw new Error('حجم الصورة كبير جداً، يُفضّل استخدام رابط صورة مباشر URL أو ضغطها');
  }
  await setDoc(doc(mediaCol, docId), {
    assetId,
    dataUrl: cleanVal,
    updatedAt: Date.now()
  });
}

const IDB_NAME = 'el3bakera_persistent_db';
const IDB_STORE = 'kv_store';

function idbSet(key, val) {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        const tx = req.result.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(val, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      };
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function idbGet(key) {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        const tx = req.result.transaction(IDB_STORE, 'readonly');
        const getReq = tx.objectStore(IDB_STORE).get(key);
        getReq.onsuccess = () => resolve(getReq.result ?? null);
        getReq.onerror = () => resolve(null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function safeLocalSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function stripHeavyProductMedia(list) {
  if (!Array.isArray(list)) return [];
  return list.map(({ sampleImages, ...rest }) => ({
    ...rest,
    sampleImages: Array.isArray(sampleImages)
      ? sampleImages.filter((s) => typeof s === 'string' && isDirectOrLocalAssetUrl(s))
      : [],
    coverImage:
      typeof rest.coverImage === 'string' &&
      (isDirectOrLocalAssetUrl(rest.coverImage) || rest.coverImage.length < 150000)
        ? rest.coverImage
        : ''
  }));
}
function MuzakkiratiPlatformContent() {
  const [user, setUser] = useState(null);

  const [activeTab, setActiveTab] = useState(() => {
    try {
      return localStorage.getItem('el3bakera_active_tab') || 'home';
    } catch {
      return 'home';
    }
  });
  const [tabHistory, setTabHistory] = useState(() => {
    try {
      const initial = localStorage.getItem('el3bakera_active_tab') || 'home';
      return initial === 'home' ? ['home'] : ['home', initial];
    } catch {
      return ['home'];
    }
  });
  const [selectedCategory, setSelectedCategory] = useState('all');

  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('el3bakera_settings_v5');
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  useEffect(() => {
    const name = safeText(settings.platformName, 'العباقرة للمذكرات التعليمية').trim();
    document.title = `${name} — مذكرات دراسية احترافية باسمك وشعارك`;
  }, [settings.platformName]);

  const [products, setProducts] = useState(() => {
    try {
      const saved = localStorage.getItem('el3bakera_products_v5');
      return saved ? JSON.parse(saved) : DEFAULT_PRODUCTS;
    } catch {
      return DEFAULT_PRODUCTS;
    }
  });

  const [bundles, setBundles] = useState(() => {
    try {
      const saved = localStorage.getItem('el3bakera_bundles_v5');
      return saved ? JSON.parse(saved) : DEFAULT_BUNDLES;
    } catch {
      return DEFAULT_BUNDLES;
    }
  });

  const [coupons, setCoupons] = useState(() => {
    try {
      const saved = localStorage.getItem('el3bakera_coupons_v5');
      return saved ? JSON.parse(saved) : DEFAULT_COUPONS;
    } catch {
      return DEFAULT_COUPONS;
    }
  });

  const [orders, setOrders] = useState([]);
  const [seenOrderIds, setSeenOrderIds] = useState(() => {
    try {
      const raw = localStorage.getItem('el3bakera_seen_orders');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStage, setSelectedStage] = useState('all');
  const [selectedGrade, setSelectedGrade] = useState('all');

  const [previewProduct, setPreviewProduct] = useState(null);
  const [activeSampleIndex, setActiveSampleIndex] = useState(0);
  const [isSampleFullscreen, setIsSampleFullscreen] = useState(false);
  const [previewMode, setPreviewMode] = useState('auto');
  const touchStartXRef = useRef(null);

  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const isSubmittingOrderRef = useRef(false);
  const [lastSubmittedOrder, setLastSubmittedOrder] = useState(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [customerForm, setCustomerForm] = useState({
    teacherName: '',
    phone1: '',
    seriesName: '',
    phone2: '',
    textLogo: '',
    notes: ''
  });
  const [dynamicFieldValues, setDynamicFieldValues] = useState({});

  const [trackPhone, setTrackPhone] = useState('');
  const [trackOrderId, setTrackOrderId] = useState('');
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);

  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(() => {
    try {
      if (localStorage.getItem('el3bakera_explicit_logout') === 'true') return false;
      return localStorage.getItem('el3bakera_admin_auth') === 'true';
    } catch {
      return false;
    }
  });
  const [adminPinInput, setAdminPinInput] = useState('');
  const [showAdminPin, setShowAdminPin] = useState(false);
  const [adminSubTab, setAdminSubTab] = useState('products');
  const logoTapCountRef = useRef(0);
  const logoTapTimerRef = useRef(null);
  const isSavingRef = useRef(false);

  const activeCheckoutFields = useMemo(() => {
    if (Array.isArray(settings.checkoutFields) && settings.checkoutFields.length > 0) {
      return settings.checkoutFields.filter((f) => f && f.visible !== false);
    }
    return DEFAULT_CHECKOUT_FIELDS;
  }, [settings.checkoutFields]);

  const effectivePaymentMethods = useMemo(() => {
    const rawList =
      Array.isArray(settings.paymentMethods) && settings.paymentMethods.length > 0
        ? settings.paymentMethods
        : DEFAULT_PAYMENT_METHODS;
    return rawList.map((pm, idx) => {
      if (idx === 0 && !String(pm.value || '').trim() && settings.vodafoneCashNumber) {
        return { ...pm, value: String(settings.vodafoneCashNumber).trim() };
      }
      return pm;
    });
  }, [settings.paymentMethods, settings.vodafoneCashNumber]);

  const visiblePaymentMethods = useMemo(
    () =>
      effectivePaymentMethods.filter(
        (pm) => pm && pm.visible !== false && String(pm.value || '').trim()
      ),
    [effectivePaymentMethods]
  );

  const paymentNoteTextValue = safeText(
    settings.paymentNoteText,
    'يرجى إرسال صورة إيصال التحويل أو الشعار الخاص بك على الواتساب مباشرة بعد تأكيد الطلب.'
  ).trim();
  const showPaymentNote = settings.paymentNoteEnabled !== false && Boolean(paymentNoteTextValue);

  const cleanOrders = useMemo(() => {
    const filtered = (Array.isArray(orders) ? orders : []).filter((o) => !isLogoRecordOrder(o));
    filtered.sort((a, b) => {
      const ta = new Date(a.createdAt || 0).getTime() || 0;
      const tb = new Date(b.createdAt || 0).getTime() || 0;
      return tb - ta;
    });
    return filtered;
  }, [orders]);

  const deliveredOrders = useMemo(
    () => cleanOrders.filter((o) => String(o.status || '').includes('تم التسليم')),
    [cleanOrders]
  );

  const deliveredRevenueTotal = useMemo(() => {
    const recorded = Number(settings.deliveredRevenueRecorded || 0);
    const currentVisibleSum = deliveredOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const baseAmount = Math.max(recorded, currentVisibleSum);
    return Math.max(0, baseAmount - Number(settings.deliveredRevenueOffset || 0));
  }, [deliveredOrders, settings.deliveredRevenueRecorded, settings.deliveredRevenueOffset]);

  const deliveredOrdersDisplayCount = useMemo(() => {
    const recordedCount = Number(settings.deliveredCountRecorded || 0);
    return Math.max(recordedCount, deliveredOrders.length);
  }, [deliveredOrders.length, settings.deliveredCountRecorded]);

  const isOrderNew = (ord) => {
    if (!ord || !ord.id) return false;
    if (seenOrderIds.includes(ord.id)) return false;
    const st = String(ord.status || '');
    return st.includes('جديد') || st.includes('قيد المراجعة');
  };

  const newOrdersCount = useMemo(() => {
    if (!isAdminAuthenticated) return 0;
    return cleanOrders.filter((o) => isOrderNew(o)).length;
  }, [cleanOrders, seenOrderIds, isAdminAuthenticated]);

  const markOrderAsReviewed = (orderId) => {
    if (!orderId) return;
    setSeenOrderIds((prev) => {
      if (prev.includes(orderId)) return prev;
      const next = [...prev, orderId];
      try {
        localStorage.setItem('el3bakera_seen_orders', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const navigateToTabWithHistory = (newTab) => {
    if (newTab === activeTab) return;
    setTabHistory((prev) => [...prev, newTab]);
    setActiveTab(newTab);
    try {
      localStorage.setItem('el3bakera_active_tab', newTab);
      window.history.pushState(
        { tab: newTab },
        '',
        newTab === 'admin' ? '#admin' : `#${newTab}`
      );
    } catch {}
    window.scrollTo(0, 0);
  };

  const handleMobileAndUiBack = () => {
    if (previewProduct) {
      setPreviewProduct(null);
      setIsSampleFullscreen(false);
      setPreviewMode('auto');
      return;
    }
    if (isCartOpen) {
      setIsCartOpen(false);
      return;
    }
    if (isContactModalOpen) {
      setIsContactModalOpen(false);
      return;
    }
    if (isAdminModalOpen) {
      setIsAdminModalOpen(false);
      return;
    }

    let nextTab = 'home';
    if (tabHistory.length > 1) {
      const nextHistory = tabHistory.slice(0, -1);
      nextTab = nextHistory[nextHistory.length - 1] || 'home';
      setTabHistory(nextHistory);
    } else {
      setTabHistory(['home']);
    }

    if (nextTab === 'admin' && !isAdminAuthenticated) {
      nextTab = 'home';
    }

    setActiveTab(nextTab);
    try {
      localStorage.setItem('el3bakera_active_tab', nextTab);
      if (window.location.hash === '#admin' && nextTab !== 'admin') {
        window.history.replaceState(
          { tab: nextTab },
          '',
          window.location.pathname + window.location.search
        );
      }
    } catch {}
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    const onPopState = () => handleMobileAndUiBack();
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  });

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [idbSettings, idbProducts, idbBundles, idbCoupons] = await Promise.all([
        idbGet('settings_v5'),
        idbGet('products_v5'),
        idbGet('bundles_v5'),
        idbGet('coupons_v5')
      ]);
      if (!mounted || isSavingRef.current) return;
      if (idbSettings) setSettings((prev) => ({ ...prev, ...idbSettings }));
      if (Array.isArray(idbProducts) && idbProducts.length > 0) setProducts(idbProducts);
      if (Array.isArray(idbBundles) && idbBundles.length > 0) setBundles(idbBundles);
      if (Array.isArray(idbCoupons) && idbCoupons.length > 0) setCoupons(idbCoupons);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const [editingProductId, setEditingProductId] = useState(null);
  const [productForm, setProductForm] = useState({
    title: '',
    subject: 'اللغة العربية',
    stageId: 'stg_prep',
    gradeId: 'grd_1795789580003',
    categoryId: 'cat_term1',
    pagesCount: 80,
    price: 149,
    oldPrice: 200,
    badgeText: 'الخيار الأفضل للمراجعة وتهيئة الطالب قبل الامتحان',
    tipText: '',
    description: '',
    driveSampleUrl: 'https://drive.google.com/',
    samplePdfUrl: '',
    coverImage: '',
    coverUrl: '',
    coverImageUrlInput: '',
    sampleImages: [],
    sampleImageUrlsText: '',
    hidden: false
  });

  const [editingBundleId, setEditingBundleId] = useState(null);
  const [newBundleForm, setNewBundleForm] = useState({
    title: '',
    subtitle: '',
    price: 499,
    originalPrice: 650,
    badge: 'وفر 150 ج.م',
    driveSampleUrl: '',
    productIds: [],
    coverImage: ''
  });

  const [newCouponForm, setNewCouponForm] = useState({
    code: '',
    discountType: 'percent',
    discountPercent: 15,
    fixedAmount: 50,
    maxDiscount: 200,
    allowWithBundles: false,
    allowWithBulk: false,
    active: true
  });

  const [newTierForm, setNewTierForm] = useState({
    minItems: 2,
    title: '',
    description: '',
    conditionsText: '',
    discountType: 'percent',
    discountValue: 15,
    maxDiscount: 150,
    couponAndBulkMode: 'highest_only',
    enabled: true
  });

  const [newPaymentForm, setNewPaymentForm] = useState({
    label: '',
    value: '',
    visible: true
  });

  const [newStageName, setNewStageName] = useState('');
  const [newGradeName, setNewGradeName] = useState('');
  const [newGradeStageId, setNewGradeStageId] = useState('stg_prep');
  const [adminGradeFilterStage, setAdminGradeFilterStage] = useState('all');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategorySubtitle, setNewCategorySubtitle] = useState('');
  const [newSocialLabel, setNewSocialLabel] = useState('');
  const [newSocialUrl, setNewSocialUrl] = useState('');
  const [newUpcomingForm, setNewUpcomingForm] = useState({
    title: '',
    stage: 'المرحلة الإعدادية',
    status: 'جاري التجهيز والتنسيق',
    expectedDate: 'قريباً',
    showDate: true
  });
  const [newWhatsNewForm, setNewWhatsNewForm] = useState({
    badge: 'جديد',
    title: '',
    desc: '',
    dateText: 'الآن'
  });
  const [newTestimonialForm, setNewTestimonialForm] = useState({
    teacherName: '',
    role: '',
    text: '',
    image: ''
  });
  const [newStatForm, setNewStatForm] = useState({
    value: '+100',
    label: 'إصدار تعليمي',
    color: 'amber'
  });
  const [newTrustForm, setNewTrustForm] = useState({
    title: '',
    desc: ''
  });
  const [cloudSyncStatus, setCloudSyncStatus] = useState('checking');

  const [toast, setToast] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const copyTextToClipboard = (textToCopy, successLabel = 'تم النسخ') => {
    const clean = String(textToCopy || '').trim();
    if (!clean) return;
    navigator.clipboard?.writeText(clean).catch(() => {});
    showToast(`✓ ${successLabel}: ${clean}`);
  };

  const normalizedStages = useMemo(
    () => normalizeItems(settings.stages, DEFAULT_SETTINGS.stages, 'stg'),
    [settings.stages]
  );
  const normalizedGrades = useMemo(
    () => normalizeItems(settings.grades, DEFAULT_SETTINGS.grades, 'grd'),
    [settings.grades]
  );
  const normalizedCategories = useMemo(
    () => normalizeItems(settings.categories, DEFAULT_SETTINGS.categories, 'cat'),
    [settings.categories]
  );
  const safeSocialLinks = useMemo(
    () => (Array.isArray(settings.socialLinks) ? settings.socialLinks : DEFAULT_SETTINGS.socialLinks),
    [settings.socialLinks]
  );
  const safeTrustFeatures = useMemo(
    () =>
      Array.isArray(settings.trustFeatures)
        ? settings.trustFeatures
        : DEFAULT_SETTINGS.trustFeatures,
    [settings.trustFeatures]
  );
  const safeStatsItems = useMemo(
    () => (Array.isArray(settings.statsItems) ? settings.statsItems : DEFAULT_SETTINGS.statsItems),
    [settings.statsItems]
  );
  const safeUpcoming = useMemo(
    () => (Array.isArray(settings.upcomingNotebooks) ? settings.upcomingNotebooks : []),
    [settings.upcomingNotebooks]
  );
  const safeWhatsNew = useMemo(
    () =>
      Array.isArray(settings.whatsNewItems)
        ? settings.whatsNewItems
        : DEFAULT_SETTINGS.whatsNewItems,
    [settings.whatsNewItems]
  );
  const safeTestimonials = useMemo(
    () => (Array.isArray(settings.testimonials) ? settings.testimonials : []),
    [settings.testimonials]
  );
  const safeBulkTiers = useMemo(
    () =>
      Array.isArray(settings.bulkTiers) && settings.bulkTiers.length > 0
        ? settings.bulkTiers
        : DEFAULT_BULK_TIERS,
    [settings.bulkTiers]
  );

  const visibleProducts = useMemo(
    () => (Array.isArray(products) ? products : DEFAULT_PRODUCTS).filter((p) => p && !p.hidden),
    [products]
  );

  const homeDisplayProducts = useMemo(() => {
    const pinnedIds = Array.isArray(settings.pinnedProductIds) ? settings.pinnedProductIds : [];
    const extraIds = Array.isArray(settings.homeFeaturedProductIds)
      ? settings.homeFeaturedProductIds
      : [];
    const limit = Math.max(1, Number(settings.homeLatestCount || 6));

    const pinnedList = pinnedIds
      .map((id) => visibleProducts.find((p) => p.id === id))
      .filter(Boolean);

    const extraList = extraIds
      .filter((id) => !pinnedIds.includes(id))
      .map((id) => visibleProducts.find((p) => p.id === id))
      .filter(Boolean);

    const restList = visibleProducts.filter(
      (p) => !pinnedIds.includes(p.id) && !extraIds.includes(p.id)
    );

    const combined = [...pinnedList, ...extraList, ...restList];
    return combined.slice(0, Math.max(limit, pinnedList.length + extraList.length));
  }, [
    visibleProducts,
    settings.pinnedProductIds,
    settings.homeFeaturedProductIds,
    settings.homeLatestCount
  ]);

  useEffect(() => {
    const checkAdminHash = () => {
      if (window.location.hash === '#admin') {
        if (isAdminAuthenticated) {
          navigateToTabWithHistory('admin');
        } else {
          setIsAdminModalOpen(true);
        }
      }
    };
    checkAdminHash();
    window.addEventListener('hashchange', checkAdminHash);
    return () => window.removeEventListener('hashchange', checkAdminHash);
  }, [isAdminAuthenticated]);

  const handleAdminLogout = async () => {
    setIsAdminAuthenticated(false);
    setIsAdminModalOpen(false);
    try {
      localStorage.setItem('el3bakera_explicit_logout', 'true');
      localStorage.removeItem('el3bakera_admin_auth');
      localStorage.setItem('el3bakera_active_tab', 'home');
      if (window.location.hash === '#admin') {
        window.history.replaceState(
          { tab: 'home' },
          '',
          window.location.pathname + window.location.search
        );
      }
      if (auth) {
        await signOut(auth);
      }
    } catch {}
    setTabHistory(['home']);
    setActiveTab('home');
    showToast('تم تسجيل الخروج من لوحة الإدارة وحساب المدير بأمان');
  };

  const handleLogoSecretTap = () => {
    navigateToTabWithHistory('home');
    logoTapCountRef.current += 1;
    if (logoTapTimerRef.current) clearTimeout(logoTapTimerRef.current);
    logoTapTimerRef.current = setTimeout(() => {
      logoTapCountRef.current = 0;
    }, 2000);

    if (logoTapCountRef.current >= 5) {
      logoTapCountRef.current = 0;
      if (isAdminAuthenticated) {
        navigateToTabWithHistory('admin');
      } else {
        setIsAdminModalOpen(true);
      }
    }
  };

  useEffect(() => {
    if (!auth) {
      setCloudSyncStatus('local-only');
      return;
    }
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
      const isExplicitlyLoggedOut = localStorage.getItem('el3bakera_explicit_logout') === 'true';
      if (u && isAuthorizedAdminEmail(u.email) && !isExplicitlyLoggedOut) {
        setCloudSyncStatus('admin-connected');
        setIsAdminAuthenticated(true);
        try {
          localStorage.setItem('el3bakera_admin_auth', 'true');
        } catch {}
      } else if (u) {
        setCloudSyncStatus('connected');
      } else {
        signInAnonymously(auth)
          .then(() => setCloudSyncStatus('connected'))
          .catch(() => setCloudSyncStatus('error'));
      }
    });
    return () => unsubAuth();
  }, []);

  const handleGoogleAdminSignIn = async () => {
    if (!auth) {
      showToast('خدمة المصادقة غير مهيأة', 'error');
      return;
    }
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      if (isAuthorizedAdminEmail(result.user?.email)) {
        setIsAdminAuthenticated(true);
        try {
          localStorage.removeItem('el3bakera_explicit_logout');
          localStorage.setItem('el3bakera_admin_auth', 'true');
        } catch {}
        setIsAdminModalOpen(false);
        navigateToTabWithHistory('admin');
        setCloudSyncStatus('admin-connected');
        showToast(
          'تم ربط حساب المدير الرسمي بنجاح — جميع التعديلات ستُحفظ وتظهر للعملاء فوراً ✓'
        );
      } else {
        showToast(
          `تم تسجيل الدخول بـ (${result.user?.email})، لكن قواعد Firebase تتطلب حساب المدير للكتابة`,
          'error'
        );
      }
    } catch (err) {
      showToast(
        `تعذر تسجيل الدخول بجوجل (${err?.code || 'تأكد من تفعيل Google Sign-In في Firebase'})`,
        'error'
      );
    }
  };

  useEffect(() => {
    if (!db) return;

    let cachedMediaMap = null;
    const loadMediaMapOnce = async () => {
      if (cachedMediaMap) return cachedMediaMap;
      const map = {};
      try {
        const mediaSnap = await getDocs(
          collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config')
        );
        mediaSnap.forEach((mDoc) => {
          if (mDoc.id.startsWith('media_')) {
            const mData = mDoc.data();
            if (mData?.dataUrl) {
              map[mDoc.id] = mData.dataUrl;
            }
          }
        });
      } catch {}
      cachedMediaMap = map;
      return map;
    };

    const settingsRef = doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config', 'main');
    const unsubSettings = onSnapshot(
      settingsRef,
      async (snap) => {
        setCloudSyncStatus('connected');
        if (snap.exists() && !isSavingRef.current) {
          const cloudData = snap.data();
          const mediaMap = await loadMediaMapOnce();

          setSettings((prev) => {
            const mergedCategories = (
              Array.isArray(cloudData.categories) && cloudData.categories.length > 0
                ? cloudData.categories
                : prev.categories || []
            ).map((cat, cIdx) => {
              const existingCat = (prev.categories || []).find((c) => c.id === cat.id);
              const cloudCatCover =
                String(cat.coverImage || '').trim() ||
                String(mediaMap[`media_cat_${cat.id}`] || '').trim() ||
                String(mediaMap[`media_cat_cat_${cIdx}`] || '').trim();
              return {
                ...cat,
                coverImage:
                  cloudCatCover ||
                  (isDirectOrLocalAssetUrl(existingCat?.coverImage) ? existingCat.coverImage : '')
              };
            });

            const cloudLogo =
              String(cloudData.logoImage || '').trim() ||
              String(mediaMap['media_logoImage'] || '').trim();
            const cloudHeroBg =
              String(cloudData.heroBgImage || '').trim() ||
              String(mediaMap['media_heroBgImage'] || '').trim();
            const cloudHeroImg =
              String(cloudData.heroImage || '').trim() ||
              String(mediaMap['media_heroImage'] || '').trim();

            const merged = {
              ...prev,
              ...cloudData,
              logoImage:
                cloudLogo ||
                (isDirectOrLocalAssetUrl(prev.logoImage) ? prev.logoImage : ''),
              heroBgImage:
                cloudHeroBg ||
                (isDirectOrLocalAssetUrl(prev.heroBgImage) ? prev.heroBgImage : ''),
              heroImage:
                cloudHeroImg ||
                (isDirectOrLocalAssetUrl(prev.heroImage) ? prev.heroImage : ''),
              categories: mergedCategories,
              paymentMethods:
                Array.isArray(cloudData.paymentMethods) && cloudData.paymentMethods.length > 0
                  ? cloudData.paymentMethods
                  : prev.paymentMethods || DEFAULT_PAYMENT_METHODS,
              checkoutFields:
                Array.isArray(cloudData.checkoutFields) && cloudData.checkoutFields.length > 0
                  ? cloudData.checkoutFields
                  : prev.checkoutFields,
              checkoutFormConfig: {
                ...(prev.checkoutFormConfig || {}),
                ...(cloudData.checkoutFormConfig || {})
              }
            };
            idbSet('settings_v5', merged);
            safeLocalSet('el3bakera_settings_v5', merged);
            return merged;
          });
        }
      },
      () => setCloudSyncStatus('error')
    );

    const productsCol = collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'notebooks');
    const unsubProducts = onSnapshot(
      productsCol,
      async (snapshot) => {
        if (!snapshot.empty && !isSavingRef.current) {
          const cloudList = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
          const mediaMap = await loadMediaMapOnce();

          setProducts((prev) => {
            const merged = cloudList.map((item) => {
              const existing = prev.find((p) => p.id === item.id);
              const cloudCover =
                item.coverImage ||
                item.coverUrl ||
                mediaMap[`media_prod_cover_${item.id}`] ||
                '';

              const cloudSamplesFromDoc = Array.isArray(item.sampleImages)
                ? item.sampleImages.filter(Boolean)
                : [];

              const cloudSamplesFromMedia = [];
              for (let i = 0; i < 12; i++) {
                const mSample = mediaMap[`media_prod_sample_${item.id}_${i}`];
                if (mSample) cloudSamplesFromMedia.push(mSample);
              }

              const mergedCloudSamples =
                cloudSamplesFromDoc.length > 0
                  ? cloudSamplesFromDoc
                  : cloudSamplesFromMedia.length > 0
                  ? cloudSamplesFromMedia
                  : Array.isArray(existing?.sampleImages)
                  ? existing.sampleImages
                  : [];

              return {
                ...item,
                samplePdfUrl: item.samplePdfUrl || existing?.samplePdfUrl || '',
                coverImage:
                  cloudCover ||
                  (isDirectOrLocalAssetUrl(existing?.coverImage) ? existing.coverImage : ''),
                sampleImages: mergedCloudSamples
              };
            });
            idbSet('products_v5', merged);
            safeLocalSet('el3bakera_products_v5', stripHeavyProductMedia(merged));
            return merged;
          });
        }
      },
      () => {}
    );

    const bundlesCol = collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'bundles');
    const unsubBundles = onSnapshot(
      bundlesCol,
      (snap) => {
        if (!snap.empty && !isSavingRef.current) {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setBundles(list);
          idbSet('bundles_v5', list);
        }
      },
      () => {}
    );

    const couponsCol = collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons');
    const unsubCoupons = onSnapshot(
      couponsCol,
      (snap) => {
        if (!snap.empty && !isSavingRef.current) {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setCoupons(list);
          idbSet('coupons_v5', list);
        }
      },
      () => {}
    );

    return () => {
      unsubSettings();
      unsubProducts();
      unsubBundles();
      unsubCoupons();
    };
  }, [user]);

  useEffect(() => {
    if (!db || (activeTab !== 'admin' && activeTab !== 'track')) return;
    const ordersCol = collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'orders');
    const unsubOrders = onSnapshot(
      ordersCol,
      (snapshot) => {
        if (!snapshot.empty) {
          const cloudOrders = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
          cloudOrders.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
          setOrders(cloudOrders);
        } else if (snapshot.metadata.fromCache === false) {
          setOrders([]);
        }
      },
      () => {}
    );
    return () => unsubOrders();
  }, [activeTab]);
  function MuzakkiratiPlatformContent() {
  const [user, setUser] = useState(null);

  const [activeTab, setActiveTab] = useState(() => {
    try {
      return localStorage.getItem('el3bakera_active_tab') || 'home';
    } catch {
      return 'home';
    }
  });
  const [tabHistory, setTabHistory] = useState(() => {
    try {
      const initial = localStorage.getItem('el3bakera_active_tab') || 'home';
      return initial === 'home' ? ['home'] : ['home', initial];
    } catch {
      return ['home'];
    }
  });
  const [selectedCategory, setSelectedCategory] = useState('all');

  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('el3bakera_settings_v5');
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  useEffect(() => {
    const name = safeText(settings.platformName, 'العباقرة للمذكرات التعليمية').trim();
    document.title = `${name} — مذكرات دراسية احترافية باسمك وشعارك`;
  }, [settings.platformName]);

  const [products, setProducts] = useState(() => {
    try {
      const saved = localStorage.getItem('el3bakera_products_v5');
      return saved ? JSON.parse(saved) : DEFAULT_PRODUCTS;
    } catch {
      return DEFAULT_PRODUCTS;
    }
  });

  const [bundles, setBundles] = useState(() => {
    try {
      const saved = localStorage.getItem('el3bakera_bundles_v5');
      return saved ? JSON.parse(saved) : DEFAULT_BUNDLES;
    } catch {
      return DEFAULT_BUNDLES;
    }
  });

  const [coupons, setCoupons] = useState(() => {
    try {
      const saved = localStorage.getItem('el3bakera_coupons_v5');
      return saved ? JSON.parse(saved) : DEFAULT_COUPONS;
    } catch {
      return DEFAULT_COUPONS;
    }
  });

  const [orders, setOrders] = useState([]);
  const [seenOrderIds, setSeenOrderIds] = useState(() => {
    try {
      const raw = localStorage.getItem('el3bakera_seen_orders');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStage, setSelectedStage] = useState('all');
  const [selectedGrade, setSelectedGrade] = useState('all');

  const [previewProduct, setPreviewProduct] = useState(null);
  const [activeSampleIndex, setActiveSampleIndex] = useState(0);
  const [isSampleFullscreen, setIsSampleFullscreen] = useState(false);
  const [previewMode, setPreviewMode] = useState('auto');
  const touchStartXRef = useRef(null);

  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const isSubmittingOrderRef = useRef(false);
  const [lastSubmittedOrder, setLastSubmittedOrder] = useState(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [customerForm, setCustomerForm] = useState({
    teacherName: '',
    phone1: '',
    seriesName: '',
    phone2: '',
    textLogo: '',
    notes: ''
  });
  const [dynamicFieldValues, setDynamicFieldValues] = useState({});

  const [trackPhone, setTrackPhone] = useState('');
  const [trackOrderId, setTrackOrderId] = useState('');
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);

  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(() => {
    try {
      if (localStorage.getItem('el3bakera_explicit_logout') === 'true') return false;
      return localStorage.getItem('el3bakera_admin_auth') === 'true';
    } catch {
      return false;
    }
  });
  const [adminPinInput, setAdminPinInput] = useState('');
  const [showAdminPin, setShowAdminPin] = useState(false);
  const [adminSubTab, setAdminSubTab] = useState('products');
  const logoTapCountRef = useRef(0);
  const logoTapTimerRef = useRef(null);
  const isSavingRef = useRef(false);

  const activeCheckoutFields = useMemo(() => {
    if (Array.isArray(settings.checkoutFields) && settings.checkoutFields.length > 0) {
      return settings.checkoutFields.filter((f) => f && f.visible !== false);
    }
    return DEFAULT_CHECKOUT_FIELDS;
  }, [settings.checkoutFields]);

  const effectivePaymentMethods = useMemo(() => {
    const rawList =
      Array.isArray(settings.paymentMethods) && settings.paymentMethods.length > 0
        ? settings.paymentMethods
        : DEFAULT_PAYMENT_METHODS;
    return rawList.map((pm, idx) => {
      if (idx === 0 && !String(pm.value || '').trim() && settings.vodafoneCashNumber) {
        return { ...pm, value: String(settings.vodafoneCashNumber).trim() };
      }
      return pm;
    });
  }, [settings.paymentMethods, settings.vodafoneCashNumber]);

  const visiblePaymentMethods = useMemo(
    () =>
      effectivePaymentMethods.filter(
        (pm) => pm && pm.visible !== false && String(pm.value || '').trim()
      ),
    [effectivePaymentMethods]
  );

  const paymentNoteTextValue = safeText(
    settings.paymentNoteText,
    'يرجى إرسال صورة إيصال التحويل أو الشعار الخاص بك على الواتساب مباشرة بعد تأكيد الطلب.'
  ).trim();
  const showPaymentNote = settings.paymentNoteEnabled !== false && Boolean(paymentNoteTextValue);

  const cleanOrders = useMemo(() => {
    const filtered = (Array.isArray(orders) ? orders : []).filter((o) => !isLogoRecordOrder(o));
    filtered.sort((a, b) => {
      const ta = new Date(a.createdAt || 0).getTime() || 0;
      const tb = new Date(b.createdAt || 0).getTime() || 0;
      return tb - ta;
    });
    return filtered;
  }, [orders]);

  const deliveredOrders = useMemo(
    () => cleanOrders.filter((o) => String(o.status || '').includes('تم التسليم')),
    [cleanOrders]
  );

  const deliveredRevenueTotal = useMemo(() => {
    const recorded = Number(settings.deliveredRevenueRecorded || 0);
    const currentVisibleSum = deliveredOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const baseAmount = Math.max(recorded, currentVisibleSum);
    return Math.max(0, baseAmount - Number(settings.deliveredRevenueOffset || 0));
  }, [deliveredOrders, settings.deliveredRevenueRecorded, settings.deliveredRevenueOffset]);

  const deliveredOrdersDisplayCount = useMemo(() => {
    const recordedCount = Number(settings.deliveredCountRecorded || 0);
    return Math.max(recordedCount, deliveredOrders.length);
  }, [deliveredOrders.length, settings.deliveredCountRecorded]);

  const isOrderNew = (ord) => {
    if (!ord || !ord.id) return false;
    if (seenOrderIds.includes(ord.id)) return false;
    const st = String(ord.status || '');
    return st.includes('جديد') || st.includes('قيد المراجعة');
  };

  const newOrdersCount = useMemo(() => {
    if (!isAdminAuthenticated) return 0;
    return cleanOrders.filter((o) => isOrderNew(o)).length;
  }, [cleanOrders, seenOrderIds, isAdminAuthenticated]);

  const markOrderAsReviewed = (orderId) => {
    if (!orderId) return;
    setSeenOrderIds((prev) => {
      if (prev.includes(orderId)) return prev;
      const next = [...prev, orderId];
      try {
        localStorage.setItem('el3bakera_seen_orders', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const navigateToTabWithHistory = (newTab) => {
    if (newTab === activeTab) return;
    setTabHistory((prev) => [...prev, newTab]);
    setActiveTab(newTab);
    try {
      localStorage.setItem('el3bakera_active_tab', newTab);
      window.history.pushState(
        { tab: newTab },
        '',
        newTab === 'admin' ? '#admin' : `#${newTab}`
      );
    } catch {}
    window.scrollTo(0, 0);
  };

  const handleMobileAndUiBack = () => {
    if (previewProduct) {
      setPreviewProduct(null);
      setIsSampleFullscreen(false);
      setPreviewMode('auto');
      return;
    }
    if (isCartOpen) {
      setIsCartOpen(false);
      return;
    }
    if (isContactModalOpen) {
      setIsContactModalOpen(false);
      return;
    }
    if (isAdminModalOpen) {
      setIsAdminModalOpen(false);
      return;
    }

    let nextTab = 'home';
    if (tabHistory.length > 1) {
      const nextHistory = tabHistory.slice(0, -1);
      nextTab = nextHistory[nextHistory.length - 1] || 'home';
      setTabHistory(nextHistory);
    } else {
      setTabHistory(['home']);
    }

    if (nextTab === 'admin' && !isAdminAuthenticated) {
      nextTab = 'home';
    }

    setActiveTab(nextTab);
    try {
      localStorage.setItem('el3bakera_active_tab', nextTab);
      if (window.location.hash === '#admin' && nextTab !== 'admin') {
        window.history.replaceState(
          { tab: nextTab },
          '',
          window.location.pathname + window.location.search
        );
      }
    } catch {}
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    const onPopState = () => handleMobileAndUiBack();
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  });

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [idbSettings, idbProducts, idbBundles, idbCoupons] = await Promise.all([
        idbGet('settings_v5'),
        idbGet('products_v5'),
        idbGet('bundles_v5'),
        idbGet('coupons_v5')
      ]);
      if (!mounted || isSavingRef.current) return;
      if (idbSettings) setSettings((prev) => ({ ...prev, ...idbSettings }));
      if (Array.isArray(idbProducts) && idbProducts.length > 0) setProducts(idbProducts);
      if (Array.isArray(idbBundles) && idbBundles.length > 0) setBundles(idbBundles);
      if (Array.isArray(idbCoupons) && idbCoupons.length > 0) setCoupons(idbCoupons);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const [editingProductId, setEditingProductId] = useState(null);
  const [productForm, setProductForm] = useState({
    title: '',
    subject: 'اللغة العربية',
    stageId: 'stg_prep',
    gradeId: 'grd_1795789580003',
    categoryId: 'cat_term1',
    pagesCount: 80,
    price: 149,
    oldPrice: 200,
    badgeText: 'الخيار الأفضل للمراجعة وتهيئة الطالب قبل الامتحان',
    tipText: '',
    description: '',
    driveSampleUrl: 'https://drive.google.com/',
    samplePdfUrl: '',
    coverImage: '',
    coverUrl: '',
    coverImageUrlInput: '',
    sampleImages: [],
    sampleImageUrlsText: '',
    hidden: false
  });

  const [editingBundleId, setEditingBundleId] = useState(null);
  const [newBundleForm, setNewBundleForm] = useState({
    title: '',
    subtitle: '',
    price: 499,
    originalPrice: 650,
    badge: 'وفر 150 ج.م',
    driveSampleUrl: '',
    productIds: [],
    coverImage: ''
  });

  const [newCouponForm, setNewCouponForm] = useState({
    code: '',
    discountType: 'percent',
    discountPercent: 15,
    fixedAmount: 50,
    maxDiscount: 200,
    allowWithBundles: false,
    allowWithBulk: false,
    active: true
  });

  const [newTierForm, setNewTierForm] = useState({
    minItems: 2,
    title: '',
    description: '',
    conditionsText: '',
    discountType: 'percent',
    discountValue: 15,
    maxDiscount: 150,
    couponAndBulkMode: 'highest_only',
    enabled: true
  });

  const [newPaymentForm, setNewPaymentForm] = useState({
    label: '',
    value: '',
    visible: true
  });

  const [newStageName, setNewStageName] = useState('');
  const [newGradeName, setNewGradeName] = useState('');
  const [newGradeStageId, setNewGradeStageId] = useState('stg_prep');
  const [adminGradeFilterStage, setAdminGradeFilterStage] = useState('all');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategorySubtitle, setNewCategorySubtitle] = useState('');
  const [newSocialLabel, setNewSocialLabel] = useState('');
  const [newSocialUrl, setNewSocialUrl] = useState('');
  const [newUpcomingForm, setNewUpcomingForm] = useState({
    title: '',
    stage: 'المرحلة الإعدادية',
    status: 'جاري التجهيز والتنسيق',
    expectedDate: 'قريباً',
    showDate: true
  });
  const [newWhatsNewForm, setNewWhatsNewForm] = useState({
    badge: 'جديد',
    title: '',
    desc: '',
    dateText: 'الآن'
  });
  const [newTestimonialForm, setNewTestimonialForm] = useState({
    teacherName: '',
    role: '',
    text: '',
    image: ''
  });
  const [newStatForm, setNewStatForm] = useState({
    value: '+100',
    label: 'إصدار تعليمي',
    color: 'amber'
  });
  const [newTrustForm, setNewTrustForm] = useState({
    title: '',
    desc: ''
  });
  const [cloudSyncStatus, setCloudSyncStatus] = useState('checking');

  const [toast, setToast] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const copyTextToClipboard = (textToCopy, successLabel = 'تم النسخ') => {
    const clean = String(textToCopy || '').trim();
    if (!clean) return;
    navigator.clipboard?.writeText(clean).catch(() => {});
    showToast(`✓ ${successLabel}: ${clean}`);
  };

  const normalizedStages = useMemo(
    () => normalizeItems(settings.stages, DEFAULT_SETTINGS.stages, 'stg'),
    [settings.stages]
  );
  const normalizedGrades = useMemo(
    () => normalizeItems(settings.grades, DEFAULT_SETTINGS.grades, 'grd'),
    [settings.grades]
  );
  const normalizedCategories = useMemo(
    () => normalizeItems(settings.categories, DEFAULT_SETTINGS.categories, 'cat'),
    [settings.categories]
  );
  const safeSocialLinks = useMemo(
    () => (Array.isArray(settings.socialLinks) ? settings.socialLinks : DEFAULT_SETTINGS.socialLinks),
    [settings.socialLinks]
  );
  const safeTrustFeatures = useMemo(
    () =>
      Array.isArray(settings.trustFeatures)
        ? settings.trustFeatures
        : DEFAULT_SETTINGS.trustFeatures,
    [settings.trustFeatures]
  );
  const safeStatsItems = useMemo(
    () => (Array.isArray(settings.statsItems) ? settings.statsItems : DEFAULT_SETTINGS.statsItems),
    [settings.statsItems]
  );
  const safeUpcoming = useMemo(
    () => (Array.isArray(settings.upcomingNotebooks) ? settings.upcomingNotebooks : []),
    [settings.upcomingNotebooks]
  );
  const safeWhatsNew = useMemo(
    () =>
      Array.isArray(settings.whatsNewItems)
        ? settings.whatsNewItems
        : DEFAULT_SETTINGS.whatsNewItems,
    [settings.whatsNewItems]
  );
  const safeTestimonials = useMemo(
    () => (Array.isArray(settings.testimonials) ? settings.testimonials : []),
    [settings.testimonials]
  );
  const safeBulkTiers = useMemo(
    () =>
      Array.isArray(settings.bulkTiers) && settings.bulkTiers.length > 0
        ? settings.bulkTiers
        : DEFAULT_BULK_TIERS,
    [settings.bulkTiers]
  );

  const visibleProducts = useMemo(
    () => (Array.isArray(products) ? products : DEFAULT_PRODUCTS).filter((p) => p && !p.hidden),
    [products]
  );

  const homeDisplayProducts = useMemo(() => {
    const pinnedIds = Array.isArray(settings.pinnedProductIds) ? settings.pinnedProductIds : [];
    const extraIds = Array.isArray(settings.homeFeaturedProductIds)
      ? settings.homeFeaturedProductIds
      : [];
    const limit = Math.max(1, Number(settings.homeLatestCount || 6));

    const pinnedList = pinnedIds
      .map((id) => visibleProducts.find((p) => p.id === id))
      .filter(Boolean);

    const extraList = extraIds
      .filter((id) => !pinnedIds.includes(id))
      .map((id) => visibleProducts.find((p) => p.id === id))
      .filter(Boolean);

    const restList = visibleProducts.filter(
      (p) => !pinnedIds.includes(p.id) && !extraIds.includes(p.id)
    );

    const combined = [...pinnedList, ...extraList, ...restList];
    return combined.slice(0, Math.max(limit, pinnedList.length + extraList.length));
  }, [
    visibleProducts,
    settings.pinnedProductIds,
    settings.homeFeaturedProductIds,
    settings.homeLatestCount
  ]);

  useEffect(() => {
    const checkAdminHash = () => {
      if (window.location.hash === '#admin') {
        if (isAdminAuthenticated) {
          navigateToTabWithHistory('admin');
        } else {
          setIsAdminModalOpen(true);
        }
      }
    };
    checkAdminHash();
    window.addEventListener('hashchange', checkAdminHash);
    return () => window.removeEventListener('hashchange', checkAdminHash);
  }, [isAdminAuthenticated]);

  const handleAdminLogout = async () => {
    setIsAdminAuthenticated(false);
    setIsAdminModalOpen(false);
    try {
      localStorage.setItem('el3bakera_explicit_logout', 'true');
      localStorage.removeItem('el3bakera_admin_auth');
      localStorage.setItem('el3bakera_active_tab', 'home');
      if (window.location.hash === '#admin') {
        window.history.replaceState(
          { tab: 'home' },
          '',
          window.location.pathname + window.location.search
        );
      }
      if (auth) {
        await signOut(auth);
      }
    } catch {}
    setTabHistory(['home']);
    setActiveTab('home');
    showToast('تم تسجيل الخروج من لوحة الإدارة وحساب المدير بأمان');
  };

  const handleLogoSecretTap = () => {
    navigateToTabWithHistory('home');
    logoTapCountRef.current += 1;
    if (logoTapTimerRef.current) clearTimeout(logoTapTimerRef.current);
    logoTapTimerRef.current = setTimeout(() => {
      logoTapCountRef.current = 0;
    }, 2000);

    if (logoTapCountRef.current >= 5) {
      logoTapCountRef.current = 0;
      if (isAdminAuthenticated) {
        navigateToTabWithHistory('admin');
      } else {
        setIsAdminModalOpen(true);
      }
    }
  };

  useEffect(() => {
    if (!auth) {
      setCloudSyncStatus('local-only');
      return;
    }
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
      const isExplicitlyLoggedOut = localStorage.getItem('el3bakera_explicit_logout') === 'true';
      if (u && isAuthorizedAdminEmail(u.email) && !isExplicitlyLoggedOut) {
        setCloudSyncStatus('admin-connected');
        setIsAdminAuthenticated(true);
        try {
          localStorage.setItem('el3bakera_admin_auth', 'true');
        } catch {}
      } else if (u) {
        setCloudSyncStatus('connected');
      } else {
        signInAnonymously(auth)
          .then(() => setCloudSyncStatus('connected'))
          .catch(() => setCloudSyncStatus('error'));
      }
    });
    return () => unsubAuth();
  }, []);

  const handleGoogleAdminSignIn = async () => {
    if (!auth) {
      showToast('خدمة المصادقة غير مهيأة', 'error');
      return;
    }
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      if (isAuthorizedAdminEmail(result.user?.email)) {
        setIsAdminAuthenticated(true);
        try {
          localStorage.removeItem('el3bakera_explicit_logout');
          localStorage.setItem('el3bakera_admin_auth', 'true');
        } catch {}
        setIsAdminModalOpen(false);
        navigateToTabWithHistory('admin');
        setCloudSyncStatus('admin-connected');
        showToast(
          'تم ربط حساب المدير الرسمي بنجاح — جميع التعديلات ستُحفظ وتظهر للعملاء فوراً ✓'
        );
      } else {
        showToast(
          `تم تسجيل الدخول بـ (${result.user?.email})، لكن قواعد Firebase تتطلب حساب المدير للكتابة`,
          'error'
        );
      }
    } catch (err) {
      showToast(
        `تعذر تسجيل الدخول بجوجل (${err?.code || 'تأكد من تفعيل Google Sign-In في Firebase'})`,
        'error'
      );
    }
  };

  useEffect(() => {
    if (!db) return;

    let cachedMediaMap = null;
    const loadMediaMapOnce = async () => {
      if (cachedMediaMap) return cachedMediaMap;
      const map = {};
      try {
        const mediaSnap = await getDocs(
          collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config')
        );
        mediaSnap.forEach((mDoc) => {
          if (mDoc.id.startsWith('media_')) {
            const mData = mDoc.data();
            if (mData?.dataUrl) {
              map[mDoc.id] = mData.dataUrl;
            }
          }
        });
      } catch {}
      cachedMediaMap = map;
      return map;
    };

    const settingsRef = doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config', 'main');
    const unsubSettings = onSnapshot(
      settingsRef,
      async (snap) => {
        setCloudSyncStatus('connected');
        if (snap.exists() && !isSavingRef.current) {
          const cloudData = snap.data();
          const mediaMap = await loadMediaMapOnce();

          setSettings((prev) => {
            const mergedCategories = (
              Array.isArray(cloudData.categories) && cloudData.categories.length > 0
                ? cloudData.categories
                : prev.categories || []
            ).map((cat, cIdx) => {
              const existingCat = (prev.categories || []).find((c) => c.id === cat.id);
              const cloudCatCover =
                String(cat.coverImage || '').trim() ||
                String(mediaMap[`media_cat_${cat.id}`] || '').trim() ||
                String(mediaMap[`media_cat_cat_${cIdx}`] || '').trim();
              return {
                ...cat,
                coverImage:
                  cloudCatCover ||
                  (isDirectOrLocalAssetUrl(existingCat?.coverImage) ? existingCat.coverImage : '')
              };
            });

            const cloudLogo =
              String(cloudData.logoImage || '').trim() ||
              String(mediaMap['media_logoImage'] || '').trim();
            const cloudHeroBg =
              String(cloudData.heroBgImage || '').trim() ||
              String(mediaMap['media_heroBgImage'] || '').trim();
            const cloudHeroImg =
              String(cloudData.heroImage || '').trim() ||
              String(mediaMap['media_heroImage'] || '').trim();

            const merged = {
              ...prev,
              ...cloudData,
              logoImage:
                cloudLogo ||
                (isDirectOrLocalAssetUrl(prev.logoImage) ? prev.logoImage : ''),
              heroBgImage:
                cloudHeroBg ||
                (isDirectOrLocalAssetUrl(prev.heroBgImage) ? prev.heroBgImage : ''),
              heroImage:
                cloudHeroImg ||
                (isDirectOrLocalAssetUrl(prev.heroImage) ? prev.heroImage : ''),
              categories: mergedCategories,
              paymentMethods:
                Array.isArray(cloudData.paymentMethods) && cloudData.paymentMethods.length > 0
                  ? cloudData.paymentMethods
                  : prev.paymentMethods || DEFAULT_PAYMENT_METHODS,
              checkoutFields:
                Array.isArray(cloudData.checkoutFields) && cloudData.checkoutFields.length > 0
                  ? cloudData.checkoutFields
                  : prev.checkoutFields,
              checkoutFormConfig: {
                ...(prev.checkoutFormConfig || {}),
                ...(cloudData.checkoutFormConfig || {})
              }
            };
            idbSet('settings_v5', merged);
            safeLocalSet('el3bakera_settings_v5', merged);
            return merged;
          });
        }
      },
      () => setCloudSyncStatus('error')
    );

    const productsCol = collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'notebooks');
    const unsubProducts = onSnapshot(
      productsCol,
      async (snapshot) => {
        if (!snapshot.empty && !isSavingRef.current) {
          const cloudList = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
          const mediaMap = await loadMediaMapOnce();

          setProducts((prev) => {
            const merged = cloudList.map((item) => {
              const existing = prev.find((p) => p.id === item.id);
              const cloudCover =
                item.coverImage ||
                item.coverUrl ||
                mediaMap[`media_prod_cover_${item.id}`] ||
                '';

              const cloudSamplesFromDoc = Array.isArray(item.sampleImages)
                ? item.sampleImages.filter(Boolean)
                : [];

              const cloudSamplesFromMedia = [];
              for (let i = 0; i < 12; i++) {
                const mSample = mediaMap[`media_prod_sample_${item.id}_${i}`];
                if (mSample) cloudSamplesFromMedia.push(mSample);
              }

              const mergedCloudSamples =
                cloudSamplesFromDoc.length > 0
                  ? cloudSamplesFromDoc
                  : cloudSamplesFromMedia.length > 0
                  ? cloudSamplesFromMedia
                  : Array.isArray(existing?.sampleImages)
                  ? existing.sampleImages
                  : [];

              return {
                ...item,
                samplePdfUrl: item.samplePdfUrl || existing?.samplePdfUrl || '',
                coverImage:
                  cloudCover ||
                  (isDirectOrLocalAssetUrl(existing?.coverImage) ? existing.coverImage : ''),
                sampleImages: mergedCloudSamples
              };
            });
            idbSet('products_v5', merged);
            safeLocalSet('el3bakera_products_v5', stripHeavyProductMedia(merged));
            return merged;
          });
        }
      },
      () => {}
    );

    const bundlesCol = collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'bundles');
    const unsubBundles = onSnapshot(
      bundlesCol,
      (snap) => {
        if (!snap.empty && !isSavingRef.current) {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setBundles(list);
          idbSet('bundles_v5', list);
        }
      },
      () => {}
    );

    const couponsCol = collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons');
    const unsubCoupons = onSnapshot(
      couponsCol,
      (snap) => {
        if (!snap.empty && !isSavingRef.current) {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setCoupons(list);
          idbSet('coupons_v5', list);
        }
      },
      () => {}
    );

    return () => {
      unsubSettings();
      unsubProducts();
      unsubBundles();
      unsubCoupons();
    };
  }, [user]);

  useEffect(() => {
    if (!db || (activeTab !== 'admin' && activeTab !== 'track')) return;
    const ordersCol = collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'orders');
    const unsubOrders = onSnapshot(
      ordersCol,
      (snapshot) => {
        if (!snapshot.empty) {
          const cloudOrders = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
          cloudOrders.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
          setOrders(cloudOrders);
        } else if (snapshot.metadata.fromCache === false) {
          setOrders([]);
        }
      },
      () => {}
    );
    return () => unsubOrders();
  }, [activeTab]);
    return (
    <div
      dir="rtl"
      className="min-h-screen w-full max-w-[100vw] overflow-x-clip bg-[#f4f6fa] text-slate-900 font-sans flex flex-col text-xs sm:text-[15px]"
    >
      {toast && (
        <div
          className={`fixed bottom-4 right-3 left-3 sm:left-auto sm:right-5 z-[100] flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl text-white text-xs sm:text-sm font-black transition-all border ${
            toast.type === 'error'
              ? 'bg-rose-600 border-rose-400'
              : 'bg-emerald-600 border-emerald-400'
          }`}
        >
          <CheckCircle2 className="w-5 h-5 text-white shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}

      <div className="sticky top-0 z-40 w-full shadow-md">
        {settings.promoEnabled && (
          <div
            style={{
              backgroundColor: safeText(settings.promoBgColor, '#0654d0'),
              color: safeText(settings.promoTextColor, '#fde047')
            }}
            className="w-full py-1.5 px-3 text-center text-[11px] sm:text-sm font-bold flex flex-wrap items-center justify-center gap-2"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="leading-snug">{safeText(settings.promoText)}</span>
            {settings.promoCouponCode && (
              <button
                type="button"
                onClick={copyPromoCode}
                className="inline-flex items-center gap-1 bg-amber-300 text-slate-950 px-2 py-0.5 rounded-md font-black text-xs hover:bg-amber-200 transition cursor-pointer"
              >
                <span>{safeText(settings.promoCouponCode)}</span>
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        )}

        <header className="w-full bg-white/98 backdrop-blur border-b border-slate-200/90">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-20 flex items-center justify-between gap-2">
            <div
              onClick={handleLogoSecretTap}
              className="flex items-center gap-2.5 cursor-pointer select-none min-w-0 flex-1 group"
            >
              <img
                src={resolvedLogo}
                alt={safeText(settings.platformName)}
                className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl object-cover shadow-sm border border-slate-200 shrink-0"
              />
              <div className="min-w-0">
                <h1 className="text-sm sm:text-xl font-black text-slate-900 truncate">
                  {safeText(settings.platformName)}
                </h1>
                <p className="text-[11px] sm:text-xs text-slate-600 font-bold hidden sm:block truncate">
                  {safeText(settings.platformTagline)}
                </p>
              </div>
            </div>

            <nav className="hidden md:flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => navigateToTabWithHistory('home')}
                className={`px-3.5 py-2 rounded-xl text-sm font-bold cursor-pointer ${
                  activeTab === 'home' ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                الرئيسية
              </button>
              <button
                type="button"
                onClick={() => navigateToTabWithHistory('library')}
                className={`px-3.5 py-2 rounded-xl text-sm font-bold cursor-pointer ${
                  activeTab === 'library' ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                المذكرات
              </button>
              <button
                type="button"
                onClick={() => navigateToTabWithHistory('bundles')}
                className={`px-3.5 py-2 rounded-xl text-sm font-bold cursor-pointer ${
                  activeTab === 'bundles' ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                العروض
              </button>
              <button
                type="button"
                onClick={() => navigateToTabWithHistory('track')}
                className={`px-3.5 py-2 rounded-xl text-sm font-bold cursor-pointer inline-flex items-center gap-1.5 ${
                  activeTab === 'track' ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>الطلبات</span>
                {isAdminAuthenticated && newOrdersCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-black">
                    {newOrdersCount}
                  </span>
                )}
              </button>
              {isAdminAuthenticated && (
                <button
                  type="button"
                  onClick={() => navigateToTabWithHistory('admin')}
                  className={`px-3.5 py-2 rounded-xl text-sm font-bold cursor-pointer ${
                    activeTab === 'admin' ? 'bg-slate-900 text-amber-400' : 'bg-amber-100 text-amber-950'
                  }`}
                >
                  لوحة الإدارة
                </button>
              )}
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsContactModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">تواصل معنا</span>
              </button>
              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-4 sm:py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-bold cursor-pointer"
              >
                <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
                <span>السلة</span>
                {cart.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
                    {cart.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="grid md:hidden grid-flow-col auto-cols-fr border-t border-slate-100 py-1 px-1.5 gap-1 bg-white">
            <button type="button" onClick={() => navigateToTabWithHistory('home')} className={`py-1 rounded-lg text-[11px] font-bold ${activeTab === 'home' ? 'bg-blue-600 text-white' : 'text-slate-700'}`}>الرئيسية</button>
            <button type="button" onClick={() => navigateToTabWithHistory('library')} className={`py-1 rounded-lg text-[11px] font-bold ${activeTab === 'library' ? 'bg-blue-600 text-white' : 'text-slate-700'}`}>المذكرات</button>
            <button type="button" onClick={() => navigateToTabWithHistory('bundles')} className={`py-1 rounded-lg text-[11px] font-bold ${activeTab === 'bundles' ? 'bg-blue-600 text-white' : 'text-slate-700'}`}>العروض</button>
            <button type="button" onClick={() => navigateToTabWithHistory('track')} className={`py-1 rounded-lg text-[11px] font-bold ${activeTab === 'track' ? 'bg-blue-600 text-white' : 'text-slate-700'}`}>
              <span>الطلبات</span>
              {isAdminAuthenticated && newOrdersCount > 0 && <span className="mr-1 px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-black">{newOrdersCount}</span>}
            </button>
            {isAdminAuthenticated && (
              <button type="button" onClick={() => navigateToTabWithHistory('admin')} className={`py-1 rounded-lg text-[11px] font-bold ${activeTab === 'admin' ? 'bg-slate-900 text-amber-400' : 'bg-amber-100 text-amber-950'}`}>الإدارة</button>
            )}
          </div>
        </header>
      </div>

      {activeTab !== 'home' && (
        <div className="max-w-7xl mx-auto w-full px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-4">
          <button
            type="button"
            onClick={handleMobileAndUiBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm font-black shadow-2xs cursor-pointer touch-manipulation"
          >
            <ArrowRight className="w-4 h-4" />
            <span>رجوع للخلف</span>
          </button>
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'home' && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-8">
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-bl from-[#0b1938] via-[#0e224d] to-[#081229] text-white p-5 sm:p-10 shadow-xl">
              {settings.heroBgImage && (
                <>
                  <img src={resolveDirectImageUrl(settings.heroBgImage)} alt="" className="absolute inset-0 w-full h-full object-cover z-0" />
                  <div style={{ backgroundColor: `rgba(8, 18, 41, ${Number(settings.heroOverlayOpacity ?? 75) / 100})` }} className="absolute inset-0 z-0" />
                </>
              )}
              <div className="relative z-10 space-y-4 max-w-2xl">
                <span className="inline-block px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold">{safeText(settings.heroBadge)}</span>
                <h2 className="text-2xl sm:text-4xl font-black leading-tight">{safeText(settings.heroTitle)}</h2>
                <p className="text-xs sm:text-base text-slate-200 leading-relaxed">{safeText(settings.heroSubtitle)}</p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button type="button" onClick={() => navigateToTabWithHistory('library')} className="px-5 py-2.5 rounded-2xl bg-blue-600 text-white font-black text-xs sm:text-sm cursor-pointer">استعراض المذكرات</button>
                  <button type="button" onClick={() => navigateToTabWithHistory('bundles')} className="px-5 py-2.5 rounded-2xl bg-white/10 text-white font-bold text-xs sm:text-sm cursor-pointer">الباقات والعروض</button>
                </div>
              </div>
            </section>

            <section className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
              {normalizedCategories.map((cat) => (
                <div
                  key={cat.id}
                  onClick={() => { setSelectedCategory(cat.id); navigateToTabWithHistory('library'); }}
                  className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-xl transition cursor-pointer"
                >
                  <div className="aspect-[16/9] bg-slate-900 overflow-hidden">
                    {cat.coverImage ? (
                      <img src={resolveDirectImageUrl(cat.coverImage)} alt={cat.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white font-black p-4 text-center">{cat.name}</div>
                    )}
                  </div>
                  <div className="p-4 flex items-center justify-between">
                    <h4 className="font-black text-slate-900">{cat.name}</h4>
                    <ChevronLeft className="w-4 h-4 text-blue-600" />
                  </div>
                </div>
              ))}
            </section>

            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {homeDisplayProducts.map((product) => {
                const coverSrc = resolveDirectImageUrl(product.coverImage || product.coverUrl);
                return (
                  <div key={product.id} className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm flex flex-col justify-between">
                    <div
                      onClick={() => { setPreviewProduct(product); setActiveSampleIndex(0); setIsSampleFullscreen(false); setPreviewMode('auto'); }}
                      className="relative aspect-[4/3] bg-slate-900 cursor-pointer overflow-hidden"
                    >
                      {coverSrc ? (
                        <img src={coverSrc} alt={product.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white font-black p-4 text-center">{safeText(product.title)}</div>
                      )}
                      {renderDiscountBadge(product)}
                      {product.badgeText && (
                        <span className="absolute bottom-2 right-2 bg-amber-400 text-slate-950 text-xs font-black px-2.5 py-0.5 rounded-full">{safeText(product.badgeText)}</span>
                      )}
                    </div>
                    <div className="p-4 space-y-3">
                      <h4 className="font-black text-base text-slate-900">{safeText(product.title)}</h4>
                      <p className="text-xs text-slate-600 line-clamp-2">{safeText(product.description)}</p>
                      {renderProductTipBox(product.tipText, true)}
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                        <span className="font-black text-blue-600 text-lg">{product.price} ج.م</span>
                        <div className="flex gap-1.5">
                          <button type="button" onClick={() => { setPreviewProduct(product); setActiveSampleIndex(0); setIsSampleFullscreen(false); setPreviewMode('auto'); }} className="px-3 py-1.5 rounded-xl bg-slate-100 font-bold text-xs cursor-pointer">معاينة</button>
                          <button type="button" onClick={() => addToCart(product, 'product')} className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-black text-xs cursor-pointer">أضف للسلة</button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>
          </div>
        )}

        {activeTab === 'library' && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-5">
            <div className="bg-white rounded-3xl border border-slate-200 p-4 flex flex-wrap gap-2 items-center">
              <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="ابحث باسم المذكرة..." className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs" />
              <button type="button" onClick={() => setSelectedCategory('all')} className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${selectedCategory === 'all' ? 'bg-slate-900 text-white' : 'bg-slate-100'}`}>الكل</button>
              {normalizedCategories.map((cat) => (
                <button key={cat.id} type="button" onClick={() => setSelectedCategory(cat.id)} className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${selectedCategory === cat.id ? 'bg-blue-600 text-white' : 'bg-slate-100'}`}>{cat.name}</button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {libraryDisplayProducts.map((product) => {
                const coverSrc = resolveDirectImageUrl(product.coverImage || product.coverUrl);
                return (
                  <div key={product.id} className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm flex flex-col justify-between">
                    <div onClick={() => { setPreviewProduct(product); setActiveSampleIndex(0); setIsSampleFullscreen(false); setPreviewMode('auto'); }} className="relative aspect-[4/3] bg-slate-900 cursor-pointer overflow-hidden">
                      {coverSrc && <img src={coverSrc} alt={product.title} className="w-full h-full object-cover" />}
                      {renderDiscountBadge(product)}
                    </div>
                    <div className="p-4 space-y-3">
                      <h4 className="font-black text-base text-slate-900">{safeText(product.title)}</h4>
                      <p className="text-xs text-slate-600 line-clamp-2">{safeText(product.description)}</p>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                        <span className="font-black text-blue-600 text-lg">{product.price} ج.م</span>
                        <button type="button" onClick={() => addToCart(product, 'product')} className="px-3.5 py-2 rounded-xl bg-blue-600 text-white font-black text-xs cursor-pointer">أضف للسلة</button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'bundles' && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            {bundles.map((bundle) => (
              <div key={bundle.id} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3 shadow-sm">
                <h3 className="font-black text-lg text-slate-900">{safeText(bundle.title)}</h3>
                <p className="text-xs text-slate-600">{safeText(bundle.subtitle)}</p>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="font-black text-blue-600 text-xl">{bundle.price} ج.م</span>
                  <button type="button" onClick={() => addToCart(bundle, 'bundle')} className="px-4 py-2 rounded-xl bg-blue-600 text-white font-black text-xs cursor-pointer">اطلب الباقة</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'track' && (
          <div className="max-w-3xl mx-auto px-3 sm:px-6 py-5 sm:py-10 space-y-4">
            <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
              <h2 className="font-black text-lg text-slate-900">تتبع وسجل الطلبات</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input value={trackOrderId} onChange={(e) => setTrackOrderId(e.target.value)} placeholder="رقم الطلب (ORD-...)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs" />
                <input value={trackPhone} onChange={(e) => setTrackPhone(e.target.value)} placeholder="رقم الهاتف" className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs" />
              </div>
              {(trackPhone.trim().length >= 3 || trackOrderId.trim().length >= 2) &&
                cleanOrders
                  .filter((o) => (!trackPhone.trim() || String(o.phone1 || '').includes(trackPhone.trim())) && (!trackOrderId.trim() || String(o.id || '').toLowerCase().includes(trackOrderId.trim().toLowerCase())))
                  .map(renderOrderCard)}
            </div>
          </div>
        )}

        {activeTab === 'admin' && isAdminAuthenticated && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-5">
            <div className="bg-slate-900 text-white rounded-3xl p-4 sm:p-6 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-black text-base">لوحة إدارة منصة العباقرة</h2>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={handleSaveAllAdminChanges} className="px-3.5 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-black cursor-pointer">حفظ ونشر</button>
                <button type="button" onClick={handleExportBackup} className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer">تصدير JSON</button>
                <button type="button" onClick={handleAdminLogout} className="px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-black cursor-pointer">تسجيل خروج</button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 bg-white p-2 rounded-2xl border border-slate-200">
              {[
                { id: 'products', label: `المذكرات (${products.length})` },
                { id: 'coupons', label: 'الكوبونات' },
                { id: 'orders', label: `الطلبات (${cleanOrders.length})` },
                { id: 'settings', label: 'الإعدادات والواتساب' }
              ].map((t) => (
                <button key={t.id} type="button" onClick={() => setAdminSubTab(t.id)} className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${adminSubTab === t.id ? 'bg-blue-600 text-white' : 'bg-slate-100'}`}>
                  {t.label}
                </button>
              ))}
            </div>

            {adminSubTab === 'products' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <form onSubmit={handleSaveProduct} className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                  <h3 className="font-black text-sm">{editingProductId ? 'تعديل مذكرة' : 'إضافة مذكرة'}</h3>
                  <input required value={productForm.title} onChange={(e) => setProductForm({ ...productForm, title: e.target.value })} placeholder="عنوان المذكرة" className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                  <div className="grid grid-cols-2 gap-2">
                    <input type="number" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} placeholder="السعر" className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                    <input type="number" value={productForm.oldPrice} onChange={(e) => setProductForm({ ...productForm, oldPrice: e.target.value })} placeholder="قبل الخصم" className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                  </div>
                  <input value={productForm.coverImageUrlInput || ''} onChange={(e) => setProductForm({ ...productForm, coverImageUrlInput: e.target.value })} placeholder="/images/cover.jpg أو رابط" dir="ltr" className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-left" />
                  <input value={productForm.samplePdfUrl || ''} onChange={(e) => setProductForm({ ...productForm, samplePdfUrl: e.target.value })} placeholder="/samples/sample.pdf أو رابط" dir="ltr" className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-left" />
                  <textarea rows={2} value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} placeholder="وصف المذكرة" className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-black cursor-pointer">{editingProductId ? 'حفظ التعديلات' : 'إضافة المذكرة'}</button>
                </form>

                <div className="lg:col-span-7 space-y-2.5">
                  {products.map((prod) => (
                    <div key={prod.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-black text-sm">{safeText(prod.title)}</div>
                        <div className="text-xs text-slate-600">{prod.price} ج.م • {prod.pagesCount || 0} ص</div>
                      </div>
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => handleToggleProductVisibility(prod)} className="p-2 rounded-xl bg-slate-100 cursor-pointer"><Eye className="w-4 h-4" /></button>
                        <button type="button" onClick={() => { const c = prod.coverImage || prod.coverUrl || ''; setEditingProductId(prod.id); setProductForm({ ...prod, coverImage: c, coverUrl: c, coverImageUrlInput: isDirectOrLocalAssetUrl(c) ? c : '' }); }} className="p-2 rounded-xl bg-blue-50 text-blue-700 cursor-pointer"><Edit3 className="w-4 h-4" /></button>
                        <button type="button" onClick={() => handleDeleteProduct(prod.id)} className="p-2 rounded-xl bg-rose-50 text-rose-700 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {adminSubTab === 'coupons' && (
              <div className="bg-white rounded-3xl border border-slate-200 p-5 max-w-xl space-y-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newCouponForm.code.trim()) return;
                    const cp = { id: `cp_${Date.now()}`, code: newCouponForm.code.trim().toUpperCase(), discountPercent: Number(newCouponForm.discountPercent || 15), maxDiscount: Number(newCouponForm.maxDiscount || 200), usageCount: 0, active: true };
                    const next = [cp, ...coupons];
                    setCoupons(next);
                    await idbSet('coupons_v5', next);
                    setNewCouponForm({ ...newCouponForm, code: '' });
                    showToast('تمت إضافة الكوبون');
                  }}
                  className="flex gap-2"
                >
                  <input value={newCouponForm.code} onChange={(e) => setNewCouponForm({ ...newCouponForm, code: e.target.value })} placeholder="كود الخصم" className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 uppercase font-bold" />
                  <input type="number" value={newCouponForm.discountPercent} onChange={(e) => setNewCouponForm({ ...newCouponForm, discountPercent: e.target.value })} className="w-24 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                  <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-black cursor-pointer">+ إضافة</button>
                </form>

                <div className="space-y-2">
                  {coupons
                    .filter((c) => !c.singleUse && !String(c.code || '').startsWith('NEXT-'))
                    .map((cp) => (
                      <div key={cp.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                        <div>
                          <span className="font-black text-slate-900">{cp.code}</span>
                          <span className="text-xs text-emerald-700 font-bold mr-2">خصم {cp.discountPercent || 0}%</span>
                        </div>
                        <span className="px-2.5 py-1 rounded-xl bg-blue-50 text-blue-800 font-black text-xs">
                          مرات الاستخدام: {Number(cp.usageCount || 0)}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {adminSubTab === 'orders' && (
              <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 font-black text-xs flex items-center gap-2">
                    <span>إجمالي الطلبات المسلمة ({deliveredOrdersDisplayCount}):</span>
                    <span className="text-emerald-700">{deliveredRevenueTotal} ج.م</span>
                    <button type="button" onClick={handleResetDeliveredCounter} className="px-2 py-0.5 rounded-lg bg-white border border-emerald-300 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer">
                      <RotateCcw className="w-3 h-3" />
                      <span>تصفير</span>
                    </button>
                  </div>
                  <button type="button" onClick={handleDeleteDeliveredOrders} className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف الطلبات المكتملة ({deliveredOrders.length})</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {cleanOrders.map(renderOrderCard)}
                </div>
              </div>
            )}

            {adminSubTab === 'settings' && (
              <div className="bg-white rounded-3xl border border-slate-200 p-5 max-w-2xl space-y-3">
                <input value={settings.platformName} onChange={(e) => setSettings({ ...settings, platformName: e.target.value })} placeholder="اسم المنصة" className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                <input value={settings.whatsappNumber} onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })} placeholder="رقم الواتساب" className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                <textarea rows={6} value={settings.whatsappMessageTemplate ?? DEFAULT_WHATSAPP_TEMPLATE} onChange={(e) => setSettings({ ...settings, whatsappMessageTemplate: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs" />
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-blue-600 text-white font-black text-xs cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>استيراد JSON</span>
                  <input type="file" accept=".json" onChange={handleImportBackup} className="hidden" />
                </label>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="bg-slate-950 text-slate-300 py-5 px-4 mt-8 text-xs flex flex-wrap items-center justify-between gap-3">
        <div className="font-black text-white">{safeText(settings.platformName)}</div>
        <div className="flex flex-wrap gap-2">
          {safeSocialLinks.map((soc) => (
            <a key={soc.id} href={soc.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-slate-200">
              {renderSocialIcon(`${soc.label} ${soc.url}`)}
              <span>{safeText(soc.label)}</span>
            </a>
          ))}
        </div>
      </footer>

      {isCartOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex justify-end">
          <div className="bg-white w-full max-w-lg h-full flex flex-col shadow-2xl">
            <div className="bg-slate-900 text-white px-4 py-3.5 flex items-center justify-between">
              <h3 className="font-black text-sm">السلة ({cart.length})</h3>
              <button type="button" onClick={() => setIsCartOpen(false)} className="p-1.5 rounded-xl bg-white/15 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
              {cart.map((item) => (
                <div key={item.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div>
                    <div className="font-black">{safeText(item.title)}</div>
                    <div className="text-blue-600 font-bold">{item.price} ج.م</div>
                  </div>
                  <button type="button" onClick={() => removeFromCart(item.id)} className="p-2 rounded-xl bg-rose-50 text-rose-700 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
              <div className="flex gap-2">
                <input value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="كود الخصم" className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 uppercase" />
                <button type="button" onClick={handleApplyCoupon} className="px-3.5 py-2 rounded-xl bg-slate-900 text-white font-bold cursor-pointer">تطبيق</button>
              </div>
              {activeCheckoutFields.map((fld) => (
                <input
                  key={fld.id}
                  type="text"
                  placeholder={`${safeText(fld.label)}${fld.required ? ' *' : ''}`}
                  value={getFieldValue(fld)}
                  onChange={(e) => setFieldValue(fld, e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
              ))}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="flex justify-between"><span>الإجمالي:</span><span>{cartCalculations.subtotal} ج.م</span></div>
                {cartCalculations.activeDiscount > 0 && <div className="flex justify-between text-emerald-700 font-bold"><span>{cartCalculations.discountLabel}:</span><span>-{cartCalculations.activeDiscount} ج.م</span></div>}
                <div className="flex justify-between font-black text-sm pt-1 border-t"><span>الصافي:</span><span className="text-blue-600">{cartCalculations.total} ج.م</span></div>
              </div>
            </div>
            {cart.length > 0 && (
              <div className="p-3.5 border-t bg-white">
                <button type="button" disabled={isSubmittingOrder} onClick={handleCheckoutWhatsApp} className="w-full py-3 rounded-2xl bg-emerald-600 disabled:opacity-60 text-white font-black cursor-pointer">
                  {isSubmittingOrder ? 'جاري تسجيل الطلب...' : 'تأكيد الطلب وإرساله عبر واتساب'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {lastSubmittedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 text-center space-y-3">
            <h3 className="font-black text-lg">تم تسجيل طلبك ({lastSubmittedOrder.orderId})</h3>
            {lastSubmittedOrder.nextCoupon && (
              <button type="button" onClick={() => copyTextToClipboard(lastSubmittedOrder.nextCoupon, 'تم نسخ الكوبون')} className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white font-black text-xs cursor-pointer">
                كوبون الطلب القادم: {lastSubmittedOrder.nextCoupon}
              </button>
            )}
            <a href={lastSubmittedOrder.waUrl} target="_blank" rel="noreferrer" className="block w-full py-3 rounded-2xl bg-emerald-600 text-white font-black">فتح واتساب</a>
            <button type="button" onClick={() => setLastSubmittedOrder(null)} className="w-full py-2 rounded-xl bg-slate-100 font-bold text-xs cursor-pointer">إغلاق</button>
          </div>
        </div>
      )}

      {isContactModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-black">تواصل معنا</h3>
              <button type="button" onClick={() => setIsContactModalOpen(false)} className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <a href={`https://wa.me/${String(settings.whatsappNumber || '').replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="block w-full p-3 rounded-2xl bg-emerald-600 text-white font-black text-center">واتساب الإدارة</a>
          </div>
        </div>
      )}

      {isAdminModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-black">دخول لوحة الإدارة</h3>
              <button type="button" onClick={() => { setIsAdminModalOpen(false); setShowAdminPin(false); }} className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <button type="button" onClick={handleGoogleAdminSignIn} className="w-full py-2.5 rounded-2xl bg-slate-900 text-amber-300 font-black text-xs cursor-pointer">تسجيل الدخول بحساب جوجل للمدير</button>
            <form onSubmit={handleAdminLogin} className="space-y-2.5">
              <div className="relative">
                <input type={showAdminPin ? 'text' : 'password'} required value={adminPinInput} onChange={(e) => setAdminPinInput(e.target.value)} placeholder="رمز المرور" className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50" />
                <button type="button" onClick={() => setShowAdminPin((p) => !p)} className="absolute left-2.5 top-1/2 -translate-y-1/2 cursor-pointer">
                  {showAdminPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-black cursor-pointer">دخول لوحة التحكم</button>
            </form>
          </div>
        </div>
      )}

      {previewProduct && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className={`bg-white overflow-hidden shadow-2xl flex flex-col ${isSampleFullscreen ? 'fixed inset-0 w-full h-full rounded-none' : 'rounded-3xl max-w-3xl w-full my-auto max-h-[92vh]'}`}>
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
              <h3 className="font-black text-sm truncate">{safeText(previewProduct.title)}</h3>
              <div className="flex gap-1.5">
                <button type="button" onClick={() => setIsSampleFullscreen((f) => !f)} className="px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 text-xs font-black cursor-pointer">{isSampleFullscreen ? 'تصغير' : 'ملء الشاشة'}</button>
                <button type="button" onClick={() => { setPreviewProduct(null); setIsSampleFullscreen(false); setPreviewMode('auto'); }} className="p-1.5 rounded-xl bg-white/15 cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
              {(() => {
                const rawCov = previewProduct.coverImage || previewProduct.coverUrl || '';
                const gallery = [...(rawCov ? [rawCov] : []), ...(previewProduct.sampleImages || [])].map(resolveDirectImageUrl).filter(Boolean);
                const pdfUrl = resolveDirectImageUrl(previewProduct.samplePdfUrl || '');
                const hasPdf = Boolean(pdfUrl);
                const hasImgs = gallery.length > 0;
                const view = previewMode === 'pdf' && hasPdf ? 'pdf' : previewMode === 'images' && hasImgs ? 'images' : hasPdf && !hasImgs ? 'pdf' : hasImgs ? 'images' : 'none';

                return (
                  <div className="space-y-3">
                    {hasPdf && hasImgs && (
                      <div className="flex gap-2 p-1 rounded-2xl bg-slate-100">
                        <button type="button" onClick={() => setPreviewMode('pdf')} className={`flex-1 py-2 rounded-xl text-xs font-black cursor-pointer ${view === 'pdf' ? 'bg-rose-600 text-white' : ''}`}>عينة PDF</button>
                        <button type="button" onClick={() => setPreviewMode('images')} className={`flex-1 py-2 rounded-xl text-xs font-black cursor-pointer ${view === 'images' ? 'bg-blue-600 text-white' : ''}`}>صور المعاينة ({gallery.length})</button>
                      </div>
                    )}
                    {view === 'pdf' && hasPdf && <InlinePdfCanvasViewer pdfUrl={pdfUrl} fullscreen={isSampleFullscreen} />}
                    {view === 'images' && hasImgs && (
                      <div
                        onTouchStart={(e) => { touchStartXRef.current = e.touches?.[0]?.clientX ?? null; }}
                        onTouchEnd={(e) => {
                          const s = touchStartXRef.current;
                          const endX = e.changedTouches?.[0]?.clientX ?? null;
                          touchStartXRef.current = null;
                          if (s !== null && endX !== null && gallery.length > 1 && Math.abs(endX - s) > 35) {
                            setActiveSampleIndex((i) => (endX > s ? (i > 0 ? i - 1 : gallery.length - 1) : (i < gallery.length - 1 ? i + 1 : 0)));
                          }
                        }}
                        className="relative rounded-2xl overflow-hidden bg-slate-950 flex items-center justify-center touch-pan-y"
                      >
                        <img src={gallery[activeSampleIndex] || gallery[0]} alt="" className="w-full max-h-96 object-contain" />
                        {gallery.length > 1 && (
                          <>
                            <button type="button" onClick={() => setActiveSampleIndex((i) => (i > 0 ? i - 1 : gallery.length - 1))} className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-slate-900 flex items-center justify-center cursor-pointer"><ChevronRight className="w-5 h-5" /></button>
                            <button type="button" onClick={() => setActiveSampleIndex((i) => (i < gallery.length - 1 ? i + 1 : 0))} className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-slate-900 flex items-center justify-center cursor-pointer"><ChevronLeft className="w-5 h-5" /></button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
              {settings.generalNoticePosition === 'top' && renderGeneralNoticeBox()}
              {settings.tipNoticePosition === 'above-desc' && renderProductTipBox(previewProduct.tipText, false)}
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{safeText(previewProduct.description)}</p>
              {(settings.tipNoticePosition === 'below-desc' || !settings.tipNoticePosition) && renderProductTipBox(previewProduct.tipText, false)}
              {(settings.generalNoticePosition === 'bottom' || !settings.generalNoticePosition) && renderGeneralNoticeBox()}
              {settings.tipNoticePosition === 'before-actions' && renderProductTipBox(previewProduct.tipText, false)}
              <div className="flex items-center justify-between pt-2 border-t">
                <span className="font-black text-blue-600 text-xl">{previewProduct.price} ج.م</span>
                <button type="button" onClick={() => { addToCart(previewProduct, 'product'); setPreviewProduct(null); }} className="px-4 py-2 rounded-xl bg-blue-600 text-white font-black text-xs cursor-pointer">أضف للسلة</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <PlatformErrorBoundary>
      <MuzakkiratiPlatformContent />
    </PlatformErrorBoundary>
  );
}
