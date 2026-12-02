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
  { id: 'cp_m20', code: 'M20', discountPercent: 15, maxDiscount: 200, active: true },
  { id: 'cp_next15', code: 'NEXT15', discountPercent: 15, maxDiscount: 200, active: true },
  { id: 'cp_vip7906', code: 'VIP7906', discountPercent: 20, maxDiscount: 250, active: true }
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

  const [toast, setToast] = useState(null);
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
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
  const visibleProducts = useMemo(
    () => (Array.isArray(products) ? products : DEFAULT_PRODUCTS).filter((p) => p && !p.hidden),
    [products]
  );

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
    filtered.sort((a, b) => (new Date(b.createdAt || 0).getTime() || 0) - (new Date(a.createdAt || 0).getTime() || 0));
    return filtered;
  }, [orders]);

  const deliveredOrders = useMemo(
    () => cleanOrders.filter((o) => String(o.status || '').includes('تم التسليم')),
    [cleanOrders]
  );

  const deliveredRevenueTotal = useMemo(() => {
    const recorded = Number(settings.deliveredRevenueRecorded || 0);
    const currentVisibleSum = deliveredOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    return Math.max(0, Math.max(recorded, currentVisibleSum) - Number(settings.deliveredRevenueOffset || 0));
  }, [deliveredOrders, settings.deliveredRevenueRecorded, settings.deliveredRevenueOffset]);

  const deliveredOrdersDisplayCount = useMemo(
    () => Math.max(Number(settings.deliveredCountRecorded || 0), deliveredOrders.length),
    [deliveredOrders.length, settings.deliveredCountRecorded]
  );

  const isOrderNew = (ord) => {
    if (!ord?.id || seenOrderIds.includes(ord.id)) return false;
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
      window.history.pushState({ tab: newTab }, '', newTab === 'admin' ? '#admin' : `#${newTab}`);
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
    if (nextTab === 'admin' && !isAdminAuthenticated) nextTab = 'home';
    setActiveTab(nextTab);
    try {
      localStorage.setItem('el3bakera_active_tab', nextTab);
    } catch {}
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    const onPopState = () => handleMobileAndUiBack();
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  });

  useEffect(() => {
    if (!auth) return;
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
      const loggedOut = localStorage.getItem('el3bakera_explicit_logout') === 'true';
      if (u && isAuthorizedAdminEmail(u.email) && !loggedOut) {
        setIsAdminAuthenticated(true);
        try {
          localStorage.setItem('el3bakera_admin_auth', 'true');
        } catch {}
      } else if (!u) {
        signInAnonymously(auth).catch(() => {});
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!db) return;
    let cachedMedia = null;
    const getMedia = async () => {
      if (cachedMedia) return cachedMedia;
      const map = {};
      try {
        const snap = await getDocs(collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config'));
        snap.forEach((d) => {
          if (d.id.startsWith('media_') && d.data()?.dataUrl) map[d.id] = d.data().dataUrl;
        });
      } catch {}
      cachedMedia = map;
      return map;
    };

    const unsubMain = onSnapshot(
      doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config', 'main'),
      async (snap) => {
        if (!snap.exists() || isSavingRef.current) return;
        const data = snap.data();
        const mediaMap = await getMedia();
        setSettings((prev) => {
          const merged = {
            ...prev,
            ...data,
            logoImage: String(data.logoImage || '').trim() || mediaMap.media_logoImage || prev.logoImage || '',
            heroBgImage: String(data.heroBgImage || '').trim() || mediaMap.media_heroBgImage || prev.heroBgImage || ''
          };
          idbSet('settings_v5', merged);
          safeLocalSet('el3bakera_settings_v5', merged);
          return merged;
        });
      }
    );

    const unsubProds = onSnapshot(
      collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'notebooks'),
      async (snap) => {
        if (snap.empty || isSavingRef.current) return;
        const mediaMap = await getMedia();
        const list = snap.docs.map((d) => {
          const item = { id: d.id, ...d.data() };
          const cov = item.coverImage || item.coverUrl || mediaMap[`media_prod_cover_${item.id}`] || '';
          const samples = Array.isArray(item.sampleImages) && item.sampleImages.length > 0 ? item.sampleImages : [];
          for (let i = 0; i < 12; i++) {
            if (mediaMap[`media_prod_sample_${item.id}_${i}`] && !samples.includes(mediaMap[`media_prod_sample_${item.id}_${i}`])) {
              samples.push(mediaMap[`media_prod_sample_${item.id}_${i}`]);
            }
          }
          return { ...item, coverImage: cov, coverUrl: cov, sampleImages: samples };
        });
        setProducts(list);
        idbSet('products_v5', list);
        safeLocalSet('el3bakera_products_v5', stripHeavyProductMedia(list));
      }
    );

    const unsubBundles = onSnapshot(collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'bundles'), (snap) => {
      if (!snap.empty && !isSavingRef.current) {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setBundles(list);
        idbSet('bundles_v5', list);
      }
    });

    const unsubCoupons = onSnapshot(collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons'), (snap) => {
      if (!snap.empty && !isSavingRef.current) {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setCoupons(list);
        idbSet('coupons_v5', list);
      }
    });

    return () => {
      unsubMain();
      unsubProds();
      unsubBundles();
      unsubCoupons();
    };
  }, [user]);

  useEffect(() => {
    if (!db || (activeTab !== 'admin' && activeTab !== 'track')) return;
    return onSnapshot(collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'orders'), (snap) => {
      if (!snap.empty) {
        setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
    });
  }, [activeTab]);

  const saveSettings = async (updated) => {
    isSavingRef.current = true;
    const next = { ...updated };
    setSettings(next);
    await idbSet('settings_v5', next);
    safeLocalSet('el3bakera_settings_v5', next);
    if (db) {
      try {
        const { logoImage, heroBgImage, ...light } = next;
        await setDoc(doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config', 'main'), {
          ...light,
          logoImage: isDirectOrLocalAssetUrl(logoImage) ? logoImage : '',
          heroBgImage: isDirectOrLocalAssetUrl(heroBgImage) ? heroBgImage : ''
        }, { merge: true });
        await saveMediaAssetToCloud(db, PRIMARY_APP_ID, 'logoImage', isDirectOrLocalAssetUrl(logoImage) ? '' : logoImage);
        await saveMediaAssetToCloud(db, PRIMARY_APP_ID, 'heroBgImage', isDirectOrLocalAssetUrl(heroBgImage) ? '' : heroBgImage);
      } catch {}
    }
    setTimeout(() => { isSavingRef.current = false; }, 1500);
  };

  const saveProductToCloud = async (prod) => {
    if (!db) return;
    isSavingRef.current = true;
    try {
      const { sampleImages, coverImage, coverUrl, ...light } = prod;
      const cleanCov = String(coverImage || coverUrl || '').trim();
      const isDirectCov = isDirectOrLocalAssetUrl(cleanCov);
      const imgs = Array.isArray(sampleImages) ? sampleImages.map(resolveDirectImageUrl).filter(Boolean) : [];
      await setDoc(doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'notebooks', prod.id), {
        ...light,
        coverImage: isDirectCov ? cleanCov : '',
        coverUrl: isDirectCov ? cleanCov : '',
        sampleImages: imgs.filter(isDirectOrLocalAssetUrl)
      }, { merge: true });
      await saveMediaAssetToCloud(db, PRIMARY_APP_ID, `prod_cover_${prod.id}`, isDirectCov ? '' : cleanCov);
      const uploaded = imgs.filter((s) => !isDirectOrLocalAssetUrl(s)).slice(0, 12);
      for (let i = 0; i < uploaded.length; i++) {
        await saveMediaAssetToCloud(db, PRIMARY_APP_ID, `prod_sample_${prod.id}_${i}`, uploaded[i]);
      }
    } catch {}
    setTimeout(() => { isSavingRef.current = false; }, 1500);
  };

  const cartCalculations = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + Number(item.price || 0), 0);
    const standaloneNotes = cart.filter((item) => item.itemType !== 'bundle');
    const standaloneSubtotal = standaloneNotes.reduce((sum, item) => sum + Number(item.price || 0), 0);
    const eligibleCount = settings.bulkIncludeBundles ? cart.length : standaloneNotes.length;
    const eligibleAmount = settings.bulkIncludeBundles ? subtotal : standaloneSubtotal;

    let bulkDiscount = 0;
    let activeTier = null;
    if (settings.bulkDiscountEnabled !== false && eligibleAmount > 0) {
      const tiers = (settings.bulkTiers || DEFAULT_BULK_TIERS)
        .filter((t) => t && t.enabled !== false && eligibleCount >= Number(t.minItems || 2))
        .sort((a, b) => Number(b.minItems || 0) - Number(a.minItems || 0));
      if (tiers.length > 0) {
        activeTier = tiers[0];
        const raw = activeTier.discountType === 'fixed'
          ? Number(activeTier.discountValue || 0)
          : Math.round((eligibleAmount * Number(activeTier.discountValue || 0)) / 100);
        bulkDiscount = Number(activeTier.maxDiscount || 0) > 0 ? Math.min(raw, Number(activeTier.maxDiscount)) : raw;
      }
    }

    let couponDiscount = 0;
    if (appliedCoupon && !appliedCoupon.used) {
      const base = appliedCoupon.allowWithBundles ? subtotal : standaloneSubtotal;
      if (base > 0) {
        const raw = appliedCoupon.discountType === 'fixed'
          ? Number(appliedCoupon.fixedAmount || 0)
          : Math.round((base * Number(appliedCoupon.discountPercent || 0)) / 100);
        couponDiscount = Number(appliedCoupon.maxDiscount || 0) > 0 ? Math.min(raw, Number(appliedCoupon.maxDiscount)) : raw;
      }
    }

    const activeDiscount = Math.min(subtotal, Math.max(bulkDiscount, couponDiscount));
    const discountLabel = couponDiscount >= bulkDiscount && couponDiscount > 0
      ? `خصم كوبون (${appliedCoupon?.code})`
      : activeTier?.title || 'عرض تعدد المذكرات';

    return {
      subtotal,
      activeDiscount,
      discountLabel,
      total: Math.max(0, subtotal - activeDiscount),
      qualifiesForNextCoupon: settings.nextOrderCouponEnabled !== false && cart.length >= Math.max(1, Number(settings.nextOrderCouponMinItems || 1))
    };
  }, [cart, appliedCoupon, settings]);

  const handleCheckoutWhatsApp = async () => {
    if (isSubmittingOrderRef.current || isSubmittingOrder || cart.length === 0) return;
    isSubmittingOrderRef.current = true;
    setIsSubmittingOrder(true);
    try {
      const snapshotCart = [...cart];
      const snapshotCalc = { ...cartCalculations };
      const teacherNameVal = String(dynamicFieldValues.fld_teacher || customerForm.teacherName || '').trim() || 'غير محدد';
      const phone1Val = String(dynamicFieldValues.fld_phone1 || customerForm.phone1 || '').trim();
      const seriesNameVal = String(dynamicFieldValues.fld_series || customerForm.seriesName || '').trim();
      const phone2Val = String(dynamicFieldValues.fld_phone2 || customerForm.phone2 || '').trim();
      const textLogoVal = String(dynamicFieldValues.fld_logo || customerForm.textLogo || '').trim();
      const notesVal = String(dynamicFieldValues.fld_notes || customerForm.notes || '').trim();

      let nextCoupons = [...coupons];
      if (appliedCoupon) {
        nextCoupons = nextCoupons.map((c) =>
          c.id === appliedCoupon.id
            ? { ...c, usageCount: Number(c.usageCount || 0) + 1, ...(c.singleUse ? { used: true, active: false } : {}) }
            : c
        );
        setCoupons(nextCoupons);
        await idbSet('coupons_v5', nextCoupons);
      }

      let generatedNextCoupon = '';
      if (snapshotCalc.qualifiesForNextCoupon) {
        generatedNextCoupon = `NEXT-${String(phone1Val || 'EDU').replace(/\D/g, '').slice(-3) || 'EDU'}${Math.floor(1000 + Math.random() * 9000)}`;
        const nextObj = {
          id: `cp_next_${Date.now()}`,
          code: generatedNextCoupon,
          discountType: settings.nextOrderCouponDiscountType || 'percent',
          discountPercent: Number(settings.nextOrderCouponValue ?? 10),
          maxDiscount: Number(settings.nextOrderCouponMaxDiscount ?? 150),
          singleUse: true,
          used: false,
          active: true
        };
        nextCoupons = [nextObj, ...nextCoupons];
        setCoupons(nextCoupons);
        await idbSet('coupons_v5', nextCoupons);
      }

      const orderId = `ORD-${Date.now().toString().slice(-6)}`;
      const newOrder = {
        id: orderId,
        recordType: 'notebook_order',
        teacherName: teacherNameVal,
        phone1: phone1Val,
        phone2: phone2Val,
        seriesName: seriesNameVal,
        textLogo: textLogoVal,
        notes: notesVal,
        nextOrderCoupon: generatedNextCoupon,
        extraFields: dynamicFieldValues,
        items: snapshotCart.map((i) => ({ id: i.id, title: i.title, price: i.price })),
        subtotal: snapshotCalc.subtotal,
        discount: snapshotCalc.activeDiscount,
        total: snapshotCalc.total,
        status: 'طلب جديد — قيد المراجعة والتجهيز',
        createdAt: new Date().toISOString()
      };

      setOrders((prev) => [newOrder, ...prev]);
      if (db) {
        await setDoc(doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'orders', orderId), newOrder).catch(() => {});
      }

      const itemsLines = snapshotCart.map((i, idx) => `• ${idx + 1}. ${i.title} (${i.price} ج.م)`).join('\n');
      const msg = [
        `السلام عليكم، طلب جديد من *${safeText(settings.platformName)}*`,
        `*رقم الطلب:* ${orderId}`,
        `*اسم المعلم:* ${teacherNameVal}`,
        `*اسم السلسلة:* ${seriesNameVal || 'غير محدد'}`,
        `*رقم الهاتف:* ${phone1Val || 'غير محدد'}${phone2Val ? ` / ${phone2Val}` : ''}`,
        `*الشعار:* ${textLogoVal || 'غير محدد'}`,
        notesVal ? `*ملاحظات:* ${notesVal}` : '',
        `*━━━━━━━━━━━━━━━━━━━━*`,
        `*📚 المذكرات المطلوبة:*\n${itemsLines}`,
        `*━━━━━━━━━━━━━━━━━━━━*`,
        `*الصافي المطلوب:* ${snapshotCalc.total} ج.م`
      ].filter(Boolean).join('\n');

      const waUrl = `https://wa.me/${String(settings.whatsappNumber || '').replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`;
      setLastSubmittedOrder({ orderId, waUrl, total: snapshotCalc.total, nextCoupon: generatedNextCoupon });
      setCart([]);
      setAppliedCoupon(null);
      setCouponInput('');
      setIsCartOpen(false);
      showToast('تم تسجيل الطلب مرة واحدة بنجاح');
    } finally {
      setTimeout(() => {
        isSubmittingOrderRef.current = false;
        setIsSubmittingOrder(false);
      }, 1500);
    }
  };

  const renderOrderCardContent = (ord) => {
    const details = extractOrderDetails(ord);
    const ordItems = Array.isArray(ord.items) ? ord.items : [];
    const isNew = isAdminAuthenticated && isOrderNew(ord);

    return (
      <div
        key={ord.id}
        onClick={() => markOrderAsReviewed(ord.id)}
        className={`p-4 rounded-2xl border space-y-2.5 ${
          isNew ? 'bg-amber-50/80 border-2 border-amber-400 shadow-md' : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-black text-slate-900">{ord.id}</span>
          <span className="text-xs text-slate-600">{formatOrderDateSafe(ord.createdAt)}</span>
        </div>

        <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 space-y-1.5 leading-relaxed">
          <div>
            <span className="font-black text-slate-900">اسم المعلم:</span> {details.teacherName}
            {' / '}
            <span className="font-black text-slate-900">اسم السلسلة:</span> {details.seriesName}
            {' / '}
            <span className="font-black text-slate-900">رقم الهاتف:</span> {details.phonesList.join(' - ') || 'غير محدد'}
            {' / '}
            <span className="font-black text-slate-900">الشعار:</span>{' '}
            {details.logoImgSrc ? (
              <span className="inline-flex items-center gap-1.5 align-middle">
                <img src={details.logoImgSrc} alt="شعار" className="w-7 h-7 rounded object-contain border inline-block" />
                {details.textLogo !== 'غير محدد' && <span>({details.textLogo})</span>}
              </span>
            ) : (
              details.textLogo
            )}
          </div>
          {details.notes && (
            <div className="text-amber-900 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 font-bold">
              ملاحظات: {details.notes}
            </div>
          )}
        </div>

        {ordItems.length > 0 && (
          <div className="p-2.5 rounded-xl bg-white border border-blue-200/80 space-y-1 text-xs">
            <div className="font-black text-blue-950">المذكرات المطلوبة ({ordItems.length}):</div>
            {ordItems.map((it, idx) => (
              <div key={it.id || idx} className="flex items-center justify-between font-bold text-slate-800">
                <span>{idx + 1}. {safeText(it.title || it.name, 'مذكرة')}</span>
                <span className="text-blue-600 font-black">{it.price || 0} ج.م</span>
              </div>
            ))}
          </div>
        )}

        <div className="text-xs font-black text-blue-700">الإجمالي: {ord.total || 0} ج.م</div>
      </div>
    );
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[#f4f6fa] text-slate-900 flex flex-col text-xs sm:text-[15px]">
      {toast && (
        <div className="fixed bottom-4 right-4 z-[100] bg-emerald-600 text-white px-4 py-2.5 rounded-2xl shadow-xl font-black text-xs">
          {toast.message}
        </div>
      )}

      <header className="sticky top-0 z-40 bg-white border-b border-slate-200 px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
        <div
          onClick={() => {
            navigateToTabWithHistory('home');
            logoTapCountRef.current += 1;
            clearTimeout(logoTapTimerRef.current);
            logoTapTimerRef.current = setTimeout(() => { logoTapCountRef.current = 0; }, 2000);
            if (logoTapCountRef.current >= 5) {
              logoTapCountRef.current = 0;
              if (isAdminAuthenticated) navigateToTabWithHistory('admin');
              else setIsAdminModalOpen(true);
            }
          }}
          className="flex items-center gap-2 cursor-pointer font-black text-slate-900 text-sm sm:text-lg truncate"
        >
          <img src={settings.logoImage || DEFAULT_LOGO_SVG} alt="" className="w-8 h-8 rounded-xl object-cover border" />
          <span className="truncate">{safeText(settings.platformName)}</span>
        </div>

        <nav className="flex items-center gap-1 sm:gap-2">
          <button type="button" onClick={() => navigateToTabWithHistory('home')} className={`px-2.5 py-1.5 rounded-xl font-bold text-xs cursor-pointer ${activeTab === 'home' ? 'bg-blue-600 text-white' : 'bg-slate-100'}`}>الرئيسية</button>
          <button type="button" onClick={() => navigateToTabWithHistory('library')} className={`px-2.5 py-1.5 rounded-xl font-bold text-xs cursor-pointer ${activeTab === 'library' ? 'bg-blue-600 text-white' : 'bg-slate-100'}`}>المذكرات</button>
          <button type="button" onClick={() => navigateToTabWithHistory('track')} className={`px-2.5 py-1.5 rounded-xl font-bold text-xs cursor-pointer inline-flex items-center gap-1 ${activeTab === 'track' ? 'bg-blue-600 text-white' : 'bg-slate-100'}`}>
            <span>الطلبات</span>
            {isAdminAuthenticated && newOrdersCount > 0 && <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-black">{newOrdersCount}</span>}
          </button>
          {isAdminAuthenticated && (
            <button type="button" onClick={() => navigateToTabWithHistory('admin')} className={`px-2.5 py-1.5 rounded-xl font-black text-xs cursor-pointer ${activeTab === 'admin' ? 'bg-slate-900 text-amber-400' : 'bg-amber-100 text-amber-950'}`}>الإدارة</button>
          )}
          <button type="button" onClick={() => setIsCartOpen(true)} className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-black text-xs cursor-pointer">
            السلة ({cart.length})
          </button>
        </nav>
      </header>

      {activeTab !== 'home' && (
        <div className="max-w-7xl mx-auto w-full px-3 sm:px-6 pt-3">
          <button
            type="button"
            onClick={handleMobileAndUiBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-black shadow-2xs cursor-pointer touch-manipulation"
          >
            <ArrowRight className="w-4 h-4" />
            <span>رجوع للخلف</span>
          </button>
        </div>
      )}

      <main className="flex-1 max-w-7xl mx-auto w-full px-3 sm:px-6 py-4 sm:py-6 space-y-6">
        {(activeTab === 'home' || activeTab === 'library') && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {visibleProducts.map((prod) => (
              <div key={prod.id} className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm flex flex-col justify-between">
                <div
                  onClick={() => {
                    setPreviewProduct(prod);
                    setActiveSampleIndex(0);
                    setIsSampleFullscreen(false);
                    setPreviewMode('auto');
                  }}
                  className="aspect-[4/3] bg-slate-900 cursor-pointer overflow-hidden relative"
                >
                  {resolveDirectImageUrl(prod.coverImage || prod.coverUrl) ? (
                    <img src={resolveDirectImageUrl(prod.coverImage || prod.coverUrl)} alt={prod.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white font-black p-4 text-center">{safeText(prod.title)}</div>
                  )}
                </div>
                <div className="p-4 space-y-3">
                  <h3 className="font-black text-base text-slate-900">{safeText(prod.title)}</h3>
                  <p className="text-xs text-slate-600 line-clamp-2">{safeText(prod.description)}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="font-black text-blue-600 text-lg">{prod.price} ج.م</span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewProduct(prod);
                          setActiveSampleIndex(0);
                          setIsSampleFullscreen(false);
                          setPreviewMode('auto');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 font-bold text-xs cursor-pointer"
                      >
                        معاينة
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (cart.some((c) => c.id === prod.id)) return showToast('مضافة بالفعل');
                          setCart((prev) => [...prev, { ...prod, itemType: 'product' }]);
                          showToast('تمت الإضافة للسلة');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-black text-xs cursor-pointer"
                      >
                        أضف للسلة
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'track' && (
          <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
            <h2 className="font-black text-lg">تتبع الطلبات</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input value={trackOrderId} onChange={(e) => setTrackOrderId(e.target.value)} placeholder="رقم الطلب" className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs" />
              <input value={trackPhone} onChange={(e) => setTrackPhone(e.target.value)} placeholder="رقم الهاتف" className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs" />
            </div>
            {(trackPhone.trim().length >= 3 || trackOrderId.trim().length >= 2) &&
              cleanOrders
                .filter((o) => (!trackPhone.trim() || String(o.phone1 || '').includes(trackPhone.trim())) && (!trackOrderId.trim() || String(o.id || '').toLowerCase().includes(trackOrderId.trim().toLowerCase())))
                .map(renderOrderCardContent)}
          </div>
        )}

        {activeTab === 'admin' && isAdminAuthenticated && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-white p-4 rounded-2xl">
              <div className="font-black text-sm">لوحة الإدارة</div>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => setAdminSubTab('products')} className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${adminSubTab === 'products' ? 'bg-blue-600 text-white' : 'bg-white/10'}`}>المذكرات</button>
                <button type="button" onClick={() => setAdminSubTab('coupons')} className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${adminSubTab === 'coupons' ? 'bg-blue-600 text-white' : 'bg-white/10'}`}>الكوبونات</button>
                <button type="button" onClick={() => setAdminSubTab('orders')} className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${adminSubTab === 'orders' ? 'bg-blue-600 text-white' : 'bg-white/10'}`}>الطلبات ({cleanOrders.length})</button>
                <button
                  type="button"
                  onClick={async () => {
                    setIsAdminAuthenticated(false);
                    try {
                      localStorage.setItem('el3bakera_explicit_logout', 'true');
                      localStorage.removeItem('el3bakera_admin_auth');
                      if (auth) await signOut(auth);
                    } catch {}
                    setActiveTab('home');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-black cursor-pointer"
                >
                  خروج
                </button>
              </div>
            </div>

            {adminSubTab === 'products' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!productForm.title.trim()) return;
                  const cov = resolveDirectImageUrl(productForm.coverImageUrlInput) || productForm.coverImage || productForm.coverUrl || '';
                  const prodObj = {
                    ...productForm,
                    id: editingProductId || `nb_${Date.now()}`,
                    coverImage: cov,
                    coverUrl: cov,
                    samplePdfUrl: String(productForm.samplePdfUrl || '').trim(),
                    price: Number(productForm.price || 0),
                    oldPrice: Number(productForm.oldPrice || 0),
                    pagesCount: Number(productForm.pagesCount || 0)
                  };
                  const next = editingProductId ? products.map((p) => (p.id === editingProductId ? prodObj : p)) : [prodObj, ...products];
                  setProducts(next);
                  await idbSet('products_v5', next);
                  await saveProductToCloud(prodObj);
                  setEditingProductId(null);
                  showToast('تم حفظ المذكرة');
                }}
                className="bg-white rounded-3xl border border-slate-200 p-5 max-w-xl space-y-3"
              >
                <h3 className="font-black text-base">إضافة / تعديل مذكرة</h3>
                <input required value={productForm.title} onChange={(e) => setProductForm({ ...productForm, title: e.target.value })} placeholder="عنوان المذكرة" className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} placeholder="السعر" className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                  <input type="number" value={productForm.pagesCount} onChange={(e) => setProductForm({ ...productForm, pagesCount: e.target.value })} placeholder="عدد الصفحات" className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                </div>
                <input value={productForm.coverImageUrlInput} onChange={(e) => setProductForm({ ...productForm, coverImageUrlInput: e.target.value })} placeholder="مسار الغلاف (/images/... أو رابط)" dir="ltr" className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-left" />
                <input value={productForm.samplePdfUrl} onChange={(e) => setProductForm({ ...productForm, samplePdfUrl: e.target.value })} placeholder="مسار عينة PDF (/samples/... أو رابط)" dir="ltr" className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-left" />
                <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-black cursor-pointer">حفظ المذكرة</button>
              </form>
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
                    if (db) await setDoc(doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons', cp.id), cp).catch(() => {});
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
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-4 rounded-2xl border border-slate-200">
                  <div className="font-black text-emerald-800">
                    إجمالي الطلبات المسلمة ({deliveredOrdersDisplayCount}): {deliveredRevenueTotal} ج.م
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await saveSettings({ ...settings, deliveredRevenueOffset: deliveredRevenueTotal });
                      showToast('تم تصفير العداد');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 font-black text-xs cursor-pointer"
                  >
                    تصفير العداد
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {cleanOrders.map(renderOrderCardContent)}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {isCartOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex justify-end">
          <div className="bg-white w-full max-w-md h-full flex flex-col p-4 sm:p-6 space-y-3 overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <h3 className="font-black text-base">السلة ({cart.length})</h3>
              <button type="button" onClick={() => setIsCartOpen(false)} className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            {cart.map((item) => (
              <div key={item.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="font-bold">{safeText(item.title)}</span>
                <span className="font-black text-blue-600">{item.price} ج.م</span>
              </div>
            ))}
            <div className="flex gap-2">
              <input value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="كود الخصم" className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 uppercase" />
              <button
                type="button"
                onClick={() => {
                  const found = coupons.find((c) => String(c.code || '').toUpperCase() === couponInput.trim().toUpperCase() && c.active !== false && !c.used);
                  if (!found) return showToast('كوبون غير صالح', 'error');
                  setAppliedCoupon(found);
                  showToast(`تم تطبيق ${found.code}`);
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-900 text-white font-bold cursor-pointer"
              >
                تطبيق
              </button>
            </div>
            {activeCheckoutFields.map((fld) => (
              <input
                key={fld.id}
                value={dynamicFieldValues[fld.id] ?? customerForm[fld.key] ?? ''}
                onChange={(e) => setDynamicFieldValues((prev) => ({ ...prev, [fld.id]: e.target.value }))}
                placeholder={safeText(fld.label)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
              />
            ))}
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 font-black flex justify-between">
              <span>الصافي المطلوب:</span>
              <span className="text-blue-600">{cartCalculations.total} ج.م</span>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                disabled={isSubmittingOrder}
                onClick={handleCheckoutWhatsApp}
                className="w-full py-3 rounded-2xl bg-emerald-600 text-white font-black cursor-pointer"
              >
                {isSubmittingOrder ? 'جاري التسجيل...' : 'تأكيد الطلب'}
              </button>
            )}
          </div>
        </div>
      )}

      {lastSubmittedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 text-center space-y-3">
            <h3 className="font-black text-lg">تم تسجيل الطلب ({lastSubmittedOrder.orderId})</h3>
            {lastSubmittedOrder.nextCoupon && (
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-950 font-black text-xs">
                كوبون الطلب القادم: {lastSubmittedOrder.nextCoupon}
              </div>
            )}
            <a href={lastSubmittedOrder.waUrl} target="_blank" rel="noreferrer" className="block w-full py-3 rounded-2xl bg-emerald-600 text-white font-black">
              إرسال عبر واتساب
            </a>
            <button type="button" onClick={() => setLastSubmittedOrder(null)} className="w-full py-2 rounded-xl bg-slate-100 font-bold text-xs cursor-pointer">
              إغلاق
            </button>
          </div>
        </div>
      )}

      {isAdminModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (adminPinInput.trim() === String(settings.adminPin || '7906').trim()) {
                setIsAdminAuthenticated(true);
                setIsAdminModalOpen(false);
                navigateToTabWithHistory('admin');
                setAdminPinInput('');
              } else {
                showToast('رمز المرور غير صحيح', 'error');
              }
            }}
            className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black">دخول الإدارة</h3>
              <button type="button" onClick={() => setIsAdminModalOpen(false)} className="p-1 rounded-lg bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="relative">
              <input
                type={showAdminPin ? 'text' : 'password'}
                value={adminPinInput}
                onChange={(e) => setAdminPinInput(e.target.value)}
                placeholder="رمز المرور"
                className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50"
              />
              <button type="button" onClick={() => setShowAdminPin((s) => !s)} className="absolute left-2.5 top-1/2 -translate-y-1/2 cursor-pointer">
                {showAdminPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-black cursor-pointer">دخول</button>
          </form>
        </div>
      )}

      {previewProduct && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className={`bg-white overflow-hidden shadow-2xl flex flex-col ${isSampleFullscreen ? 'fixed inset-0 w-full h-full rounded-none' : 'rounded-3xl max-w-3xl w-full my-auto max-h-[92vh]'}`}>
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
              <h3 className="font-black text-sm truncate">{safeText(previewProduct.title)}</h3>
              <div className="flex gap-1.5">
                <button type="button" onClick={() => setIsSampleFullscreen((f) => !f)} className="px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 text-xs font-black cursor-pointer">
                  {isSampleFullscreen ? 'تصغير' : 'ملء الشاشة'}
                </button>
                <button type="button" onClick={() => { setPreviewProduct(null); setIsSampleFullscreen(false); setPreviewMode('auto'); }} className="p-1.5 rounded-xl bg-white/15 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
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
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{safeText(previewProduct.description)}</p>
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
