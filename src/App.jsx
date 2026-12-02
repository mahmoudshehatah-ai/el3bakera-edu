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
  Trash2,
  Edit3,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Package,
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
  Truck,
  Star,
  UserCheck,
  Bell,
  Calendar,
  Send,
  RotateCcw,
  Save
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
*المذكرات المطلوبة:*
{items}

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

function normalizeBundlesList(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList.map((bnd, idx) => ({
    ...bnd,
    id: bnd.id || `bnd_${idx}`,
    title: safeText(bnd.title || bnd.name, `باقة ${idx + 1}`),
    subtitle: safeText(bnd.subtitle || bnd.description),
    price: Number(bnd.price ?? bnd.bundlePrice ?? 0),
    originalPrice: Number(bnd.originalPrice ?? bnd.oldPrice ?? 0),
    productIds: Array.isArray(bnd.productIds)
      ? bnd.productIds
      : Array.isArray(bnd.notebookIds)
      ? bnd.notebookIds
      : []
  }));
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
  return trimmed.startsWith('http') || trimmed.startsWith('/');
}

function resolveDirectImageUrl(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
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

// ============================================================================
// المكون الرئيسي للمنصة
// ============================================================================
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

  // مسودة إعدادات قابلة للتحرير داخل تبويب "الهوية والواجهة" ثم حفظها بزر واحد
  const [settingsDraft, setSettingsDraft] = useState(settings);

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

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
      return saved ? normalizeBundlesList(JSON.parse(saved)) : DEFAULT_BUNDLES;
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
  const touchStartXRef = useRef(null);

  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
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

  const newOrdersCount = useMemo(
    () => cleanOrders.filter((o) => isOrderNew(o)).length,
    [cleanOrders, seenOrderIds]
  );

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

  useEffect(() => {
    const onPopState = (event) => {
      const targetTab = event.state?.tab || 'home';
      setActiveTab(targetTab);
      try {
        localStorage.setItem('el3bakera_active_tab', targetTab);
      } catch {}
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMobileAndUiBack = () => {
    if (tabHistory.length > 1) {
      const nextHistory = tabHistory.slice(0, -1);
      const prevTab = nextHistory[nextHistory.length - 1] || 'home';
      setTabHistory(nextHistory);
      setActiveTab(prevTab);
      try {
        localStorage.setItem('el3bakera_active_tab', prevTab);
      } catch {}
    } else {
      setActiveTab('home');
      setTabHistory(['home']);
      try {
        localStorage.setItem('el3bakera_active_tab', 'home');
      } catch {}
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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
      if (Array.isArray(idbBundles) && idbBundles.length > 0) {
        setBundles(normalizeBundlesList(idbBundles));
      }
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

  const [newPaymentForm, setNewPaymentForm] = useState({
    label: '',
    value: '',
    visible: true
  });

  const [newStageName, setNewStageName] = useState('');
  const [newGradeName, setNewGradeName] = useState('');
  const [newGradeStageId, setNewGradeStageId] = useState('stg_prep');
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

  // قراءة رمز الإدارة من المستند المحمي admin_secrets عند اتصال المدير الرسمي بحساب جوجل
  useEffect(() => {
    if (!db || !user || !isAuthorizedAdminEmail(user.email)) return;
    let active = true;
    (async () => {
      try {
        const secretSnap = await getDocs(
          collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config')
        );
        if (!active) return;
        secretSnap.forEach((d) => {
          if (d.id === 'admin_secrets') {
            const secretPin = String(d.data()?.adminPin || '').trim();
            if (secretPin) {
              setSettings((prev) => {
                const next = { ...prev, adminPin: secretPin };
                idbSet('settings_v5', next);
                safeLocalSet('el3bakera_settings_v5', next);
                return next;
              });
            }
          }
        });
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, [user]);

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

    const settingsRef = doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config', 'main');
    const unsubSettings = onSnapshot(
      settingsRef,
      async (snap) => {
        setCloudSyncStatus('connected');
        if (snap.exists() && !isSavingRef.current) {
          const cloudData = snap.data();
          let mediaMap = {};
          try {
            const mediaSnap = await getDocs(
              collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config')
            );
            mediaSnap.forEach((mDoc) => {
              if (mDoc.id.startsWith('media_')) {
                const mData = mDoc.data();
                if (mData?.dataUrl) {
                  mediaMap[mDoc.id] = mData.dataUrl;
                }
              }
            });
          } catch {}

          // دعم قراءة الباقات المخزنة في cachedPackages إذا لم تكن متوفرة في مجموعة bundles
          if (Array.isArray(cloudData.cachedPackages) && cloudData.cachedPackages.length > 0) {
            setBundles((prevBundles) => {
              const normalizedCached = normalizeBundlesList(cloudData.cachedPackages);
              return prevBundles.length > 0 ? prevBundles : normalizedCached;
            });
          }

          setSettings((prev) => {
            const mergedCategories = (
              Array.isArray(cloudData.categories) && cloudData.categories.length > 0
                ? cloudData.categories
                : prev.categories || []
            ).map((cat) => {
              const existingCat = (prev.categories || []).find((c) => c.id === cat.id);
              const cloudCatCover =
                String(cat.coverImage || '').trim() ||
                String(mediaMap[`media_cat_${cat.id}`] || '').trim();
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

            const { adminPin: _ignoredPublicPin, ...safePublicCloudData } = cloudData;

            const merged = {
              ...prev,
              ...safePublicCloudData,
              adminPin: prev.adminPin || '7906',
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

          let mediaMap = {};
          try {
            const mediaSnap = await getDocs(
              collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config')
            );
            mediaSnap.forEach((mDoc) => {
              if (mDoc.id.startsWith('media_')) {
                const mData = mDoc.data();
                if (mData?.dataUrl) {
                  mediaMap[mDoc.id] = mData.dataUrl;
                }
              }
            });
          } catch {}

          setProducts((prev) => {
            const merged = cloudList.map((item) => {
              const existing = prev.find((p) => p.id === item.id);
              const cloudCover = item.coverImage || mediaMap[`media_prod_cover_${item.id}`] || '';
              const hasExplicitSamplesField = Array.isArray(item.sampleImages);
              const cloudSamplesFromDoc = hasExplicitSamplesField
                ? item.sampleImages.filter(Boolean)
                : [];
              const cloudSamplesFromMedia = [];
              if (!hasExplicitSamplesField) {
                for (let i = 0; i < 12; i++) {
                  const mSample = mediaMap[`media_prod_sample_${item.id}_${i}`];
                  if (mSample) cloudSamplesFromMedia.push(mSample);
                }
              }
              const mergedCloudSamples = hasExplicitSamplesField
                ? cloudSamplesFromDoc
                : cloudSamplesFromMedia.length > 0
                ? cloudSamplesFromMedia
                : Array.isArray(existing?.sampleImages)
                ? existing.sampleImages
                : [];

              return {
                ...item,
                samplePdfUrl: item.samplePdfUrl || existing?.samplePdfUrl || '',
                driveSampleUrl: item.driveSampleUrl || existing?.driveSampleUrl || '',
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
          const list = normalizeBundlesList(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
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

  const withTimeout = (promise, ms = 8000, label = 'Cloud operation') =>
    Promise.race([
      promise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
      )
    ]);

  const sanitizeSettingsForCloud = (raw) => {
    const clean = { ...raw };
    if (typeof clean.heroBgImage === 'string' && clean.heroBgImage.length > 250000) {
      clean.heroBgImage = '/images/hero-bg.png';
    }
    if (typeof clean.logoImage === 'string' && clean.logoImage.length > 200000) {
      clean.logoImage = '/images/logo.png';
    }
    if (typeof clean.heroImage === 'string' && clean.heroImage.length > 250000) {
      clean.heroImage = '';
    }
    if (Array.isArray(clean.categories)) {
      clean.categories = clean.categories.map((c) => ({
        ...c,
        coverImage:
          typeof c.coverImage === 'string' && c.coverImage.length > 250000
            ? ''
            : String(c.coverImage || '').trim()
      }));
    }
    return clean;
  };

  const saveSettings = async (updatedSettings) => {
    isSavingRef.current = true;
    const cleanCategories = (updatedSettings.categories || normalizedCategories).map((cat) => ({
      ...cat,
      coverImage: String(cat.coverImage || '').trim()
    }));
    const rawSettings = {
      ...updatedSettings,
      logoImage: String(updatedSettings.logoImage || '').trim(),
      heroImage: String(updatedSettings.heroImage || '').trim(),
      heroBgImage: String(updatedSettings.heroBgImage || '').trim(),
      stages: updatedSettings.stages || normalizedStages,
      grades: updatedSettings.grades || normalizedGrades,
      categories: cleanCategories
    };
    const cleanSettings = sanitizeSettingsForCloud(rawSettings);
    setSettings(cleanSettings);
    await idbSet('settings_v5', cleanSettings);
    safeLocalSet('el3bakera_settings_v5', cleanSettings);

    let cloudSaved = false;
    if (db) {
      try {
        const lightCategories = cleanSettings.categories.map(({ coverImage, ...rest }) => ({
          ...rest,
          coverImage: isDirectOrLocalAssetUrl(coverImage) ? coverImage : ''
        }));
        const { logoImage, heroImage, heroBgImage, adminPin, ...lightSettings } = cleanSettings;
        lightSettings.categories = lightCategories;
        lightSettings.logoImage = isDirectOrLocalAssetUrl(logoImage) ? logoImage : '';
        lightSettings.heroImage = isDirectOrLocalAssetUrl(heroImage) ? heroImage : '';
        lightSettings.heroBgImage = isDirectOrLocalAssetUrl(heroBgImage) ? heroBgImage : '';

        await withTimeout(
          setDoc(
            doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config', 'main'),
            lightSettings,
            { merge: true }
          ),
          8000,
          'حفظ الإعدادات'
        );

        const cleanPin = String(adminPin || '').trim();
        if (cleanPin && isAuthorizedAdminEmail(auth?.currentUser?.email)) {
          await withTimeout(
            setDoc(
              doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config', 'admin_secrets'),
              { adminPin: cleanPin, updatedAt: Date.now() },
              { merge: true }
            ),
            6000,
            'حفظ رمز الإدارة'
          );
        }

        const mediaTasks = [
          saveMediaAssetToCloud(
            db,
            PRIMARY_APP_ID,
            'logoImage',
            isDirectOrLocalAssetUrl(logoImage) ? '' : logoImage
          ),
          saveMediaAssetToCloud(
            db,
            PRIMARY_APP_ID,
            'heroImage',
            isDirectOrLocalAssetUrl(heroImage) ? '' : heroImage
          ),
          saveMediaAssetToCloud(
            db,
            PRIMARY_APP_ID,
            'heroBgImage',
            isDirectOrLocalAssetUrl(heroBgImage) ? '' : heroBgImage
          ),
          ...cleanSettings.categories.map((cat) =>
            saveMediaAssetToCloud(
              db,
              PRIMARY_APP_ID,
              `cat_${cat.id}`,
              isDirectOrLocalAssetUrl(cat.coverImage) ? '' : cat.coverImage
            )
          )
        ];
        await Promise.allSettled(mediaTasks.map((t) => withTimeout(t, 6000, 'media')));

        setCloudSyncStatus('connected');
        cloudSaved = true;
      } catch (e) {
        console.error('Firebase save error:', e);
        setCloudSyncStatus('error');
        showToast(
          e?.code === 'permission-denied'
            ? 'يرجى الضغط على زر "ربط حساب جوجل للإدارة" ليسمح Firebase بحفظ التعديلات للعملاء'
            : `تعذر الحفظ السحابي: ${e?.message || e?.code || 'خطأ في الصلاحيات'}`,
          'error'
        );
      }
    }
    setTimeout(() => {
      isSavingRef.current = false;
    }, 2000);
    return cloudSaved;
  };

  const saveProductToCloud = async (productObj) => {
    if (!db) return;
    isSavingRef.current = true;
    try {
      const { sampleImages, coverImage, ...lightProduct } = productObj;
      const cleanCover = String(coverImage || '').trim();
      const isDirectCoverUrl = isDirectOrLocalAssetUrl(cleanCover);
      const allResolvedSamples = Array.isArray(sampleImages)
        ? sampleImages.map((s) => resolveDirectImageUrl(s)).filter(Boolean)
        : [];
      const directSamples = allResolvedSamples.filter((s) => isDirectOrLocalAssetUrl(s));
      const uploadedSamples = allResolvedSamples
        .filter((s) => !isDirectOrLocalAssetUrl(s))
        .slice(0, 8);

      await withTimeout(
        setDoc(
          doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'notebooks', productObj.id),
          {
            ...lightProduct,
            samplePdfUrl: String(productObj.samplePdfUrl || '').trim(),
            driveSampleUrl: String(productObj.driveSampleUrl || '').trim(),
            coverImage: isDirectCoverUrl ? cleanCover : '',
            sampleImages: directSamples
          },
          { merge: true }
        ),
        8000,
        productObj.title
      );

      await withTimeout(
        saveMediaAssetToCloud(
          db,
          PRIMARY_APP_ID,
          `prod_cover_${productObj.id}`,
          isDirectCoverUrl ? '' : cleanCover
        ),
        6000,
        'prod_cover'
      );

      const sampleTasks = [];
      for (let i = 0; i < uploadedSamples.length; i++) {
        sampleTasks.push(
          saveMediaAssetToCloud(
            db,
            PRIMARY_APP_ID,
            `prod_sample_${productObj.id}_${i}`,
            uploadedSamples[i]
          )
        );
      }
      if (sampleTasks.length > 0) {
        await Promise.allSettled(sampleTasks.map((t) => withTimeout(t, 6000, 'prod_sample')));
      }
    } catch (e) {
      console.error('Product cloud save error:', e);
      showToast(
        e?.code === 'permission-denied'
          ? 'يرجى الضغط على زر "ربط حساب جوجل للإدارة" ليتم نشر المذكرة وصورها للعملاء'
          : `تعذر رفع صور المذكرة للسحابة: ${e?.code || e?.message || 'خطأ في الاتصال'}`,
        'error'
      );
    }
    setTimeout(() => {
      isSavingRef.current = false;
    }, 2000);
  };

  const filteredProducts = useMemo(() => {
    return visibleProducts.filter((item) => {
      const matchesCategory = selectedCategory === 'all' || item.categoryId === selectedCategory;
      const matchesStage = selectedStage === 'all' || item.stageId === selectedStage;
      const matchesGrade = selectedGrade === 'all' || item.gradeId === selectedGrade;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        safeText(item.title).toLowerCase().includes(q) ||
        safeText(item.description).toLowerCase().includes(q) ||
        safeText(item.subject).toLowerCase().includes(q);
      return matchesCategory && matchesStage && matchesGrade && matchesQuery;
    });
  }, [visibleProducts, selectedCategory, selectedStage, selectedGrade, searchQuery]);

  const addToCart = (item, type = 'product') => {
    setCart((prev) => {
      const exists = prev.find((c) => c.id === item.id);
      if (exists) {
        showToast('المذكرة مضافة بالفعل في سلة الطلبات');
        return prev;
      }
      showToast(`تمت إضافة "${item.title}" إلى سلة الطلبات`);
      return [...prev, { ...item, itemType: type }];
    });
  };

  const removeFromCart = (id) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const cartCalculations = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + Number(item.price || 0), 0);
    const hasBundleInCart = cart.some((item) => item.itemType === 'bundle');
    const standaloneNotes = cart.filter((item) => item.itemType !== 'bundle');
    const standaloneSubtotal = standaloneNotes.reduce((sum, item) => sum + Number(item.price || 0), 0);

    const eligibleCount = settings.bulkIncludeBundles ? cart.length : standaloneNotes.length;
    const eligibleAmount = settings.bulkIncludeBundles ? subtotal : standaloneSubtotal;

    let bulkDiscount = 0;
    let activeTier = null;

    if (settings.bulkDiscountEnabled !== false && eligibleAmount > 0) {
      const enabledTiers = safeBulkTiers
        .filter((t) => t && t.enabled !== false && eligibleCount >= Number(t.minItems || 2))
        .sort((a, b) => Number(b.minItems || 0) - Number(a.minItems || 0));

      if (enabledTiers.length > 0) {
        activeTier = enabledTiers[0];
        if (activeTier.discountType === 'fixed') {
          bulkDiscount = Math.min(Number(activeTier.discountValue || 0), eligibleAmount);
        } else {
          const rawPct = Math.round(
            (eligibleAmount * Number(activeTier.discountValue || 0)) / 100
          );
          bulkDiscount =
            Number(activeTier.maxDiscount || 0) > 0
              ? Math.min(rawPct, Number(activeTier.maxDiscount))
              : rawPct;
        }
      } else if (eligibleCount >= Number(settings.bulkDiscountMinItems || 2)) {
        const rawBulk = Math.round(
          (eligibleAmount * Number(settings.bulkDiscountPercent || 15)) / 100
        );
        bulkDiscount = settings.bulkDiscountMaxAmount
          ? Math.min(rawBulk, Number(settings.bulkDiscountMaxAmount))
          : rawBulk;
        activeTier = {
          title: `عرض ${settings.bulkDiscountMinItems} مذكرات فأكثر`,
          description: 'خصم تلقائي عند تعدد المذكرات',
          conditionsText: `يتطلب ${settings.bulkDiscountMinItems} مذكرات أو أكثر`,
          discountType: 'percent',
          discountValue: Number(settings.bulkDiscountPercent || 15),
          couponAndBulkMode: settings.couponAndBulkMode || 'highest_only'
        };
      }
    }

    let couponDiscount = 0;
    let couponNotice = '';
    if (appliedCoupon) {
      if (appliedCoupon.used) {
        couponNotice = `الكوبون (${appliedCoupon.code}) مستخدم مسبقاً (صالح لمرة واحدة)`;
      } else if (hasBundleInCart && appliedCoupon.allowWithBundles === false && standaloneSubtotal <= 0) {
        couponNotice = `الكوبون (${appliedCoupon.code}) لا يسري على الباقات المجمعة`;
      } else {
        const couponBaseAmount = appliedCoupon.allowWithBundles ? subtotal : standaloneSubtotal;
        if (couponBaseAmount > 0) {
          if (appliedCoupon.discountType === 'fixed') {
            couponDiscount = Math.min(Number(appliedCoupon.fixedAmount || 0), couponBaseAmount);
          } else {
            const raw = Math.round(
              (couponBaseAmount * Number(appliedCoupon.discountPercent || 0)) / 100
            );
            couponDiscount =
              Number(appliedCoupon.maxDiscount || 0) > 0
                ? Math.min(raw, Number(appliedCoupon.maxDiscount))
                : raw;
          }
          if (couponDiscount <= 0) {
            couponNotice = `الكوبون (${appliedCoupon.code}) مفعّل لكن قيمة الخصم المحسوبة 0 ج.م`;
          }
        }
      }
    }

    const mode = activeTier?.couponAndBulkMode || settings.couponAndBulkMode || 'highest_only';
    let activeDiscount = 0;
    let discountLabel = '';
    const tierTitle = activeTier?.title || 'عرض تعدد المذكرات التلقائي';

    if (appliedCoupon && couponDiscount > 0 && bulkDiscount > 0) {
      if (mode === 'per_note') {
        const perNoteCoupon =
          eligibleCount > 0 ? Math.round(couponDiscount / eligibleCount) : couponDiscount;
        const perNoteBulk =
          eligibleCount > 0 ? Math.round(bulkDiscount / eligibleCount) : bulkDiscount;
        const perNoteSum = perNoteCoupon + perNoteBulk;
        activeDiscount = Math.min(subtotal, perNoteSum * Math.max(1, eligibleCount));
        discountLabel = `خصم لكل مذكرة (${perNoteSum} ج.م/مذكرة: كوبون + تعدد)`;
      } else if (mode === 'combine' || appliedCoupon.allowWithBulk === true) {
        activeDiscount = Math.min(subtotal, couponDiscount + bulkDiscount);
        discountLabel = `خصم كوبون (${appliedCoupon.code}) + ${tierTitle}`;
      } else if (mode === 'coupon_only') {
        activeDiscount = couponDiscount;
        discountLabel = `خصم كوبون (${appliedCoupon.code}) (تم اعتماد الكوبون فقط)`;
      } else if (mode === 'bulk_only') {
        activeDiscount = bulkDiscount;
        discountLabel = `${tierTitle} (تم اعتماد عرض التعدد فقط)`;
      } else {
        if (couponDiscount >= bulkDiscount) {
          activeDiscount = couponDiscount;
          discountLabel = `خصم كوبون (${appliedCoupon.code}) — الأعلى قيمة`;
        } else {
          activeDiscount = bulkDiscount;
          discountLabel = `${tierTitle} — الأعلى قيمة`;
        }
      }
    } else if (couponDiscount > 0) {
      activeDiscount = couponDiscount;
      discountLabel = `خصم كوبون (${appliedCoupon?.code})`;
    } else if (bulkDiscount > 0) {
      activeDiscount = bulkDiscount;
      discountLabel = tierTitle;
    }

    const qualifiesForNextCoupon =
      settings.nextOrderCouponEnabled !== false &&
      cart.length >= Math.max(1, Number(settings.nextOrderCouponMinItems || 1));

    return {
      subtotal,
      bulkDiscount,
      couponDiscount,
      activeTier,
      eligibleCount,
      activeDiscount,
      discountLabel,
      couponNotice,
      qualifiesForNextCoupon,
      total: Math.max(0, subtotal - activeDiscount)
    };
  }, [cart, appliedCoupon, settings, safeBulkTiers]);

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      showToast('أدخل كود الخصم أولاً', 'error');
      return;
    }
    const found = coupons.find(
      (c) => String(c.code || '').trim().toUpperCase() === code && c.active !== false
    );
    if (!found) {
      showToast('كود الخصم غير صحيح أو غير مفعّل', 'error');
      return;
    }
    if (found.singleUse && found.used) {
      showToast(`الكوبون ${found.code} تم استخدامه مسبقاً وصالح لمرة واحدة فقط`, 'error');
      return;
    }
    const hasBundleInCart = cart.some((item) => item.itemType === 'bundle');
    const hasStandalone = cart.some((item) => item.itemType !== 'bundle');
    if (hasBundleInCart && found.allowWithBundles === false && !hasStandalone) {
      showToast(`الكوبون ${found.code} لا يسري على الباقات المجمعة`, 'error');
      return;
    }
    setAppliedCoupon(found);
    const baseAmount = found.allowWithBundles
      ? cart.reduce((s, i) => s + Number(i.price || 0), 0)
      : cart
          .filter((i) => i.itemType !== 'bundle')
          .reduce((s, i) => s + Number(i.price || 0), 0);
    const estDiscount =
      found.discountType === 'fixed'
        ? Math.min(Number(found.fixedAmount || 0), baseAmount)
        : Number(found.maxDiscount || 0) > 0
        ? Math.min(
            Math.round((baseAmount * Number(found.discountPercent || 0)) / 100),
            Number(found.maxDiscount)
          )
        : Math.round((baseAmount * Number(found.discountPercent || 0)) / 100);
    showToast(`تم تطبيق الكوبون ${found.code} (خصم ${estDiscount} ج.م)`);
  };

  const getFieldValue = (fld) => {
    if (!fld) return '';
    if (fld.id && Object.prototype.hasOwnProperty.call(dynamicFieldValues, fld.id)) {
      return dynamicFieldValues[fld.id] || '';
    }
    if (fld.key && Object.prototype.hasOwnProperty.call(customerForm, fld.key)) {
      return customerForm[fld.key] || '';
    }
    return '';
  };

  const setFieldValue = (fld, val) => {
    if (!fld) return;
    setDynamicFieldValues((prev) => ({ ...prev, [fld.id]: val }));
    if (fld.key && Object.prototype.hasOwnProperty.call(customerForm, fld.key)) {
      setCustomerForm((prev) => ({ ...prev, [fld.key]: val }));
    }
  };

  const handleCheckoutWhatsApp = async () => {
    for (const fld of activeCheckoutFields) {
      if (fld.required) {
        const val = String(getFieldValue(fld) || '').trim();
        if (!val) {
          showToast(`يرجى إدخال الحقل الإلزامي: ${safeText(fld.label)}`, 'error');
          return;
        }
      }
    }
    if (cart.length === 0) return;

    const fieldLines = activeCheckoutFields.map((fld) => {
      const rawVal = String(getFieldValue(fld) || '').trim();
      const emptyFallback = fld.type === 'textarea' ? 'لا يوجد' : 'غير محدد';
      return `*${safeText(fld.label)}:* ${rawVal || emptyFallback}`;
    });

    const primaryTeacherField = activeCheckoutFields.find(
      (f) => f.key === 'teacherName' || safeText(f.label).includes('اسم المعلم')
    );
    const primaryPhoneField = activeCheckoutFields.find(
      (f) => f.key === 'phone1' || safeText(f.label).includes('رقم الهاتف')
    );
    const primarySeriesField = activeCheckoutFields.find(
      (f) => f.key === 'seriesName' || safeText(f.label).includes('اسم السلسلة')
    );
    const primaryLogoField = activeCheckoutFields.find(
      (f) =>
        f.key === 'textLogo' ||
        safeText(f.label).toLowerCase().includes('شعار') ||
        safeText(f.label).toLowerCase().includes('logo')
    );

    const teacherNameVal =
      (primaryTeacherField ? String(getFieldValue(primaryTeacherField) || '').trim() : '') ||
      String(customerForm.teacherName || '').trim() ||
      'غير محدد';
    const phone1Val =
      (primaryPhoneField ? String(getFieldValue(primaryPhoneField) || '').trim() : '') ||
      String(customerForm.phone1 || '').trim();
    const seriesNameVal =
      (primarySeriesField ? String(getFieldValue(primarySeriesField) || '').trim() : '') ||
      String(customerForm.seriesName || '').trim();
    const textLogoVal =
      (primaryLogoField ? String(getFieldValue(primaryLogoField) || '').trim() : '') ||
      String(customerForm.textLogo || '').trim();

    let nextCouponsList = coupons;
    if (appliedCoupon && appliedCoupon.singleUse) {
      const updatedUsedCoupon = { ...appliedCoupon, used: true, active: false };
      nextCouponsList = coupons.map((c) => (c.id === appliedCoupon.id ? updatedUsedCoupon : c));
      setCoupons(nextCouponsList);
      await idbSet('coupons_v5', nextCouponsList);
      if (db) {
        try {
          await setDoc(
            doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons', updatedUsedCoupon.id),
            updatedUsedCoupon,
            { merge: true }
          );
        } catch {}
      }
    }

    let generatedNextCouponCode = '';
    if (cartCalculations.qualifiesForNextCoupon) {
      const randSuffix = Math.floor(1000 + Math.random() * 9000);
      const phoneDigits = String(phone1Val || '').replace(/\D/g, '').slice(-3) || 'EDU';
      generatedNextCouponCode = `NEXT-${phoneDigits}${randSuffix}`;
      const nextOrderCouponObj = {
        id: `cp_next_${Date.now()}`,
        code: generatedNextCouponCode,
        discountType: settings.nextOrderCouponDiscountType || 'percent',
        discountPercent:
          (settings.nextOrderCouponDiscountType || 'percent') === 'percent'
            ? Number(settings.nextOrderCouponValue ?? 10)
            : 0,
        fixedAmount:
          settings.nextOrderCouponDiscountType === 'fixed'
            ? Number(settings.nextOrderCouponValue ?? 30)
            : 0,
        maxDiscount: Number(settings.nextOrderCouponMaxDiscount ?? 150),
        allowWithBundles: false,
        allowWithBulk: false,
        singleUse: true,
        used: false,
        ownerTeacher: teacherNameVal,
        ownerPhone: phone1Val,
        active: true
      };
      nextCouponsList = [nextOrderCouponObj, ...nextCouponsList];
      setCoupons(nextCouponsList);
      await idbSet('coupons_v5', nextCouponsList);
      if (db) {
        try {
          await setDoc(
            doc(
              db,
              'artifacts',
              PRIMARY_APP_ID,
              'public',
              'data',
              'coupons',
              nextOrderCouponObj.id
            ),
            nextOrderCouponObj,
            { merge: true }
          );
        } catch {}
      }
    }

    const orderId = `ORD-${Date.now().toString().slice(-6)}`;
    const newOrder = {
      id: orderId,
      recordType: 'notebook_order',
      teacherName: teacherNameVal,
      phone1: phone1Val,
      seriesName: seriesNameVal,
      textLogo: textLogoVal,
      nextOrderCoupon: generatedNextCouponCode || '',
      extraFields: dynamicFieldValues,
      items: cart.map((i) => ({ id: i.id, title: i.title, price: i.price })),
      subtotal: cartCalculations.subtotal,
      discount: cartCalculations.activeDiscount,
      total: cartCalculations.total,
      status: 'طلب جديد — قيد المراجعة والتجهيز',
      createdAt: new Date().toISOString()
    };

    setOrders((prev) => [newOrder, ...prev]);
    if (db) {
      try {
        await setDoc(
          doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'orders', orderId),
          newOrder
        );
      } catch {}
    }

    const itemsLines = cart
      .map((i, idx) => `${idx + 1}. ${i.title} (${i.price} ج.م)`)
      .join('\n');

    const paymentLines = visiblePaymentMethods.map(
      (pm) => `*${safeText(pm.label)}:* ${safeText(pm.value)}`
    );
    if (showPaymentNote) {
      paymentLines.push(`*ملحوظة الدفع:* ${paymentNoteTextValue}`);
    }
    const paymentSummaryStr = paymentLines.join('\n');

    const discountLineStr =
      cartCalculations.activeDiscount > 0
        ? `*الخصم (${cartCalculations.discountLabel}):* -${cartCalculations.activeDiscount} ج.م\n`
        : '';

    const nextCouponDesc =
      settings.nextOrderCouponDiscountType === 'fixed'
        ? `خصم ${Number(settings.nextOrderCouponValue ?? 30)} ج.م`
        : `خصم ${Number(settings.nextOrderCouponValue ?? 10)}%`;
    const nextCouponLineStr = generatedNextCouponCode
      ? `*${safeText(
          settings.nextOrderCouponLabel,
          'كوبون خصم لطلبك القادم (صالح لمرة واحدة):'
        )}* ${generatedNextCouponCode} (${nextCouponDesc})`
      : '';

    const template =
      safeText(settings.whatsappMessageTemplate, DEFAULT_WHATSAPP_TEMPLATE).trim() ||
      DEFAULT_WHATSAPP_TEMPLATE;

    const msg = template
      .replace(/\{platformName\}/g, safeText(settings.platformName))
      .replace(/\{orderId\}/g, orderId)
      .replace(/\{fieldsSummary\}/g, fieldLines.join('\n'))
      .replace(/\{teacherName\}/g, teacherNameVal)
      .replace(/\{phone1\}/g, phone1Val || 'غير محدد')
      .replace(/\{seriesName\}/g, seriesNameVal || 'غير محدد')
      .replace(/\{textLogo\}/g, textLogoVal || 'غير محدد')
      .replace(/\{items\}/g, itemsLines)
      .replace(/\{subtotal\}/g, String(cartCalculations.subtotal))
      .replace(/\{discountLine\}/g, discountLineStr)
      .replace(/\{discount\}/g, String(cartCalculations.activeDiscount))
      .replace(/\{total\}/g, String(cartCalculations.total))
      .replace(/\{paymentSummary\}/g, paymentSummaryStr)
      .replace(/\{nextCouponLine\}/g, nextCouponLineStr)
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    const waPhone = String(settings.whatsappNumber || '').replace(/\D/g, '');
    const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
    setLastSubmittedOrder({
      orderId,
      waUrl,
      total: cartCalculations.total,
      nextCoupon: generatedNextCouponCode,
      nextCouponDesc
    });
    window.open(waUrl, '_blank');
    setCart([]);
    setAppliedCoupon(null);
    setCouponInput('');
    setIsCartOpen(false);
    showToast('تم تسجيل طلبك وتحويلك إلى واتساب الإدارة لإرسال الشعار وتأكيد الطلب');
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setProductForm({
      title: '',
      subject: 'اللغة العربية',
      stageId: normalizedStages[0]?.id || 'stg_prep',
      gradeId: normalizedGrades[0]?.id || 'grd_1795789580003',
      categoryId: normalizedCategories[0]?.id || 'cat_term1',
      pagesCount: 80,
      price: 149,
      oldPrice: 200,
      badgeText: 'الخيار الأفضل للمراجعة وتهيئة الطالب قبل الامتحان',
      tipText: '',
      description: '',
      driveSampleUrl: 'https://drive.google.com/',
      samplePdfUrl: '',
      coverImage: '',
      coverImageUrlInput: '',
      sampleImages: [],
      sampleImageUrlsText: '',
      hidden: false
    });
  };

  const handleStartEditProduct = (prod) => {
    if (!prod) return;
    setEditingProductId(prod.id);
    setProductForm({
      title: prod.title || '',
      subject: prod.subject || 'اللغة العربية',
      stageId: prod.stageId || normalizedStages[0]?.id || 'stg_prep',
      gradeId: prod.gradeId || normalizedGrades[0]?.id || 'grd_1795789580003',
      categoryId: prod.categoryId || normalizedCategories[0]?.id || 'cat_term1',
      pagesCount: Number(prod.pagesCount || 80),
      price: Number(prod.price || 149),
      oldPrice: Number(prod.oldPrice || 0),
      badgeText: prod.badgeText || '',
      tipText: prod.tipText || '',
      description: prod.description || '',
      driveSampleUrl: prod.driveSampleUrl || '',
      samplePdfUrl: prod.samplePdfUrl || '',
      coverImage: prod.coverImage || '',
      coverImageUrlInput: isDirectOrLocalAssetUrl(prod.coverImage) ? prod.coverImage : '',
      sampleImages: Array.isArray(prod.sampleImages) ? prod.sampleImages : [],
      sampleImageUrlsText: Array.isArray(prod.sampleImages)
        ? prod.sampleImages.filter((s) => isDirectOrLocalAssetUrl(s)).join('\n')
        : '',
      hidden: Boolean(prod.hidden)
    });
    setAdminSubTab('products');
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!productForm.title.trim()) {
      showToast('أدخل عنوان المذكرة أولاً', 'error');
      return;
    }

    const parsedSampleUrls = String(productForm.sampleImageUrlsText || '')
      .split(/[\n,]/)
      .map((u) => resolveDirectImageUrl(u))
      .filter(Boolean);

    const existingUploadedSamples = (productForm.sampleImages || []).filter(
      (s) => !isDirectOrLocalAssetUrl(s)
    );
    const finalSampleImages = [...parsedSampleUrls, ...existingUploadedSamples];

    const resolvedCover =
      resolveDirectImageUrl(productForm.coverImageUrlInput) ||
      resolveDirectImageUrl(productForm.coverImage) ||
      '';

    if (editingProductId) {
      const existingProd = products.find((p) => p.id === editingProductId);
      const updatedItem = {
        ...(existingProd || {}),
        ...productForm,
        id: editingProductId,
        price: Number(productForm.price || 0),
        oldPrice: Number(productForm.oldPrice || 0),
        pagesCount: Number(productForm.pagesCount || 0),
        samplePdfUrl: String(productForm.samplePdfUrl || '').trim(),
        coverImage: resolvedCover,
        sampleImages: finalSampleImages
      };
      const next = products.map((p) => (p.id === editingProductId ? updatedItem : p));
      setProducts(next);
      await idbSet('products_v5', next);
      safeLocalSet('el3bakera_products_v5', stripHeavyProductMedia(next));
      await saveProductToCloud(updatedItem);
      resetProductForm();
      showToast('تم حفظ تعديلات المذكرة وتحديثها في السحابة ✓');
      return;
    }

    const newItem = {
      ...productForm,
      id: `nb_${Date.now()}`,
      price: Number(productForm.price || 0),
      oldPrice: Number(productForm.oldPrice || 0),
      pagesCount: Number(productForm.pagesCount || 0),
      samplePdfUrl: String(productForm.samplePdfUrl || '').trim(),
      coverImage: resolvedCover,
      sampleImages: finalSampleImages
    };
    const next = [newItem, ...products];
    setProducts(next);
    await idbSet('products_v5', next);
    safeLocalSet('el3bakera_products_v5', stripHeavyProductMedia(next));
    await saveProductToCloud(newItem);
    resetProductForm();
    showToast('تمت إضافة المذكرة الجديدة ونشرها للعملاء ✓');
  };

  const handleDeleteProduct = async (id) => {
    const next = products.filter((p) => p.id !== id);
    setProducts(next);
    await idbSet('products_v5', next);
    safeLocalSet('el3bakera_products_v5', stripHeavyProductMedia(next));
    if (editingProductId === id) resetProductForm();
    if (db) {
      try {
        await deleteDoc(
          doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'notebooks', id)
        );
      } catch {}
    }
    showToast('تم حذف المذكرة');
  };

  const resetBundleForm = () => {
    setEditingBundleId(null);
    setNewBundleForm({
      title: '',
      subtitle: '',
      price: 499,
      originalPrice: 650,
      badge: 'وفر 150 ج.م',
      driveSampleUrl: '',
      productIds: [],
      coverImage: ''
    });
  };

  const handleStartEditBundle = (bnd) => {
    if (!bnd) return;
    setEditingBundleId(bnd.id);
    setNewBundleForm({
      title: bnd.title || '',
      subtitle: bnd.subtitle || '',
      price: Number(bnd.price || 0),
      originalPrice: Number(bnd.originalPrice || 0),
      badge: bnd.badge || '',
      driveSampleUrl: bnd.driveSampleUrl || '',
      productIds: Array.isArray(bnd.productIds) ? bnd.productIds : [],
      coverImage: bnd.coverImage || ''
    });
    setAdminSubTab('bundles');
  };

  const handleAddBundle = async (e) => {
    e.preventDefault();
    if (!newBundleForm.title.trim()) {
      showToast('أدخل عنوان الباقة أولاً', 'error');
      return;
    }

    if (editingBundleId) {
      const existingBnd = bundles.find((b) => b.id === editingBundleId);
      const updatedBundle = {
        ...(existingBnd || {}),
        ...newBundleForm,
        id: editingBundleId,
        price: Number(newBundleForm.price || 0),
        originalPrice: Number(newBundleForm.originalPrice || 0)
      };
      const next = bundles.map((b) => (b.id === editingBundleId ? updatedBundle : b));
      setBundles(next);
      await idbSet('bundles_v5', next);
      safeLocalSet('el3bakera_bundles_v5', next);
      if (db) {
        try {
          await setDoc(
            doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'bundles', updatedBundle.id),
            updatedBundle,
            { merge: true }
          );
        } catch {}
      }
      resetBundleForm();
      showToast('تم تحديث الباقة بنجاح ✓');
      return;
    }

    const bnd = {
      ...newBundleForm,
      id: `bnd_${Date.now()}`,
      price: Number(newBundleForm.price || 0),
      originalPrice: Number(newBundleForm.originalPrice || 0)
    };
    const next = [bnd, ...bundles];
    setBundles(next);
    await idbSet('bundles_v5', next);
    safeLocalSet('el3bakera_bundles_v5', next);
    if (db) {
      try {
        await setDoc(
          doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'bundles', bnd.id),
          bnd
        );
      } catch {}
    }
    resetBundleForm();
    showToast('تمت إضافة الباقة المجمعة بنجاح ✓');
  };

  const handleDeleteBundle = async (id) => {
    const next = bundles.filter((b) => b.id !== id);
    setBundles(next);
    await idbSet('bundles_v5', next);
    safeLocalSet('el3bakera_bundles_v5', next);
    if (editingBundleId === id) resetBundleForm();
    if (db) {
      try {
        await deleteDoc(doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'bundles', id));
      } catch {}
    }
    showToast('تم حذف الباقة');
  };

  const handleAddCoupon = async (e) => {
    e.preventDefault();
    const code = newCouponForm.code.trim().toUpperCase();
    if (!code) {
      showToast('أدخل كود الخصم', 'error');
      return;
    }
    const isFixed = newCouponForm.discountType === 'fixed';
    const cp = {
      id: `cp_${Date.now()}`,
      code,
      discountType: isFixed ? 'fixed' : 'percent',
      discountPercent: isFixed ? 0 : Number(newCouponForm.discountPercent || 10),
      fixedAmount: isFixed ? Number(newCouponForm.fixedAmount || 30) : 0,
      maxDiscount: isFixed ? 0 : Number(newCouponForm.maxDiscount || 200),
      allowWithBundles: Boolean(newCouponForm.allowWithBundles),
      allowWithBulk: Boolean(newCouponForm.allowWithBulk),
      active: newCouponForm.active
    };
    const next = [cp, ...coupons];
    setCoupons(next);
    await idbSet('coupons_v5', next);
    safeLocalSet('el3bakera_coupons_v5', next);
    if (db) {
      try {
        await setDoc(
          doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons', cp.id),
          cp
        );
      } catch {}
    }
    setNewCouponForm({
      code: '',
      discountType: 'percent',
      discountPercent: 15,
      fixedAmount: 50,
      maxDiscount: 200,
      allowWithBundles: false,
      allowWithBulk: false,
      active: true
    });
    showToast('تم إضافة كوبون الخصم بنجاح');
  };

  const handleToggleCoupon = async (couponObj) => {
    const updated = { ...couponObj, active: couponObj.active === false ? true : false };
    const next = coupons.map((c) => (c.id === couponObj.id ? updated : c));
    setCoupons(next);
    await idbSet('coupons_v5', next);
    safeLocalSet('el3bakera_coupons_v5', next);
    if (db) {
      try {
        await setDoc(
          doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons', updated.id),
          updated,
          { merge: true }
        );
      } catch {}
    }
    showToast(updated.active ? `تم تفعيل الكوبون ${updated.code}` : `تم إيقاف الكوبون ${updated.code}`);
  };

  const handleDeleteCoupon = async (id) => {
    const next = coupons.filter((c) => c.id !== id);
    setCoupons(next);
    await idbSet('coupons_v5', next);
    safeLocalSet('el3bakera_coupons_v5', next);
    if (db) {
      try {
        await deleteDoc(doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons', id));
      } catch {}
    }
    showToast('تم حذف الكوبون');
  };

  const handleOrderStatusChange = async (orderId, newStatus) => {
    const targetOrder = cleanOrders.find((o) => o.id === orderId);
    const wasDelivered = String(targetOrder?.status || '').includes('تم التسليم');
    const nowDelivered = String(newStatus || '').includes('تم التسليم');
    const orderAmount = Number(targetOrder?.total || 0);

    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o)));

    if (!wasDelivered && nowDelivered && orderAmount > 0) {
      const nextRev =
        Math.max(
          Number(settings.deliveredRevenueRecorded || 0),
          deliveredOrders.reduce((s, o) => s + Number(o.total || 0), 0)
        ) + orderAmount;
      const nextCnt = Math.max(Number(settings.deliveredCountRecorded || 0), deliveredOrders.length) + 1;
      await saveSettings({
        ...settings,
        deliveredRevenueRecorded: nextRev,
        deliveredCountRecorded: nextCnt
      });
    }

    if (db) {
      try {
        await setDoc(
          doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'orders', orderId),
          { status: newStatus },
          { merge: true }
        );
      } catch {}
    }
    showToast('تم تحديث حالة الطلب');
  };

  const handleDeleteOrder = async (orderId) => {
    const targetOrder = cleanOrders.find((o) => o.id === orderId);
    const isDelivered = String(targetOrder?.status || '').includes('تم التسليم');
    const orderAmount = Number(targetOrder?.total || 0);

    let nextSettings = settings;
    if (isDelivered && orderAmount > 0) {
      const currentRecorded = Math.max(
        Number(settings.deliveredRevenueRecorded || 0),
        deliveredOrders.reduce((s, o) => s + Number(o.total || 0), 0)
      );
      const currentCount = Math.max(
        Number(settings.deliveredCountRecorded || 0),
        deliveredOrders.length
      );
      nextSettings = {
        ...settings,
        deliveredRevenueRecorded: Math.max(0, currentRecorded - orderAmount),
        deliveredCountRecorded: Math.max(0, currentCount - 1)
      };
      setSettings(nextSettings);
      await idbSet('settings_v5', nextSettings);
      safeLocalSet('el3bakera_settings_v5', nextSettings);
      if (db) {
        try {
          await setDoc(
            doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config', 'main'),
            {
              deliveredRevenueRecorded: nextSettings.deliveredRevenueRecorded,
              deliveredCountRecorded: nextSettings.deliveredCountRecorded
            },
            { merge: true }
          );
        } catch {}
      }
    }

    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    if (db) {
      try {
        await deleteDoc(
          doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'orders', orderId)
        );
      } catch {}
    }
    showToast('تم حذف الطلب');
  };

  const handleResetDeliveredCounter = async () => {
    const currentSum = deliveredOrders.reduce((s, o) => s + Number(o.total || 0), 0);
    const updated = {
      ...settings,
      deliveredRevenueRecorded: 0,
      deliveredRevenueOffset: currentSum,
      deliveredCountRecorded: 0
    };
    await saveSettings(updated);
    showToast('تم تصفير عدّاد إجمالي المسلمة بنجاح');
  };

  const handleAddStage = async () => {
    if (!newStageName.trim()) return;
    const nextStages = [...normalizedStages, { id: `stg_${Date.now()}`, name: newStageName.trim() }];
    setNewStageName('');
    await saveSettings({ ...settings, stages: nextStages });
    showToast('تمت إضافة المرحلة الدراسية');
  };

  const handleDeleteStage = async (stageId) => {
    if (normalizedStages.length <= 1) {
      showToast('يجب الإبقاء على مرحلة دراسية واحدة على الأقل', 'error');
      return;
    }
    const nextStages = normalizedStages.filter((s) => s.id !== stageId);
    const nextGrades = normalizedGrades.filter((g) => g.stageId !== stageId);
    await saveSettings({ ...settings, stages: nextStages, grades: nextGrades });
    showToast('تم حذف المرحلة الدراسية');
  };

  const handleAddGrade = async () => {
    if (!newGradeName.trim()) return;
    const targetStageId = newGradeStageId || normalizedStages[0]?.id || 'stg_prep';
    const nextGrades = [
      ...normalizedGrades,
      { id: `grd_${Date.now()}`, stageId: targetStageId, name: newGradeName.trim() }
    ];
    setNewGradeName('');
    await saveSettings({ ...settings, grades: nextGrades });
    showToast('تمت إضافة الصف الدراسي');
  };

  const handleDeleteGrade = async (gradeId) => {
    if (normalizedGrades.length <= 1) {
      showToast('يجب الإبقاء على صف دراسي واحد على الأقل', 'error');
      return;
    }
    const nextGrades = normalizedGrades.filter((g) => g.id !== gradeId);
    await saveSettings({ ...settings, grades: nextGrades });
    showToast('تم حذف الصف الدراسي');
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    const nextCategories = [
      ...normalizedCategories,
      {
        id: `cat_${Date.now()}`,
        name: newCategoryName.trim(),
        subtitle: newCategorySubtitle.trim() || 'مذكرات وبنوك أسئلة منسقة ومخصصة',
        coverImage: ''
      }
    ];
    setNewCategoryName('');
    setNewCategorySubtitle('');
    await saveSettings({ ...settings, categories: nextCategories });
    showToast('تمت إضافة القسم بنجاح');
  };

  const handleDeleteCategory = async (catId) => {
    if (normalizedCategories.length <= 1) {
      showToast('يجب الإبقاء على قسم واحد على الأقل', 'error');
      return;
    }
    const nextCategories = normalizedCategories.filter((c) => c.id !== catId);
    await saveSettings({ ...settings, categories: nextCategories });
    showToast('تم حذف القسم');
  };

  const handleAddSocialLink = async () => {
    if (!newSocialLabel.trim() || !newSocialUrl.trim()) return;
    const nextSocial = [
      ...safeSocialLinks,
      { id: `soc_${Date.now()}`, label: newSocialLabel.trim(), url: newSocialUrl.trim() }
    ];
    setNewSocialLabel('');
    setNewSocialUrl('');
    await saveSettings({ ...settings, socialLinks: nextSocial });
    showToast('تمت إضافة رابط التواصل');
  };

  const handleAddUpcoming = async (e) => {
    e.preventDefault();
    if (!newUpcomingForm.title.trim()) return;
    const nextUp = [{ id: `up_${Date.now()}`, ...newUpcomingForm }, ...safeUpcoming];
    setNewUpcomingForm({
      title: '',
      stage: 'المرحلة الإعدادية',
      status: 'جاري التجهيز والتنسيق',
      expectedDate: 'قريباً',
      showDate: true
    });
    await saveSettings({ ...settings, upcomingNotebooks: nextUp });
    showToast('تمت إضافة المذكرة القادمة');
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      settings,
      products,
      bundles,
      coupons
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `el3bakera-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('تم تحميل النسخة الاحتياطية الكاملة للمنصة');
  };

  const handleImportBackup = async (file) => {
    if (!file) return;
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt);
      if (parsed.settings) {
        await saveSettings({ ...DEFAULT_SETTINGS, ...parsed.settings });
      }
      if (Array.isArray(parsed.products) && parsed.products.length > 0) {
        setProducts(parsed.products);
        await idbSet('products_v5', parsed.products);
        safeLocalSet('el3bakera_products_v5', stripHeavyProductMedia(parsed.products));
        for (const p of parsed.products) {
          await saveProductToCloud(p);
        }
      }
      if (Array.isArray(parsed.bundles) && parsed.bundles.length > 0) {
        const normBnd = normalizeBundlesList(parsed.bundles);
        setBundles(normBnd);
        await idbSet('bundles_v5', normBnd);
        safeLocalSet('el3bakera_bundles_v5', normBnd);
        if (db) {
          for (const b of normBnd) {
            await setDoc(
              doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'bundles', b.id),
              b,
              { merge: true }
            );
          }
        }
      }
      if (Array.isArray(parsed.coupons) && parsed.coupons.length > 0) {
        setCoupons(parsed.coupons);
        await idbSet('coupons_v5', parsed.coupons);
        safeLocalSet('el3bakera_coupons_v5', parsed.coupons);
        if (db) {
          for (const c of parsed.coupons) {
            await setDoc(
              doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons', c.id),
              c,
              { merge: true }
            );
          }
        }
      }
      showToast('تم استعادة النسخة الاحتياطية ونشرها بنجاح ✓');
    } catch {
      showToast('ملف النسخة الاحتياطية غير صالح', 'error');
    }
  };

  const getDiscountBadgeText = (price, oldPrice) => {
    const p = Number(price || 0);
    const op = Number(oldPrice || 0);
    if (!settings.discountBadgeEnabled || !op || op <= p) return '';
    const diff = op - p;
    const pct = Math.round((diff / op) * 100);
    const parts = [];
    if (settings.showDiscountPercent !== false && pct > 0) parts.push(`خصم ${pct}%`);
    if (settings.showDiscountAmount !== false && diff > 0) parts.push(`وفر ${diff} ج.م`);
    return parts.join(' • ');
  };

  const getStageName = (id) =>
    safeText(normalizedStages.find((s) => s.id === id)?.name, 'جميع المراحل');
  const getGradeName = (id) =>
    safeText(normalizedGrades.find((g) => g.id === id)?.name, 'جميع الصفوف');
  const getCategoryName = (id) =>
    safeText(normalizedCategories.find((c) => c.id === id)?.name, 'مذكرة تعليمية');

  const getSamplePdfEmbedUrl = (url) => {
    const raw = String(url || '').trim();
    if (!raw) return '';
    const driveFileMatch = raw.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (driveFileMatch && driveFileMatch[1]) {
      return `https://drive.google.com/file/d/${driveFileMatch[1]}/preview`;
    }
    const driveOpenMatch = raw.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
    if (driveOpenMatch && driveOpenMatch[1]) {
      return `https://drive.google.com/file/d/${driveOpenMatch[1]}/preview`;
    }
    if (
      raw.toLowerCase().endsWith('.pdf') ||
      raw.includes('raw.githubusercontent.com') ||
      raw.includes('blob.githubusercontent.com')
    ) {
      return `https://docs.google.com/gview?url=${encodeURIComponent(raw)}&embedded=true`;
    }
    return raw;
  };

  const previewSlides = useMemo(() => {
    if (!previewProduct) return [];
    const slides = [];
    const rawCover = resolveDirectImageUrl(previewProduct.coverImage);
    const rawSamples = Array.isArray(previewProduct.sampleImages)
      ? previewProduct.sampleImages.map((s) => resolveDirectImageUrl(s)).filter(Boolean)
      : [];
    const rawPdfUrl = String(previewProduct.samplePdfUrl || '').trim();
    const embedPdfUrl = getSamplePdfEmbedUrl(rawPdfUrl);

    if (embedPdfUrl) {
      slides.push({
        type: 'pdf',
        url: embedPdfUrl,
        rawUrl: rawPdfUrl,
        label: 'ملف عينة PDF داخل المنصة'
      });
    }
    if (rawCover) {
      slides.push({
        type: 'image',
        url: rawCover,
        label: 'غلاف المذكرة'
      });
    }
    rawSamples.forEach((imgUrl, i) => {
      if (imgUrl !== rawCover) {
        slides.push({
          type: 'image',
          url: imgUrl,
          label: `صفحة عينة ${i + 1}`
        });
      }
    });
    return slides;
  }, [previewProduct]);

  const openProductPreview = (prod) => {
    setPreviewProduct(prod);
    setActiveSampleIndex(0);
    setIsSampleFullscreen(false);
  };

  const handlePreviewTouchStart = (e) => {
    if (e.touches && e.touches.length === 1) {
      touchStartXRef.current = e.touches[0].clientX;
    }
  };

  const handlePreviewTouchEnd = (e) => {
    if (touchStartXRef.current === null || !e.changedTouches || e.changedTouches.length === 0) {
      return;
    }
    const diffX = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(diffX) > 45 && previewSlides.length > 1) {
      if (diffX < 0) {
        setActiveSampleIndex((prev) => (prev + 1) % previewSlides.length);
      } else {
        setActiveSampleIndex((prev) => (prev - 1 + previewSlides.length) % previewSlides.length);
      }
    }
  };

  const renderProductCard = (prod, index = 0) => {
    const discountBadge = getDiscountBadgeText(prod.price, prod.oldPrice);
    const badgePosClass =
      settings.discountBadgePosition === 'top-right' ? 'top-3 right-3' : 'top-3 left-3';
    const coverSrc = resolveDirectImageUrl(prod.coverImage);
    const samplesCount = Array.isArray(prod.sampleImages) ? prod.sampleImages.length : 0;
    const hasSamplePdf = Boolean(String(prod.samplePdfUrl || '').trim());
    const hasSamples = samplesCount > 0 || hasSamplePdf;

    return (
      <div
        key={prod.id || index}
        className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-xl transition-all flex flex-col justify-between group"
      >
        <div>
          <div className="relative h-56 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 overflow-hidden">
            {coverSrc ? (
              <img
                src={coverSrc}
                alt={safeText(prod.title)}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center text-white">
                <span className="px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold mb-2">
                  {safeText(prod.subject, 'اللغة العربية')} • {getGradeName(prod.gradeId)}
                </span>
                <h3 className="text-lg font-black leading-snug line-clamp-2">
                  {safeText(prod.title)}
                </h3>
                {Number(prod.pagesCount) > 0 && (
                  <span className="mt-2 text-xs text-slate-300">{prod.pagesCount} صفحة</span>
                )}
              </div>
            )}

            {discountBadge && (
              <span
                style={{
                  backgroundColor: settings.discountBadgeBg || '#10b981',
                  color: settings.discountBadgeText || '#ffffff'
                }}
                className={`absolute ${badgePosClass} px-3 py-1 rounded-full text-xs font-black shadow-md`}
              >
                {discountBadge}
              </span>
            )}

            <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-slate-950/80 text-white text-[11px] font-bold backdrop-blur-sm">
              {getStageName(prod.stageId)}
            </span>
          </div>

          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-blue-700">
              <span>{getCategoryName(prod.categoryId)}</span>
              {Number(prod.pagesCount) > 0 && (
                <span className="text-slate-600">{prod.pagesCount} صفحة PDF</span>
              )}
            </div>

            <h3 className="text-lg font-black text-slate-900 leading-snug">
              {safeText(prod.title)}
            </h3>

            {prod.badgeText && (
              <p className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5">
                {safeText(prod.badgeText)}
              </p>
            )}

            <p className="text-sm text-slate-700 leading-relaxed line-clamp-3">
              {safeText(prod.description)}
            </p>

            {settings.tipNoticeEnabled !== false &&
              settings.tipShowOnCard !== false &&
              prod.tipText && (
                <div
                  style={{
                    backgroundColor: settings.tipNoticeBg || '#fffbeb',
                    color: settings.tipNoticeTextColor || '#78350f',
                    borderColor: settings.tipNoticeBorder || '#fde68a'
                  }}
                  className="text-xs font-bold p-2.5 rounded-xl border leading-relaxed"
                >
                  {safeText(prod.tipText)}
                </div>
              )}
          </div>
        </div>

        <div className="px-5 pb-5 pt-2 border-t border-slate-100 space-y-3">
          <div className="flex items-baseline justify-between">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">{Number(prod.price || 0)}</span>
              <span className="text-xs font-bold text-slate-700">ج.م</span>
              {Number(prod.oldPrice) > Number(prod.price) && (
                <span className="text-xs line-through text-slate-500 font-bold">
                  {Number(prod.oldPrice)} ج.م
                </span>
              )}
            </div>
            <span className="text-[11px] font-bold text-slate-600">تخصيص كامل باسمك</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => openProductPreview(prod)}
              className="py-2.5 px-3 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-extrabold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Eye className="w-4 h-4 text-blue-600" />
              <span>
                {hasSamples
                  ? hasSamplePdf
                    ? 'معاينة PDF والصفحات'
                    : `معاينة (${samplesCount})`
                  : 'معاينة المذكرة'}
              </span>
            </button>
            <button
              onClick={() => addToCart(prod, 'product')}
              className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>أضف للسلة</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {toast && (
        <div
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] px-5 py-3 rounded-2xl shadow-2xl text-sm font-black flex items-center gap-2 border ${
            toast.type === 'error'
              ? 'bg-red-600 text-white border-red-400'
              : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {settings.promoEnabled && safeText(settings.promoText).trim() && (
        <div
          style={{
            backgroundColor: settings.promoBgColor || '#0654d0',
            color: settings.promoTextColor || '#fde047'
          }}
          className="px-4 py-2.5 text-center text-xs sm:text-sm font-black flex flex-wrap items-center justify-center gap-2"
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{safeText(settings.promoText)}</span>
          {settings.promoCouponCode && (
            <button
              onClick={() => {
                navigator.clipboard?.writeText(settings.promoCouponCode).catch(() => {});
                setCopiedCode(true);
                setCouponInput(settings.promoCouponCode);
                showToast(`تم نسخ كود الخصم: ${settings.promoCouponCode}`);
                setTimeout(() => setCopiedCode(false), 2000);
              }}
              className="px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <span>كود: {settings.promoCouponCode}</span>
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      )}

      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {activeTab !== 'home' && (
              <button
                onClick={handleMobileAndUiBack}
                title="رجوع"
                className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 transition cursor-pointer shrink-0"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={handleLogoSecretTap}
              className="flex items-center gap-3 text-right cursor-pointer group"
            >
              <img
                src={resolveDirectImageUrl(settings.logoImage) || DEFAULT_LOGO_SVG}
                alt={safeText(settings.platformName)}
                className="w-11 h-11 rounded-2xl object-cover border border-slate-200 shadow-xs group-hover:scale-105 transition"
              />
              <div>
                <div className="font-black text-base sm:text-lg text-slate-900 leading-tight">
                  {safeText(settings.platformName, 'العباقرة للمذكرات التعليمية')}
                </div>
                <div className="hidden sm:block text-[11px] font-bold text-slate-600">
                  {safeText(settings.platformTagline)}
                </div>
              </div>
            </button>
          </div>

          <nav className="hidden md:flex items-center gap-1.5">
            {[
              { id: 'home', label: 'الرئيسية', icon: BookOpen },
              { id: 'notebooks', label: 'المذكرات', icon: Layers },
              { id: 'bundles', label: 'الباقات', icon: Package },
              { id: 'track', label: 'متابعة الطلب', icon: Truck }
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => navigateToTabWithHistory(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
            {isAdminAuthenticated && (
              <button
                onClick={() => navigateToTabWithHistory('admin')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                  activeTab === 'admin'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>لوحة الإدارة</span>
                {newOrdersCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black">
                    {newOrdersCount}
                  </span>
                )}
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsContactModalOpen(true)}
              className="px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
            >
              <Phone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">تواصل معنا</span>
            </button>

            <button
              onClick={() => setIsCartOpen(true)}
              className="relative px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4 text-amber-400" />
              <span>السلة</span>
              {cart.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black">
                  {cart.length}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="flex md:hidden items-center justify-around border-t border-slate-100 bg-white px-2 py-1.5">
          {[
            { id: 'home', label: 'الرئيسية', icon: BookOpen },
            { id: 'notebooks', label: 'المذكرات', icon: Layers },
            { id: 'bundles', label: 'الباقات', icon: Package },
            { id: 'track', label: 'الطلبات', icon: Truck }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => navigateToTabWithHistory(tab.id)}
                className={`flex-1 py-1.5 rounded-lg text-[11px] font-black flex flex-col items-center gap-0.5 cursor-pointer ${
                  active ? 'text-blue-600 bg-blue-50/70' : 'text-slate-600'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
          {isAdminAuthenticated && (
            <button
              onClick={() => navigateToTabWithHistory('admin')}
              className={`relative flex-1 py-1.5 rounded-lg text-[11px] font-black flex flex-col items-center gap-0.5 cursor-pointer ${
                activeTab === 'admin' ? 'text-amber-700 bg-amber-50' : 'text-amber-800'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>الإدارة</span>
              {newOrdersCount > 0 && (
                <span className="absolute top-0.5 left-3 px-1.5 rounded-full bg-red-600 text-white text-[9px] font-black">
                  {newOrdersCount}
                </span>
              )}
            </button>
          )}
        </div>
      </header>

      <main className="flex-1">
        {activeTab === 'home' && (
          <div className="space-y-14 pb-14">
            <section className="relative overflow-hidden bg-slate-950 text-white">
              {resolveDirectImageUrl(settings.heroBgImage) && (
                <img
                  src={resolveDirectImageUrl(settings.heroBgImage)}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover opacity-35"
                />
              )}
              <div
                style={{
                  backgroundColor: `rgba(2, 6, 23, ${Number(settings.heroOverlayOpacity || 75) / 100})`
                }}
                className="relative max-w-7xl mx-auto px-4 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
              >
                <div className="lg:col-span-7 space-y-5 text-right">
                  {settings.heroBadge && (
                    <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs font-black">
                      {safeText(settings.heroBadge)}
                    </span>
                  )}
                  <h1 className="text-3xl sm:text-5xl font-black leading-tight tracking-tight">
                    {safeText(settings.heroTitle)}
                  </h1>
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                    {safeText(settings.heroSubtitle)}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      onClick={() => navigateToTabWithHistory('notebooks')}
                      className="px-6 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm shadow-lg transition cursor-pointer"
                    >
                      تصفح المذكرات وبنوك الأسئلة
                    </button>
                    <button
                      onClick={() => navigateToTabWithHistory('bundles')}
                      className="px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-black text-sm transition cursor-pointer"
                    >
                      الباقات المجمعة الموفرة
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  {resolveDirectImageUrl(settings.heroImage) ? (
                    <img
                      src={resolveDirectImageUrl(settings.heroImage)}
                      alt={safeText(settings.platformName)}
                      className="w-full max-h-96 object-contain rounded-3xl mx-auto drop-shadow-2xl"
                    />
                  ) : (
                    <div className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-4 backdrop-blur-sm">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-amber-400/20 text-amber-300 flex items-center justify-center">
                          <BookOpen className="w-6 h-6" />
                        </div>
                        <div>
                          <div className="font-black text-base">تخصيص فوري باسمك وشعارك</div>
                          <div className="text-xs text-slate-400">
                            ملفات PDF عالية الدقة جاهزة للطباعة
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
                          <div className="text-xs text-amber-300 font-bold">الغلاف والصفحات</div>
                          <div className="text-sm font-black mt-0.5">اسمك + رقمك + شعارك</div>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
                          <div className="text-xs text-emerald-300 font-bold">عروض التعدد</div>
                          <div className="text-sm font-black mt-0.5">خصومات تلقائية بالسلة</div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {settings.statsVisible !== false && safeStatsItems.length > 0 && (
              <section className="max-w-7xl mx-auto px-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {safeStatsItems.map((st, i) => (
                    <div
                      key={st.id || i}
                      className="bg-white rounded-3xl border border-slate-200 p-6 text-center shadow-xs"
                    >
                      <div className="text-3xl font-black text-blue-600">{safeText(st.value)}</div>
                      <div className="text-sm font-bold text-slate-700 mt-1">{safeText(st.label)}</div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="max-w-7xl mx-auto px-4 space-y-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <span className="text-xs font-black text-blue-600">الأقسام الرئيسية</span>
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
                    اختر القسم المناسب لمذكراتك
                  </h2>
                </div>
                <button
                  onClick={() => {
                    setSelectedCategory('all');
                    navigateToTabWithHistory('notebooks');
                  }}
                  className="text-xs font-black text-blue-600 hover:underline cursor-pointer"
                >
                  عرض جميع المذكرات ←
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {normalizedCategories.map((cat) => {
                  const catCover = resolveDirectImageUrl(cat.coverImage);
                  return (
                    <button
                      key={cat.id}
                      onClick={() => {
                        setSelectedCategory(cat.id);
                        navigateToTabWithHistory('notebooks');
                      }}
                      className="text-right bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-lg transition group cursor-pointer"
                    >
                      <div className="h-40 bg-gradient-to-br from-blue-950 via-slate-900 to-blue-900 relative overflow-hidden">
                        {catCover ? (
                          <img
                            src={catCover}
                            alt={safeText(cat.name)}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-amber-300">
                            <Layers className="w-12 h-12 opacity-80" />
                          </div>
                        )}
                      </div>
                      <div className="p-5">
                        <h3 className="text-lg font-black text-slate-900 group-hover:text-blue-600 transition">
                          {safeText(cat.name)}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {safeText(cat.subtitle)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="max-w-7xl mx-auto px-4 space-y-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <span className="text-xs font-black text-emerald-600">مذكرات مختارة</span>
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
                    أحدث وأبرز المذكرات وبنوك المراجعة
                  </h2>
                </div>
                <button
                  onClick={() => navigateToTabWithHistory('notebooks')}
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-black hover:bg-slate-800 cursor-pointer"
                >
                  كل المذكرات ({visibleProducts.length})
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {homeDisplayProducts.map((prod, idx) => renderProductCard(prod, idx))}
              </div>
            </section>

            {settings.whatsNewEnabled !== false && safeWhatsNew.length > 0 && (
              <section className="max-w-7xl mx-auto px-4 space-y-6">
                <div>
                  <span className="text-xs font-black text-amber-600">تحديثات المنصة</span>
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
                    {safeText(settings.whatsNewTitle, 'ما الجديد على منصة العباقرة')}
                  </h2>
                  {settings.whatsNewSubtitle && (
                    <p className="text-sm text-slate-600 mt-1">
                      {safeText(settings.whatsNewSubtitle)}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {safeWhatsNew.map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className="bg-white rounded-3xl border border-slate-200 p-5 flex items-start gap-4 shadow-xs"
                    >
                      <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 font-black">
                        <Bell className="w-5 h-5" />
                      </div>
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-black">
                            {safeText(item.badge, 'جديد')}
                          </span>
                          <span className="text-[11px] font-bold text-slate-500">
                            {safeText(item.dateText)}
                          </span>
                        </div>
                        <h3 className="font-black text-slate-900">{safeText(item.title)}</h3>
                        <p className="text-xs text-slate-700 leading-relaxed">{safeText(item.desc)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {settings.upcomingVisible !== false && safeUpcoming.length > 0 && (
              <section className="max-w-7xl mx-auto px-4 space-y-6">
                <div>
                  <span className="text-xs font-black text-purple-600">قريباً</span>
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
                    {safeText(settings.upcomingHeading)}
                  </h2>
                  {settings.upcomingSubheading && (
                    <p className="text-sm text-slate-600 mt-1">
                      {safeText(settings.upcomingSubheading)}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {safeUpcoming.map((up, idx) => (
                    <div
                      key={up.id || idx}
                      className="bg-white rounded-3xl border border-slate-200 p-5 space-y-2 shadow-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 text-xs font-black">
                          {safeText(up.stage)}
                        </span>
                        {up.showDate !== false && up.expectedDate && (
                          <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-purple-600" />
                            {safeText(up.expectedDate)}
                          </span>
                        )}
                      </div>
                      <h3 className="font-black text-slate-900">{safeText(up.title)}</h3>
                      <p className="text-xs text-slate-700">{safeText(up.status)}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {settings.trustVisible !== false && safeTrustFeatures.length > 0 && (
              <section className="max-w-7xl mx-auto px-4 space-y-6">
                <div>
                  <span className="text-xs font-black text-emerald-600">
                    {safeText(settings.trustSubheading)}
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
                    {safeText(settings.trustHeading)}
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {safeTrustFeatures.map((tr, idx) => (
                    <div
                      key={tr.id || idx}
                      className="bg-white rounded-3xl border border-slate-200 p-6 space-y-2 shadow-xs"
                    >
                      <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                      <h3 className="font-black text-slate-900">{safeText(tr.title)}</h3>
                      <p className="text-xs text-slate-700 leading-relaxed">{safeText(tr.desc)}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {safeTestimonials.length > 0 && (
              <section className="max-w-7xl mx-auto px-4 space-y-6">
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
                  {safeText(settings.testimonialsTitle, 'آراء وتقييمات المعلمين')}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {safeTestimonials.map((rev, idx) => (
                    <div
                      key={rev.id || idx}
                      className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3 shadow-xs"
                    >
                      <div className="flex items-center gap-1 text-amber-400">
                        {[...Array(5)].map((_, s) => (
                          <Star key={s} className="w-4 h-4 fill-amber-400" />
                        ))}
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed">"{safeText(rev.text)}"</p>
                      <div className="pt-2 border-t border-slate-100">
                        <div className="font-black text-sm text-slate-900">
                          {safeText(rev.teacherName)}
                        </div>
                        <div className="text-xs text-slate-600">{safeText(rev.role)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {settings.generalNoticeEnabled !== false && safeText(settings.generalNoticeText).trim() && (
              <section className="max-w-7xl mx-auto px-4">
                <div
                  style={{
                    backgroundColor: settings.generalNoticeBg || '#f8fafc',
                    color: settings.generalNoticeTextColor || '#334155',
                    borderColor: settings.generalNoticeBorder || '#cbd5e1'
                  }}
                  className="rounded-3xl border p-6 space-y-2"
                >
                  <h3 className="font-black text-base">
                    {safeText(settings.generalNoticeTitle, 'تنبيه هام للمعلمين')}
                  </h3>
                  <p className="text-xs sm:text-sm whitespace-pre-line leading-relaxed">
                    {safeText(settings.generalNoticeText)}
                  </p>
                </div>
              </section>
            )}
          </div>
        )}

        {activeTab === 'notebooks' && (
          <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 shadow-xs">
              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث باسم المذكرة أو الصف أو المادة..."
                    className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold focus:outline-none focus:border-blue-500"
                  />
                </div>

                <select
                  value={selectedStage}
                  onChange={(e) => {
                    setSelectedStage(e.target.value);
                    setSelectedGrade('all');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-black bg-white"
                >
                  <option value="all">كل المراحل الدراسية</option>
                  {normalizedStages.map((st) => (
                    <option key={st.id} value={st.id}>
                      {safeText(st.name)}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedGrade}
                  onChange={(e) => setSelectedGrade(e.target.value)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-black bg-white"
                >
                  <option value="all">كل الصفوف الدراسية</option>
                  {normalizedGrades
                    .filter((g) => selectedStage === 'all' || g.stageId === selectedStage)
                    .map((gr) => (
                      <option key={gr.id} value={gr.id}>
                        {safeText(gr.name)}
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black whitespace-nowrap cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  كل الأقسام
                </button>
                {normalizedCategories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black whitespace-nowrap cursor-pointer ${
                      selectedCategory === cat.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {safeText(cat.name)}
                  </button>
                ))}
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
                <BookOpen className="w-10 h-10 text-slate-400 mx-auto" />
                <h3 className="font-black text-slate-900">لا توجد مذكرات مطابقة للبحث الحالي</h3>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedStage('all');
                    setSelectedGrade('all');
                    setSelectedCategory('all');
                  }}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-black cursor-pointer"
                >
                  إعادة ضبط الفلاتر
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.map((prod, idx) => renderProductCard(prod, idx))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'bundles' && (
          <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
            <div>
              <span className="text-xs font-black text-emerald-600">عروض وتوفير</span>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
                الباقات المجمعة للمذكرات
              </h1>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {bundles.map((bnd) => {
                const includedNames = (bnd.productIds || [])
                  .map((pid) => products.find((p) => p.id === pid)?.title)
                  .filter(Boolean);
                return (
                  <div
                    key={bnd.id}
                    className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col justify-between gap-4 shadow-xs"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-black">
                          {safeText(bnd.badge, 'باقة موفرة')}
                        </span>
                        <span className="text-xs font-bold text-slate-500">
                          {includedNames.length} مذكرة مشمولة
                        </span>
                      </div>
                      <h2 className="text-xl font-black text-slate-900">{safeText(bnd.title)}</h2>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {safeText(bnd.subtitle)}
                      </p>
                      {includedNames.length > 0 && (
                        <ul className="space-y-1 pt-2 border-t border-slate-100 text-xs font-bold text-slate-700">
                          {includedNames.map((n, i) => (
                            <li key={i} className="flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>{n}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-black text-slate-900">
                          {Number(bnd.price || 0)}
                        </span>
                        <span className="text-xs font-bold text-slate-600">ج.م</span>
                        {Number(bnd.originalPrice) > Number(bnd.price) && (
                          <span className="text-xs line-through text-slate-400 font-bold">
                            {Number(bnd.originalPrice)} ج.م
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => addToCart(bnd, 'bundle')}
                        className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black cursor-pointer"
                      >
                        أضف الباقة للسلة
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'track' && (
          <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs">
              <h1 className="text-xl font-black text-slate-900">متابعة حالة طلبك</h1>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={trackOrderId}
                  onChange={(e) => setTrackOrderId(e.target.value)}
                  placeholder="رقم الطلب (مثال: ORD-123456)"
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                />
                <input
                  type="text"
                  value={trackPhone}
                  onChange={(e) => setTrackPhone(e.target.value)}
                  placeholder="رقم الهاتف المسجل في الطلب"
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                />
              </div>
              <p className="text-xs text-slate-600">
                أدخل رقم الطلب أو رقم الهاتف للاستعلام عن حالة التجهيز والتسليم.
              </p>

              {(trackOrderId.trim() || trackPhone.trim()) && (
                <div className="space-y-3 pt-2">
                  {cleanOrders
                    .filter((o) => {
                      const matchId =
                        !trackOrderId.trim() ||
                        String(o.id || '')
                          .toLowerCase()
                          .includes(trackOrderId.trim().toLowerCase());
                      const matchPhone =
                        !trackPhone.trim() ||
                        String(o.phone1 || '').includes(trackPhone.trim());
                      return matchId && matchPhone;
                    })
                    .map((ord) => (
                      <div
                        key={ord.id}
                        className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-sm text-slate-900">{ord.id}</span>
                          <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-black">
                            {safeText(ord.status)}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-700">
                          المعلم: {safeText(ord.teacherName)} • الإجمالي: {Number(ord.total || 0)} ج.م
                        </div>
                        <div className="text-[11px] text-slate-500">
                          تاريخ الطلب: {formatOrderDateSafe(ord.createdAt)}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'admin' && isAdminAuthenticated && (
          <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
            <div className="bg-slate-900 text-white rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-amber-300 text-xs font-black">
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {cloudSyncStatus === 'admin-connected'
                      ? 'متصل بحساب المدير الرسمي — الحفظ السحابي نشط'
                      : 'لوحة إدارة منصة العباقرة'}
                  </span>
                </div>
                <h1 className="text-2xl font-black mt-1">إدارة المذكرات والطلبات والإعدادات</h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isAuthorizedAdminEmail(user?.email) && (
                  <button
                    onClick={handleGoogleAdminSignIn}
                    className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
                  >
                    ربط حساب جوجل للإدارة
                  </button>
                )}
                <button
                  onClick={handleExportBackup}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>تصدير نسخة</span>
                </button>
                <label className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>استيراد نسخة</span>
                  <input
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => handleImportBackup(e.target.files?.[0])}
                  />
                </label>
                <button
                  onClick={handleAdminLogout}
                  className="px-3.5 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-200 text-xs font-black cursor-pointer"
                >
                  تسجيل الخروج
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {[
                { id: 'products', label: `المذكرات (${products.length})` },
                { id: 'bundles', label: `الباقات (${bundles.length})` },
                { id: 'orders', label: `الطلبات (${cleanOrders.length})` },
                { id: 'discounts', label: 'الخصومات والكوبونات' },
                { id: 'structure', label: 'المراحل والصفوف والأقسام' },
                { id: 'payments', label: 'الدفع والواتساب' },
                { id: 'settings', label: 'الهوية والواجهة' }
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setAdminSubTab(t.id)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-black whitespace-nowrap cursor-pointer ${
                    adminSubTab === t.id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {adminSubTab === 'products' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleSaveProduct}
                  className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-xs"
                >
                  <h2 className="font-black text-lg text-slate-900">
                    {editingProductId ? 'تعديل مذكرة' : 'إضافة مذكرة جديدة'}
                  </h2>

                  <input
                    type="text"
                    value={productForm.title}
                    onChange={(e) => setProductForm({ ...productForm, title: e.target.value })}
                    placeholder="عنوان المذكرة *"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                  />

                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={productForm.stageId}
                      onChange={(e) => {
                        const nextStg = e.target.value;
                        const firstGrd =
                          normalizedGrades.find((g) => g.stageId === nextStg)?.id || '';
                        setProductForm({
                          ...productForm,
                          stageId: nextStg,
                          gradeId: firstGrd
                        });
                      }}
                      className="px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-black bg-white"
                    >
                      {normalizedStages.map((s) => (
                        <option key={s.id} value={s.id}>
                          {safeText(s.name)}
                        </option>
                      ))}
                    </select>

                    <select
                      value={productForm.gradeId}
                      onChange={(e) => setProductForm({ ...productForm, gradeId: e.target.value })}
                      className="px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-black bg-white"
                    >
                      {normalizedGrades
                        .filter((g) => g.stageId === productForm.stageId)
                        .map((g) => (
                          <option key={g.id} value={g.id}>
                            {safeText(g.name)}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={productForm.categoryId}
                      onChange={(e) =>
                        setProductForm({ ...productForm, categoryId: e.target.value })
                      }
                      className="px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-black bg-white"
                    >
                      {normalizedCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {safeText(c.name)}
                        </option>
                      ))}
                    </select>

                    <input
                      type="number"
                      value={productForm.pagesCount}
                      onChange={(e) =>
                        setProductForm({ ...productForm, pagesCount: e.target.value })
                      }
                      placeholder="عدد الصفحات"
                      className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      value={productForm.price}
                      onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                      placeholder="السعر الحالي (ج.م)"
                      className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                    <input
                      type="number"
                      value={productForm.oldPrice}
                      onChange={(e) => setProductForm({ ...productForm, oldPrice: e.target.value })}
                      placeholder="السعر قبل الخصم"
                      className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                  </div>

                  <input
                    type="text"
                    value={productForm.coverImageUrlInput}
                    onChange={(e) =>
                      setProductForm({ ...productForm, coverImageUrlInput: e.target.value })
                    }
                    placeholder="رابط صورة الغلاف (URL)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                  />

                  <label className="block px-3.5 py-2 rounded-xl border border-dashed border-slate-300 text-xs font-bold text-slate-700 cursor-pointer hover:bg-slate-50">
                    <span>أو ارفع صورة الغلاف من جهازك</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const compressed = await compressImageFile(f);
                        setProductForm({
                          ...productForm,
                          coverImage: compressed,
                          coverImageUrlInput: ''
                        });
                      }}
                    />
                  </label>

                  <input
                    type="text"
                    value={productForm.samplePdfUrl}
                    onChange={(e) =>
                      setProductForm({ ...productForm, samplePdfUrl: e.target.value })
                    }
                    placeholder="رابط ملف عينة PDF (GitHub أو Drive)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                  />

                  <textarea
                    rows={2}
                    value={productForm.sampleImageUrlsText}
                    onChange={(e) =>
                      setProductForm({ ...productForm, sampleImageUrlsText: e.target.value })
                    }
                    placeholder="روابط صور صفحات العينة (كل رابط في سطر)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                  />

                  <textarea
                    rows={3}
                    value={productForm.description}
                    onChange={(e) =>
                      setProductForm({ ...productForm, description: e.target.value })
                    }
                    placeholder="وصف المذكرة ومحتوياتها"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                  />

                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(productForm.hidden)}
                      onChange={(e) =>
                        setProductForm({ ...productForm, hidden: e.target.checked })
                      }
                    />
                    <span>إخفاء المذكرة مؤقتاً عن الزوار</span>
                  </label>

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black cursor-pointer"
                    >
                      {editingProductId ? 'حفظ التعديلات' : 'نشر المذكرة'}
                    </button>
                    {editingProductId && (
                      <button
                        type="button"
                        onClick={resetProductForm}
                        className="px-4 py-3 rounded-xl bg-slate-100 text-slate-700 text-xs font-black cursor-pointer"
                      >
                        إلغاء
                      </button>
                    )}
                  </div>
                </form>

                <div className="lg:col-span-7 space-y-3">
                  {products.map((prod) => (
                    <div
                      key={prod.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-black text-sm text-slate-900">
                          {safeText(prod.title)}{' '}
                          {prod.hidden && (
                            <span className="text-[11px] text-red-600 font-bold">(مخفية)</span>
                          )}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          {getGradeName(prod.gradeId)} • {Number(prod.price || 0)} ج.م
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleStartEditProduct(prod)}
                          className="p-2 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(prod.id)}
                          className="p-2 rounded-xl bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {adminSubTab === 'bundles' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleAddBundle}
                  className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 space-y-4"
                >
                  <h2 className="font-black text-lg">
                    {editingBundleId ? 'تعديل باقة' : 'إضافة باقة مجمعة'}
                  </h2>
                  <input
                    type="text"
                    value={newBundleForm.title}
                    onChange={(e) => setNewBundleForm({ ...newBundleForm, title: e.target.value })}
                    placeholder="عنوان الباقة *"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                  <textarea
                    rows={2}
                    value={newBundleForm.subtitle}
                    onChange={(e) =>
                      setNewBundleForm({ ...newBundleForm, subtitle: e.target.value })
                    }
                    placeholder="وصف الباقة"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      value={newBundleForm.price}
                      onChange={(e) =>
                        setNewBundleForm({ ...newBundleForm, price: e.target.value })
                      }
                      placeholder="سعر الباقة"
                      className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                    <input
                      type="number"
                      value={newBundleForm.originalPrice}
                      onChange={(e) =>
                        setNewBundleForm({ ...newBundleForm, originalPrice: e.target.value })
                      }
                      placeholder="السعر الأصلي"
                      className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto border border-slate-200 rounded-xl p-3">
                    <div className="text-xs font-black text-slate-700 mb-1">
                      المذكرات المشمولة في الباقة:
                    </div>
                    {products.map((p) => {
                      const checked = (newBundleForm.productIds || []).includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const nextIds = e.target.checked
                                ? [...(newBundleForm.productIds || []), p.id]
                                : (newBundleForm.productIds || []).filter((id) => id !== p.id);
                              setNewBundleForm({ ...newBundleForm, productIds: nextIds });
                            }}
                          />
                          <span>{safeText(p.title)}</span>
                        </label>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-3 rounded-xl bg-blue-600 text-white text-xs font-black cursor-pointer"
                    >
                      {editingBundleId ? 'حفظ الباقة' : 'إضافة الباقة'}
                    </button>
                    {editingBundleId && (
                      <button
                        type="button"
                        onClick={resetBundleForm}
                        className="px-4 py-3 rounded-xl bg-slate-100 text-xs font-black cursor-pointer"
                      >
                        إلغاء
                      </button>
                    )}
                  </div>
                </form>

                <div className="lg:col-span-7 space-y-3">
                  {bundles.map((bnd) => (
                    <div
                      key={bnd.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-black text-sm text-slate-900">{safeText(bnd.title)}</div>
                        <div className="text-xs text-slate-600">
                          {Number(bnd.price || 0)} ج.م • {(bnd.productIds || []).length} مذكرات
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleStartEditBundle(bnd)}
                          className="p-2 rounded-xl bg-blue-50 text-blue-700 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteBundle(bnd.id)}
                          className="p-2 rounded-xl bg-red-50 text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {adminSubTab === 'orders' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5">
                    <div className="text-xs font-bold text-slate-600">إجمالي الطلبات المسجلة</div>
                    <div className="text-2xl font-black text-slate-900 mt-1">
                      {cleanOrders.length}
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 p-5">
                    <div className="text-xs font-bold text-slate-600">عدد الطلبات المسلمة</div>
                    <div className="text-2xl font-black text-emerald-700 mt-1">
                      {deliveredOrdersDisplayCount}
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-600">
                        إجمالي إيرادات المسلمة
                      </div>
                      <div className="text-2xl font-black text-blue-700 mt-1">
                        {deliveredRevenueTotal} ج.م
                      </div>
                    </div>
                    <button
                      onClick={handleResetDeliveredCounter}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>تصفير</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {cleanOrders.map((ord) => (
                    <div
                      key={ord.id}
                      onClick={() => markOrderAsReviewed(ord.id)}
                      className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-black text-sm text-slate-900">{ord.id}</span>
                          <span className="text-xs text-slate-500 mr-3">
                            {formatOrderDateSafe(ord.createdAt)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            value={ord.status || ''}
                            onChange={(e) => handleOrderStatusChange(ord.id, e.target.value)}
                            className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-black bg-white"
                          >
                            <option value="طلب جديد — قيد المراجعة والتجهيز">
                              طلب جديد — قيد المراجعة والتجهيز
                            </option>
                            <option value="جاري التنفيذ والتخصيص">جاري التنفيذ والتخصيص</option>
                            <option value="تم التسليم">تم التسليم</option>
                          </select>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteOrder(ord.id);
                            }}
                            className="p-2 rounded-xl bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="text-xs font-bold text-slate-800 flex flex-wrap gap-4">
                        <span>المعلم: {safeText(ord.teacherName)}</span>
                        <span>الهاتف: {safeText(ord.phone1)}</span>
                        {ord.seriesName && <span>السلسلة: {safeText(ord.seriesName)}</span>}
                        {ord.textLogo && <span>الشعار: {safeText(ord.textLogo)}</span>}
                        <span className="text-blue-700 font-black">
                          الصافي: {Number(ord.total || 0)} ج.م
                        </span>
                      </div>

                      <div className="text-xs text-slate-600">
                        العناصر:{' '}
                        {(ord.items || []).map((it) => `${it.title} (${it.price} ج.م)`).join('، ')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {adminSubTab === 'discounts' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                  <h2 className="font-black text-lg">كوبونات الخصم</h2>
                  <form onSubmit={handleAddCoupon} className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={newCouponForm.code}
                        onChange={(e) =>
                          setNewCouponForm({ ...newCouponForm, code: e.target.value })
                        }
                        placeholder="كود الخصم (مثال: VIP50)"
                        className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-black"
                      />
                      <select
                        value={newCouponForm.discountType}
                        onChange={(e) =>
                          setNewCouponForm({ ...newCouponForm, discountType: e.target.value })
                        }
                        className="px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-black bg-white"
                      >
                        <option value="percent">نسبة مئوية (%)</option>
                        <option value="fixed">مبلغ ثابت (ج.م)</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {newCouponForm.discountType === 'percent' ? (
                        <input
                          type="number"
                          value={newCouponForm.discountPercent}
                          onChange={(e) =>
                            setNewCouponForm({
                              ...newCouponForm,
                              discountPercent: e.target.value
                            })
                          }
                          placeholder="نسبة الخصم %"
                          className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                        />
                      ) : (
                        <input
                          type="number"
                          value={newCouponForm.fixedAmount}
                          onChange={(e) =>
                            setNewCouponForm({ ...newCouponForm, fixedAmount: e.target.value })
                          }
                          placeholder="قيمة الخصم (ج.م)"
                          className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                        />
                      )}
                      <input
                        type="number"
                        value={newCouponForm.maxDiscount}
                        onChange={(e) =>
                          setNewCouponForm({ ...newCouponForm, maxDiscount: e.target.value })
                        }
                        placeholder="الحد الأقصى للخصم"
                        className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-black cursor-pointer"
                    >
                      إضافة كوبون
                    </button>
                  </form>

                  <div className="space-y-2 pt-2">
                    {coupons.map((cp) => (
                      <div
                        key={cp.id}
                        className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-black text-slate-900">{cp.code}</span>
                          <span className="text-slate-600 mr-2">
                            {cp.discountType === 'fixed'
                              ? `خصم ${cp.fixedAmount} ج.م`
                              : `خصم ${cp.discountPercent}%`}
                            {cp.singleUse ? ' • لمرة واحدة' : ''}
                            {cp.used ? ' (مستخدم)' : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleToggleCoupon(cp)}
                            className={`px-2.5 py-1 rounded-lg font-black cursor-pointer ${
                              cp.active !== false
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {cp.active !== false ? 'مفعّل' : 'متوقف'}
                          </button>
                          <button
                            onClick={() => handleDeleteCoupon(cp.id)}
                            className="p-1.5 rounded-lg bg-red-50 text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                  <h2 className="font-black text-lg">عروض التعدد وكوبون الطلب القادم</h2>

                  <div className="space-y-2 text-xs font-bold">
                    <label className="block text-slate-700">قاعدة احتساب الكوبون مع عرض التعدد</label>
                    <select
                      value={settings.couponAndBulkMode || 'highest_only'}
                      onChange={(e) =>
                        saveSettings({ ...settings, couponAndBulkMode: e.target.value })
                      }
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-black"
                    >
                      <option value="highest_only">الأعلى قيمة فقط</option>
                      <option value="combine">الجمع بين الكوبون وعرض التعدد</option>
                      <option value="per_note">خصم لكل مذكرة من العروض المجمعة</option>
                      <option value="coupon_only">الكوبون فقط</option>
                      <option value="bulk_only">عرض التعدد فقط</option>
                    </select>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <label className="flex items-center gap-2 text-xs font-black text-slate-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.nextOrderCouponEnabled !== false}
                        onChange={(e) =>
                          saveSettings({ ...settings, nextOrderCouponEnabled: e.target.checked })
                        }
                      />
                      <span>تفعيل كوبون خصم للطلب القادم لكل معلم</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <label className="block font-bold text-slate-600 mb-1">
                          الحد الأدنى للمذكرات
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={settings.nextOrderCouponMinItems ?? 1}
                          onChange={(e) =>
                            saveSettings({
                              ...settings,
                              nextOrderCouponMinItems: Number(e.target.value || 1)
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-600 mb-1">
                          قيمة الخصم (%)
                        </label>
                        <input
                          type="number"
                          value={settings.nextOrderCouponValue ?? 10}
                          onChange={(e) =>
                            saveSettings({
                              ...settings,
                              nextOrderCouponValue: Number(e.target.value || 10)
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {adminSubTab === 'structure' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                  <h3 className="font-black text-base">المراحل الدراسية</h3>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newStageName}
                      onChange={(e) => setNewStageName(e.target.value)}
                      placeholder="اسم المرحلة"
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                    />
                    <button
                      onClick={handleAddStage}
                      className="px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-black cursor-pointer"
                    >
                      إضافة
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {normalizedStages.map((st) => (
                      <div
                        key={st.id}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 text-xs font-bold"
                      >
                        <span>{safeText(st.name)}</span>
                        <button
                          onClick={() => handleDeleteStage(st.id)}
                          className="text-red-600 hover:bg-red-50 p-1 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                  <h3 className="font-black text-base">الصفوف الدراسية</h3>
                  <select
                    value={newGradeStageId}
                    onChange={(e) => setNewGradeStageId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-black bg-white"
                  >
                    {normalizedStages.map((st) => (
                      <option key={st.id} value={st.id}>
                        {safeText(st.name)}
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newGradeName}
                      onChange={(e) => setNewGradeName(e.target.value)}
                      placeholder="اسم الصف"
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                    />
                    <button
                      onClick={handleAddGrade}
                      className="px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-black cursor-pointer"
                    >
                      إضافة
                    </button>
                  </div>
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {normalizedGrades.map((gr) => (
                      <div
                        key={gr.id}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 text-xs font-bold"
                      >
                        <span>
                          {safeText(gr.name)}{' '}
                          <span className="text-[11px] text-slate-500">
                            ({getStageName(gr.stageId)})
                          </span>
                        </span>
                        <button
                          onClick={() => handleDeleteGrade(gr.id)}
                          className="text-red-600 hover:bg-red-50 p-1 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                  <h3 className="font-black text-base">الأقسام</h3>
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="اسم القسم"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCategorySubtitle}
                      onChange={(e) => setNewCategorySubtitle(e.target.value)}
                      placeholder="وصف مختصر للقسم"
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                    />
                    <button
                      onClick={handleAddCategory}
                      className="px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-black cursor-pointer"
                    >
                      إضافة
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {normalizedCategories.map((cat) => (
                      <div
                        key={cat.id}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 text-xs font-bold"
                      >
                        <span>{safeText(cat.name)}</span>
                        <button
                          onClick={() => handleDeleteCategory(cat.id)}
                          className="text-red-600 hover:bg-red-50 p-1 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {adminSubTab === 'payments' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                  <h2 className="font-black text-lg">وسائل الدفع وملحوظة التحويل</h2>

                  <div className="space-y-2.5">
                    {effectivePaymentMethods.map((pm, idx) => (
                      <div
                        key={pm.id || idx}
                        className="p-3 rounded-2xl border border-slate-200 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={pm.label || ''}
                            onChange={(e) => {
                              const next = effectivePaymentMethods.map((item, i) =>
                                i === idx ? { ...item, label: e.target.value } : item
                              );
                              saveSettings({ ...settings, paymentMethods: next });
                            }}
                            className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-black"
                          />
                          <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={pm.visible !== false}
                              onChange={(e) => {
                                const next = effectivePaymentMethods.map((item, i) =>
                                  i === idx ? { ...item, visible: e.target.checked } : item
                                );
                                saveSettings({ ...settings, paymentMethods: next });
                              }}
                            />
                            <span>إظهار</span>
                          </label>
                          <button
                            onClick={() => {
                              const next = effectivePaymentMethods.filter((_, i) => i !== idx);
                              saveSettings({ ...settings, paymentMethods: next });
                            }}
                            className="p-1.5 rounded-lg bg-red-50 text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={pm.value || ''}
                          onChange={(e) => {
                            const next = effectivePaymentMethods.map((item, i) =>
                              i === idx ? { ...item, value: e.target.value } : item
                            );
                            saveSettings({
                              ...settings,
                              paymentMethods: next,
                              ...(idx === 0 ? { vodafoneCashNumber: e.target.value } : {})
                            });
                          }}
                          placeholder="رقم المحفظة أو حساب إنستا باي / وي باي"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="text-xs font-black text-slate-700">إضافة وسيلة دفع جديدة</div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={newPaymentForm.label}
                        onChange={(e) =>
                          setNewPaymentForm({ ...newPaymentForm, label: e.target.value })
                        }
                        placeholder="اسم الوسيلة"
                        className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                      />
                      <input
                        type="text"
                        value={newPaymentForm.value}
                        onChange={(e) =>
                          setNewPaymentForm({ ...newPaymentForm, value: e.target.value })
                        }
                        placeholder="الرقم أو الحساب"
                        className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                      />
                    </div>
                    <button
                      onClick={() => {
                        if (!newPaymentForm.label.trim() || !newPaymentForm.value.trim()) return;
                        const next = [
                          ...effectivePaymentMethods,
                          {
                            id: `pm_${Date.now()}`,
                            label: newPaymentForm.label.trim(),
                            value: newPaymentForm.value.trim(),
                            visible: true
                          }
                        ];
                        setNewPaymentForm({ label: '', value: '', visible: true });
                        saveSettings({ ...settings, paymentMethods: next });
                      }}
                      className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black cursor-pointer"
                    >
                      إضافة وسيلة الدفع
                    </button>
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <label className="flex items-center gap-2 text-xs font-black cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.paymentNoteEnabled !== false}
                        onChange={(e) =>
                          saveSettings({ ...settings, paymentNoteEnabled: e.target.checked })
                        }
                      />
                      <span>إظهار ملحوظة الدفع في السلة والواتساب</span>
                    </label>
                    <textarea
                      rows={2}
                      value={settings.paymentNoteText || ''}
                      onChange={(e) =>
                        saveSettings({ ...settings, paymentNoteText: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                    />
                  </div>
                </div>

                <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-black text-lg">قالب رسالة الواتساب</h2>
                    <button
                      onClick={() =>
                        saveSettings({
                          ...settings,
                          whatsappMessageTemplate: DEFAULT_WHATSAPP_TEMPLATE
                        })
                      }
                      className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-black cursor-pointer"
                    >
                      استعادة الافتراضي
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      رقم الواتساب المستقبِل للطلبات
                    </label>
                    <input
                      type="text"
                      value={settings.whatsappNumber || ''}
                      onChange={(e) =>
                        saveSettings({ ...settings, whatsappNumber: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                  </div>

                  <textarea
                    rows={12}
                    value={settings.whatsappMessageTemplate || DEFAULT_WHATSAPP_TEMPLATE}
                    onChange={(e) =>
                      saveSettings({ ...settings, whatsappMessageTemplate: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono leading-relaxed"
                  />
                </div>
              </div>
            )}

            {adminSubTab === 'settings' && (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-6 max-w-4xl">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <h2 className="font-black text-lg">هوية المنصة ورمز الإدارة والواجهة</h2>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await saveSettings(settingsDraft);
                      if (ok || !db) {
                        showToast('تم حفظ جميع إعدادات الهوية والواجهة بنجاح ✓');
                      }
                    }}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>حفظ جميع الإعدادات</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      اسم المنصة
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.platformName || ''}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, platformName: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      رمز مرور الإدارة (يُحفظ في admin_secrets)
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.adminPin || ''}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, adminPin: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      الشعار المختصر أسفل اسم المنصة
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.platformTagline || ''}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, platformTagline: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      رابط صورة الشعار (Logo URL)
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.logoImage || ''}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, logoImage: e.target.value })
                      }
                      placeholder="https://... أو /images/logo.png"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      رابط صورة الخلفية في الواجهة (Hero BG URL)
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.heroBgImage || ''}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, heroBgImage: e.target.value })
                      }
                      placeholder="https://... أو /images/hero-bg.png"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      درجة تعتيم الخلفية ({Number(settingsDraft.heroOverlayOpacity || 75)}%)
                    </label>
                    <input
                      type="range"
                      min={20}
                      max={95}
                      value={Number(settingsDraft.heroOverlayOpacity || 75)}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          heroOverlayOpacity: Number(e.target.value)
                        })
                      }
                      className="w-full mt-2"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    العنوان الرئيسي في الواجهة
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.heroTitle || ''}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, heroTitle: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    النص التعريفي أسفل العنوان الرئيسي
                  </label>
                  <textarea
                    rows={2}
                    value={settingsDraft.heroSubtitle || ''}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, heroSubtitle: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    النص الترويجي العلوي
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.promoText || ''}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, promoText: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-black cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.generalNoticeEnabled !== false}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          generalNoticeEnabled: e.target.checked
                        })
                      }
                    />
                    <span>إظهار التنبيه العام للمعلمين</span>
                  </label>
                  <textarea
                    rows={3}
                    value={settingsDraft.generalNoticeText || ''}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, generalNoticeText: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                  />
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="text-xs font-black text-slate-800">
                    روابط التواصل والمنصات (الفوتر)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={newSocialLabel}
                      onChange={(e) => setNewSocialLabel(e.target.value)}
                      placeholder="اسم الرابط (مثال: يوتيوب)"
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={newSocialUrl}
                      onChange={(e) => setNewSocialUrl(e.target.value)}
                      placeholder="https://..."
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                    />
                    <button
                      type="button"
                      onClick={handleAddSocialLink}
                      className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-black cursor-pointer"
                    >
                      إضافة رابط
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {(settingsDraft.socialLinks || []).map((soc, i) => (
                      <div
                        key={soc.id || i}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 text-xs font-bold"
                      >
                        <span className="truncate">
                          {safeText(soc.label)} — {safeText(soc.url)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextSoc = (settingsDraft.socialLinks || []).filter(
                              (_, idx) => idx !== i
                            );
                            setSettingsDraft({ ...settingsDraft, socialLinks: nextSoc });
                            saveSettings({ ...settingsDraft, socialLinks: nextSoc });
                          }}
                          className="text-red-600 hover:bg-red-50 p-1 rounded cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="text-xs font-black text-slate-800">
                    مذكرات قيد التجهيز (قسم قريباً)
                  </div>
                  <form onSubmit={handleAddUpcoming} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={newUpcomingForm.title}
                      onChange={(e) =>
                        setNewUpcomingForm({ ...newUpcomingForm, title: e.target.value })
                      }
                      placeholder="عنوان المذكرة القادمة"
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={newUpcomingForm.status}
                      onChange={(e) =>
                        setNewUpcomingForm({ ...newUpcomingForm, status: e.target.value })
                      }
                      placeholder="الحالة (مثال: جاري التنسيق)"
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                    />
                    <button
                      type="submit"
                      className="px-3 py-2 rounded-xl bg-purple-600 text-white text-xs font-black cursor-pointer"
                    >
                      إضافة إصدار قادم
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="bg-slate-950 text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-2">
            <div className="font-black text-lg text-white">
              {safeText(settings.platformName, 'العباقرة للمذكرات التعليمية')}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {safeText(settings.platformTagline)}
            </p>
          </div>

          <div className="space-y-2">
            <div className="font-black text-sm text-white">روابط التواصل والمنصات</div>
            <div className="flex flex-wrap gap-2">
              {safeSocialLinks.map((soc, i) => (
                <a
                  key={soc.id || i}
                  href={soc.url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white flex items-center gap-1.5"
                >
                  {renderSocialIcon(soc.url || soc.label)}
                  <span>{safeText(soc.label)}</span>
                </a>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-black text-sm text-white">الإدارة والدعم</div>
            <button
              onClick={() => setIsContactModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer"
            >
              {safeText(settings.supportLabel, 'التواصل مع الإدارة / خدمة العملاء')}
            </button>
          </div>
        </div>
      </footer>

      {/* نافذة معاينة المذكرة وعينة PDF / الصور */}
      {previewProduct && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div
            className={`bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xl flex flex-col ${
              isSampleFullscreen ? 'w-full h-full max-w-none' : 'max-w-3xl w-full max-h-[90vh]'
            }`}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-black text-base sm:text-lg text-slate-900">
                  {safeText(previewProduct.title)}
                </h3>
                <p className="text-xs text-slate-600">
                  {getStageName(previewProduct.stageId)} • {getGradeName(previewProduct.gradeId)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsSampleFullscreen((prev) => !prev)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-black text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {isSampleFullscreen ? 'تصغير' : 'ملء الشاشة'}
                </button>
                <button
                  onClick={() => {
                    setPreviewProduct(null);
                    setIsSampleFullscreen(false);
                  }}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              onTouchStart={handlePreviewTouchStart}
              onTouchEnd={handlePreviewTouchEnd}
              className="flex-1 overflow-y-auto p-5 space-y-4"
            >
              {previewSlides.length > 0 ? (
                <>
                  <div className="relative bg-slate-900 rounded-2xl overflow-hidden min-h-[300px] sm:min-h-[420px] flex items-center justify-center">
                    {previewSlides[activeSampleIndex]?.type === 'pdf' ? (
                      <iframe
                        src={previewSlides[activeSampleIndex].url}
                        title={safeText(previewProduct.title)}
                        className="w-full h-[380px] sm:h-[480px] border-0 bg-white"
                      />
                    ) : (
                      <img
                        src={previewSlides[activeSampleIndex]?.url}
                        alt={safeText(previewProduct.title)}
                        className="max-h-[460px] w-full object-contain"
                      />
                    )}

                    {previewSlides.length > 1 && (
                      <>
                        <button
                          onClick={() =>
                            setActiveSampleIndex(
                              (prev) => (prev - 1 + previewSlides.length) % previewSlides.length
                            )
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 text-slate-900 shadow cursor-pointer"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() =>
                            setActiveSampleIndex((prev) => (prev + 1) % previewSlides.length)
                          }
                          className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 text-slate-900 shadow cursor-pointer"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                      </>
                    )}
                  </div>

                  {previewSlides.length > 1 && (
                    <div className="flex items-center justify-center gap-2 flex-wrap">
                      {previewSlides.map((sl, i) => (
                        <button
                          key={i}
                          onClick={() => setActiveSampleIndex(i)}
                          className={`px-3 py-1 rounded-xl text-xs font-black cursor-pointer ${
                            activeSampleIndex === i
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {sl.label}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
                  <FileText className="w-10 h-10 text-slate-400 mx-auto" />
                  <p className="text-sm font-bold text-slate-700">
                    {safeText(previewProduct.description)}
                  </p>
                </div>
              )}

              <p className="text-sm text-slate-700 leading-relaxed">
                {safeText(previewProduct.description)}
              </p>
            </div>

            <div className="px-5 py-4 border-t border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
              <div className="text-lg font-black text-slate-900">
                {Number(previewProduct.price || 0)} ج.م
              </div>
              <button
                onClick={() => {
                  addToCart(previewProduct, 'product');
                  setPreviewProduct(null);
                  setIsSampleFullscreen(false);
                }}
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black cursor-pointer"
              >
                أضف إلى السلة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* نافذة سلة الطلبات والتخصيص */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="font-black text-xl text-slate-900">
                {safeText(settings.checkoutFormConfig?.cartTitle, 'سلة الطلبات والتخصيص')}
              </h2>
              <button
                onClick={() => setIsCartOpen(false)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <ShoppingCart className="w-10 h-10 text-slate-400 mx-auto" />
                <p className="text-sm font-bold text-slate-600">السلة فارغة حالياً</p>
              </div>
            ) : (
              <>
                <div className="space-y-2.5">
                  {cart.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200"
                    >
                      <div>
                        <div className="font-black text-sm text-slate-900">
                          {safeText(item.title)}
                        </div>
                        <div className="text-xs font-bold text-blue-700">
                          {Number(item.price || 0)} ج.م
                        </div>
                      </div>
                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="p-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {settings.checkoutFormConfig?.couponSectionEnabled !== false && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="هل لديك كود خصم؟"
                      className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-black"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black cursor-pointer"
                    >
                      تطبيق
                    </button>
                  </div>
                )}

                {cartCalculations.couponNotice && (
                  <p className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                    {cartCalculations.couponNotice}
                  </p>
                )}

                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="font-black text-sm text-slate-900">
                    {safeText(
                      settings.checkoutFormConfig?.teacherSectionTitle,
                      'بيانات المعلم التي ستُطبع على المذكرة:'
                    )}
                  </div>
                  {activeCheckoutFields.map((fld) => (
                    <div key={fld.id}>
                      {fld.type === 'textarea' ? (
                        <textarea
                          rows={2}
                          value={getFieldValue(fld)}
                          onChange={(e) => setFieldValue(fld, e.target.value)}
                          placeholder={safeText(fld.placeholder || fld.label)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                        />
                      ) : (
                        <input
                          type="text"
                          value={getFieldValue(fld)}
                          onChange={(e) => setFieldValue(fld, e.target.value)}
                          placeholder={safeText(fld.placeholder || fld.label)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                        />
                      )}
                    </div>
                  ))}
                </div>

                {visiblePaymentMethods.length > 0 && (
                  <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2">
                    <div className="font-black text-xs text-blue-950">
                      وسائل الدفع المتاحة (اضغط لنسخ الرقم/الحساب):
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {visiblePaymentMethods.map((pm, i) => (
                        <button
                          key={pm.id || i}
                          type="button"
                          onClick={() => copyTextToClipboard(pm.value, `تم نسخ ${pm.label}`)}
                          className="px-3 py-1.5 rounded-xl bg-white border border-blue-200 text-xs font-black text-slate-900 flex items-center gap-1.5 hover:bg-blue-50 cursor-pointer"
                        >
                          <span>{safeText(pm.label)}:</span>
                          <span className="text-blue-700">{safeText(pm.value)}</span>
                          <Copy className="w-3.5 h-3.5 text-slate-500" />
                        </button>
                      ))}
                    </div>
                    {showPaymentNote && (
                      <p className="text-xs font-bold text-blue-900 pt-1">{paymentNoteTextValue}</p>
                    )}
                  </div>
                )}

                <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span>الإجمالي قبل الخصم:</span>
                    <span className="font-black">{cartCalculations.subtotal} ج.م</span>
                  </div>
                  {cartCalculations.activeDiscount > 0 && (
                    <div className="flex justify-between text-emerald-300 font-bold">
                      <span>{cartCalculations.discountLabel}:</span>
                      <span>-{cartCalculations.activeDiscount} ج.م</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-black text-amber-300 pt-1.5 border-t border-white/15">
                    <span>الصافي المطلوب:</span>
                    <span>{cartCalculations.total} ج.م</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCheckoutWhatsApp}
                  className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                >
                  <MessageCircle className="w-5 h-5" />
                  <span>تأكيد الطلب وإرسال التفاصيل عبر واتساب</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* نافذة تأكيد الطلب بعد الإرسال */}
      {lastSubmittedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 text-center space-y-4 shadow-2xl">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h3 className="font-black text-xl text-slate-900">تم تسجيل طلبك بنجاح</h3>
            <p className="text-xs font-bold text-slate-600">
              رقم الطلب: <span className="text-slate-900 font-black">{lastSubmittedOrder.orderId}</span>{' '}
              • الإجمالي: <span className="text-blue-700 font-black">{lastSubmittedOrder.total} ج.م</span>
            </p>
            {lastSubmittedOrder.nextCoupon && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-1">
                <div className="text-xs font-black text-amber-900">
                  كوبون خصم لطلبك القادم ({lastSubmittedOrder.nextCouponDesc}):
                </div>
                <button
                  onClick={() =>
                    copyTextToClipboard(lastSubmittedOrder.nextCoupon, 'تم نسخ كوبون الطلب القادم')
                  }
                  className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{lastSubmittedOrder.nextCoupon}</span>
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <div className="flex flex-col gap-2">
              <a
                href={lastSubmittedOrder.waUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3 rounded-xl bg-emerald-600 text-white font-black text-xs"
              >
                فتح محادثة واتساب مرة أخرى
              </a>
              <button
                onClick={() => setLastSubmittedOrder(null)}
                className="w-full py-2.5 rounded-xl bg-slate-100 text-slate-700 font-black text-xs cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* نافذة التواصل مع الإدارة */}
      {isContactModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-lg text-slate-900">
                {safeText(settings.supportLabel, 'التواصل مع الإدارة / خدمة العملاء')}
              </h3>
              <button
                onClick={() => setIsContactModalOpen(false)}
                className="p-2 rounded-xl bg-slate-100 text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              للاستفسار عن المذكرات أو إرسال الشعار الخاص بك أو متابعة طلبك، تواصل معنا مباشرة عبر
              واتساب.
            </p>
            <a
              href={`https://wa.me/${String(
                settings.supportWhatsappNumber || settings.whatsappNumber || ''
              ).replace(/\D/g, '')}`}
              target="_blank"
              rel="noreferrer"
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" />
              <span>مراسلة الإدارة على واتساب</span>
            </a>
          </div>
        </div>
      )}

      {/* نافذة دخول الإدارة */}
      {isAdminModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-blue-600" />
                <h3 className="font-black text-lg text-slate-900">دخول لوحة الإدارة</h3>
              </div>
              <button
                onClick={() => setIsAdminModalOpen(false)}
                className="p-2 rounded-xl bg-slate-100 text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleGoogleAdminSignIn}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              <span>تسجيل الدخول بحساب جوجل للمدير (موصى به)</span>
            </button>

            <div className="relative pt-2 border-t border-slate-100 space-y-2.5">
              <div className="text-xs font-bold text-slate-600">أو الدخول برمز المرور:</div>
              <div className="relative">
                <input
                  type={showAdminPin ? 'text' : 'password'}
                  value={adminPinInput}
                  onChange={(e) => setAdminPinInput(e.target.value)}
                  placeholder="أدخل رمز المرور"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPin((p) => !p)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer"
                >
                  {showAdminPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  const expectedPin = String(settings.adminPin || '7906').trim();
                  if (adminPinInput.trim() === expectedPin) {
                    setIsAdminAuthenticated(true);
                    try {
                      localStorage.removeItem('el3bakera_explicit_logout');
                      localStorage.setItem('el3bakera_admin_auth', 'true');
                    } catch {}
                    setAdminPinInput('');
                    setIsAdminModalOpen(false);
                    navigateToTabWithHistory('admin');
                    showToast('تم الدخول إلى لوحة الإدارة');
                  } else {
                    showToast('رمز المرور غير صحيح', 'error');
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-black text-xs cursor-pointer"
              >
                دخول بالرمز
              </button>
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
