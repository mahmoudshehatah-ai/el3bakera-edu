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
              type="button"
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
