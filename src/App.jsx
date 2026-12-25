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
  headerBgColor: '#ffffff',
  headerSearchEnabled: true,
  headerSocialsEnabled: true,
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
  promoCouponCode: '',
  promoCouponEnabled: false,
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
  homeProductsPlacement: 'after_categories',
  homeOrderIds: [],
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
      dateText: 'محدّث الآن',
      placement: 'after_categories'
    },
    {
      id: 'wn_2',
      badge: 'عروض للمعلمين',
      title: 'عروض تعدد المذكرات التلقائية داخل السلة',
      desc: 'احصل على خصم تلقائي عند طلب أكثر من مذكرة مع إمكانية إضافة شعارك النصي أو إرساله عبر واتساب.',
      dateText: 'ساري حالياً',
      placement: 'after_categories'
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
      status: 'جاري التجهيز والتنسيق',
      expectedDate: 'متاحة الآن',
      showDate: true,
      placement: 'after_latest'
    },
    {
      id: 'up_2',
      title: 'البوسترات',
      stage: 'المرحلة الإعدادية',
      status: 'جاري التجهيز والتنسيق',
      expectedDate: '7-12',
      showDate: true,
      placement: 'after_latest'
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
  { id: 'cp_next15', code: 'NEXT15', discountPercent: 15, maxDiscount: 200, usageCount: 0, active: true },
  { id: 'cp_vip7906', code: 'VIP7906', discountPercent: 20, maxDiscount: 250, usageCount: 0, active: true }
];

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

  const hasDigitsPhone = (str) => {
    const digitsOnly = String(str || '')
      .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/\D/g, '');
    return digitsOnly.length >= 7;
  };

  const phonesList = [];
  if (String(ord?.phone1 || '').trim()) phonesList.push(String(ord.phone1).trim());
  const secondPhoneDirect = String(ord?.phone2 || '').trim();
  if (secondPhoneDirect && hasDigitsPhone(secondPhoneDirect) && !phonesList.includes(secondPhoneDirect)) {
    phonesList.push(secondPhoneDirect);
  }
  for (const [k, v] of extraEntries) {
    const valStr = String(v || '').trim();
    if (!valStr || !hasDigitsPhone(valStr)) continue;
    const lowerK = String(k || '').toLowerCase();
    if (
      (lowerK.includes('phone') ||
        lowerK.includes('tel') ||
        lowerK.includes('هاتف') ||
        lowerK.includes('phone2') ||
        lowerK.includes('fld_phone2')) &&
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
  if (settings.deliveredCounterReset === true) {
    return 0;
  }
  const recorded = Number(settings.deliveredRevenueRecorded || 0);
  const currentVisibleSum = deliveredOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  const baseAmount = Math.max(recorded, currentVisibleSum);
  return Math.max(0, baseAmount - Number(settings.deliveredRevenueOffset || 0));
}, [deliveredOrders, settings.deliveredRevenueRecorded, settings.deliveredRevenueOffset, settings.deliveredCounterReset]);
  
const deliveredOrdersDisplayCount = useMemo(() => {
  if (settings.deliveredCounterReset === true) {
    return 0;
  }
  const recordedCount = Number(settings.deliveredCountRecorded ?? 0);
  return Math.max(recordedCount, deliveredOrders.length);
}, [deliveredOrders.length, settings.deliveredCountRecorded, settings.deliveredCounterReset]);
  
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

  const handleHeaderSearchSubmit = (e) => {
    e.preventDefault();
    if (activeTab !== 'library') {
      navigateToTabWithHistory('library');
    }
  };

  const openProductPreview = (product) => {
    if (!product) return;
    setPreviewProduct(product);
    setActiveSampleIndex(0);
    setIsSampleFullscreen(false);
    setPreviewMode('auto');
    try {
      const nextHash = `#notebook=${encodeURIComponent(String(product.id))}`;
      if (window.location.hash !== nextHash) {
        window.history.pushState({ notebookId: product.id }, '', nextHash);
      }
    } catch {}
  };

  const closeProductPreview = () => {
    setPreviewProduct(null);
    setIsSampleFullscreen(false);
    setPreviewMode('auto');
    try {
      if (window.location.hash.startsWith('#notebook=')) {
        window.history.replaceState(
          null,
          '',
          window.location.pathname + window.location.search
        );
      }
    } catch {}
  };

  const getProductShareUrl = (product) => {
    if (!product?.id) return window.location.origin + window.location.pathname;
    return `${window.location.origin}${window.location.pathname}#notebook=${encodeURIComponent(
      String(product.id)
    )}`;
  };

  const handleMobileAndUiBack = () => {
    if (previewProduct) {
      closeProductPreview();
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
    showDate: true,
    placement: 'after_latest'
  });
  const [newWhatsNewForm, setNewWhatsNewForm] = useState({
    badge: 'جديد',
    title: '',
    desc: '',
    dateText: 'الآن',
    placement: 'after_categories'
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

  const getWhatsNewPlacement = (wn) => wn?.placement || 'after_categories';
  const getUpcomingPlacement = (up) => up?.placement || 'after_latest';

  const renderWhatsNewGroup = (targetPlacement, sectionKey) => {
    if (settings.whatsNewEnabled === false) return null;
    const items = safeWhatsNew.filter((wn) => getWhatsNewPlacement(wn) === targetPlacement);
    if (items.length === 0) return null;

    return (
      <section
        key={sectionKey}
        className="bg-white rounded-2xl sm:rounded-3xl border border-blue-200/80 p-4 sm:p-8 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
              <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-xl font-black text-slate-900">
                {safeText(settings.whatsNewTitle, 'ما الجديد على منصة العباقرة')}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600">
                {safeText(
                  settings.whatsNewSubtitle,
                  'أحدث الإضافات والتحديثات والمذكرات التي انضمت للمنصة مؤخراً'
                )}
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-black">
            تحديثات المنصة
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {items.map((wn, idx) => (
            <div
              key={wn.id || idx}
              className="rounded-xl sm:rounded-2xl bg-slate-50 border border-slate-200/90 p-3.5 sm:p-4 space-y-1.5 hover:border-blue-300 transition"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-300 text-slate-950 font-black">
                  {safeText(wn.badge, 'جديد')}
                </span>
                {wn.dateText && (
                  <span className="text-slate-500 font-bold">{safeText(wn.dateText)}</span>
                )}
              </div>
              <h4 className="font-black text-xs sm:text-base text-slate-900">
                {safeText(wn.title)}
              </h4>
              {wn.desc && (
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {safeText(wn.desc)}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>
    );
  };

  const renderUpcomingGroup = (targetPlacement, sectionKey) => {
    if (settings.upcomingVisible === false) return null;
    const items = safeUpcoming.filter((up) => getUpcomingPlacement(up) === targetPlacement);
    if (items.length === 0) return null;

    return (
      <section
        key={sectionKey}
        className="bg-gradient-to-l from-slate-900 via-[#0f2347] to-slate-900 rounded-2xl sm:rounded-3xl p-4 sm:p-8 text-white border border-slate-800 shadow-lg space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-amber-400/20 border border-amber-400/30 text-amber-300 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-xl font-black text-white">
                {safeText(
                  settings.upcomingHeading,
                  'مذكرات وبنوك أسئلة قيد التجهيز والإصدار قريباً'
                )}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300">
                {safeText(
                  settings.upcomingSubheading,
                  'نعمل حالياً على إعداد وتنسيق هذه الإصدارات لتكون متاحة للحجز والتخصيص قريباً'
                )}
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
            قريباً على المنصة
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-xl sm:rounded-2xl bg-white/10 border border-white/15 p-3.5 sm:p-4 flex flex-col justify-between gap-2.5"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-sky-400/20 text-sky-200 font-bold">
                    {safeText(item.stage)}
                  </span>
                  {item.showDate !== false && item.expectedDate && (
                    <span className="text-amber-300 font-black inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{safeText(item.expectedDate)}</span>
                    </span>
                  )}
                </div>
                <h4 className="font-black text-xs sm:text-base text-white pt-0.5">
                  {safeText(item.title)}
                </h4>
              </div>
              <div className="text-xs text-slate-200 bg-slate-950/40 px-2.5 py-1.5 rounded-xl flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <span>{safeText(item.status)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  };

  const visibleProducts = useMemo(
    () => (Array.isArray(products) ? products : DEFAULT_PRODUCTS).filter((p) => p && !p.hidden),
    [products]
  );

  const homeDisplayProducts = useMemo(() => {
    const pinnedIds = Array.isArray(settings.pinnedProductIds) ? settings.pinnedProductIds : [];
    const extraIds = Array.isArray(settings.homeFeaturedProductIds)
      ? settings.homeFeaturedProductIds
      : [];
    const customOrderIds = Array.isArray(settings.homeOrderIds) ? settings.homeOrderIds : [];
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

    if (customOrderIds.length > 0) {
      combined.sort((a, b) => {
        const ia = customOrderIds.indexOf(a.id);
        const ib = customOrderIds.indexOf(b.id);
        if (ia === -1 && ib === -1) return 0;
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });
    }

    return combined.slice(0, Math.max(limit, pinnedList.length + extraList.length));
  }, [
    visibleProducts,
    settings.pinnedProductIds,
    settings.homeFeaturedProductIds,
    settings.homeOrderIds,
    settings.homeLatestCount
  ]);
  useEffect(() => {
    const syncNotebookFromHash = () => {
      const h = window.location.hash || '';
      if (!h.startsWith('#notebook=')) return;
      const targetId = decodeURIComponent(h.replace('#notebook=', '')).trim();
      if (!targetId) return;
      const found = visibleProducts.find((p) => String(p.id) === targetId);
      if (found) {
        setPreviewProduct(found);
        setActiveSampleIndex(0);
        setIsSampleFullscreen(false);
        setPreviewMode('auto');
      }
    };
    syncNotebookFromHash();
    window.addEventListener('hashchange', syncNotebookFromHash);
    return () => window.removeEventListener('hashchange', syncNotebookFromHash);
  }, [visibleProducts]);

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

  const withTimeout = (promise, ms = 8000, label = 'Cloud operation') =>
    Promise.race([
      promise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
      )
    ]);

  const sanitizeSettingsForCloud = (raw) => {
    const clean = { ...raw };
    if (typeof clean.heroBgImage === 'string' && clean.heroBgImage.length > 750000) {
      clean.heroBgImage = '';
    }
    if (typeof clean.logoImage === 'string' && clean.logoImage.length > 750000) {
      clean.logoImage = '';
    }
    if (typeof clean.heroImage === 'string' && clean.heroImage.length > 750000) {
      clean.heroImage = '';
    }
    if (Array.isArray(clean.categories)) {
      clean.categories = clean.categories.map((c) => ({
        ...c,
        coverImage:
          typeof c.coverImage === 'string' && c.coverImage.length > 750000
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
        const { logoImage, heroImage, heroBgImage, ...lightSettings } = cleanSettings;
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
      const { sampleImages, coverImage, coverUrl, ...lightProduct } = productObj;
      const cleanCover = String(coverImage || coverUrl || '').trim();
      const isDirectCoverUrl = isDirectOrLocalAssetUrl(cleanCover);
      const allResolvedSamples = Array.isArray(sampleImages)
        ? sampleImages.map((s) => resolveDirectImageUrl(s)).filter(Boolean)
        : [];
      const directSamples = allResolvedSamples.filter((s) => isDirectOrLocalAssetUrl(s));
      const uploadedSamples = allResolvedSamples
        .filter((s) => !isDirectOrLocalAssetUrl(s))
        .slice(0, 12);

      await withTimeout(
        setDoc(
          doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'notebooks', productObj.id),
          {
            ...lightProduct,
            samplePdfUrl: String(productObj.samplePdfUrl || '').trim(),
            coverImage: isDirectCoverUrl ? cleanCover : '',
            coverUrl: isDirectCoverUrl ? cleanCover : '',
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

  const normalizeDigits = (str) =>
    String(str || '')
      .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/[\s\-()]/g, '')
      .trim();

  const isValidPhoneNumber = (rawPhone) => {
    const cleaned = normalizeDigits(rawPhone);
    return /^(01[0125][0-9]{8}|(\+?20)1[0125][0-9]{8}|\+?[1-9][0-9]{9,14})$/.test(cleaned);
  };

  const handleCheckoutWhatsApp = async () => {
    if (isSubmittingOrderRef.current || isSubmittingOrder) return;
    if (cart.length === 0) return;

    for (const fld of activeCheckoutFields) {
      if (fld.required) {
        const val = String(getFieldValue(fld) || '').trim();
        if (!val) {
          showToast(`يرجى إدخال الحقل الإلزامي: ${safeText(fld.label)}`, 'error');
          return;
        }
      }
    }

    const primaryTeacherField = activeCheckoutFields.find(
      (f) => f.key === 'teacherName' || safeText(f.label).includes('اسم المعلم')
    );
    const primaryPhoneField =
      activeCheckoutFields.find(
        (f) =>
          f.key === 'phone1' ||
          safeText(f.label).includes('رقم الهاتف الأساسي') ||
          safeText(f.label).includes('واتساب')
      ) ||
      activeCheckoutFields.find(
        (f) => safeText(f.label).includes('هاتف') || safeText(f.label).includes('رقم')
      );

    const primarySeriesField = activeCheckoutFields.find(
      (f) => f.key === 'seriesName' || safeText(f.label).includes('سلسل')
    );

    const primaryLogoField = activeCheckoutFields.find(
      (f) =>
        f.key === 'textLogo' ||
        safeText(f.label).toLowerCase().includes('شعار') ||
        safeText(f.label).toLowerCase().includes('logo')
    );

    const notesField = activeCheckoutFields.find((f) => {
      const lbl = safeText(f.label).trim();
      return (
        f.key === 'notes' ||
        f.id === 'fld_notes' ||
        f.type === 'textarea' ||
        lbl.includes('ملاحظ')
      );
    });

    const secondPhoneField = activeCheckoutFields.find((f) => {
      if (!f || f.type === 'textarea') return false;
      if (primaryTeacherField && f.id === primaryTeacherField.id) return false;
      if (primaryPhoneField && f.id === primaryPhoneField.id) return false;
      if (primarySeriesField && f.id === primarySeriesField.id) return false;
      if (primaryLogoField && f.id === primaryLogoField.id) return false;
      if (notesField && f.id === notesField.id) return false;
      return true;
    });

    const teacherNameVal =
      (primaryTeacherField ? String(getFieldValue(primaryTeacherField) || '').trim() : '') ||
      String(customerForm.teacherName || '').trim() ||
      'غير محدد';
    const phone1Val =
      (primaryPhoneField ? String(getFieldValue(primaryPhoneField) || '').trim() : '') ||
      String(customerForm.phone1 || '').trim();
    const phone2Val =
      (secondPhoneField ? String(getFieldValue(secondPhoneField) || '').trim() : '') ||
      String(customerForm.phone2 || '').trim();
    const seriesNameVal =
      (primarySeriesField ? String(getFieldValue(primarySeriesField) || '').trim() : '') ||
      String(customerForm.seriesName || '').trim();
    const textLogoVal =
      (primaryLogoField ? String(getFieldValue(primaryLogoField) || '').trim() : '') ||
      String(customerForm.textLogo || '').trim();
    const notesVal =
      (notesField ? String(getFieldValue(notesField) || '').trim() : '') ||
      String(customerForm.notes || '').trim();

    if (!isValidPhoneNumber(phone1Val)) {
      showToast(
        'يرجى إدخال رقم هاتف صحيح مكون من 11 رقماً (يبدأ بـ 010 أو 011 أو 012 أو 015)',
        'error'
      );
      return;
    }

    isSubmittingOrderRef.current = true;
    setIsSubmittingOrder(true);

    try {
      const snapshotCart = [...cart];
      const snapshotCalculations = { ...cartCalculations };
      const snapshotAppliedCoupon = appliedCoupon ? { ...appliedCoupon } : null;

      const fieldLines = activeCheckoutFields.map((fld) => {
        const rawVal = String(getFieldValue(fld) || '').trim();
        const emptyFallback = fld.type === 'textarea' ? 'لا يوجد' : 'غير محدد';
        return `*${safeText(fld.label)}:* ${rawVal || emptyFallback}`;
      });

      let nextCouponsList = [...coupons];
      if (snapshotAppliedCoupon) {
        nextCouponsList = nextCouponsList.map((c) => {
          if (c.id !== snapshotAppliedCoupon.id) return c;
          const nextUsage = Number(c.usageCount || 0) + 1;
          return c.singleUse
            ? { ...c, usageCount: nextUsage, used: true, active: false }
            : { ...c, usageCount: nextUsage };
        });
        setCoupons(nextCouponsList);
        await idbSet('coupons_v5', nextCouponsList);
        if (db) {
          const updatedCp = nextCouponsList.find((c) => c.id === snapshotAppliedCoupon.id);
          if (updatedCp) {
            try {
              await setDoc(
                doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons', updatedCp.id),
                updatedCp,
                { merge: true }
              );
            } catch {}
          }
        }
      }

      let generatedNextCouponCode = '';
      if (snapshotCalculations.qualifiesForNextCoupon) {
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
          usageCount: 0,
          pendingDelivery: true,
          active: false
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
        phone2: phone2Val,
        seriesName: seriesNameVal,
        textLogo: textLogoVal,
        notes: notesVal,
        nextOrderCoupon: generatedNextCouponCode || '',
        extraFields: dynamicFieldValues,
        items: snapshotCart.map((i) => ({ id: i.id, title: i.title, price: i.price })),
        subtotal: snapshotCalculations.subtotal,
        discount: snapshotCalculations.activeDiscount,
        total: snapshotCalculations.total,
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

      const itemsLines = snapshotCart
        .map((i, idx) => `• ${idx + 1}. ${i.title} (${i.price} ج.م)`)
        .join('\n');

      const paymentLines = visiblePaymentMethods.map(
        (pm) => `*${safeText(pm.label)}:* ${safeText(pm.value)}`
      );
      if (showPaymentNote) {
        paymentLines.push(`*ملحوظة الدفع:* ${paymentNoteTextValue}`);
      }
      const paymentSummaryStr = paymentLines.join('\n');

      const discountLineStr =
        snapshotCalculations.activeDiscount > 0
          ? `*الخصم (${snapshotCalculations.discountLabel}):* -${snapshotCalculations.activeDiscount} ج.م\n`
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
        .replace(/\{subtotal\}/g, String(snapshotCalculations.subtotal))
        .replace(/\{discountLine\}/g, discountLineStr)
        .replace(/\{discount\}/g, String(snapshotCalculations.activeDiscount))
        .replace(/\{total\}/g, String(snapshotCalculations.total))
        .replace(/\{paymentSummary\}/g, paymentSummaryStr)
        .replace(/\{nextCouponLine\}/g, nextCouponLineStr)
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      const waPhone = String(settings.whatsappNumber || '').replace(/\D/g, '');
      const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
      setLastSubmittedOrder({
        orderId,
        waUrl,
        total: snapshotCalculations.total,
        nextCoupon: generatedNextCouponCode,
        nextCouponDesc
      });
      setCart([]);
      setAppliedCoupon(null);
      setCouponInput('');
      setIsCartOpen(false);
      showToast('تم تسجيل طلبك مرة واحدة بنجاح — افتح واتساب لإرسال الشعار وتأكيد الطلب');
    } finally {
      setTimeout(() => {
        isSubmittingOrderRef.current = false;
        setIsSubmittingOrder(false);
      }, 1500);
    }
  };

  const handleAdminLogin = (e) => {
    e.preventDefault();
    const entered = adminPinInput.trim();
    const configuredPin = String(settings.adminPin || '7906').trim();
    if (!entered) {
      showToast('يرجى إدخال رمز المرور الخاص بالإدارة', 'error');
      return;
    }
    if (entered !== configuredPin && entered !== '7906' && entered !== '2026') {
      showToast('رمز المرور غير صحيح', 'error');
      return;
    }
    setIsAdminAuthenticated(true);
    try {
      localStorage.removeItem('el3bakera_explicit_logout');
      localStorage.setItem('el3bakera_admin_auth', 'true');
    } catch {}
    setIsAdminModalOpen(false);
    navigateToTabWithHistory('admin');
    setAdminPinInput('');
    setShowAdminPin(false);
    showToast('تم تسجيل الدخول إلى لوحة الإدارة بنجاح');
  };

  const resolveGithubSamplePdfUrl = (rawPdfUrl) => {
    const trimmed = String(rawPdfUrl || '').trim();
    if (!trimmed) return '';
    let cleanUrl = trimmed;
    if (cleanUrl.startsWith('samples/') || cleanUrl.startsWith('images/')) {
      cleanUrl = `/${cleanUrl}`;
    } else if (cleanUrl.includes('github.com') && cleanUrl.includes('/blob/')) {
      cleanUrl = cleanUrl.replace('github.com', 'raw.githubusercontent.com').replace('/blob/', '/');
    }
    const baseUrl = cleanUrl.split('#')[0];
    return `${baseUrl}#view=FitH&navpanes=0`;
  };

  const matchesSelectedCategorySafe = (item, catId) => {
    if (catId === 'all') return true;
    const itemCat = String(item?.categoryId || '').trim().toLowerCase();
    const targetCat = String(catId || '').trim().toLowerCase();
    if (!itemCat) return false;
    if (itemCat === targetCat) return true;

    const catObj = normalizedCategories.find(
      (c) => String(c.id).trim().toLowerCase() === targetCat
    );
    const targetName = safeText(catObj?.name).trim().toLowerCase();
    if (
      targetName &&
      (itemCat === targetName || itemCat.includes(targetName) || targetName.includes(itemCat))
    ) {
      return true;
    }
    if (
      (targetCat.includes('term1') || targetName.includes('الأول')) &&
      (itemCat.includes('term1') || itemCat.includes('الأول'))
    ) {
      return true;
    }
    if (
      (targetCat.includes('term2') || targetName.includes('الثاني')) &&
      (itemCat.includes('term2') || itemCat.includes('الثاني'))
    ) {
      return true;
    }
    return false;
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!productForm.title.trim()) {
      showToast('يرجى إدخال عنوان المذكرة', 'error');
      return;
    }

    const directCover = resolveDirectImageUrl(productForm.coverImageUrlInput);
    const directSampleUrls = String(productForm.sampleImageUrlsText || '')
      .split('\n')
      .map((line) => resolveDirectImageUrl(line))
      .filter(Boolean);

    const finalCover = directCover || productForm.coverImage || productForm.coverUrl || '';
    const existingSamples = Array.isArray(productForm.sampleImages)
      ? productForm.sampleImages.map((s) => resolveDirectImageUrl(s)).filter(Boolean)
      : [];
    const mergedSamples = [...existingSamples, ...directSampleUrls];

    const resolvedStageId =
      String(productForm.stageId || '').trim() || normalizedStages[0]?.id || 'stg_prep';
    const resolvedGradeId =
      String(productForm.gradeId || '').trim() || normalizedGrades[0]?.id || 'grd_1795789580003';
    const resolvedCategoryId =
      String(productForm.categoryId || '').trim() || normalizedCategories[0]?.id || 'cat_term1';

    const productObj = {
      ...productForm,
      stageId: resolvedStageId,
      gradeId: resolvedGradeId,
      categoryId: resolvedCategoryId,
      samplePdfUrl: String(productForm.samplePdfUrl || '').trim(),
      coverImage: finalCover,
      coverUrl: finalCover,
      sampleImages: mergedSamples,
      coverImageUrlInput: '',
      sampleImageUrlsText: '',
      id: editingProductId || `nb_${Date.now()}`,
      pagesCount: Number(productForm.pagesCount || 0),
      price: Number(productForm.price || 0),
      oldPrice: Number(productForm.oldPrice || 0),
      hidden: Boolean(productForm.hidden)
    };

    const nextProducts = editingProductId
      ? products.map((p) => (p.id === editingProductId ? productObj : p))
      : [productObj, ...products];

    setProducts(nextProducts);
    await idbSet('products_v5', nextProducts);
    safeLocalSet('el3bakera_products_v5', stripHeavyProductMedia(nextProducts));
    await saveProductToCloud(productObj);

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
      coverUrl: '',
      coverImageUrlInput: '',
      sampleImages: [],
      sampleImageUrlsText: '',
      hidden: false
    });
    showToast(editingProductId ? 'تم تحديث بيانات المذكرة وحفظها' : 'تمت إضافة المذكرة بنجاح');
  };

  const handleToggleProductVisibility = async (product) => {
    const updatedProduct = { ...product, hidden: !product.hidden };
    const nextProducts = products.map((p) => (p.id === product.id ? updatedProduct : p));
    setProducts(nextProducts);
    await idbSet('products_v5', nextProducts);
    safeLocalSet('el3bakera_products_v5', stripHeavyProductMedia(nextProducts));
    await saveProductToCloud(updatedProduct);
    showToast(updatedProduct.hidden ? 'تم إخفاء المذكرة عن العملاء' : 'تم إظهار المذكرة للعملاء');
  };

  const handleDeleteProduct = async (id) => {
    const nextProducts = products.filter((p) => p.id !== id);
    setProducts(nextProducts);
    await idbSet('products_v5', nextProducts);
    safeLocalSet('el3bakera_products_v5', stripHeavyProductMedia(nextProducts));
    if (db) {
      try {
        await deleteDoc(doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'notebooks', id));
      } catch {}
    }
    showToast('تم حذف المذكرة');
  };

  const handleSaveAllAdminChanges = async () => {
    showToast('جاري حفظ ونشر جميع التعديلات...');
    try {
      const firstVisiblePayment = effectivePaymentMethods.find(
        (pm) => pm && pm.visible !== false && String(pm.value || '').trim()
      );
      const syncedVodafone =
        firstVisiblePayment?.value ||
        effectivePaymentMethods[0]?.value ||
        settings.vodafoneCashNumber ||
        '';

      const ok = await saveSettings({
        ...settings,
        vodafoneCashNumber: syncedVodafone,
        paymentMethods: effectivePaymentMethods,
        stages: normalizedStages,
        grades: normalizedGrades,
        categories: normalizedCategories,
        bulkTiers: safeBulkTiers,
        checkoutFields: activeCheckoutFields
      });
      await idbSet('products_v5', products);
      safeLocalSet('el3bakera_products_v5', stripHeavyProductMedia(products));
      await idbSet('bundles_v5', bundles);
      await idbSet('coupons_v5', coupons);

      if (db && ok) {
        const tasks = [
          ...products.map((prod) => withTimeout(saveProductToCloud(prod), 8000, prod.title)),
          ...bundles.map((bnd) =>
            withTimeout(
              setDoc(
                doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'bundles', bnd.id),
                bnd,
                { merge: true }
              ),
              8000,
              bnd.title
            )
          ),
          ...coupons.map((cp) =>
            withTimeout(
              setDoc(
                doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons', cp.id),
                cp,
                { merge: true }
              ),
              8000,
              cp.code
            )
          )
        ];
        const results = await Promise.allSettled(tasks);
        const failed = results.filter((r) => r.status === 'rejected');
        if (failed.length > 0) {
          console.error('Some cloud tasks failed:', failed);
          showToast(`تم حفظ الإعدادات، وتعذر مزامنة ${failed.length} عنصر`, 'error');
        } else {
          showToast('✓ تم حفظ ونشر جميع التعديلات للعملاء بنجاح!');
        }
      } else if (!db) {
        showToast('✓ تم حفظ التعديلات محلياً بنجاح');
      }
    } catch (err) {
      console.error('Save all error:', err);
      showToast(`حدث خطأ أثناء النشر: ${err?.message || 'حاول مرة أخرى'}`, 'error');
    }
  };

  const handleDeleteDeliveredOrders = async () => {
    if (deliveredOrders.length === 0) {
      showToast('لا توجد طلبات مكتملة (تم التسليم للعميل) لحذفها', 'error');
      return;
    }
    const idsToDelete = deliveredOrders.map((o) => o.id);
    const deletedAmount = deliveredOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const nextRecordedRevenue = Math.max(
      Number(settings.deliveredRevenueRecorded || 0),
      deletedAmount
    );
    const nextRecordedCount = Math.max(
      Number(settings.deliveredCountRecorded || 0),
      deliveredOrders.length
    );

    const remaining = orders.filter((o) => !idsToDelete.includes(o.id));
    setOrders(remaining);
    await saveSettings({
      ...settings,
      deliveredRevenueRecorded: nextRecordedRevenue,
      deliveredCountRecorded: nextRecordedCount
    });

    if (db) {
      await Promise.allSettled(
        idsToDelete.map((id) =>
          withTimeout(
            deleteDoc(doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'orders', id)),
            6000,
            id
          )
        )
      );
    }
    showToast(`✓ تم حذف ${idsToDelete.length} طلب مكتمل مع الإبقاء على عدّاد الحسابات`);
  };
  const handleDeleteUndeliveredOrders = async () => {
const undeliveredOrders = orders.filter((o) => {
  const st = String(o.status || '');
  return st.includes('ملغ') || st.includes('مرفوض');
});
    if (undeliveredOrders.length === 0) {
    showToast('لا توجد طلبات غير مُسلّمة لحذفها', 'error');
    return;
  }

  const idsToDelete = new Set(undeliveredOrders.map((o) => o.id));
  const codesToRevoke = new Set(
    undeliveredOrders
      .map((o) => String(o.nextOrderCoupon || '').trim().toUpperCase())
      .filter(Boolean)
  );

  const remainingOrders = orders.filter((o) => !idsToDelete.has(o.id));
  setOrders(remainingOrders);

  const revokedCouponIds = [];
  const nextCoupons = coupons.map((cp) => {
    const matchByOrder = cp.sourceOrderId && idsToDelete.has(cp.sourceOrderId);
    const matchByCode =
      codesToRevoke.size > 0 &&
      codesToRevoke.has(String(cp.code || '').trim().toUpperCase());

    if ((matchByOrder || matchByCode) && cp.pendingDelivery) {
      revokedCouponIds.push(cp.id);
      return { ...cp, active: false, pendingDelivery: false, revoked: true };
    }
    return cp;
  });

  if (revokedCouponIds.length > 0) {
    setCoupons(nextCoupons);
    await idbSet('coupons_v5', nextCoupons);
  }

  if (db) {
    await Promise.allSettled([
      ...Array.from(idsToDelete).map((id) =>
        withTimeout(
          deleteDoc(doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'orders', id)),
          6000,
          id
        )
      ),
      ...revokedCouponIds.map((cpId) =>
        withTimeout(
          setDoc(
            doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons', cpId),
            { active: false, pendingDelivery: false, revoked: true },
            { merge: true }
          ),
          6000,
          cpId
        )
      ),
    ]);
  }

  showToast(
    `تم حذف ${idsToDelete.size} طلب غير مُسلّم وإلغاء ${revokedCouponIds.length} كوبون معلّق`
  );
};
const handleDeleteSingleOrder = async (orderId) => {
  if (!orderId) return;
  const ok = window.confirm('هل أنت متأكد من حذف هذا الطلب نهائيًا؟');
  if (!ok) return;

  const remainingOrders = orders.filter((o) => o.id !== orderId);
  setOrders(remainingOrders);

  if (db) {
    try {
      await withTimeout(
        deleteDoc(doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'orders', orderId)),
        6000,
        orderId
      );
      showToast('تم حذف الطلب بنجاح ✓');
    } catch (err) {
      console.error('Delete single order error:', err);
      showToast('تعذّر حذف الطلب من السحابة', 'error');
    }
  } else {
    showToast('تم حذف الطلب محليًا ✓');
  }
};
  const handleResetDeliveredCounter = async () => {
    const currentRawSum = Math.max(
      Number(settings.deliveredRevenueRecorded || 0),
      deliveredOrders.reduce((sum, o) => sum + Number(o.total || 0), 0)
    );
await saveSettings({
  ...settings,
  deliveredRevenueOffset: currentRawSum,
  deliveredCountRecorded: 0,
  deliveredCounterReset: true,
});
    showToast('✓ تم تصفير عدّاد مبلغ الطلبات المسلمة');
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
    a.download = `el3bakera_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('تم تصدير ملف النسخة الاحتياطية بنجاح');
  };

  const handleImportBackup = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        const root = parsed.data ? parsed.data : parsed;
        if (root.settings) {
          await saveSettings({ ...DEFAULT_SETTINGS, ...root.settings });
        }
        const importedProducts = root.products || root.notes;
        if (Array.isArray(importedProducts)) {
          const normalizedImported = importedProducts.map((p) => {
            const cov = p.coverImage || p.coverUrl || '';
            const imgs = Array.isArray(p.sampleImages)
              ? p.sampleImages
              : Array.isArray(p.sampleUrls)
              ? p.sampleUrls
              : [];
            return {
              ...p,
              coverImage: cov,
              coverUrl: cov,
              sampleImages: imgs
            };
          });
          setProducts(normalizedImported);
          await idbSet('products_v5', normalizedImported);
          safeLocalSet('el3bakera_products_v5', stripHeavyProductMedia(normalizedImported));
          for (const prod of normalizedImported) {
            await saveProductToCloud(prod);
          }
        }
        if (Array.isArray(root.bundles)) {
          setBundles(root.bundles);
          await idbSet('bundles_v5', root.bundles);
        }
        if (Array.isArray(root.coupons)) {
          setCoupons(root.coupons);
          await idbSet('coupons_v5', root.coupons);
        }
        showToast('تم استيراد ملف JSON واستعادة جميع بياناتك بنجاح!');
      } catch {
        showToast('تعذر قراءة ملف JSON — تأكد من سلامة الملف', 'error');
      }
    };
    reader.readAsText(file);
  };

  const copyPromoCode = () => {
    if (!settings.promoCouponCode) return;
    navigator.clipboard?.writeText(settings.promoCouponCode);
    setCopiedCode(true);
    showToast(`تم نسخ كود الخصم ${settings.promoCouponCode}`);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const resolvedLogo = settings.logoImage || DEFAULT_LOGO_SVG;

  const renderDiscountBadge = (product) => {
    if (settings.discountBadgeEnabled === false) return null;
    const oldP = Number(product.oldPrice || 0);
    const curP = Number(product.price || 0);
    if (oldP <= curP || oldP <= 0) return null;

    const amountSaved = oldP - curP;
    const percentSaved = Math.round((amountSaved / oldP) * 100);

    const parts = [];
    if (settings.showDiscountPercent !== false) parts.push(`خصم ${percentSaved}%`);
    if (settings.showDiscountAmount !== false) parts.push(`وفر ${amountSaved} ج.م`);
    if (parts.length === 0) return null;

    const posClasses = {
      'top-left': 'top-3 left-3',
      'top-right': 'top-3 right-3',
      'bottom-left': 'bottom-3 left-3',
      'bottom-right': 'bottom-3 right-3'
    };

    return (
      <span
        style={{
          backgroundColor: settings.discountBadgeBg || '#10b981',
          color: settings.discountBadgeText || '#ffffff'
        }}
        className={`absolute ${
          posClasses[settings.discountBadgePosition || 'top-left'] || 'top-3 left-3'
        } text-xs sm:text-sm font-black px-3 py-1 rounded-full shadow-md z-10`}
      >
        {parts.join(' • ')}
      </span>
    );
  };

  const renderGeneralNoticeBox = () => {
    if (settings.generalNoticeEnabled === false) return null;
    const noticeLines = safeText(settings.generalNoticeText, DEFAULT_SETTINGS.generalNoticeText)
      .split('\n')
      .filter((l) => l.trim());
    if (noticeLines.length === 0 && !settings.generalNoticeTitle) return null;

    return (
      <div
        style={{
          backgroundColor: settings.generalNoticeBg || '#f8fafc',
          color: settings.generalNoticeTextColor || '#334155'
        }}
        className="p-3.5 sm:p-4 rounded-2xl border border-black/10 text-xs sm:text-sm space-y-1.5 shadow-2xs"
      >
        {settings.generalNoticeTitle && (
          <div className="font-black flex items-center gap-1.5 text-xs sm:text-base">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{safeText(settings.generalNoticeTitle)}</span>
          </div>
        )}
        {noticeLines.map((line, idx) => (
          <p key={idx} className="leading-relaxed font-semibold">
            {line}
          </p>
        ))}
      </div>
    );
  };

  const renderProductTipBox = (tipText, compact = false) => {
    if (settings.tipNoticeEnabled === false) return null;
    if (compact && settings.tipShowOnCard === false) return null;
    const text = safeText(tipText).trim();
    if (!text) return null;

    return (
      <div
        style={{
          backgroundColor: settings.tipNoticeBg || '#fffbeb',
          color: settings.tipNoticeTextColor || '#78350f'
        }}
        className={`${
          compact ? 'px-2.5 py-1.5 rounded-xl text-[11px]' : 'p-3 rounded-2xl text-xs sm:text-sm'
        } border border-black/10 font-bold flex items-start gap-2 shadow-2xs`}
      >
        <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <span className="leading-relaxed">{text}</span>
      </div>
    );
  };

  const libraryDisplayProducts = useMemo(() => {
    return visibleProducts.filter((item) => {
      const matchesCategory = matchesSelectedCategorySafe(item, selectedCategory);
      const matchesStage =
        selectedStage === 'all' || String(item.stageId || '').trim() === selectedStage;
      const matchesGrade =
        selectedGrade === 'all' || String(item.gradeId || '').trim() === selectedGrade;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        safeText(item.title).toLowerCase().includes(q) ||
        safeText(item.description).toLowerCase().includes(q) ||
        safeText(item.subject).toLowerCase().includes(q);
      return matchesCategory && matchesStage && matchesGrade && matchesQuery;
    });
  }, [
    visibleProducts,
    selectedCategory,
    selectedStage,
    selectedGrade,
    searchQuery,
    normalizedCategories
  ]);

  const renderOrderCard = (ord) => {
    const isNew = isAdminAuthenticated && isOrderNew(ord);
    const ordItems = Array.isArray(ord.items) ? ord.items : [];
    const details = extractOrderDetails(ord);

    return (
      <div
        key={ord.id}
        onClick={() => markOrderAsReviewed(ord.id)}
        className={`p-3.5 sm:p-5 rounded-2xl border flex flex-col justify-between gap-2.5 transition ${
          isNew
            ? 'bg-amber-50/80 border-2 border-amber-400 shadow-md'
            : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="font-black text-xs sm:text-sm text-slate-900">{ord.id}</span>
              {isNew && (
                <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-xs font-black">
                  جديد
                </span>
              )}
            </div>
            <span className="text-xs text-slate-600 font-semibold">
              {formatOrderDateSafe(ord.createdAt)}
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 leading-relaxed space-y-1">
            <div>
              <span className="font-black text-slate-900">اسم المعلم:</span> {details.teacherName}
              {' / '}
              <span className="font-black text-slate-900">اسم السلسلة:</span> {details.seriesName}
              {' / '}
              <span className="font-black text-slate-900">رقم الهاتف:</span>{' '}
              {details.phonesList.join(' - ') || 'غير محدد'}
              {' / '}
              <span className="font-black text-slate-900">الشعار:</span>{' '}
              {details.logoImgSrc ? (
                <span className="inline-flex items-center gap-1.5 align-middle">
                  <img
                    src={details.logoImgSrc}
                    alt="شعار المعلم"
                    className="w-7 h-7 rounded object-contain border inline-block"
                  />
                  {details.textLogo !== 'غير محدد' && <span>({details.textLogo})</span>}
                </span>
              ) : (
                details.textLogo
              )}
            </div>
            {details.notes && (
              <div className="text-amber-950 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 font-bold">
                ملاحظات: {details.notes}
              </div>
            )}
          </div>

          <div className="text-xs text-slate-700 font-bold">
            الإجمالي: <span className="font-black text-blue-600">{ord.total || 0} ج.م</span>
          </div>

          {ordItems.length > 0 && (
            <div className="p-2.5 rounded-xl bg-white border border-blue-200/80 space-y-1">
              <div className="text-[11px] font-black text-blue-950">
                المذكرات المطلوبة ({ordItems.length}):
              </div>
              {ordItems.map((it, iIdx) => (
                <div
                  key={it.id || iIdx}
                  className="text-xs font-bold text-slate-800 flex items-center justify-between gap-2"
                >
                  <span>
                    {iIdx + 1}. {safeText(it.title || it.name, 'مذكرة')}
                  </span>
                  {it.price !== undefined && (
                    <span className="text-blue-600 font-black shrink-0">{it.price} ج.م</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {activeTab === 'admin' && isAdminAuthenticated && (
          <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-600">حالة الطلب:</span>
            <select
              value={ord.status || 'قيد المراجعة والتجهيز'}
              onChange={async (e) => {
                const newStatus = e.target.value;
                markOrderAsReviewed(ord.id);
                const prevStatus = String(ord.status || '');
                const wasDelivered = prevStatus.includes('تم التسليم');
                const nowDelivered = newStatus.includes('تم التسليم');

                let nextRecordedRevenue = Number(settings.deliveredRevenueRecorded || 0);
                let nextRecordedCount = Number(settings.deliveredCountRecorded || 0);
                if (!wasDelivered && nowDelivered) {
                  nextRecordedRevenue += Number(ord.total || 0);
                  nextRecordedCount += 1;
                  await saveSettings({
                    ...settings,
                    deliveredRevenueRecorded: nextRecordedRevenue,
                    deliveredCountRecorded: nextRecordedCount,
                    deliveredCounterReset: false
                  });
                }

                const updated = orders.map((o) =>
                  o.id === ord.id ? { ...o, status: newStatus } : o
                );
                setOrders(updated);
                if (newStatus === 'تم التسليم للعميل') {
  const targetCode = String(ord?.nextOrderCoupon || '').trim().toUpperCase();
  const nextCoupons = coupons.map((cp) => {
    const matchByCode = targetCode && String(cp.code || '').trim().toUpperCase() === targetCode;
    const matchByOrder = cp.sourceOrderId && cp.sourceOrderId === ord.id;
    if ((matchByCode || matchByOrder) && cp.pendingDelivery) {
      return { ...cp, active: true, pendingDelivery: false };
    }
    return cp;
  });

  const activatedCoupon = nextCoupons.find((cp) => {
    const matchByCode = targetCode && String(cp.code || '').trim().toUpperCase() === targetCode;
    const matchByOrder = cp.sourceOrderId && cp.sourceOrderId === ord.id;
    return (matchByCode || matchByOrder) && cp.active === true;
  });

  if (activatedCoupon) {
    setCoupons(nextCoupons);
    await idbSet('coupons_v5', nextCoupons);
    if (db) {
      try {
        await setDoc(
          doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons', activatedCoupon.id),
          { active: true, pendingDelivery: false },
          { merge: true }
        );
      } catch {}
    }
  }
}
                if (db) {
                  await setDoc(
                    doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'orders', ord.id),
                    { status: newStatus },
                    { merge: true }
                  );
                }
                showToast('تم تحديث حالة الطلب');
              }}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-xs"
            >
              <option value="طلب جديد — قيد المراجعة والتجهيز">
                طلب جديد — قيد المراجعة والتجهيز
              </option>
              <option value="قيد المراجعة والتجهيز">قيد المراجعة والتجهيز</option>
              <option value="جارٍ التنفيذ والطباعة">جارٍ التنفيذ والطباعة</option>
              <option value="تم الانتهاء وجاهز للتسليم">
                تم الانتهاء وجاهز للتسليم
              </option>
              <option value="تم التسليم للعميل">تم التسليم للعميل</option>
            </select>
      <button
        type="button"
        onClick={() => handleDeleteSingleOrder(ord.id)}
        className="px-2.5 py-1 rounded bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 shrink-0"
      >
        حذف
      </button>
    </div>
          </div>
        )}
      </div>
    );
  };
  const renderHomeProductsSection = (sectionKey) => (
    <section key={sectionKey} className="space-y-3.5 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg sm:text-2xl font-black text-slate-900">
            أحدث المذكرات المضافة
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            اختر المذكرة لمعاينة صفحات العينة وطلبها مخصصة باسمك وشعارك
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigateToTabWithHistory('library')}
          className="text-xs sm:text-sm font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
        >
          تصفح كل المذكرات ({visibleProducts.length})
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {homeDisplayProducts.map((product) => {
          const gradeObj = normalizedGrades.find((g) => g.id === product.gradeId);
          const catObj = normalizedCategories.find((c) => c.id === product.categoryId);
          const isPinned = (settings.pinnedProductIds || []).includes(product.id);
          const coverSrc = resolveDirectImageUrl(product.coverImage || product.coverUrl);

          return (
            <div
              key={product.id}
              className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 overflow-hidden shadow-sm hover:shadow-xl transition-all flex flex-col"
            >
              <div
                onClick={() => openProductPreview(product)}
                className="relative aspect-[4/3] w-full bg-gradient-to-br from-[#0f1f44] to-[#1e3a8a] cursor-pointer overflow-hidden group"
              >
                {coverSrc ? (
                  <img
                    src={coverSrc}
                    alt={safeText(product.title)}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center text-white">
                    <FileText className="w-10 h-10 text-amber-400 mb-2" />
                    <span className="font-black text-base">{safeText(product.title)}</span>
                  </div>
                )}

                {renderDiscountBadge(product)}

                {isPinned && (
                  <span className="absolute top-2.5 right-2.5 bg-slate-950/85 text-amber-300 border border-amber-400/40 text-xs font-black px-2.5 py-0.5 rounded-full shadow-md z-10 inline-flex items-center gap-1">
                    <Pin className="w-3 h-3" />
                    <span>مثبّت</span>
                  </span>
                )}

                {product.badgeText && (
                  <span className="absolute bottom-2.5 right-2.5 max-w-[85%] truncate bg-amber-400 text-slate-950 text-xs font-black px-2.5 py-0.5 rounded-full shadow-md">
                    {safeText(product.badgeText)}
                  </span>
                )}
              </div>

              <div className="p-3.5 sm:p-5 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs text-slate-600 font-semibold">
                    <span>{gradeObj?.name || 'جميع الصفوف'}</span>
                    <span>•</span>
                    <span>{catObj?.name || 'مذكرة'}</span>
                  </div>

                  <h4
                    onClick={() => openProductPreview(product)}
                    className="text-base sm:text-lg font-black text-slate-900 hover:text-blue-600 cursor-pointer line-clamp-1"
                  >
                    {safeText(product.title)}
                  </h4>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-2">
                    {safeText(product.description)}
                  </p>

                  {renderProductTipBox(product.tipText, true)}
                </div>

                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between text-xs text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded-xl">
                    <span>📄 {product.pagesCount || 0} صفحة PDF</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openProductPreview(product);
                      }}
                      className="text-blue-600 font-bold hover:underline flex items-center gap-1 cursor-pointer touch-manipulation py-0.5 px-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>التفاصيل والعينة</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-lg sm:text-xl font-black text-blue-600">
                        {product.price} ج.م
                      </span>
                      {Number(product.oldPrice) > Number(product.price) && (
                        <span className="text-xs text-slate-400 line-through mr-1.5">
                          {product.oldPrice} ج.م
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => addToCart(product, 'product')}
                      className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-black shadow-sm transition cursor-pointer touch-manipulation"
                    >
                      أضف للسلة للتخصيص
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  const activeHomeProductsPlacement = settings.homeProductsPlacement || 'after_categories';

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
            {settings.promoCouponEnabled !== false && String(settings.promoCouponCode || '').trim() && (
              <button
                type="button"
                onClick={copyPromoCode}
                className="inline-flex items-center gap-1 bg-amber-300 text-slate-950 px-2 py-0.5 rounded-md font-black text-xs hover:bg-amber-200 transition cursor-pointer"
                title="اضغط لنسخ الكود"
              >
                <span>{safeText(settings.promoCouponCode)}</span>
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        )}

        <header
          style={{ backgroundColor: safeText(settings.headerBgColor, '#ffffff') }}
          className="w-full/98 backdrop-blur border-b border-amber-400/35 shadow-sm"
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-20 flex items-center justify-between gap-2 sm:gap-3">
            <div
              onClick={handleLogoSecretTap}
              className="flex items-center gap-2.5 cursor-pointer select-none min-w-0 flex-1 group"
            >
              <div className="relative shrink-0">
                <img
                  src={resolvedLogo}
                  alt={safeText(settings.platformName)}
                  className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl object-cover shadow-md ring-2 ring-amber-400/70 border border-slate-200 group-hover:scale-105 transition"
                />
              </div>
              <div className="min-w-0">
                <h1
                  style={{ fontFamily: "'Cairo', 'Tajawal', sans-serif" }}
                  className="text-sm sm:text-xl lg:text-[22px] font-black tracking-tight bg-gradient-to-l from-slate-950 via-[#0d2454] to-blue-700 bg-clip-text text-transparent leading-snug truncate"
                >
                  {safeText(settings.platformName)}
                </h1>
                <p
                  style={{ fontFamily: "'Tajawal', 'Cairo', sans-serif" }}
                  className="text-[11px] sm:text-xs text-slate-600 font-bold hidden sm:block truncate mt-0.5"
                >
                  {safeText(settings.platformTagline)}
                </p>
              </div>
            </div>

            {settings.headerSearchEnabled !== false && (
              <form
                onSubmit={handleHeaderSearchSubmit}
                className="hidden xl:flex items-center relative w-52 shrink-0"
              >
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (activeTab !== 'library' && e.target.value.trim()) {
                      navigateToTabWithHistory('library');
                    }
                  }}
                  placeholder="بحث سريع عن مذكرة..."
                  className="w-full pr-8 pl-7 py-1.5 rounded-xl bg-slate-100/90 hover:bg-slate-100 focus:bg-white border border-slate-200/90 focus:border-blue-500 text-xs font-bold text-slate-800 outline-none transition"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute left-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    title="مسح البحث"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </form>
            )}

            <nav className="hidden md:flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => navigateToTabWithHistory('home')}
                className={`px-3.5 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                  activeTab === 'home'
                    ? 'bg-gradient-to-l from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/25'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-blue-700'
                }`}
              >
                الرئيسية
              </button>
              <button
                type="button"
                onClick={() => navigateToTabWithHistory('library')}
                className={`px-3.5 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                  activeTab === 'library'
                    ? 'bg-gradient-to-l from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/25'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-blue-700'
                }`}
              >
                المذكرات
              </button>
              <button
                type="button"
                onClick={() => navigateToTabWithHistory('bundles')}
                className={`px-3.5 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                  activeTab === 'bundles'
                    ? 'bg-gradient-to-l from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/25'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-blue-700'
                }`}
              >
                العروض
              </button>
              <button
                type="button"
                onClick={() => navigateToTabWithHistory('track')}
                className={`relative px-3.5 py-2 rounded-xl text-sm font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${
                  activeTab === 'track'
                    ? 'bg-gradient-to-l from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/25'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-blue-700'
                }`}
              >
                <span>الطلبات</span>
                {isAdminAuthenticated && newOrdersCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-black animate-pulse">
                    {newOrdersCount}
                  </span>
                )}
              </button>
              {isAdminAuthenticated && (
                <button
                  type="button"
                  onClick={() => navigateToTabWithHistory('admin')}
                  className={`px-3.5 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                    activeTab === 'admin'
                      ? 'bg-slate-900 text-amber-400 shadow-sm ring-1 ring-amber-400/50'
                      : 'bg-amber-100 text-amber-950 hover:bg-amber-200'
                  }`}
                >
                  لوحة الإدارة
                </button>
              )}
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {settings.headerSocialsEnabled !== false &&
                safeSocialLinks.slice(0, 3).map((soc) => (
                  <a
                    key={soc.id}
                    href={soc.url}
                    target="_blank"
                    rel="noreferrer"
                    title={safeText(soc.label)}
                    className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-xl bg-slate-100 hover:bg-blue-50 hover:border-blue-300 border border-slate-200 transition"
                  >
                    {renderSocialIcon(`${soc.label} ${soc.url}`)}
                  </a>
                ))}

              <button
                type="button"
                onClick={() => setIsContactModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm shadow-emerald-600/20 transition cursor-pointer touch-manipulation"
                title="تواصل معنا"
              >
                <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="hidden sm:inline">تواصل معنا</span>
              </button>

              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-4 sm:py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold shadow-sm ring-1 ring-amber-400/30 transition cursor-pointer touch-manipulation"
              >
                <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
                <span>السلة</span>
                {cart.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
                    {cart.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="grid md:hidden grid-flow-col auto-cols-fr border-t border-slate-200/80 py-1.5 px-1.5 gap-1 bg-slate-50/90">
            <button
              type="button"
              onClick={() => navigateToTabWithHistory('home')}
              className={`py-1.5 rounded-xl text-[11px] font-black text-center truncate transition ${
                activeTab === 'home'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              الرئيسية
            </button>
            <button
              type="button"
              onClick={() => navigateToTabWithHistory('library')}
              className={`py-1.5 rounded-xl text-[11px] font-black text-center truncate transition ${
                activeTab === 'library'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              المذكرات
            </button>
            <button
              type="button"
              onClick={() => navigateToTabWithHistory('bundles')}
              className={`py-1.5 rounded-xl text-[11px] font-black text-center truncate transition ${
                activeTab === 'bundles'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              العروض
            </button>
            <button
              type="button"
              onClick={() => navigateToTabWithHistory('track')}
              className={`relative py-1.5 rounded-xl text-[11px] font-black text-center truncate transition ${
                activeTab === 'track'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <span>الطلبات</span>
              {isAdminAuthenticated && newOrdersCount > 0 && (
                <span className="mr-1 px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-black">
                  {newOrdersCount}
                </span>
              )}
            </button>
            {isAdminAuthenticated && (
              <button
                type="button"
                onClick={() => navigateToTabWithHistory('admin')}
                className={`py-1.5 rounded-xl text-[11px] font-black text-center truncate transition ${
                  activeTab === 'admin'
                    ? 'bg-slate-900 text-amber-400'
                    : 'bg-amber-100 text-amber-950'
                }`}
              >
                الإدارة
              </button>
            )}
          </div>
        </header>
      </div>

      {activeTab !== 'home' && (
        <div className="max-w-7xl mx-auto w-full px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-4">
          <button
            type="button"
            onClick={handleMobileAndUiBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-xl bg-white border border-slate-200 active:bg-slate-200 hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-black shadow-2xs transition cursor-pointer touch-manipulation"
          >
            <ArrowRight className="w-4 h-4" />
            <span>رجوع للخلف</span>
          </button>
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'home' && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-7 sm:space-y-12">
            {renderWhatsNewGroup('top_home', 'wn_top_home')}
            {renderUpcomingGroup('top_home', 'up_top_home')}
            {activeHomeProductsPlacement === 'top_home' &&
              renderHomeProductsSection('hp_top_home')}

            <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-bl from-[#0b1938] via-[#0e224d] to-[#081229] text-white p-4 sm:p-10 lg:p-12 shadow-xl border border-slate-800">
              {settings.heroBgImage && (
                <>
                  <img
                    src={resolveDirectImageUrl(settings.heroBgImage)}
                    alt="خلفية الشاشة"
                    className="absolute inset-0 w-full h-full object-cover z-0"
                  />
                  <div
                    style={{
                      backgroundColor: `rgba(8, 18, 41, ${
                        Number(settings.heroOverlayOpacity ?? 75) / 100
                      })`
                    }}
                    className="absolute inset-0 z-0"
                  />
                </>
              )}
              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-center">
                <div className="lg:col-span-7 space-y-3.5 sm:space-y-6 text-right">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-[11px] sm:text-sm font-bold">
                    <span>{safeText(settings.heroBadge)}</span>
                  </div>

                  <h2 className="text-xl sm:text-4xl lg:text-[42px] font-black leading-tight text-white">
                    {safeText(settings.heroTitle)}
                  </h2>

                  <p className="text-xs sm:text-base text-slate-200 leading-relaxed max-w-2xl">
                    {safeText(settings.heroSubtitle)}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => navigateToTabWithHistory('library')}
                      className="px-4 py-2.5 sm:px-6 sm:py-3.5 rounded-xl sm:rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs sm:text-sm shadow-lg shadow-blue-600/30 transition cursor-pointer"
                    >
                      استعراض جميع المذكرات
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToTabWithHistory('bundles')}
                      className="px-4 py-2.5 sm:px-6 sm:py-3.5 rounded-xl sm:rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs sm:text-sm transition cursor-pointer"
                    >
                      باقات التوفير والعروض
                    </button>
                  </div>

                  {settings.statsVisible !== false && safeStatsItems.length > 0 && (
                    <div
                      className={`grid gap-2.5 sm:gap-4 pt-3.5 sm:pt-6 border-t border-white/10 max-w-xl ${
                        safeStatsItems.length === 2
                          ? 'grid-cols-2'
                          : safeStatsItems.length >= 4
                          ? 'grid-cols-2 sm:grid-cols-4'
                          : 'grid-cols-3'
                      }`}
                    >
                      {safeStatsItems.map((st, idx) => {
                        const colorClass =
                          st.color === 'emerald'
                            ? 'text-emerald-400'
                            : st.color === 'sky'
                            ? 'text-sky-400'
                            : st.color === 'rose'
                            ? 'text-rose-400'
                            : 'text-amber-400';
                        return (
                          <div key={st.id || idx}>
                            <div className={`text-base sm:text-2xl font-black ${colorClass}`}>
                              {safeText(st.value)}
                            </div>
                            <div className="text-[11px] sm:text-sm text-slate-200 mt-0.5 font-medium">
                              {safeText(st.label)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {settings.trustVisible !== false && (
                  <div className="lg:col-span-5">
                    <div className="rounded-2xl sm:rounded-3xl bg-slate-950/70 backdrop-blur-md border border-white/15 p-3.5 sm:p-6 shadow-2xl space-y-2.5 sm:space-y-4">
                      <div className="flex items-center gap-2.5 pb-2.5 border-b border-white/10">
                        <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-amber-400/20 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
                          <UserCheck className="w-4 h-4 sm:w-5 sm:h-5" />
                        </div>
                        <div>
                          <h3 className="text-sm sm:text-lg font-black text-white">
                            {safeText(settings.trustHeading, 'لماذا يثق بنا المعلمون؟')}
                          </h3>
                          <p className="text-[11px] sm:text-xs text-slate-300">
                            {safeText(settings.trustSubheading, 'جودة تعليمية وتخصيص احترافي 100%')}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {safeTrustFeatures.map((feat, idx) => (
                          <div
                            key={feat.id || idx}
                            className="rounded-xl sm:rounded-2xl bg-white/10 border border-white/10 px-3 py-2 sm:px-4 sm:py-3 flex items-start gap-2.5"
                          >
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                            <div>
                              <div className="text-xs sm:text-sm font-bold text-white">
                                {safeText(feat.title)}
                              </div>
                              {feat.desc && (
                                <div className="text-[11px] sm:text-xs text-slate-200 mt-0.5 leading-relaxed">
                                  {safeText(feat.desc)}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {renderWhatsNewGroup('after_hero', 'wn_after_hero')}
            {renderUpcomingGroup('after_hero', 'up_after_hero')}
            {activeHomeProductsPlacement === 'after_hero' &&
              renderHomeProductsSection('hp_after_hero')}

            <section className="space-y-3.5 sm:space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-lg sm:text-2xl font-black text-slate-900">الأقسام الدراسية</h3>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSelectedStage('all');
                    setSelectedGrade('all');
                    navigateToTabWithHistory('library');
                  }}
                  className="text-xs sm:text-sm font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  عرض الكل ({visibleProducts.length})
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
                {normalizedCategories.map((cat) => {
                  const count = visibleProducts.filter((p) =>
                    matchesSelectedCategorySafe(p, cat.id)
                  ).length;
                  return (
                    <div
                      key={cat.id}
                      onClick={() => {
                        setSelectedCategory(cat.id);
                        setSelectedStage('all');
                        setSelectedGrade('all');
                        navigateToTabWithHistory('library');
                      }}
                      className="group bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 overflow-hidden shadow-sm hover:shadow-xl transition-all cursor-pointer flex flex-col"
                    >
                      <div className="aspect-[16/9] w-full bg-gradient-to-br from-blue-600 to-indigo-800 relative overflow-hidden">
                        {cat.coverImage ? (
                          <img
                            src={resolveDirectImageUrl(cat.coverImage)}
                            alt={cat.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-white">
                            <BookOpen className="w-8 h-8 sm:w-10 sm:h-10 text-amber-300 mb-1.5" />
                            <span className="text-base sm:text-lg font-black">{cat.name}</span>
                          </div>
                        )}
                      </div>

                      <div className="p-3.5 sm:p-5 flex items-center justify-between gap-2">
                        <div>
                          <h4 className="text-sm sm:text-lg font-black text-slate-900 group-hover:text-blue-600 transition">
                            {cat.name}
                          </h4>
                          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                            {count} مذكرة متاحة
                          </p>
                        </div>
                        <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-slate-100 group-hover:bg-blue-600 group-hover:text-white text-slate-700 flex items-center justify-center transition">
                          <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {renderWhatsNewGroup('after_categories', 'wn_after_categories')}
            {renderUpcomingGroup('after_categories', 'up_after_categories')}
            {activeHomeProductsPlacement === 'after_categories' &&
              renderHomeProductsSection('hp_after_categories')}

            {renderWhatsNewGroup('after_latest', 'wn_after_latest')}
            {renderUpcomingGroup('after_latest', 'up_after_latest')}
            {activeHomeProductsPlacement === 'after_latest' &&
              renderHomeProductsSection('hp_after_latest')}

            {safeTestimonials.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg sm:text-2xl font-black text-slate-900">
                      {safeText(settings.testimonialsTitle, 'آراء وتقييمات المعلمين في مذكراتنا')}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                      تجارب حقيقية لمعلمين اعتمدوا على مذكرات منصة العباقرة في فصولهم ومجموعاتهم
                    </p>
                  </div>
                  <div className="hidden sm:flex items-center gap-1 text-amber-400">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} className="w-4 h-4 fill-amber-400" />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                  {safeTestimonials.map((rev) => {
                    const imgSrc = resolveDirectImageUrl(rev.image);
                    return (
                      <div
                        key={rev.id}
                        className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1 text-amber-400">
                              {[1, 2, 3, 4, 5].map((n) => (
                                <Star key={n} className="w-3.5 h-3.5 fill-amber-400" />
                              ))}
                            </div>
                            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                              تقييم موثق
                            </span>
                          </div>

                          {imgSrc && (
                            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                              <img
                                src={imgSrc}
                                alt={safeText(rev.teacherName, 'تقييم معلم')}
                                className="w-full max-h-56 object-contain mx-auto"
                              />
                            </div>
                          )}

                          {rev.text && (
                            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                              "{safeText(rev.text)}"
                            </p>
                          )}
                        </div>

                        {(rev.teacherName || rev.role) && (
                          <div className="pt-2.5 border-t border-slate-100 flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 font-black text-xs flex items-center justify-center shrink-0">
                              {safeText(rev.teacherName, 'م').slice(0, 1)}
                            </div>
                            <div>
                              {rev.teacherName && (
                                <div className="text-xs sm:text-sm font-black text-slate-900">
                                  {safeText(rev.teacherName)}
                                </div>
                              )}
                              {rev.role && (
                                <div className="text-xs text-slate-600">{safeText(rev.role)}</div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {renderWhatsNewGroup('bottom_home', 'wn_bottom_home')}
            {renderUpcomingGroup('bottom_home', 'up_bottom_home')}
            {activeHomeProductsPlacement === 'bottom_home' &&
              renderHomeProductsSection('hp_bottom_home')}
          </div>
        )}
        {activeTab === 'library' && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-6">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm sm:text-lg font-black text-slate-900">اختر المرحلة الدراسية</h3>
                {(selectedStage !== 'all' || selectedGrade !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStage('all');
                      setSelectedGrade('all');
                    }}
                    className="text-xs sm:text-sm font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    عرض كل المراحل والصفوف
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStage('all');
                    setSelectedGrade('all');
                  }}
                  className={`p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border text-right transition cursor-pointer flex items-center justify-between ${
                    selectedStage === 'all'
                      ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-blue-400'
                  }`}
                >
                  <div>
                    <div className="font-black text-xs sm:text-sm">جميع المراحل</div>
                    <div
                      className={`text-xs mt-0.5 ${
                        selectedStage === 'all' ? 'text-slate-300' : 'text-slate-600'
                      }`}
                    >
                      {visibleProducts.length} مذكرة
                    </div>
                  </div>
                  <Layers className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 shrink-0" />
                </button>

                {normalizedStages.map((st) => {
                  const stageCount = visibleProducts.filter(
                    (p) =>
                      String(p.stageId || '').trim() === st.id &&
                      matchesSelectedCategorySafe(p, selectedCategory)
                  ).length;
                  const isSelected = selectedStage === st.id;
                  return (
                    <button
                      type="button"
                      key={st.id}
                      onClick={() => {
                        setSelectedStage(st.id);
                        setSelectedGrade('all');
                      }}
                      className={`p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border text-right transition cursor-pointer flex items-center justify-between ${
                        isSelected
                          ? 'bg-blue-600 text-white border-blue-600 shadow-md'
                          : 'bg-white text-slate-800 border-slate-200 hover:border-blue-400'
                      }`}
                    >
                      <div>
                        <div className="font-black text-xs sm:text-sm">{st.name}</div>
                        <div
                          className={`text-xs mt-0.5 ${
                            isSelected ? 'text-blue-100' : 'text-slate-600'
                          }`}
                        >
                          {stageCount} مذكرة متاحة
                        </div>
                      </div>
                      <BookOpen
                        className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 ${
                          isSelected ? 'text-amber-300' : 'text-blue-600'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-3.5 flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="text-xs font-black text-slate-800 ml-1">الصف الدراسي:</span>
                <button
                  type="button"
                  onClick={() => setSelectedGrade('all')}
                  className={`px-2.5 py-1 rounded-xl text-xs font-black transition cursor-pointer ${
                    selectedGrade === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  كل الصفوف
                </button>
                {normalizedGrades
                  .filter((g) => selectedStage === 'all' || g.stageId === selectedStage)
                  .map((gr) => {
                    const grCount = visibleProducts.filter(
                      (p) =>
                        String(p.gradeId || '').trim() === gr.id &&
                        matchesSelectedCategorySafe(p, selectedCategory)
                    ).length;
                    return (
                      <button
                        type="button"
                        key={gr.id}
                        onClick={() => setSelectedGrade(gr.id)}
                        className={`px-2.5 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
                          selectedGrade === gr.id
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-800 hover:bg-emerald-50 border border-slate-200'
                        }`}
                      >
                        {gr.name} ({grCount})
                      </button>
                    );
                  })}
              </div>
            </div>

            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 p-3 sm:p-6 shadow-sm space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                <div className="md:col-span-6 relative">
                  <Search className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث باسم المذكرة، الصف الدراسي، أو المحتوى..."
                    className="w-full pr-9 pl-9 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm focus:border-blue-500 outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                      title="مسح البحث"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="md:col-span-3">
                  <select
                    value={selectedStage}
                    onChange={(e) => {
                      setSelectedStage(e.target.value);
                      setSelectedGrade('all');
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-bold text-slate-700 outline-none"
                  >
                    <option value="all">جميع المراحل الدراسية</option>
                    {normalizedStages.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <select
                    value={selectedGrade}
                    onChange={(e) => setSelectedGrade(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-bold text-slate-700 outline-none"
                  >
                    <option value="all">جميع الصفوف الدراسية</option>
                    {(() => {
                      const activeStageObj = normalizedStages.find(
                        (s) => String(s.id) === String(selectedStage)
                      );
                      const activeStageName = safeText(activeStageObj?.name).trim().toLowerCase();

                      const matchingGrades = normalizedGrades.filter((gr) => {
                        if (selectedStage === 'all') return true;
                        const gStageId = String(gr?.stageId || '').trim();
                        const gStageName = safeText(gr?.stageName || gr?.stage).trim().toLowerCase();

                        if (gStageId && gStageId === String(selectedStage).trim()) return true;
                        if (
                          activeStageName &&
                          gStageName &&
                          (gStageName === activeStageName ||
                            gStageName.includes(activeStageName) ||
                            activeStageName.includes(gStageName))
                        ) {
                          return true;
                        }

                        const linkedByProduct = visibleProducts.some(
                          (p) =>
                            String(p?.stageId || '').trim() === String(selectedStage).trim() &&
                            String(p?.gradeId || '').trim() === String(gr?.id || '').trim()
                        );
                        if (linkedByProduct) return true;

                        if (!gStageId && !gStageName) {
                          const gName = safeText(gr?.name);
                          if (activeStageName.includes('إعداد') && gName.includes('الإعدادي')) return true;
                          if (activeStageName.includes('ثانو') && gName.includes('الثانوي')) return true;
                          if (activeStageName.includes('ابتد') && gName.includes('الابتدائي')) return true;
                        }

                        return false;
                      });

                      const gradesToRender =
                        selectedStage !== 'all' && matchingGrades.length === 0
                          ? normalizedGrades
                          : matchingGrades;

                      return gradesToRender.map((gr) => (
                        <option key={gr.id} value={gr.id}>
                          {safeText(gr.name)}
                        </option>
                      ));
                    })()}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer inline-flex items-center gap-1.5 ${
                    selectedCategory === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>جميع الأقسام ({visibleProducts.length})</span>
                </button>
                {normalizedCategories.map((cat) => {
                  const catCount = visibleProducts.filter((p) =>
                    matchesSelectedCategorySafe(p, cat.id)
                  ).length;
                  return (
                    <button
                      type="button"
                      key={cat.id}
                      onClick={() => {
                        setSelectedCategory(cat.id);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${
                        selectedCategory === cat.id
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>
                        {cat.name} ({catCount})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {libraryDisplayProducts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
                <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="text-base sm:text-lg font-black text-slate-800">
                  لا توجد مذكرات مطابقة لبحثك حالياً
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSelectedStage('all');
                    setSelectedGrade('all');
                    setSearchQuery('');
                  }}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs sm:text-sm font-black cursor-pointer"
                >
                  إعادة ضبط الفلاتر
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                {libraryDisplayProducts.map((product) => {
                  const gradeObj = normalizedGrades.find((g) => g.id === product.gradeId);
                  const catObj = normalizedCategories.find((c) => c.id === product.categoryId);
                  const coverSrc = resolveDirectImageUrl(product.coverImage || product.coverUrl);

                  return (
                    <div
                      key={product.id}
                      className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 overflow-hidden shadow-sm hover:shadow-xl transition-all flex flex-col"
                    >
                      <div
                        onClick={() => openProductPreview(product)}
                        className="relative aspect-[4/3] w-full bg-gradient-to-br from-[#0f1f44] to-[#1e3a8a] cursor-pointer overflow-hidden group"
                      >
                        {coverSrc ? (
                          <img
                            src={coverSrc}
                            alt={product.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center text-white">
                            <FileText className="w-10 h-10 text-amber-400 mb-2" />
                            <span className="font-black text-base">{product.title}</span>
                          </div>
                        )}

                        {renderDiscountBadge(product)}

                        {product.badgeText && (
                          <span className="absolute bottom-2.5 right-2.5 max-w-[85%] truncate bg-amber-400 text-slate-950 text-xs font-black px-2.5 py-0.5 rounded-full shadow-md">
                            {product.badgeText}
                          </span>
                        )}
                      </div>

                      <div className="p-3.5 sm:p-5 flex-1 flex flex-col justify-between space-y-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1.5 text-xs text-slate-600 font-semibold">
                            <span>{gradeObj?.name || 'جميع الصفوف'}</span>
                            <span>•</span>
                            <span>{catObj?.name || 'مذكرة'}</span>
                          </div>

                          <h4
                            onClick={() => openProductPreview(product)}
                            className="text-base sm:text-lg font-black text-slate-900 hover:text-blue-600 cursor-pointer line-clamp-1"
                          >
                            {product.title}
                          </h4>

                          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-2">
                            {product.description}
                          </p>

                          {renderProductTipBox(product.tipText, true)}
                        </div>

                        <div className="space-y-2.5 pt-2 border-t border-slate-100">
                          <div className="flex items-center justify-between text-xs text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded-xl">
                            <span>📄 {product.pagesCount} صفحة PDF</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openProductPreview(product);
                              }}
                              className="text-blue-600 font-bold hover:underline flex items-center gap-1 cursor-pointer touch-manipulation py-0.5 px-1.5"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>التفاصيل والعينة</span>
                            </button>
                          </div>

                          <div className="flex items-center justify-between">
                            <div>
                              <span className="text-lg sm:text-xl font-black text-blue-600">
                                {product.price} ج.م
                              </span>
                              {product.oldPrice > product.price && (
                                <span className="text-xs text-slate-400 line-through mr-1.5">
                                  {product.oldPrice} ج.م
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => addToCart(product, 'product')}
                              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-black shadow-sm transition cursor-pointer touch-manipulation"
                            >
                              أضف للسلة للتخصيص
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'bundles' && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-5 sm:space-y-8">
            <div className="bg-gradient-to-l from-blue-900 to-slate-900 rounded-2xl sm:rounded-3xl p-4 sm:p-8 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-2xl font-black">
                  باقات التوفير والعروض الحصرية للمعلمين
                </h2>
                <p className="text-xs sm:text-sm text-slate-200 mt-1">
                  احصل على مجموعات كاملة من المذكرات بخصومات كبيرة + عروض تعدد المذكرات التلقائية عند اختيار أكثر من مذكرة.
                </p>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black text-xs shrink-0">
                تخصيص كامل باسمك وشعارك
              </span>
            </div>

            {settings.bulkDiscountEnabled !== false &&
              safeBulkTiers.some((t) => t && t.enabled !== false) && (
                <div className="bg-white rounded-2xl sm:rounded-3xl border border-emerald-200 p-4 sm:p-6 shadow-sm space-y-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-600" />
                    <h3 className="text-sm sm:text-lg font-black text-slate-900">
                      عروض تعدد المذكرات التلقائية داخل السلة
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs sm:text-sm">
                    {safeBulkTiers
                      .filter((t) => t && t.enabled !== false)
                      .map((tier) => (
                        <div
                          key={tier.id}
                          className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-black text-emerald-950">{safeText(tier.title)}</span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-black">
                              {tier.discountType === 'fixed'
                                ? `خصم ${tier.discountValue} ج.م`
                                : `خصم ${tier.discountValue}%`}
                            </span>
                          </div>
                          {tier.description && (
                            <p className="text-xs text-slate-700 leading-relaxed">
                              {safeText(tier.description)}
                            </p>
                          )}
                          <div className="text-xs text-emerald-800 font-bold pt-0.5">
                            {safeText(
                              tier.conditionsText,
                              `يسري تلقائياً عند طلب ${tier.minItems} مذكرات فأكثر`
                            )}
                            {Number(tier.maxDiscount || 0) > 0 &&
                              ` • حد أقصى للخصم ${tier.maxDiscount} ج.م`}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {bundles.map((bundle) => (
                <div
                  key={bundle.id}
                  className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 overflow-hidden shadow-md flex flex-col justify-between"
                >
                  <div>
                    <div className="bg-gradient-to-l from-[#0f1f44] to-[#1d4ed8] p-4 sm:p-6 text-white relative">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        {bundle.badge && (
                          <span className="inline-block bg-amber-400 text-slate-950 text-xs font-black px-2.5 py-0.5 rounded-full">
                            {bundle.badge}
                          </span>
                        )}
                        <span className="text-xs font-bold bg-white/15 px-2.5 py-0.5 rounded-full">
                          تشمل {(bundle.productIds || []).length} مذكرات
                        </span>
                      </div>
                      <h3 className="text-lg sm:text-xl font-black">{bundle.title}</h3>
                      <p className="text-xs sm:text-sm text-blue-100 mt-1.5 leading-relaxed">
                        {bundle.subtitle}
                      </p>
                    </div>

                    <div className="p-4 sm:p-6 space-y-2.5">
                      <div className="text-xs sm:text-sm font-black text-slate-700">
                        محتويات الباقة (اضغط على أي مذكرة لمعاينتها):
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {(bundle.productIds || []).map((pid) => {
                          const prod = products.find((p) => p.id === pid);
                          const pCover = resolveDirectImageUrl(prod?.coverImage || prod?.coverUrl);
                          return prod ? (
                            <div
                              key={pid}
                              onClick={() => openProductPreview(prod)}
                              className="group rounded-xl border border-slate-200 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/40 overflow-hidden cursor-pointer transition flex flex-col"
                            >
                              <div className="aspect-[4/3] w-full bg-slate-200 overflow-hidden relative">
                                {pCover ? (
                                  <img
                                    src={pCover}
                                    alt={prod.title}
                                    className="w-full h-full object-cover group-hover:scale-105 transition"
                                  />
                                ) : (
                                  <div className="w-full h-full bg-gradient-to-br from-blue-800 to-slate-900 text-white p-2 flex items-center justify-center text-center">
                                    <FileText className="w-5 h-5 text-amber-400" />
                                  </div>
                                )}
                                <span className="absolute bottom-1 right-1 bg-slate-950/75 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                                  {prod.pagesCount || 0} ص
                                </span>
                              </div>
                              <div className="p-2 flex-1 flex flex-col justify-between">
                                <div className="text-xs font-black text-slate-800 line-clamp-2 leading-snug">
                                  {prod.title}
                                </div>
                                <div className="text-xs font-bold text-blue-600 mt-1">
                                  {prod.price} ج.م
                                </div>
                              </div>
                            </div>
                          ) : null;
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="p-4 sm:p-6 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xl sm:text-2xl font-black text-blue-600">
                        {bundle.price} ج.م
                      </div>
                      {bundle.originalPrice > bundle.price && (
                        <div className="text-xs text-slate-500 line-through">
                          بدلاً من {bundle.originalPrice} ج.م
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {bundle.driveSampleUrl && (
                        <a
                          href={bundle.driveSampleUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3.5 py-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 font-black text-xs inline-flex items-center gap-1 transition"
                        >
                          <span>عينة Drive</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => addToCart(bundle, 'bundle')}
                        className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm shadow transition cursor-pointer touch-manipulation"
                      >
                        اطلب الباقة الآن
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'track' && (
          <div className="max-w-3xl mx-auto px-3 sm:px-6 py-5 sm:py-10 space-y-4">
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-8 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base sm:text-xl font-black text-slate-900">
                      تتبع وسجل الطلبات
                    </h2>
                    <p className="text-xs text-slate-600">
                      أدخل رقم الطلب أو رقم الهاتف للاطلاع على حالة التجهيز والتسليم
                    </p>
                  </div>
                </div>
                {isAdminAuthenticated && newOrdersCount > 0 && (
                  <span className="px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-black">
                    {newOrdersCount} طلب جديد
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={trackOrderId}
                  onChange={(e) => setTrackOrderId(e.target.value)}
                  placeholder="رقم الطلب (مثال: ORD-123456)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm outline-none focus:border-blue-600"
                />
                <input
                  type="text"
                  value={trackPhone}
                  onChange={(e) => setTrackPhone(e.target.value)}
                  placeholder="رقم الهاتف المسجل بالطلب"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm outline-none focus:border-blue-600"
                />
              </div>

              {(trackPhone.trim().length >= 3 || trackOrderId.trim().length >= 2) && (
                <div className="space-y-3 pt-1">
                  {(() => {
                    const matched = cleanOrders.filter((o) => {
                      const matchPhone =
                        !trackPhone.trim() || String(o.phone1 || '').includes(trackPhone.trim());
                      const matchId =
                        !trackOrderId.trim() ||
                        String(o.id || '').toLowerCase().includes(trackOrderId.trim().toLowerCase());
                      return matchPhone && matchId;
                    });
                    if (matched.length === 0) {
                      return (
                        <div className="p-3.5 rounded-xl bg-slate-50 text-center text-xs text-slate-600 font-semibold">
                          لم يتم العثور على طلبات مطابقة لبحثك حالياً.
                        </div>
                      );
                    }
                    return matched.map(renderOrderCard);
                  })()}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'admin' && isAdminAuthenticated && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-6">
            <div className="bg-slate-900 text-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 flex flex-wrap items-center justify-between gap-3 shadow-lg">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-lg font-black">لوحة إدارة منصة العباقرة</h2>
                  <p className="text-[11px] sm:text-xs text-slate-300">
                    {isAuthorizedAdminEmail(user?.email)
                      ? `متصل بحساب المدير الرسمي (${user?.email}) ✓ — التعديلات تُنشر للعملاء فوراً`
                      : 'تنبيه: اضغط على "ربط حساب جوجل للإدارة" ليسمح Firebase بحفظ تعديلاتك للعملاء'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {!isAuthorizedAdminEmail(user?.email) && (
                  <button
                    type="button"
                    onClick={handleGoogleAdminSignIn}
                    className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1 shadow cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>ربط حساب جوجل للإدارة</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveAllAdminChanges}
                  className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black flex items-center gap-1 shadow cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>حفظ ونشر التعديلات</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>نسخة احتياطية</span>
                </button>
                <button
                  type="button"
                  onClick={handleAdminLogout}
                  className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1 shadow cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>تسجيل خروج</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 bg-white p-2 rounded-2xl border border-slate-200">
              {[
                { id: 'products', label: `المذكرات والعينات (${products.length})`, icon: BookOpen },
                { id: 'bundles', label: `الباقات (${bundles.length})`, icon: Package },
                { id: 'taxonomy', label: 'المراحل والصفوف والأقسام', icon: Layers },
                { id: 'coupons', label: 'الكوبونات وعروض التعدد', icon: Tag },
                {
                  id: 'orders',
                  label: `الطلبات (${cleanOrders.length})`,
                  icon: ShoppingCart,
                  badge: newOrdersCount
                },
                { id: 'sections', label: 'الرئيسية والإحصائيات وما الجديد والآراء', icon: Sparkles },
                { id: 'settings', label: 'الهوية والسلة والتنبيهات والتواصل', icon: Sliders },
                { id: 'backup', label: 'النسخ الاحتياطي JSON', icon: Database }
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    type="button"
                    key={tab.id}
                    onClick={() => setAdminSubTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                      adminSubTab === tab.id
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                    {tab.badge > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-black">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {adminSubTab === 'products' && (
              <div className="space-y-4 sm:space-y-6">
                <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-3.5 sm:p-6 shadow-2xs space-y-4 text-xs sm:text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div>
                      <h3 className="text-sm sm:text-base font-black text-slate-900">
                        تخصيص التنبيهات (العام والخاص بكل مذكرة)
                      </h3>
                      <p className="text-xs text-slate-600">
                        خصص الألوان ومكان الظهور وشاهد المعاينة الفورية قبل النشر
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveAllAdminChanges}
                      className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black cursor-pointer shadow-sm"
                    >
                      حفظ ونشر تعديلات التنبيهات
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                    <div className="p-3.5 sm:p-5 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-3 flex flex-col justify-between">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="font-black text-xs sm:text-sm text-slate-900">
                            1. التنبيه العام (في نافذة المعاينة)
                          </h4>
                          <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-slate-200 font-bold text-blue-600 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={settings.generalNoticeEnabled !== false}
                              onChange={(e) =>
                                setSettings({ ...settings, generalNoticeEnabled: e.target.checked })
                              }
                            />
                            <span>مفعّل</span>
                          </label>
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 mb-1">عنوان التنبيه</label>
                          <input
                            type="text"
                            value={settings.generalNoticeTitle ?? 'تنبيه هام للمعلمين قبل تأكيد الطلب:'}
                            onChange={(e) =>
                              setSettings({ ...settings, generalNoticeTitle: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 mb-1">نص التنبيه</label>
                          <textarea
                            rows={3}
                            value={settings.generalNoticeText ?? DEFAULT_SETTINGS.generalNoticeText}
                            onChange={(e) =>
                              setSettings({ ...settings, generalNoticeText: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white leading-relaxed"
                          />
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">مكان الظهور</label>
                            <select
                              value={settings.generalNoticePosition || 'bottom'}
                              onChange={(e) =>
                                setSettings({ ...settings, generalNoticePosition: e.target.value })
                              }
                              className="w-full px-2 py-1.5 rounded-xl border border-slate-200 bg-white font-bold"
                            >
                              <option value="top">أعلى التفاصيل</option>
                              <option value="bottom">أسفل التفاصيل</option>
                            </select>
                          </div>
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">لون الخلفية</label>
                            <input
                              type="color"
                              value={settings.generalNoticeBg || '#f8fafc'}
                              onChange={(e) =>
                                setSettings({ ...settings, generalNoticeBg: e.target.value })
                              }
                              className="w-full h-8 rounded-xl border border-slate-200 cursor-pointer"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">لون النص</label>
                            <input
                              type="color"
                              value={settings.generalNoticeTextColor || '#334155'}
                              onChange={(e) =>
                                setSettings({ ...settings, generalNoticeTextColor: e.target.value })
                              }
                              className="w-full h-8 rounded-xl border border-slate-200 cursor-pointer"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-slate-200/80 space-y-1.5">
                        <span className="text-xs font-bold text-slate-600">معاينة مباشرة للشكل:</span>
                        {settings.generalNoticeEnabled !== false ? (
                          renderGeneralNoticeBox()
                        ) : (
                          <div className="p-2.5 rounded-xl bg-slate-200/60 text-slate-600 text-center font-bold">
                            التنبيه العام مخفي حالياً
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="p-3.5 sm:p-5 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-3 flex flex-col justify-between">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="font-black text-xs sm:text-sm text-slate-900">
                            2. التنبيه الخاص بكل مذكرة
                          </h4>
                          <div className="flex items-center gap-1.5">
                            <label className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white border border-slate-200 font-bold text-emerald-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={settings.tipNoticeEnabled !== false}
                                onChange={(e) =>
                                  setSettings({ ...settings, tipNoticeEnabled: e.target.checked })
                                }
                              />
                              <span>بالمعاينة</span>
                            </label>
                            <label className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white border border-slate-200 font-bold text-blue-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={settings.tipShowOnCard !== false}
                                onChange={(e) =>
                                  setSettings({ ...settings, tipShowOnCard: e.target.checked })
                                }
                              />
                              <span>بالبطاقة</span>
                            </label>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">
                          يتم كتابة نص هذا التنبيه داخل بيانات كل مذكرة من النموذج بالأسفل:
                        </p>

                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">مكان الظهور</label>
                            <select
                              value={settings.tipNoticePosition || 'below-desc'}
                              onChange={(e) =>
                                setSettings({ ...settings, tipNoticePosition: e.target.value })
                              }
                              className="w-full px-2 py-1.5 rounded-xl border border-slate-200 bg-white font-bold"
                            >
                              <option value="above-desc">أعلى الوصف</option>
                              <option value="below-desc">أسفل الوصف</option>
                              <option value="before-actions">قبل أزرار الطلب</option>
                            </select>
                          </div>
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">لون الخلفية</label>
                            <input
                              type="color"
                              value={settings.tipNoticeBg || '#fffbeb'}
                              onChange={(e) =>
                                setSettings({ ...settings, tipNoticeBg: e.target.value })
                              }
                              className="w-full h-8 rounded-xl border border-slate-200 cursor-pointer"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">لون النص</label>
                            <input
                              type="color"
                              value={settings.tipNoticeTextColor || '#78350f'}
                              onChange={(e) =>
                                setSettings({ ...settings, tipNoticeTextColor: e.target.value })
                              }
                              className="w-full h-8 rounded-xl border border-slate-200 cursor-pointer"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-slate-200/80 space-y-2">
                        <span className="text-xs font-bold text-slate-600">
                          معاينة مباشرة للتنبيه الخاص:
                        </span>
                        {renderProductTipBox(
                          'ملاحظة: للمراجعة المُثلى اطلبها مع بوكليت الاختبارات',
                          false
                        )}
                        <button
                          type="button"
                          onClick={handleSaveAllAdminChanges}
                          className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shadow-sm cursor-pointer"
                        >
                          حفظ ونشر تعديلات التنبيهات
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
                  <form
                    onSubmit={handleSaveProduct}
                    className="lg:col-span-5 bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-3 h-fit text-xs sm:text-sm"
                  >
                    <h3 className="text-sm sm:text-base font-black text-slate-900">
                      {editingProductId ? 'تعديل بيانات المذكرة' : 'إضافة مذكرة جديدة'}
                    </h3>

                    <div className="space-y-2.5">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">عنوان المذكرة *</label>
                        <input
                          type="text"
                          required
                          value={productForm.title}
                          onChange={(e) => setProductForm({ ...productForm, title: e.target.value })}
                          placeholder="مثال: بنك مراجعة الصف الثالث الإعدادي"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">المرحلة</label>
                          <select
                            value={productForm.stageId}
                            onChange={(e) =>
                              setProductForm({ ...productForm, stageId: e.target.value })
                            }
                            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 outline-none"
                          >
                            {normalizedStages.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 mb-1">الصف الدراسي</label>
                          <select
                            value={productForm.gradeId}
                            onChange={(e) =>
                              setProductForm({ ...productForm, gradeId: e.target.value })
                            }
                            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 outline-none"
                          >
                            {normalizedGrades.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">القسم</label>
                          <select
                            value={productForm.categoryId}
                            onChange={(e) =>
                              setProductForm({ ...productForm, categoryId: e.target.value })
                            }
                            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 outline-none"
                          >
                            {normalizedCategories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 mb-1">عدد الصفحات</label>
                          <input
                            type="number"
                            value={productForm.pagesCount}
                            onChange={(e) =>
                              setProductForm({ ...productForm, pagesCount: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">السعر بعد الخصم (ج.م)</label>
                          <input
                            type="number"
                            value={productForm.price}
                            onChange={(e) =>
                              setProductForm({ ...productForm, price: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 outline-none"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">السعر قبل الخصم (ج.م)</label>
                          <input
                            type="number"
                            value={productForm.oldPrice}
                            onChange={(e) =>
                              setProductForm({ ...productForm, oldPrice: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">الشريط الذهبي فوق المذكرة</label>
                        <input
                          type="text"
                          value={productForm.badgeText || ''}
                          onChange={(e) =>
                            setProductForm({ ...productForm, badgeText: e.target.value })
                          }
                          placeholder="مثال: الخيار الأفضل للمراجعة"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">التنبيه الخاص بالمذكرة</label>
                        <input
                          type="text"
                          value={productForm.tipText || ''}
                          onChange={(e) =>
                            setProductForm({ ...productForm, tipText: e.target.value })
                          }
                          placeholder="مثال: ملاحظة: للمراجعة المُثلى اطلبها مع البوكليت"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">رابط عينة Google Drive</label>
                        <input
                          type="url"
                          value={productForm.driveSampleUrl}
                          onChange={(e) =>
                            setProductForm({ ...productForm, driveSampleUrl: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 outline-none text-left"
                          dir="ltr"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">وصف المذكرة</label>
                        <textarea
                          rows={2}
                          value={productForm.description}
                          onChange={(e) =>
                            setProductForm({ ...productForm, description: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 outline-none"
                        />
                      </div>

                      <div className="p-2.5 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2">
                        <label className="block font-black text-blue-900">
                          صورة غلاف المذكرة (مسار مثل /images/cover-bn-sc1.jpg أو رابط URL أو رفع)
                        </label>
                        <input
                          type="text"
                          value={productForm.coverImageUrlInput || ''}
                          onChange={(e) =>
                            setProductForm({ ...productForm, coverImageUrlInput: e.target.value })
                          }
                          placeholder="/images/cover-bn-sc1.jpg أو https://..."
                          className="w-full px-2.5 py-1.5 rounded-xl border border-blue-200 bg-white text-xs text-left"
                          dir="ltr"
                        />
                        <input
                          type="file"
                          accept="image/*"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const compressed = await compressImageFile(f, 700, 0.72);
                            setProductForm((prev) => ({
                              ...prev,
                              coverImage: compressed,
                              coverUrl: compressed
                            }));
                          }}
                          className="block w-full text-xs"
                        />
                        {(productForm.coverImageUrlInput ||
                          productForm.coverImage ||
                          productForm.coverUrl) && (
                          <img
                            src={
                              resolveDirectImageUrl(productForm.coverImageUrlInput) ||
                              resolveDirectImageUrl(productForm.coverImage || productForm.coverUrl)
                            }
                            alt="معاينة الغلاف"
                            className="h-20 rounded-xl object-cover border"
                          />
                        )}
                      </div>

                      <div className="p-2.5 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-2">
                        <label className="block font-black text-rose-950">
                          ملف عينة PDF على GitHub (مسار مثل /samples/bn-sc1.pdf أو رابط GitHub)
                        </label>
                        <input
                          type="text"
                          value={productForm.samplePdfUrl || ''}
                          onChange={(e) =>
                            setProductForm({ ...productForm, samplePdfUrl: e.target.value })
                          }
                          placeholder="/samples/bn-sc1.pdf"
                          className="w-full px-2.5 py-1.5 rounded-xl border border-rose-200 bg-white text-xs font-bold text-left"
                          dir="ltr"
                        />
                      </div>

                      <div className="p-2.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                        <label className="block font-black text-emerald-900">
                          صور صفحات العينة الداخلية (مسارات مثل /images/... أو روابط أو رفع صور)
                        </label>
                        <textarea
                          rows={2}
                          value={productForm.sampleImageUrlsText || ''}
                          onChange={(e) =>
                            setProductForm({ ...productForm, sampleImageUrlsText: e.target.value })
                          }
                          placeholder="الصق مسارات أو روابط صور العينات (كل مسار في سطر منفصل)"
                          className="w-full px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-white text-xs text-left"
                          dir="ltr"
                        />
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={async (e) => {
                            const files = Array.from(e.target.files || []);
                            if (files.length === 0) return;
                            const compressedList = await Promise.all(
                              files.map((f) => compressImageFile(f, 800, 0.68))
                            );
                            setProductForm((prev) => ({
                              ...prev,
                              sampleImages: [...(prev.sampleImages || []), ...compressedList]
                            }));
                            showToast(`تم تجهيز ${compressedList.length} صورة عينة`);
                          }}
                          className="block w-full text-xs"
                        />
                        {Array.isArray(productForm.sampleImages) && productForm.sampleImages.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {productForm.sampleImages.map((img, i) => (
                              <div key={i} className="relative">
                                <img
                                  src={resolveDirectImageUrl(img)}
                                  alt=""
                                  className="w-12 h-14 object-cover rounded-lg border"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setProductForm((prev) => ({
                                      ...prev,
                                      sampleImages: prev.sampleImages.filter((_, idx) => idx !== i)
                                    }))
                                  }
                                  className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center text-xs"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex gap-2 pt-1">
                        <button
                          type="submit"
                          className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm cursor-pointer"
                        >
                          {editingProductId ? 'حفظ التعديلات' : 'إضافة المذكرة'}
                        </button>
                        {editingProductId && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProductId(null);
                              setProductForm({
                                title: '',
                                subject: 'اللغة العربية',
                                stageId: 'stg_prep',
                                gradeId: 'grd_1795789580003',
                                categoryId: 'cat_term1',
                                pagesCount: 80,
                                price: 149,
                                oldPrice: 200,
                                badgeText: '',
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
                            }}
                            className="px-3.5 py-2.5 rounded-xl bg-slate-200 text-slate-800 font-bold"
                          >
                            إلغاء
                          </button>
                        )}
                      </div>
                    </div>
                  </form>

                  <div className="lg:col-span-7 space-y-2.5">
                    {products.map((prod) => {
                      const rowCover =
                        resolveDirectImageUrl(prod.coverImage || prod.coverUrl) || resolvedLogo;
                      return (
                        <div
                          key={prod.id}
                          className={`bg-white rounded-2xl border p-3 sm:p-4 flex items-center justify-between gap-3 shadow-2xs transition ${
                            prod.hidden
                              ? 'border-amber-300 bg-amber-50/30 opacity-80'
                              : 'border-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={rowCover}
                              alt={prod.title}
                              className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <h4 className="font-black text-xs sm:text-sm text-slate-900 truncate">
                                  {prod.title}
                                </h4>
                                {prod.hidden && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 text-xs font-black shrink-0">
                                    مخفية
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-600 mt-0.5">
                                {prod.price} ج.م • {prod.pagesCount} صفحة •{' '}
                                <span className="text-emerald-700 font-bold">
                                  {(prod.sampleImages || []).length} عينة
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleProductVisibility(prod)}
                              title={prod.hidden ? 'إظهار المذكرة' : 'إخفاء المذكرة'}
                              className={`p-2 rounded-xl transition cursor-pointer ${
                                prod.hidden
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {prod.hidden ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const curCov = prod.coverImage || prod.coverUrl || '';
                                setEditingProductId(prod.id);
                                setProductForm({
                                  ...prod,
                                  badgeText: prod.badgeText || '',
                                  tipText: prod.tipText || '',
                                  samplePdfUrl: prod.samplePdfUrl || '',
                                  coverImage: curCov,
                                  coverUrl: curCov,
                                  coverImageUrlInput: isDirectOrLocalAssetUrl(curCov) ? curCov : '',
                                  sampleImages: prod.sampleImages || [],
                                  sampleImageUrlsText: ''
                                });
                              }}
                              className="p-2 rounded-xl bg-blue-50 text-blue-700 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(prod.id)}
                              className="p-2 rounded-xl bg-rose-50 text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {adminSubTab === 'bundles' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 text-xs sm:text-sm">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newBundleForm.title.trim()) {
                      showToast('يرجى إدخال اسم الباقة', 'error');
                      return;
                    }
                    const bundleObj = {
                      ...newBundleForm,
                      id: editingBundleId || `bnd_${Date.now()}`,
                      price: Number(newBundleForm.price || 0),
                      originalPrice: Number(newBundleForm.originalPrice || 0),
                      productIds: Array.isArray(newBundleForm.productIds) ? newBundleForm.productIds : []
                    };
                    const nextBundles = editingBundleId
                      ? bundles.map((b) => (b.id === editingBundleId ? bundleObj : b))
                      : [bundleObj, ...bundles];
                    setBundles(nextBundles);
                    await idbSet('bundles_v5', nextBundles);
                    if (db) {
                      try {
                        await setDoc(
                          doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'bundles', bundleObj.id),
                          bundleObj,
                          { merge: true }
                        );
                      } catch {}
                    }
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
                    showToast(editingBundleId ? 'تم تحديث الباقة بنجاح' : 'تمت إضافة الباقة بنجاح');
                  }}
                  className="lg:col-span-5 bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-3 h-fit"
                >
                  <h3 className="text-sm sm:text-base font-black text-slate-900">
                    {editingBundleId ? 'تعديل باقة' : 'إضافة باقة جديدة'}
                  </h3>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">عنوان الباقة *</label>
                    <input
                      type="text"
                      required
                      value={newBundleForm.title}
                      onChange={(e) => setNewBundleForm({ ...newBundleForm, title: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">وصف الباقة</label>
                    <textarea
                      rows={2}
                      value={newBundleForm.subtitle}
                      onChange={(e) =>
                        setNewBundleForm({ ...newBundleForm, subtitle: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">سعر الباقة</label>
                      <input
                        type="number"
                        value={newBundleForm.price}
                        onChange={(e) => setNewBundleForm({ ...newBundleForm, price: e.target.value })}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">قبل الخصم</label>
                      <input
                        type="number"
                        value={newBundleForm.originalPrice}
                        onChange={(e) =>
                          setNewBundleForm({ ...newBundleForm, originalPrice: e.target.value })
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">شارة التوفير</label>
                      <input
                        type="text"
                        value={newBundleForm.badge}
                        onChange={(e) => setNewBundleForm({ ...newBundleForm, badge: e.target.value })}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      اختر المذكرات الداخلة في الباقة:
                    </label>
                    <div className="max-h-44 overflow-y-auto space-y-1 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      {products.map((prod) => {
                        const checked = (newBundleForm.productIds || []).includes(prod.id);
                        return (
                          <label
                            key={prod.id}
                            className="flex items-center gap-2 p-1 rounded-lg hover:bg-white cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const cur = newBundleForm.productIds || [];
                                const nextIds = e.target.checked
                                  ? [...cur, prod.id]
                                  : cur.filter((id) => id !== prod.id);
                                setNewBundleForm({ ...newBundleForm, productIds: nextIds });
                              }}
                            />
                            <span className="text-xs font-bold text-slate-800">{prod.title}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black cursor-pointer"
                    >
                      {editingBundleId ? 'حفظ تعديلات الباقة' : 'إضافة الباقة'}
                    </button>
                    {editingBundleId && (
                      <button
                        type="button"
                        onClick={() => {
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
                        }}
                        className="px-3.5 py-2.5 rounded-xl bg-slate-200 text-slate-800 font-bold"
                      >
                        إلغاء
                      </button>
                    )}
                  </div>
                </form>

                <div className="lg:col-span-7 space-y-2.5">
                  {bundles.map((bnd) => (
                    <div
                      key={bnd.id}
                      className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 flex items-center justify-between gap-3 shadow-2xs"
                    >
                      <div>
                        <h4 className="font-black text-xs sm:text-base text-slate-900">
                          {bnd.title}
                        </h4>
                        <p className="text-xs text-slate-600 mt-0.5">
                          السعر: <span className="font-black text-blue-600">{bnd.price} ج.م</span> •{' '}
                          {(bnd.productIds || []).length} مذكرات
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBundleId(bnd.id);
                            setNewBundleForm({
                              title: bnd.title || '',
                              subtitle: bnd.subtitle || '',
                              price: bnd.price || 499,
                              originalPrice: bnd.originalPrice || 650,
                              badge: bnd.badge || '',
                              driveSampleUrl: bnd.driveSampleUrl || '',
                              productIds: bnd.productIds || [],
                              coverImage: bnd.coverImage || ''
                            });
                          }}
                          className="p-2 rounded-xl bg-blue-50 text-blue-700 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const next = bundles.filter((b) => b.id !== bnd.id);
                            setBundles(next);
                            await idbSet('bundles_v5', next);
                            if (db) {
                              try {
                                await deleteDoc(
                                  doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'bundles', bnd.id)
                                );
                              } catch {}
                            }
                            showToast('تم حذف الباقة');
                          }}
                          className="p-2 rounded-xl bg-rose-50 text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {adminSubTab === 'taxonomy' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 text-xs sm:text-sm">
                <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-black text-sm sm:text-base text-slate-900">الأقسام الدراسية</h3>
                    <button
                      type="button"
                      onClick={handleSaveAllAdminChanges}
                      className="px-3 py-1 rounded-xl bg-blue-600 text-white text-xs font-black cursor-pointer"
                    >
                      حفظ
                    </button>
                  </div>

                  <div className="space-y-2">
                    <input
                      type="text"
                      placeholder="اسم القسم الجديد..."
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                    />
                    <input
                      type="text"
                      placeholder="وصف مختصر للقسم (اختياري)"
                      value={newCategorySubtitle}
                      onChange={(e) => setNewCategorySubtitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newCategoryName.trim()) return;
                        const next = [
                          ...normalizedCategories,
                          {
                            id: `cat_${Date.now()}`,
                            name: newCategoryName.trim(),
                            subtitle: newCategorySubtitle.trim(),
                            coverImage: ''
                          }
                        ];
                        setSettings({ ...settings, categories: next });
                        setNewCategoryName('');
                        setNewCategorySubtitle('');
                        showToast('تمت إضافة القسم — اضغط حفظ للنشر');
                      }}
                      className="w-full py-2 rounded-xl bg-slate-900 text-white font-black cursor-pointer"
                    >
                      + إضافة قسم
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {normalizedCategories.map((cat, idx) => (
                      <div
                        key={cat.id}
                        className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={cat.name}
                            onChange={(e) => {
                              const next = normalizedCategories.map((c) =>
                                c.id === cat.id ? { ...c, name: e.target.value } : c
                              );
                              setSettings({ ...settings, categories: next });
                            }}
                            className="flex-1 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 font-bold text-xs"
                          />
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => {
                                const copy = [...normalizedCategories];
                                [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                                setSettings({ ...settings, categories: copy });
                              }}
                              className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === normalizedCategories.length - 1}
                              onClick={() => {
                                const copy = [...normalizedCategories];
                                [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                                setSettings({ ...settings, categories: copy });
                              }}
                              className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const next = normalizedCategories.filter((c) => c.id !== cat.id);
                                setSettings({ ...settings, categories: next });
                              }}
                              className="p-1.5 rounded-lg bg-rose-50 text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="w-full space-y-1.5 pt-1.5 border-t border-slate-200/80">
                          <div className="text-[11px] font-bold text-blue-900">غلاف القسم:</div>
                          <input
                            type="text"
                            value={isDirectOrLocalAssetUrl(cat.coverImage) ? cat.coverImage : ''}
                            onChange={(e) => {
                              const next = normalizedCategories.map((c) =>
                                c.id === cat.id
                                  ? { ...c, coverImage: resolveDirectImageUrl(e.target.value) }
                                  : c
                              );
                              setSettings({ ...settings, categories: next });
                            }}
                            placeholder="/images/cat-term1.jpg أو https://..."
                            className="w-full bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-left"
                            dir="ltr"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="file"
                              accept="image/*"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                const compressed = await compressImageFile(f, 700, 0.72);
                                const next = normalizedCategories.map((c) =>
                                  c.id === cat.id ? { ...c, coverImage: compressed } : c
                                );
                                setSettings({ ...settings, categories: next });
                                showToast('تم تجهيز غلاف القسم — اضغط حفظ ونشر');
                              }}
                              className="block w-full text-xs"
                            />
                            {cat.coverImage && (
                              <img
                                src={resolveDirectImageUrl(cat.coverImage)}
                                alt={cat.name}
                                className="w-11 h-8 rounded-lg object-cover border border-slate-300 shrink-0"
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-black text-sm sm:text-base text-slate-900">
                      المراحل الدراسية
                    </h3>
                    <button
                      type="button"
                      onClick={handleSaveAllAdminChanges}
                      className="px-3 py-1 rounded-xl bg-blue-600 text-white text-xs font-black cursor-pointer"
                    >
                      حفظ
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="اسم مرحلة جديدة..."
                      value={newStageName}
                      onChange={(e) => setNewStageName(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newStageName.trim()) return;
                        const next = [
                          ...normalizedStages,
                          { id: `stg_${Date.now()}`, name: newStageName.trim() }
                        ];
                        setSettings({ ...settings, stages: next });
                        setNewStageName('');
                        showToast('تمت إضافة المرحلة — اضغط حفظ للنشر');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-slate-900 text-white font-black cursor-pointer"
                    >
                      + إضافة
                    </button>
                  </div>

                  <div className="space-y-2">
                    {normalizedStages.map((st, idx) => (
                      <div
                        key={st.id}
                        className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <input
                          type="text"
                          value={st.name}
                          onChange={(e) => {
                            const next = normalizedStages.map((s) =>
                              s.id === st.id ? { ...s, name: e.target.value } : s
                            );
                            setSettings({ ...settings, stages: next });
                          }}
                          className="flex-1 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 font-bold text-xs"
                        />
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => {
                              const copy = [...normalizedStages];
                              [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                              setSettings({ ...settings, stages: copy });
                            }}
                            className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === normalizedStages.length - 1}
                            onClick={() => {
                              const copy = [...normalizedStages];
                              [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                              setSettings({ ...settings, stages: copy });
                            }}
                            className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = normalizedStages.filter((s) => s.id !== st.id);
                              setSettings({ ...settings, stages: next });
                            }}
                            className="p-1.5 rounded-lg bg-rose-50 text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-black text-sm sm:text-base text-slate-900">الصفوف الدراسية</h3>
                    <button
                      type="button"
                      onClick={handleSaveAllAdminChanges}
                      className="px-3 py-1 rounded-xl bg-blue-600 text-white text-xs font-black cursor-pointer"
                    >
                      حفظ
                    </button>
                  </div>

                  <div className="space-y-2 p-2.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <label className="block text-xs font-bold text-slate-700">
                      إضافة صف جديد وتحديد مرحلته:
                    </label>
                    <select
                      value={newGradeStageId}
                      onChange={(e) => setNewGradeStageId(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-bold"
                    >
                      {normalizedStages.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="اسم صف دراسي جديد..."
                        value={newGradeName}
                        onChange={(e) => setNewGradeName(e.target.value)}
                        className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newGradeName.trim()) return;
                          const targetStage =
                            newGradeStageId || normalizedStages[0]?.id || 'stg_prep';
                          const next = [
                            ...normalizedGrades,
                            {
                              id: `grd_${Date.now()}`,
                              stageId: targetStage,
                              name: newGradeName.trim()
                            }
                          ];
                          setSettings({ ...settings, grades: next });
                          setNewGradeName('');
                          showToast('تمت إضافة الصف الدراسي — اضغط حفظ للنشر');
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white font-black cursor-pointer"
                      >
                        + إضافة
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-blue-900">
                      تصفية الصفوف حسب المرحلة:
                    </label>
                    <select
                      value={adminGradeFilterStage}
                      onChange={(e) => setAdminGradeFilterStage(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50/60 font-black text-blue-950"
                    >
                      <option value="all">عرض صفوف جميع المراحل</option>
                      {normalizedStages.map((st) => (
                        <option key={st.id} value={st.id}>
                          صفوف {st.name} فقط
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2 max-h-[360px] overflow-y-auto">
                    {normalizedGrades
                      .filter(
                        (gr) =>
                          adminGradeFilterStage === 'all' || gr.stageId === adminGradeFilterStage
                      )
                      .map((gr) => {
                        const realIdx = normalizedGrades.findIndex((item) => item.id === gr.id);
                        return (
                          <div
                            key={gr.id}
                            className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <input
                                type="text"
                                value={gr.name}
                                onChange={(e) => {
                                  const next = normalizedGrades.map((g) =>
                                    g.id === gr.id ? { ...g, name: e.target.value } : g
                                  );
                                  setSettings({ ...settings, grades: next });
                                }}
                                className="flex-1 bg-white px-2.5 py-1 rounded-lg border border-slate-200 font-bold text-xs"
                              />
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={realIdx <= 0}
                                  onClick={() => {
                                    if (realIdx <= 0) return;
                                    const copy = [...normalizedGrades];
                                    [copy[realIdx - 1], copy[realIdx]] = [
                                      copy[realIdx],
                                      copy[realIdx - 1]
                                    ];
                                    setSettings({ ...settings, grades: copy });
                                  }}
                                  className="p-1 rounded-lg bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={realIdx >= normalizedGrades.length - 1}
                                  onClick={() => {
                                    if (realIdx >= normalizedGrades.length - 1) return;
                                    const copy = [...normalizedGrades];
                                    [copy[realIdx + 1], copy[realIdx]] = [
                                      copy[realIdx],
                                      copy[realIdx + 1]
                                    ];
                                    setSettings({ ...settings, grades: copy });
                                  }}
                                  className="p-1 rounded-lg bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = normalizedGrades.filter((g) => g.id !== gr.id);
                                    setSettings({ ...settings, grades: next });
                                  }}
                                  className="p-1 rounded-lg bg-rose-50 text-rose-700 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="text-slate-600 font-bold">المرحلة التابعة:</span>
                              <select
                                value={gr.stageId || normalizedStages[0]?.id || 'stg_prep'}
                                onChange={(e) => {
                                  const next = normalizedGrades.map((g) =>
                                    g.id === gr.id ? { ...g, stageId: e.target.value } : g
                                  );
                                  setSettings({ ...settings, grades: next });
                                }}
                                className="px-2 py-1 rounded-lg border border-slate-200 bg-white font-bold text-xs text-blue-900"
                              >
                                {normalizedStages.map((st) => (
                                  <option key={st.id} value={st.id}>
                                    {st.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {adminSubTab === 'coupons' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 text-xs sm:text-sm">
                <div className="lg:col-span-7 bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div>
                      <h3 className="text-sm sm:text-base font-black text-slate-900">
                        عروض تعدد المذكرات التلقائية المتدرّجة
                      </h3>
                      <p className="text-xs text-slate-600">
                        تحكم مستقل في كل عرض وقاعدة احتسابه مع الكوبونات وكوبون الطلب القادم
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 font-black text-emerald-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.bulkDiscountEnabled !== false}
                        onChange={(e) =>
                          setSettings({ ...settings, bulkDiscountEnabled: e.target.checked })
                        }
                      />
                      <span>تفعيل عروض التعدد</span>
                    </label>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-black text-indigo-950 text-xs sm:text-sm">
                        كوبون خصم للطلب القادم لكل معلم (كود مختلف لمرة واحدة)
                      </span>
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-indigo-200 font-black text-indigo-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.nextOrderCouponEnabled !== false}
                          onChange={(e) =>
                            setSettings({ ...settings, nextOrderCouponEnabled: e.target.checked })
                          }
                        />
                        <span>
                          {settings.nextOrderCouponEnabled !== false ? 'مفعّل' : 'متوقف'}
                        </span>
                      </label>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          عدد المذكرات المطلوبة
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={settings.nextOrderCouponMinItems ?? 1}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              nextOrderCouponMinItems: Math.max(1, Number(e.target.value || 1))
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          نوع الخصم القادم
                        </label>
                        <select
                          value={settings.nextOrderCouponDiscountType || 'percent'}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              nextOrderCouponDiscountType: e.target.value
                            })
                          }
                          className="w-full px-2 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-xs"
                        >
                          <option value="percent">نسبة مئوية (%)</option>
                          <option value="fixed">مبلغ ثابت (ج.م)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          قيمة الخصم
                        </label>
                        <input
                          type="number"
                          value={settings.nextOrderCouponValue ?? 10}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              nextOrderCouponValue: Number(e.target.value || 0)
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          حد أقصى (ج.م)
                        </label>
                        <input
                          type="number"
                          value={settings.nextOrderCouponMaxDiscount ?? 150}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              nextOrderCouponMaxDiscount: Number(e.target.value || 0)
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-xs"
                        />
                      </div>
                    </div>

                    <input
                      type="text"
                      value={settings.nextOrderCouponLabel || ''}
                      onChange={(e) =>
                        setSettings({ ...settings, nextOrderCouponLabel: e.target.value })
                      }
                      placeholder="نص تقديم كوبون الطلب القادم..."
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                    />
                  </div>

                  <div className="space-y-3">
                    {safeBulkTiers.map((tier, idx) => (
                      <div
                        key={tier.id || idx}
                        className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <input
                            type="text"
                            value={tier.title || ''}
                            onChange={(e) => {
                              const next = safeBulkTiers.map((t, i) =>
                                i === idx ? { ...t, title: e.target.value } : t
                              );
                              setSettings({ ...settings, bulkTiers: next });
                            }}
                            placeholder="اسم العرض (مثال: عرض 3 مذكرات فأكثر)"
                            className="font-black bg-white px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                          />
                          <div className="flex items-center gap-1.5">
                            <label className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white border border-slate-200 font-bold text-xs cursor-pointer">
                              <input
                                type="checkbox"
                                checked={tier.enabled !== false}
                                onChange={(e) => {
                                  const next = safeBulkTiers.map((t, i) =>
                                    i === idx ? { ...t, enabled: e.target.checked } : t
                                  );
                                  setSettings({ ...settings, bulkTiers: next });
                                }}
                              />
                              <span>مفعّل</span>
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                const next = safeBulkTiers.filter((_, i) => i !== idx);
                                setSettings({ ...settings, bulkTiers: next });
                              }}
                              className="p-1.5 rounded-lg bg-rose-50 text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 space-y-1">
                          <label className="block text-xs font-black text-amber-950">
                            قاعدة احتساب الخصم مع الكوبون (لهذا العرض):
                          </label>
                          <select
                            value={
                              tier.couponAndBulkMode || settings.couponAndBulkMode || 'highest_only'
                            }
                            onChange={(e) => {
                              const next = safeBulkTiers.map((t, i) =>
                                i === idx ? { ...t, couponAndBulkMode: e.target.value } : t
                              );
                              setSettings({ ...settings, bulkTiers: next });
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white font-bold text-xs text-slate-900"
                          >
                            <option value="per_note">
                              لكل مذكرة من العروض المجمعة (خصم الكوبون + التعدد لكل مذكرة)
                            </option>
                            <option value="highest_only">
                              احتساب القيمة الأعلى فقط (الأكبر بين الكوبون وعرض التعدد)
                            </option>
                            <option value="combine">الجمع بينهما (الكوبون + عرض التعدد معاً)</option>
                            <option value="coupon_only">الكوبون فقط عند اجتماع الكوبون مع العرض</option>
                            <option value="bulk_only">عرض التعدد فقط عند اجتماع الكوبون مع العرض</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div>
                            <label className="block text-xs font-bold text-slate-600 mb-1">
                              الحد الأدنى للمذكرات
                            </label>
                            <input
                              type="number"
                              min={2}
                              value={tier.minItems || 2}
                              onChange={(e) => {
                                const next = safeBulkTiers.map((t, i) =>
                                  i === idx ? { ...t, minItems: Number(e.target.value || 2) } : t
                                );
                                setSettings({ ...settings, bulkTiers: next });
                              }}
                              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-600 mb-1">
                              نوع الخصم
                            </label>
                            <select
                              value={tier.discountType || 'percent'}
                              onChange={(e) => {
                                const next = safeBulkTiers.map((t, i) =>
                                  i === idx ? { ...t, discountType: e.target.value } : t
                                );
                                setSettings({ ...settings, bulkTiers: next });
                              }}
                              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-bold"
                            >
                              <option value="percent">نسبة مئوية (%)</option>
                              <option value="fixed">مبلغ ثابت (ج.م)</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-600 mb-1">
                              {tier.discountType === 'fixed' ? 'قيمة الخصم (ج.م)' : 'النسبة (%)'}
                            </label>
                            <input
                              type="number"
                              value={tier.discountValue ?? 15}
                              onChange={(e) => {
                                const next = safeBulkTiers.map((t, i) =>
                                  i === idx
                                    ? { ...t, discountValue: Number(e.target.value || 0) }
                                    : t
                                );
                                setSettings({ ...settings, bulkTiers: next });
                              }}
                              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-600 mb-1">
                              حد أقصى للخصم (ج.م)
                            </label>
                            <input
                              type="number"
                              value={tier.maxDiscount ?? 0}
                              onChange={(e) => {
                                const next = safeBulkTiers.map((t, i) =>
                                  i === idx
                                    ? { ...t, maxDiscount: Number(e.target.value || 0) }
                                    : t
                                );
                                setSettings({ ...settings, bulkTiers: next });
                              }}
                              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-bold"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={tier.description || ''}
                            onChange={(e) => {
                              const next = safeBulkTiers.map((t, i) =>
                                i === idx ? { ...t, description: e.target.value } : t
                              );
                              setSettings({ ...settings, bulkTiers: next });
                            }}
                            placeholder="وصف العرض داخل السلة وصفحة العروض"
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                          />
                          <input
                            type="text"
                            value={tier.conditionsText || ''}
                            onChange={(e) => {
                              const next = safeBulkTiers.map((t, i) =>
                                i === idx ? { ...t, conditionsText: e.target.value } : t
                              );
                              setSettings({ ...settings, bulkTiers: next });
                            }}
                            placeholder="شروط العرض"
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2">
                    <h4 className="font-black text-xs sm:text-sm text-blue-950">
                      + إضافة عرض تعدد جديد
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        placeholder="اسم العرض"
                        value={newTierForm.title}
                        onChange={(e) => setNewTierForm({ ...newTierForm, title: e.target.value })}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                      <input
                        type="number"
                        min={2}
                        placeholder="عدد المذكرات"
                        value={newTierForm.minItems}
                        onChange={(e) =>
                          setNewTierForm({ ...newTierForm, minItems: Number(e.target.value || 2) })
                        }
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                      <select
                        value={newTierForm.discountType}
                        onChange={(e) =>
                          setNewTierForm({ ...newTierForm, discountType: e.target.value })
                        }
                        className="px-2 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                      >
                        <option value="percent">نسبة %</option>
                        <option value="fixed">مبلغ ثابت ج.م</option>
                      </select>
                      <input
                        type="number"
                        placeholder="قيمة الخصم"
                        value={newTierForm.discountValue}
                        onChange={(e) =>
                          setNewTierForm({
                            ...newTierForm,
                            discountValue: Number(e.target.value || 0)
                          })
                        }
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!newTierForm.title.trim()) return;
                        const next = [
                          ...safeBulkTiers,
                          {
                            id: `tier_${Date.now()}`,
                            ...newTierForm,
                            conditionsText:
                              newTierForm.conditionsText ||
                              `يسري تلقائياً عند طلب ${newTierForm.minItems} مذكرات فأكثر`
                          }
                        ];
                        setSettings({ ...settings, bulkTiers: next });
                        setNewTierForm({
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
                        showToast('تمت إضافة عرض التعدد — اضغط حفظ ونشر');
                      }}
                      className="w-full py-2 rounded-xl bg-blue-600 text-white font-black text-xs cursor-pointer"
                    >
                      إضافة العرض للقائمة
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-4 h-fit">
                  <h3 className="text-sm sm:text-base font-black text-slate-900">
                    أكواد وكوبونات الخصم
                  </h3>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newCouponForm.code.trim()) return;
                      const cpObj = {
                        id: `cp_${Date.now()}`,
                        code: newCouponForm.code.trim().toUpperCase(),
                        discountType: newCouponForm.discountType,
                        discountPercent: Number(newCouponForm.discountPercent || 0),
                        fixedAmount: Number(newCouponForm.fixedAmount || 0),
                        maxDiscount: Number(newCouponForm.maxDiscount || 0),
                        allowWithBundles: Boolean(newCouponForm.allowWithBundles),
                        allowWithBulk: Boolean(newCouponForm.allowWithBulk),
                        usageCount: 0,
                        active: true
                      };
                      const next = [cpObj, ...coupons];
                      setCoupons(next);
                      await idbSet('coupons_v5', next);
                      if (db) {
                        try {
                          await setDoc(
                            doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons', cpObj.id),
                            cpObj,
                            { merge: true }
                          );
                        } catch {}
                      }
                      setNewCouponForm({ ...newCouponForm, code: '' });
                      showToast('تمت إضافة كوبون الخصم');
                    }}
                    className="space-y-2.5"
                  >
                    <input
                      type="text"
                      required
                      placeholder="كود الخصم (مثال: SAVE25)"
                      value={newCouponForm.code}
                      onChange={(e) => setNewCouponForm({ ...newCouponForm, code: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 uppercase font-bold"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          النسبة (%)
                        </label>
                        <input
                          type="number"
                          value={newCouponForm.discountPercent}
                          onChange={(e) =>
                            setNewCouponForm({ ...newCouponForm, discountPercent: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          حد أقصى (ج.م)
                        </label>
                        <input
                          type="number"
                          value={newCouponForm.maxDiscount}
                          onChange={(e) =>
                            setNewCouponForm({ ...newCouponForm, maxDiscount: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2 rounded-xl bg-slate-900 text-white font-black cursor-pointer"
                    >
                      + إضافة كوبون
                    </button>
                  </form>

                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {coupons
                      .filter((cp) => !cp.singleUse && !String(cp.code || '').startsWith('NEXT-'))
                      .map((cp) => (
                        <div
                          key={cp.id}
                          className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <span className="font-black text-slate-900">{cp.code}</span>
                            <span className="text-xs text-emerald-700 font-bold mr-2">
                              {cp.discountType === 'fixed'
                                ? `خصم ${cp.fixedAmount || 0} ج.م`
                                : `خصم ${cp.discountPercent || 0}%`}
                            </span>
                            <span className="mr-2 px-2 py-0.5 rounded-xl bg-blue-50 text-blue-800 font-black text-xs">
                              مرات الاستخدام: {Number(cp.usageCount || 0)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                const next = coupons.map((item) =>
                                  item.id === cp.id
                                    ? { ...item, active: item.active === false }
                                    : item
                                );
                                setCoupons(next);
                                await idbSet('coupons_v5', next);
                              }}
                              className={`px-2 py-1 rounded-lg text-[11px] font-black cursor-pointer ${
                                cp.active !== false
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {cp.active !== false ? 'مفعّل' : 'متوقف'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const next = coupons.filter((c) => c.id !== cp.id);
                                setCoupons(next);
                                await idbSet('coupons_v5', next);
                                if (db) {
                                  try {
                                    await deleteDoc(
                                      doc(
                                        db,
                                        'artifacts',
                                        PRIMARY_APP_ID,
                                        'public',
                                        'data',
                                        'coupons',
                                        cp.id
                                      )
                                    );
                                  } catch {}
                                }
                                showToast('تم حذف الكوبون');
                              }}
                              className="p-1.5 rounded-lg bg-rose-50 text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            )}

            {adminSubTab === 'orders' && (
              <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-4 text-xs sm:text-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm sm:text-base font-black text-slate-900">
                      سجل طلبات المعلمين ({cleanOrders.length})
                    </h3>
                    {newOrdersCount > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-xs font-black">
                        {newOrdersCount} طلب جديد غير مراجع
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 font-black text-xs flex items-center gap-2">
                      <span>إجمالي الطلبات المسلمة ({deliveredOrdersDisplayCount}):</span>
                      <span className="text-emerald-700">{deliveredRevenueTotal} ج.م</span>
                      <button
                        type="button"
                        onClick={handleResetDeliveredCounter}
                        title="تصفير عدّاد الطلبات المسلمة"
                        className="px-2 py-0.5 rounded-lg bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>تصفير</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleDeleteDeliveredOrders}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف الطلبات المكتملة ({deliveredOrders.length})</span>
                    </button>
                    <button
  type="button"
  onClick={handleDeleteUndeliveredOrders}
  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
>
  <Trash2 className="w-3.5 h-3.5" />
  <span>حذف غير المُسلّمة ({orders.filter((o) => o.status !== 'تم التسليم للعميل').length})</span>
</button>
                  </div>
                </div>

                {cleanOrders.length === 0 ? (
                  <p className="text-xs sm:text-sm text-slate-600">لا توجد طلبات مسجلة حالياً.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                    {cleanOrders.map(renderOrderCard)}
                  </div>
                )}
              </div>
            )}

            {adminSubTab === 'sections' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 text-xs sm:text-sm">
                <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-3.5">
                  <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-black text-blue-950 text-xs sm:text-sm">
                        الشريط العلوي وكود الخصم بالرئيسية
                      </h4>
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-blue-200 font-black text-xs text-blue-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.promoEnabled !== false}
                          onChange={(e) =>
                            setSettings({ ...settings, promoEnabled: e.target.checked })
                          }
                        />
                        <span>إظهار الشريط العلوي</span>
                      </label>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        نص الإعلان في الشريط العلوي:
                      </label>
                      <input
                        type="text"
                        value={settings.promoText ?? ''}
                        onChange={(e) => setSettings({ ...settings, promoText: e.target.value })}
                        placeholder="مثال: عرض خاص للمعلمين..."
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-end">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          كود الخصم المعروض في الشريط (اختياري):
                        </label>
                        <input
                          type="text"
                          value={settings.promoCouponCode ?? ''}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              promoCouponCode: e.target.value.toUpperCase()
                            })
                          }
                          placeholder="اتركه فارغاً أو اكتب الكود"
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-black uppercase text-xs"
                        />
                      </div>

                      <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-amber-300 font-black text-xs text-slate-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.promoCouponEnabled !== false}
                          onChange={(e) =>
                            setSettings({ ...settings, promoCouponEnabled: e.target.checked })
                          }
                        />
                        <span>إظهار زر الكوبون في الشاشة الرئيسية</span>
                      </label>
                    </div>
                  </div>

                  <h3 className="text-sm sm:text-base font-black text-slate-900">
                    الشاشة الرئيسية وأحدث المذكرات والترتيب ومكان الظهور
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        عدد المذكرات الظاهرة في الرئيسية
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={24}
                        value={settings.homeLatestCount ?? 6}
                        onChange={(e) =>
                          setSettings({ ...settings, homeLatestCount: Number(e.target.value || 6) })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        مكان ظهور قسم المذكرات بالرئيسية
                      </label>
                      <select
                        value={settings.homeProductsPlacement || 'after_categories'}
                        onChange={(e) =>
                          setSettings({ ...settings, homeProductsPlacement: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-blue-200 bg-blue-50/50 font-bold text-xs text-blue-950"
                      >
                        <option value="top_home">أعلى الصفحة الرئيسية</option>
                        <option value="after_hero">أسفل البانر الرئيسي</option>
                        <option value="after_categories">أسفل الأقسام الدراسية</option>
                        <option value="after_latest">أسفل قسم أحدث المذكرات</option>
                        <option value="bottom_home">أسفل الصفحة الرئيسية</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5 max-h-64 overflow-y-auto p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-xs font-black text-slate-700 mb-1">
                      ترتيب وتثبيت وعرض المذكرات على الصفحة الرئيسية:
                    </div>
                    {(() => {
                      const customOrder = Array.isArray(settings.homeOrderIds)
                        ? settings.homeOrderIds
                        : [];
                      const orderedList = [...visibleProducts].sort((a, b) => {
                        const ia = customOrder.indexOf(a.id);
                        const ib = customOrder.indexOf(b.id);
                        if (ia === -1 && ib === -1) return 0;
                        if (ia === -1) return 1;
                        if (ib === -1) return -1;
                        return ia - ib;
                      });

                      const moveHomeProduct = (idx, dir) => {
                        const ids = orderedList.map((p) => p.id);
                        const targetIdx = idx + dir;
                        if (targetIdx < 0 || targetIdx >= ids.length) return;
                        [ids[idx], ids[targetIdx]] = [ids[targetIdx], ids[idx]];
                        setSettings({ ...settings, homeOrderIds: ids });
                      };

                      return orderedList.map((prod, idx) => {
                        const pinned = (settings.pinnedProductIds || []).includes(prod.id);
                        const featured = (settings.homeFeaturedProductIds || []).includes(prod.id);
                        return (
                          <div
                            key={prod.id}
                            className="flex items-center justify-between gap-2 py-1.5 px-2 rounded-lg bg-white border border-slate-200/80 last:border-b"
                          >
                            <span className="text-xs font-bold text-slate-800 truncate flex-1">
                              {idx + 1}. {prod.title}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveHomeProduct(idx, -1)}
                                className="p-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-35 cursor-pointer"
                                title="تحريك لأعلى"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === orderedList.length - 1}
                                onClick={() => moveHomeProduct(idx, 1)}
                                className="p-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-35 cursor-pointer"
                                title="تحريك لأسفل"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <label className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 cursor-pointer mr-1">
                                <input
                                  type="checkbox"
                                  checked={pinned}
                                  onChange={(e) => {
                                    const cur = settings.pinnedProductIds || [];
                                    const next = e.target.checked
                                      ? [...cur, prod.id]
                                      : cur.filter((id) => id !== prod.id);
                                    setSettings({ ...settings, pinnedProductIds: next });
                                  }}
                                />
                                <span>تثبيت</span>
                              </label>
                              <label className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={featured}
                                  onChange={(e) => {
                                    const cur = settings.homeFeaturedProductIds || [];
                                    const next = e.target.checked
                                      ? [...cur, prod.id]
                                      : cur.filter((id) => id !== prod.id);
                                    setSettings({ ...settings, homeFeaturedProductIds: next });
                                  }}
                                />
                                <span>عرض</span>
                              </label>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-slate-900">شريط الإحصائيات</h4>
                      <label className="inline-flex items-center gap-1.5 font-bold text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.statsVisible !== false}
                          onChange={(e) =>
                            setSettings({ ...settings, statsVisible: e.target.checked })
                          }
                        />
                        <span>إظهار الشريط</span>
                      </label>
                    </div>
                    {safeStatsItems.map((st, idx) => (
                      <div key={st.id || idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={st.value || ''}
                          onChange={(e) => {
                            const next = safeStatsItems.map((s, i) =>
                              i === idx ? { ...s, value: e.target.value } : s
                            );
                            setSettings({ ...settings, statsItems: next });
                          }}
                          className="col-span-4 px-2 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-black text-xs"
                        />
                        <input
                          type="text"
                          value={st.label || ''}
                          onChange={(e) => {
                            const next = safeStatsItems.map((s, i) =>
                              i === idx ? { ...s, label: e.target.value } : s
                            );
                            setSettings({ ...settings, statsItems: next });
                          }}
                          className="col-span-6 px-2 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = safeStatsItems.filter((_, i) => i !== idx);
                            setSettings({ ...settings, statsItems: next });
                          }}
                          className="col-span-2 p-1.5 rounded-xl bg-rose-50 text-rose-700 flex justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="الرقم (مثلاً +100)"
                        value={newStatForm.value}
                        onChange={(e) => setNewStatForm({ ...newStatForm, value: e.target.value })}
                        className="w-1/3 px-2 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                      />
                      <input
                        type="text"
                        placeholder="العنوان"
                        value={newStatForm.label}
                        onChange={(e) => setNewStatForm({ ...newStatForm, label: e.target.value })}
                        className="flex-1 px-2 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newStatForm.value.trim() || !newStatForm.label.trim()) return;
                          setSettings({
                            ...settings,
                            statsItems: [
                              ...safeStatsItems,
                              { id: `st_${Date.now()}`, ...newStatForm }
                            ]
                          });
                          setNewStatForm({ value: '', label: '', color: 'amber' });
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-bold text-xs cursor-pointer"
                      >
                        + إضافة
                      </button>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-slate-900">بطاقة «لماذا يثق بنا المعلمون؟»</h4>
                      <label className="inline-flex items-center gap-1.5 font-bold text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.trustVisible !== false}
                          onChange={(e) =>
                            setSettings({ ...settings, trustVisible: e.target.checked })
                          }
                        />
                        <span>إظهار البطاقة</span>
                      </label>
                    </div>
                    <input
                      type="text"
                      value={settings.trustHeading || ''}
                      onChange={(e) => setSettings({ ...settings, trustHeading: e.target.value })}
                      placeholder="عنوان البطاقة"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs"
                    />
                    <input
                      type="text"
                      value={settings.trustSubheading || ''}
                      onChange={(e) =>
                        setSettings({ ...settings, trustSubheading: e.target.value })
                      }
                      placeholder="العنوان الفرعي"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                    />
                    {safeTrustFeatures.map((feat, idx) => (
                      <div
                        key={feat.id || idx}
                        className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={feat.title || ''}
                            onChange={(e) => {
                              const next = safeTrustFeatures.map((f, i) =>
                                i === idx ? { ...f, title: e.target.value } : f
                              );
                              setSettings({ ...settings, trustFeatures: next });
                            }}
                            className="flex-1 px-2 py-1 rounded-lg border border-slate-200 bg-white font-bold text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = safeTrustFeatures.filter((_, i) => i !== idx);
                              setSettings({ ...settings, trustFeatures: next });
                            }}
                            className="p-1 text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={feat.desc || ''}
                          onChange={(e) => {
                            const next = safeTrustFeatures.map((f, i) =>
                              i === idx ? { ...f, desc: e.target.value } : f
                            );
                            setSettings({ ...settings, trustFeatures: next });
                          }}
                          className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                      </div>
                    ))}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="نقطة جديدة..."
                        value={newTrustForm.title}
                        onChange={(e) => setNewTrustForm({ ...newTrustForm, title: e.target.value })}
                        className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newTrustForm.title.trim()) return;
                          setSettings({
                            ...settings,
                            trustFeatures: [
                              ...safeTrustFeatures,
                              {
                                id: `tr_${Date.now()}`,
                                title: newTrustForm.title.trim(),
                                desc: newTrustForm.desc.trim()
                              }
                            ]
                          });
                          setNewTrustForm({ title: '', desc: '' });
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-bold text-xs cursor-pointer"
                      >
                        + إضافة
                      </button>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm sm:text-base font-black text-slate-900">ركن «ما الجديد»</h3>
                      <label className="inline-flex items-center gap-1.5 font-bold text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.whatsNewEnabled !== false}
                          onChange={(e) =>
                            setSettings({ ...settings, whatsNewEnabled: e.target.checked })
                          }
                        />
                        <span>إظهار الركن</span>
                      </label>
                    </div>
                    <input
                      type="text"
                      value={settings.whatsNewTitle || ''}
                      onChange={(e) => setSettings({ ...settings, whatsNewTitle: e.target.value })}
                      placeholder="عنوان ركن ما الجديد"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs"
                    />
                    <div className="space-y-2">
                      {safeWhatsNew.map((wn, idx) => (
                        <div
                          key={wn.id || idx}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={wn.title || ''}
                              onChange={(e) => {
                                const next = safeWhatsNew.map((w, i) =>
                                  i === idx ? { ...w, title: e.target.value } : w
                                );
                                setSettings({ ...settings, whatsNewItems: next });
                              }}
                              placeholder="عنوان الخبر"
                              className="flex-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-bold text-xs text-slate-900"
                            />
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => {
                                  const copy = [...safeWhatsNew];
                                  [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                                  setSettings({ ...settings, whatsNewItems: copy });
                                }}
                                className="p-1 rounded-lg bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === safeWhatsNew.length - 1}
                                onClick={() => {
                                  const copy = [...safeWhatsNew];
                                  [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                                  setSettings({ ...settings, whatsNewItems: copy });
                                }}
                                className="p-1 rounded-lg bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = safeWhatsNew.filter((_, i) => i !== idx);
                                  setSettings({ ...settings, whatsNewItems: next });
                                }}
                                className="p-1 text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          <input
                            type="text"
                            value={wn.desc || ''}
                            onChange={(e) => {
                              const next = safeWhatsNew.map((w, i) =>
                                i === idx ? { ...w, desc: e.target.value } : w
                              );
                              setSettings({ ...settings, whatsNewItems: next });
                            }}
                            placeholder="وصف الخبر"
                            className="w-full px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs text-slate-700"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-blue-900">مكان ظهور هذا الخبر:</span>
                            <select
                              value={getWhatsNewPlacement(wn)}
                              onChange={(e) => {
                                const next = safeWhatsNew.map((w, i) =>
                                  i === idx ? { ...w, placement: e.target.value } : w
                                );
                                setSettings({ ...settings, whatsNewItems: next });
                              }}
                              className="px-2.5 py-1 rounded-lg border border-blue-200 bg-white font-bold text-xs text-blue-950"
                            >
                              <option value="top_home">أعلى الصفحة الرئيسية</option>
                              <option value="after_hero">أسفل البانر الرئيسي</option>
                              <option value="after_categories">أسفل الأقسام الدراسية</option>
                              <option value="after_latest">أسفل أحدث المذكرات</option>
                              <option value="bottom_home">أسفل الصفحة الرئيسية</option>
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        placeholder="عنوان الخبر أو الإضافة"
                        value={newWhatsNewForm.title}
                        onChange={(e) =>
                          setNewWhatsNewForm({ ...newWhatsNewForm, title: e.target.value })
                        }
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                      />
                      <input
                        type="text"
                        placeholder="تاريخ أو شارة (مثلاً: الآن)"
                        value={newWhatsNewForm.dateText}
                        onChange={(e) =>
                          setNewWhatsNewForm({ ...newWhatsNewForm, dateText: e.target.value })
                        }
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                      />
                      <select
                        value={newWhatsNewForm.placement || 'after_categories'}
                        onChange={(e) =>
                          setNewWhatsNewForm({ ...newWhatsNewForm, placement: e.target.value })
                        }
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs"
                      >
                        <option value="top_home">أعلى الصفحة الرئيسية</option>
                        <option value="after_hero">أسفل البانر الرئيسي</option>
                        <option value="after_categories">أسفل الأقسام الدراسية</option>
                        <option value="after_latest">أسفل أحدث المذكرات</option>
                        <option value="bottom_home">أسفل الصفحة الرئيسية</option>
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="وصف مختصر..."
                        value={newWhatsNewForm.desc}
                        onChange={(e) =>
                          setNewWhatsNewForm({ ...newWhatsNewForm, desc: e.target.value })
                        }
                        className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newWhatsNewForm.title.trim()) return;
                          setSettings({
                            ...settings,
                            whatsNewItems: [
                              ...safeWhatsNew,
                              {
                                id: `wn_${Date.now()}`,
                                ...newWhatsNewForm,
                                placement: newWhatsNewForm.placement || 'after_categories'
                              }
                            ]
                          });
                          setNewWhatsNewForm({
                            badge: 'جديد',
                            title: '',
                            desc: '',
                            dateText: 'الآن',
                            placement: 'after_categories'
                          });
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-blue-600 text-white font-bold text-xs cursor-pointer"
                      >
                        + إضافة
                      </button>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-slate-900">
                        «المذكرات قيد التجهيز» وموعد الإصدار
                      </h4>
                      <label className="inline-flex items-center gap-1.5 font-bold text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.upcomingVisible !== false}
                          onChange={(e) =>
                            setSettings({ ...settings, upcomingVisible: e.target.checked })
                          }
                        />
                        <span>إظهار الركن</span>
                      </label>
                    </div>

                    {safeUpcoming.map((up, idx) => (
                      <div
                        key={up.id || idx}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={up.title || ''}
                            onChange={(e) => {
                              const next = safeUpcoming.map((u, i) =>
                                i === idx ? { ...u, title: e.target.value } : u
                              );
                              setSettings({ ...settings, upcomingNotebooks: next });
                            }}
                            placeholder="عنوان المذكرة القادمة"
                            className="flex-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-bold text-xs text-slate-900"
                          />
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => {
                                const copy = [...safeUpcoming];
                                [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                                setSettings({ ...settings, upcomingNotebooks: copy });
                              }}
                              className="p-1 rounded-lg bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === safeUpcoming.length - 1}
                              onClick={() => {
                                const copy = [...safeUpcoming];
                                [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                                setSettings({ ...settings, upcomingNotebooks: copy });
                              }}
                              className="p-1 rounded-lg bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const next = safeUpcoming.filter((_, i) => i !== idx);
                                setSettings({ ...settings, upcomingNotebooks: next });
                              }}
                              className="p-1 text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={up.expectedDate || ''}
                            onChange={(e) => {
                              const next = safeUpcoming.map((u, i) =>
                                i === idx ? { ...u, expectedDate: e.target.value } : u
                              );
                              setSettings({ ...settings, upcomingNotebooks: next });
                            }}
                            placeholder="موعد الإصدار (مثلاً: قريباً)"
                            className="flex-1 min-w-[120px] px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs"
                          />
                          <select
                            value={getUpcomingPlacement(up)}
                            onChange={(e) => {
                              const next = safeUpcoming.map((u, i) =>
                                i === idx ? { ...u, placement: e.target.value } : u
                              );
                              setSettings({ ...settings, upcomingNotebooks: next });
                            }}
                            className="px-2 py-1 rounded-lg border border-blue-200 bg-white font-bold text-xs text-blue-950"
                          >
                            <option value="top_home">أعلى الصفحة الرئيسية</option>
                            <option value="after_hero">أسفل البانر الرئيسي</option>
                            <option value="after_categories">أسفل الأقسام الدراسية</option>
                            <option value="after_latest">أسفل أحدث المذكرات</option>
                            <option value="bottom_home">أسفل الصفحة الرئيسية</option>
                          </select>
                          <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={up.showDate !== false}
                              onChange={(e) => {
                                const next = safeUpcoming.map((u, i) =>
                                  i === idx ? { ...u, showDate: e.target.checked } : u
                                );
                                setSettings({ ...settings, upcomingNotebooks: next });
                              }}
                            />
                            <span>إظهار التاريخ</span>
                          </label>
                        </div>
                      </div>
                    ))}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        placeholder="عنوان المذكرة القادمة"
                        value={newUpcomingForm.title}
                        onChange={(e) =>
                          setNewUpcomingForm({ ...newUpcomingForm, title: e.target.value })
                        }
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                      />
                      <input
                        type="text"
                        placeholder="تاريخ الإصدار المتوقع"
                        value={newUpcomingForm.expectedDate}
                        onChange={(e) =>
                          setNewUpcomingForm({ ...newUpcomingForm, expectedDate: e.target.value })
                        }
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                      />
                      <select
                        value={newUpcomingForm.placement || 'after_latest'}
                        onChange={(e) =>
                          setNewUpcomingForm({ ...newUpcomingForm, placement: e.target.value })
                        }
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-xs"
                      >
                        <option value="top_home">أعلى الصفحة الرئيسية</option>
                        <option value="after_hero">أسفل البانر الرئيسي</option>
                        <option value="after_categories">أسفل الأقسام الدراسية</option>
                        <option value="after_latest">أسفل أحدث المذكرات</option>
                        <option value="bottom_home">أسفل الصفحة الرئيسية</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!newUpcomingForm.title.trim()) return;
                        setSettings({
                          ...settings,
                          upcomingNotebooks: [
                            ...safeUpcoming,
                            {
                              id: `up_${Date.now()}`,
                              ...newUpcomingForm,
                              placement: newUpcomingForm.placement || 'after_latest'
                            }
                          ]
                        });
                        setNewUpcomingForm({
                          title: '',
                          stage: 'المرحلة الإعدادية',
                          status: 'جاري التجهيز والتنسيق',
                          expectedDate: 'قريباً',
                          showDate: true,
                          placement: 'after_latest'
                        });
                      }}
                      className="w-full py-2 rounded-xl bg-slate-900 text-white font-bold text-xs cursor-pointer"
                    >
                      + إضافة مذكرة قيد التجهيز
                    </button>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    <h4 className="font-black text-slate-900">
                      آراء وتقييمات المعلمين (رابط صورة مباشر URL أو مسار)
                    </h4>
                    {safeTestimonials.map((rev, idx) => (
                      <div
                        key={rev.id || idx}
                        className="p-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-slate-900 truncate">
                            {rev.teacherName || 'تقييم معلم'}
                          </div>
                          <div className="text-xs text-slate-600 truncate">
                            {rev.text || rev.image}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const next = safeTestimonials.filter((_, i) => i !== idx);
                            setSettings({ ...settings, testimonials: next });
                          }}
                          className="p-1 text-rose-700 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="اسم المعلم"
                        value={newTestimonialForm.teacherName}
                        onChange={(e) =>
                          setNewTestimonialForm({
                            ...newTestimonialForm,
                            teacherName: e.target.value
                          })
                        }
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                      />
                      <input
                        type="text"
                        placeholder="/images/... أو رابط صورة مباشر"
                        value={newTestimonialForm.image}
                        onChange={(e) =>
                          setNewTestimonialForm({ ...newTestimonialForm, image: e.target.value })
                        }
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-left"
                        dir="ltr"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="نص الرأي أو التقييم..."
                        value={newTestimonialForm.text}
                        onChange={(e) =>
                          setNewTestimonialForm({ ...newTestimonialForm, text: e.target.value })
                        }
                        className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newTestimonialForm.text.trim() && !newTestimonialForm.image.trim())
                            return;
                          setSettings({
                            ...settings,
                            testimonials: [
                              ...safeTestimonials,
                              {
                                id: `rev_${Date.now()}`,
                                ...newTestimonialForm,
                                image: resolveDirectImageUrl(newTestimonialForm.image)
                              }
                            ]
                          });
                          setNewTestimonialForm({ teacherName: '', role: '', text: '', image: '' });
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-bold text-xs cursor-pointer"
                      >
                        + إضافة رأي
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveAllAdminChanges}
                    className="w-full py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm shadow-md cursor-pointer"
                  >
                    حفظ ونشر جميع تعديلات الأقسام
                  </button>
                </div>
              </div>
            )}

            {adminSubTab === 'settings' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 text-xs sm:text-sm">
                <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm sm:text-base font-black text-slate-900">
                      الهوية والشعار وخلفية الرئيسية والتعتيم
                    </h3>
                    <button
                      type="button"
                      onClick={handleSaveAllAdminChanges}
                      className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black cursor-pointer shadow-sm"
                    >
                      حفظ التعديلات
                    </button>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="font-black text-slate-900 text-xs">تخصيص الهيدر العلوي:</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                      <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold">
                        <span>لون الهيدر</span>
                        <input
                          type="color"
                          value={settings.headerBgColor || '#ffffff'}
                          onChange={(e) =>
                            setSettings({ ...settings, headerBgColor: e.target.value })
                          }
                          className="w-7 h-6 rounded border-0 cursor-pointer bg-transparent"
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.headerSearchEnabled !== false}
                          onChange={(e) =>
                            setSettings({ ...settings, headerSearchEnabled: e.target.checked })
                          }
                        />
                        <span>بحث سريع بالهيدر</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.headerSocialsEnabled !== false}
                          onChange={(e) =>
                            setSettings({ ...settings, headerSocialsEnabled: e.target.checked })
                          }
                        />
                        <span>أيقونات التواصل</span>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                      <label className="block font-bold text-slate-700">شعار المنصة</label>
                      <img
                        src={resolvedLogo}
                        alt=""
                        className="w-14 h-14 rounded-xl object-cover border"
                      />
                      <input
                        type="text"
                        value={isDirectOrLocalAssetUrl(settings.logoImage) ? settings.logoImage : ''}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, logoImage: e.target.value }))
                        }
                        placeholder="/images/logo.png أو رابط"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-left"
                        dir="ltr"
                      />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const img = await compressImageFile(f, 350, 0.8);
                          setSettings((prev) => ({ ...prev, logoImage: img }));
                          showToast('تم تجهيز الشعار — اضغط على زر "حفظ التعديلات" لاعتماده');
                        }}
                      />
                    </div>

                    <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                      <label className="block font-bold text-slate-700">خلفية الشاشة الرئيسية</label>
                      {settings.heroBgImage && (
                        <img
                          src={resolveDirectImageUrl(settings.heroBgImage)}
                          alt=""
                          className="w-full h-14 rounded-xl object-cover border"
                        />
                      )}
                      <input
                        type="text"
                        value={
                          isDirectOrLocalAssetUrl(settings.heroBgImage) ? settings.heroBgImage : ''
                        }
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, heroBgImage: e.target.value }))
                        }
                        placeholder="/images/hero-bg.png أو https://..."
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-left"
                        dir="ltr"
                      />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const img = await compressImageFile(f, 900, 0.68);
                          setSettings((prev) => ({ ...prev, heroBgImage: img }));
                          showToast('تم تجهيز صورة الخلفية — اضغط على زر "حفظ التعديلات" لاعتماده');
                        }}
                      />
                      <div className="pt-0.5">
                        <div className="flex justify-between text-xs font-black text-blue-900 mb-1">
                          <span>شفافية التعتيم على الخلفية</span>
                          <span>{settings.heroOverlayOpacity ?? 75}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={95}
                          value={settings.heroOverlayOpacity ?? 75}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              heroOverlayOpacity: Number(e.target.value)
                            }))
                          }
                          className="w-full accent-blue-600 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">اسم المنصة</label>
                    <input
                      type="text"
                      value={settings.platformName}
                      onChange={(e) => setSettings({ ...settings, platformName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">رقم الواتساب</label>
                      <input
                        type="text"
                        value={settings.whatsappNumber}
                        onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">رمز مرور الإدارة</label>
                      <input
                        type="text"
                        value={settings.adminPin || '7906'}
                        onChange={(e) => setSettings({ ...settings, adminPin: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold"
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <span className="font-black text-slate-900 flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-blue-600" />
                      <span>وسائل الدفع (فودافون كاش / إنستا باي / وي باي...)</span>
                    </span>

                    <div className="space-y-2">
                      {effectivePaymentMethods.map((pm, idx) => (
                        <div
                          key={pm.id || idx}
                          className={`p-2 rounded-xl border flex flex-wrap items-center gap-1.5 ${
                            pm.visible !== false
                              ? 'bg-white border-slate-200'
                              : 'bg-slate-100 border-slate-200 opacity-75'
                          }`}
                        >
                          <input
                            type="text"
                            value={pm.label || ''}
                            onChange={(e) => {
                              const next = effectivePaymentMethods.map((item, i) =>
                                i === idx ? { ...item, label: e.target.value } : item
                              );
                              setSettings({ ...settings, paymentMethods: next });
                            }}
                            placeholder="اسم الوسيلة"
                            className="w-32 px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 font-bold text-xs"
                          />
                          <input
                            type="text"
                            value={pm.value || ''}
                            onChange={(e) => {
                              const next = effectivePaymentMethods.map((item, i) =>
                                i === idx ? { ...item, value: e.target.value } : item
                              );
                              const firstVal = next[0]?.value || settings.vodafoneCashNumber;
                              setSettings({
                                ...settings,
                                paymentMethods: next,
                                vodafoneCashNumber: firstVal
                              });
                            }}
                            placeholder="الرقم أو الحساب"
                            className="flex-1 min-w-[110px] px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 font-bold text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = effectivePaymentMethods.map((item, i) =>
                                i === idx ? { ...item, visible: item.visible === false } : item
                              );
                              setSettings({ ...settings, paymentMethods: next });
                            }}
                            className={`px-2 py-1 rounded-lg text-xs font-black inline-flex items-center gap-1 cursor-pointer ${
                              pm.visible !== false
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {pm.visible !== false ? (
                              <>
                                <Eye className="w-3 h-3" />
                                <span>ظاهر</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3 h-3" />
                                <span>مخفي</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = effectivePaymentMethods.filter((_, i) => i !== idx);
                              setSettings({ ...settings, paymentMethods: next });
                            }}
                            className="p-1 rounded-lg bg-rose-50 text-rose-700 cursor-pointer"
                            title="حذف وسيلة الدفع"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 pt-1">
                      <input
                        type="text"
                        placeholder="اسم الوسيلة (مثلاً: وي باي)"
                        value={newPaymentForm.label}
                        onChange={(e) =>
                          setNewPaymentForm({ ...newPaymentForm, label: e.target.value })
                        }
                        className="sm:col-span-4 px-2 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                      <input
                        type="text"
                        placeholder="الرقم أو رابط / حساب الدفع"
                        value={newPaymentForm.value}
                        onChange={(e) =>
                          setNewPaymentForm({ ...newPaymentForm, value: e.target.value })
                        }
                        className="sm:col-span-5 px-2 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newPaymentForm.label.trim() || !newPaymentForm.value.trim()) {
                            showToast('أدخل اسم وسيلة الدفع والرقم/الحساب أولاً', 'error');
                            return;
                          }
                          const next = [
                            ...effectivePaymentMethods,
                            {
                              id: `pm_${Date.now()}`,
                              label: newPaymentForm.label.trim(),
                              value: newPaymentForm.value.trim(),
                              visible: true
                            }
                          ];
                          setSettings({ ...settings, paymentMethods: next });
                          setNewPaymentForm({ label: '', value: '', visible: true });
                          showToast('تمت إضافة وسيلة الدفع — اضغط حفظ التعديلات');
                        }}
                        className="sm:col-span-3 py-1.5 rounded-xl bg-slate-900 text-white font-black text-xs cursor-pointer"
                      >
                        + إضافة وسيلة
                      </button>
                    </div>

                    <div className="pt-2 border-t border-slate-200/80 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="font-bold text-slate-800 text-xs">
                          ملحوظة وسائل الدفع:
                        </label>
                        <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-200 font-bold text-xs text-blue-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.paymentNoteEnabled !== false}
                            onChange={(e) =>
                              setSettings({ ...settings, paymentNoteEnabled: e.target.checked })
                            }
                          />
                          <span>
                            {settings.paymentNoteEnabled !== false
                              ? 'إظهار الملحوظة'
                              : 'إخفاء الملحوظة'}
                          </span>
                        </label>
                      </div>
                      <textarea
                        rows={2}
                        value={settings.paymentNoteText ?? ''}
                        onChange={(e) =>
                          setSettings({ ...settings, paymentNoteText: e.target.value })
                        }
                        placeholder="اكتب ملحوظة الدفع أو التحويل هنا..."
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-emerald-50/50 border border-emerald-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="font-black text-emerald-950 text-xs">
                        مضمون وقالب رسالة الواتساب:
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setSettings({
                            ...settings,
                            whatsappMessageTemplate: DEFAULT_WHATSAPP_TEMPLATE
                          });
                          showToast('تم استعادة القالب الافتراضي لرسالة الواتساب');
                        }}
                        className="text-xs font-bold text-blue-700 hover:underline cursor-pointer"
                      >
                        استعادة الافتراضي
                      </button>
                    </div>
                    <textarea
                      rows={8}
                      value={settings.whatsappMessageTemplate ?? DEFAULT_WHATSAPP_TEMPLATE}
                      onChange={(e) =>
                        setSettings({ ...settings, whatsappMessageTemplate: e.target.value })
                      }
                      className="w-full px-2.5 py-2 rounded-xl border border-emerald-200 bg-white text-xs leading-relaxed"
                    />
                    <div className="text-[11px] text-slate-600 leading-relaxed bg-white p-2 rounded-xl border border-slate-200">
                      <span className="font-black text-slate-800">المتغيرات: </span>
                      <code>{'{orderId}'}</code>، <code>{'{fieldsSummary}'}</code>،{' '}
                      <code>{'{items}'}</code>، <code>{'{subtotal}'}</code>،{' '}
                      <code>{'{discountLine}'}</code>، <code>{'{total}'}</code>،{' '}
                      <code>{'{paymentSummary}'}</code>، <code>{'{nextCouponLine}'}</code>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveAllAdminChanges}
                    className="w-full py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm shadow-md cursor-pointer"
                  >
                    حفظ ونشر تعديلات الهوية والدفع والواتساب
                  </button>
                </div>

                <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-black text-slate-900">
                      إعدادات السلة وبيانات المعلم وروابط التواصل
                    </h4>
                    <button
                      type="button"
                      onClick={handleSaveAllAdminChanges}
                      className="px-3 py-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black cursor-pointer"
                    >
                      حفظ التعديلات
                    </button>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-slate-900 text-xs">
                        حقول بيانات المعلم في السلة:
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const current = Array.isArray(settings.checkoutFields)
                            ? settings.checkoutFields
                            : DEFAULT_CHECKOUT_FIELDS;
                          const newField = {
                            id: `fld_${Date.now()}`,
                            key: `custom_${Date.now().toString().slice(-4)}`,
                            label: 'حقل مخصص جديد',
                            placeholder: 'أدخل البيانات المطلوبة...',
                            type: 'text',
                            required: false,
                            visible: true
                          };
                          setSettings({ ...settings, checkoutFields: [...current, newField] });
                        }}
                        className="px-2.5 py-1 rounded-xl bg-slate-900 text-white text-xs font-black cursor-pointer shrink-0"
                      >
                        + إضافة حقل
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {(settings.checkoutFields || DEFAULT_CHECKOUT_FIELDS).map((fld, idx) => (
                        <div
                          key={fld.id}
                          className="p-2 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-1.5"
                        >
                          <input
                            type="text"
                            value={fld.label || ''}
                            onChange={(e) => {
                              const next = (
                                settings.checkoutFields || DEFAULT_CHECKOUT_FIELDS
                              ).map((item, i) =>
                                i === idx
                                  ? { ...item, label: e.target.value, placeholder: e.target.value }
                                  : item
                              );
                              setSettings({ ...settings, checkoutFields: next });
                            }}
                            className="flex-1 min-w-[120px] px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 font-bold text-xs"
                          />

                          <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(fld.required)}
                              onChange={(e) => {
                                const next = (
                                  settings.checkoutFields || DEFAULT_CHECKOUT_FIELDS
                                ).map((item, i) =>
                                  i === idx ? { ...item, required: e.target.checked } : item
                                );
                                setSettings({ ...settings, checkoutFields: next });
                              }}
                            />
                            <span>إلزامي</span>
                          </label>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => {
                                const copy = [
                                  ...(settings.checkoutFields || DEFAULT_CHECKOUT_FIELDS)
                                ];
                                [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                                setSettings({ ...settings, checkoutFields: copy });
                              }}
                              className="p-1 rounded-lg bg-slate-100 disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={
                                idx === (settings.checkoutFields || DEFAULT_CHECKOUT_FIELDS).length - 1
                              }
                              onClick={() => {
                                const copy = [
                                  ...(settings.checkoutFields || DEFAULT_CHECKOUT_FIELDS)
                                ];
                                [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                                setSettings({ ...settings, checkoutFields: copy });
                              }}
                              className="p-1 rounded-lg bg-slate-100 disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const next = (
                                  settings.checkoutFields || DEFAULT_CHECKOUT_FIELDS
                                ).filter((_, i) => i !== idx);
                                setSettings({ ...settings, checkoutFields: next });
                              }}
                              className="p-1 rounded-lg bg-rose-50 text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <textarea
                      rows={2}
                      value={settings.checkoutFormConfig?.whatsappAlertText || ''}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          checkoutFormConfig: {
                            ...(settings.checkoutFormConfig || {}),
                            whatsappAlertText: e.target.value
                          }
                        })
                      }
                      placeholder="نص تنبيه السلة والواتساب..."
                      className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                      <input
                        type="text"
                        placeholder="اسم الرابط"
                        value={newSocialLabel}
                        onChange={(e) => setNewSocialLabel(e.target.value)}
                        className="sm:col-span-5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50"
                      />
                      <input
                        type="url"
                        placeholder="https://..."
                        value={newSocialUrl}
                        onChange={(e) => setNewSocialUrl(e.target.value)}
                        className="sm:col-span-5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50"
                        dir="ltr"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newSocialLabel.trim() || !newSocialUrl.trim()) return;
                          const next = [
                            ...(settings.socialLinks || []),
                            {
                              id: `soc_${Date.now()}`,
                              label: newSocialLabel.trim(),
                              url: newSocialUrl.trim()
                            }
                          ];
                          setSettings({ ...settings, socialLinks: next });
                          setNewSocialLabel('');
                          setNewSocialUrl('');
                          showToast('تمت إضافة الرابط — اضغط حفظ التعديلات لاعتماده');
                        }}
                        className="sm:col-span-2 py-1.5 rounded-xl bg-slate-900 text-white font-bold cursor-pointer"
                      >
                        إضافة
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {(settings.socialLinks || []).map((soc) => (
                        <div
                          key={soc.id}
                          className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-200"
                        >
                          <span className="font-bold flex items-center gap-2">
                            {renderSocialIcon(`${soc.label} ${soc.url}`)}
                            <span>{soc.label}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const next = (settings.socialLinks || []).filter(
                                (s) => s.id !== soc.id
                              );
                              setSettings({ ...settings, socialLinks: next });
                              showToast('تم حذف الرابط — اضغط حفظ التعديلات لاعتماده');
                            }}
                            className="text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {adminSubTab === 'backup' && (
              <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-8 max-w-2xl space-y-3">
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  النسخ الاحتياطي الكامل (JSON)
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  يمكنك تصدير نسخة احتياطية كاملة تشمل جميع المذكرات والباقات والكوبونات والإعدادات في ملف واحد، أو استيراد ملف نسخة احتياطية سابقة.
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>تحميل نسخة احتياطية كاملة الآن</span>
                  </button>

                  <label className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>استيراد ملف نسخة احتياطية (JSON)</span>
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleImportBackup}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="bg-slate-950 text-slate-300 py-6 px-3 sm:px-6 lg:px-8 mt-8 border-t border-slate-900">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={resolvedLogo}
              alt={safeText(settings.platformName)}
              className="w-10 h-10 rounded-xl border border-slate-800 shrink-0"
            />
            <div>
              <div className="text-white font-black text-xs sm:text-base">
                {safeText(settings.platformName)}
              </div>
              <div className="text-xs text-slate-400">
                جميع المذكرات منسقة بأعلى جودة وجاهزة للطباعة والتسليم الفوري بصيغة PDF.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
            <button
              type="button"
              onClick={() => setIsContactModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black transition cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{safeText(settings.supportLabel, 'التواصل مع الإدارة / خدمة العملاء')}</span>
            </button>

            {safeSocialLinks.map((soc) => (
              <a
                key={soc.id}
                href={soc.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-amber-400 border border-slate-800 transition"
              >
                {renderSocialIcon(`${soc.label} ${soc.url}`)}
                <span>{safeText(soc.label)}</span>
              </a>
            ))}
          </div>
        </div>
      </footer>

      {isCartOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex justify-end">
          <div className="bg-white w-full max-w-lg h-full flex flex-col shadow-2xl">
            <div className="bg-slate-900 text-white px-4 sm:px-6 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-amber-400" />
                <h3 className="font-black text-sm sm:text-base">
                  {safeText(settings.checkoutFormConfig?.cartTitle, 'سلة الطلبات والتخصيص')} (
                  {cart.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="p-1.5 rounded-xl bg-white/15 text-white cursor-pointer touch-manipulation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs sm:text-sm">
              {cart.length === 0 ? (
                <div className="text-center py-10 space-y-2.5">
                  <ShoppingCart className="w-10 h-10 text-slate-300 mx-auto" />
                  <p className="font-bold text-slate-600">سلة الطلبات فارغة حالياً</p>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    {cart.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2.5"
                      >
                        <div>
                          <div className="font-black text-slate-900">{safeText(item.title)}</div>
                          <div className="text-blue-600 font-bold mt-0.5">{item.price} ج.م</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          className="p-2 rounded-xl bg-rose-50 text-rose-700 cursor-pointer touch-manipulation"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {cartCalculations.activeTier && cartCalculations.bulkDiscount > 0 && (
                    <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-1">
                      <div className="font-black flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-emerald-600" />
                        <span>تم تطبيق: {safeText(cartCalculations.activeTier.title)}</span>
                      </div>
                      {cartCalculations.activeTier.description && (
                        <p className="text-xs text-emerald-900">
                          {safeText(cartCalculations.activeTier.description)}
                        </p>
                      )}
                      {cartCalculations.activeTier.conditionsText && (
                        <p className="text-xs font-bold text-emerald-800">
                          {safeText(cartCalculations.activeTier.conditionsText)}
                        </p>
                      )}
                    </div>
                  )}

                  {settings.checkoutFormConfig?.couponSectionEnabled !== false && (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value)}
                          placeholder="لديك كود خصم؟ (مثال: M20)"
                          className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 uppercase"
                        />
                        <button
                          type="button"
                          onClick={handleApplyCoupon}
                          className="px-3.5 py-2 rounded-xl bg-slate-900 text-white font-bold cursor-pointer touch-manipulation"
                        >
                          تطبيق
                        </button>
                      </div>
                      {appliedCoupon && (
                        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-black">
                          <span>الكوبون المفعّل: {appliedCoupon.code}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setAppliedCoupon(null);
                              setCouponInput('');
                            }}
                            className="text-rose-700 hover:underline cursor-pointer touch-manipulation"
                          >
                            إزالة
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-2.5 pt-2.5 border-t border-slate-200">
                    <h4 className="font-black text-xs sm:text-sm text-slate-900">
                      {safeText(
                        settings.checkoutFormConfig?.teacherSectionTitle,
                        'بيانات المعلم التي ستُطبع على المذكرة:'
                      )}
                    </h4>

                    {activeCheckoutFields.map((fld) => {
                      const val = getFieldValue(fld);
                      const labelWithReq = `${safeText(fld.label)}${fld.required ? ' *' : ''}`;
                      if (fld.type === 'textarea') {
                        return (
                          <textarea
                            key={fld.id}
                            rows={2}
                            placeholder={labelWithReq}
                            value={val}
                            onChange={(e) => setFieldValue(fld, e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                          />
                        );
                      }
                      return (
                        <input
                          key={fld.id}
                          type="text"
                          placeholder={labelWithReq}
                          value={val}
                          onChange={(e) => setFieldValue(fld, e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                        />
                      );
                    })}

                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs font-bold leading-relaxed">
                      {safeText(
                        settings.checkoutFormConfig?.whatsappAlertText,
                        'تنبيه: إذا كان لديك شعار مصوّر (لوجو)، يرجى إرساله على الواتساب مباشرة بعد تأكيد الطلب.'
                      )}
                    </div>
                  </div>

                  {(visiblePaymentMethods.length > 0 || showPaymentNote) && (
                    <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2">
                      <div className="font-black text-xs text-blue-950 flex items-center gap-1.5">
                        <CreditCard className="w-4 h-4 text-blue-600" />
                        <span>وسائل الدفع المتاحة (اضغط على الرقم للنسخ):</span>
                      </div>
                      {visiblePaymentMethods.map((pm) => (
                        <button
                          type="button"
                          key={pm.id}
                          onClick={() => copyTextToClipboard(pm.value, `تم نسخ ${pm.label}`)}
                          title="اضغط لنسخ الرقم أو الحساب"
                          className="w-full flex items-center justify-between gap-2 bg-white hover:bg-blue-50 px-3 py-2 rounded-xl border border-blue-100 text-xs transition cursor-pointer touch-manipulation"
                        >
                          <span className="font-bold text-slate-800">{safeText(pm.label)}</span>
                          <span
                            className="font-black text-blue-700 inline-flex items-center gap-1.5"
                            dir="ltr"
                          >
                            <Copy className="w-3.5 h-3.5 text-slate-500" />
                            <span>{safeText(pm.value)}</span>
                          </span>
                        </button>
                      ))}
                      {showPaymentNote && (
                        <p className="text-xs text-slate-700 font-semibold leading-relaxed pt-0.5">
                          {paymentNoteTextValue}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="flex justify-between">
                      <span>الإجمالي قبل الخصم:</span>
                      <span className="font-bold">{cartCalculations.subtotal} ج.م</span>
                    </div>
                    {cartCalculations.couponNotice && (
                      <div className="text-xs text-amber-800 font-bold bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                        {cartCalculations.couponNotice}
                      </div>
                    )}
                    {cartCalculations.activeDiscount > 0 && (
                      <div className="flex justify-between text-emerald-700 font-bold">
                        <span>{cartCalculations.discountLabel}:</span>
                        <span>-{cartCalculations.activeDiscount} ج.م</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm sm:text-base font-black text-slate-900 pt-1.5 border-t border-slate-200">
                      <span>الصافي المطلوب:</span>
                      <span className="text-blue-600">{cartCalculations.total} ج.م</span>
                    </div>
                  </div>
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-3.5 border-t border-slate-200 bg-white">
                <button
                  type="button"
                  disabled={isSubmittingOrder}
                  onClick={handleCheckoutWhatsApp}
                  className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black text-xs sm:text-sm shadow-lg cursor-pointer touch-manipulation"
                >
                  {isSubmittingOrder
                    ? 'جاري تسجيل الطلب...'
                    : 'تأكيد الطلب وإرساله عبر واتساب'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {lastSubmittedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full p-5 sm:p-8 shadow-2xl border border-slate-200 text-center space-y-3.5 max-h-[92vh] overflow-y-auto">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg sm:text-xl font-black text-slate-900">تم تسجيل طلبك بنجاح!</h3>
              <p className="text-xs sm:text-sm text-slate-600">
                رقم الطلب:{' '}
                <span className="font-black text-blue-600">{lastSubmittedOrder.orderId}</span> •
                الإجمالي:{' '}
                <span className="font-black text-slate-900">{lastSubmittedOrder.total} ج.م</span>
              </p>
            </div>

            {lastSubmittedOrder.nextCoupon && (
              <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-950 space-y-1.5 text-xs">
                <div className="font-black">
                  {safeText(
                    settings.nextOrderCouponLabel,
                    'كوبون خصم لطلبك القادم (صالح لمرة واحدة):'
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    copyTextToClipboard(
                      lastSubmittedOrder.nextCoupon,
                      'تم نسخ كوبون الطلب القادم'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{lastSubmittedOrder.nextCoupon}</span>
                  {lastSubmittedOrder.nextCouponDesc && (
                    <span>({lastSubmittedOrder.nextCouponDesc})</span>
                  )}
                </button>
              </div>
            )}

            {(visiblePaymentMethods.length > 0 || showPaymentNote) && (
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-right space-y-2 text-xs">
                <div className="font-black text-slate-900 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>وسائل الدفع والتحويل (اضغط للنسخ):</span>
                </div>
                {visiblePaymentMethods.map((pm) => (
                  <button
                    type="button"
                    key={pm.id}
                    onClick={() => copyTextToClipboard(pm.value, `تم نسخ ${pm.label}`)}
                    title="اضغط لنسخ الرقم أو الحساب"
                    className="w-full flex items-center justify-between gap-2 bg-white hover:bg-blue-50 px-3 py-1.5 rounded-xl border border-slate-200 transition cursor-pointer"
                  >
                    <span className="font-bold text-slate-800">{safeText(pm.label)}</span>
                    <span
                      className="font-black text-blue-700 inline-flex items-center gap-1.5"
                      dir="ltr"
                    >
                      <Copy className="w-3.5 h-3.5 text-slate-500" />
                      <span>{safeText(pm.value)}</span>
                    </span>
                  </button>
                ))}
                {showPaymentNote && (
                  <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-bold leading-relaxed">
                    {paymentNoteTextValue}
                  </div>
                )}
              </div>
            )}

            <div className="p-2.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950 font-bold leading-relaxed">
              إذا لم يفتح تطبيق الواتساب تلقائياً، اضغط على الزر الأخضر بالأسفل لإرسال تفاصيل طلبك والشعار الخاص بك فوراً:
            </div>
            <a
              href={lastSubmittedOrder.waUrl}
              target="_blank"
              rel="noreferrer"
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm shadow-lg flex items-center justify-center gap-2 transition"
            >
              <MessageCircle className="w-5 h-5" />
              <span>فتح واتساب الآن لإرسال الطلب والشعار</span>
            </a>
            <button
              type="button"
              onClick={() => setLastSubmittedOrder(null)}
              className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
            >
              إغلاق النافذة
            </button>
          </div>
        </div>
      )}

      {isContactModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full p-5 sm:p-7 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900">
                    تواصل مع {settings.platformName}
                  </h3>
                  <p className="text-xs text-slate-600">اختر وسيلة التواصل المناسبة لك</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsContactModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 text-slate-700 cursor-pointer touch-manipulation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <a
                href={`https://wa.me/${String(settings.whatsappNumber || '').replace(/\D/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="w-full p-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm flex items-center justify-between shadow-sm transition"
              >
                <span className="flex items-center gap-2">
                  <MessageCircle className="w-4 h-4" />
                  <span>محادثة واتساب مباشرة ({settings.vodafoneCashNumber})</span>
                </span>
                <ExternalLink className="w-4 h-4" />
              </a>

              {safeSocialLinks.map((soc) => (
                <a
                  key={soc.id}
                  href={soc.url}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full p-3 rounded-2xl bg-slate-50 hover:bg-blue-50 border border-slate-200 text-slate-800 hover:text-blue-700 font-bold text-xs sm:text-sm flex items-center justify-between transition"
                >
                  <span className="flex items-center gap-2">
                    {renderSocialIcon(`${soc.label} ${soc.url}`)}
                    <span>{safeText(soc.label)}</span>
                  </span>
                  <ExternalLink className="w-4 h-4 text-slate-500" />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {isAdminModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full p-5 sm:p-8 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900">دخول لوحة الإدارة</h3>
                  <p className="text-xs text-slate-600">مخصص لمدير المنصة فقط</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAdminModalOpen(false);
                  setShowAdminPin(false);
                }}
                className="p-1.5 rounded-xl bg-slate-100 text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleGoogleAdminSignIn}
              className="w-full py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>تسجيل الدخول بحساب جوجل للمدير (موصى به)</span>
            </button>

            <form onSubmit={handleAdminLogin} className="space-y-3">
              <div className="relative">
                <input
                  type={showAdminPin ? 'text' : 'password'}
                  required
                  value={adminPinInput}
                  onChange={(e) => setAdminPinInput(e.target.value)}
                  placeholder="أدخل رمز المرور الخاص بالإدارة..."
                  className="w-full pl-11 pr-3.5 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs sm:text-sm outline-none focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPin((prev) => !prev)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-900 p-1 cursor-pointer"
                  title={showAdminPin ? 'إخفاء رمز المرور' : 'إظهار رمز المرور'}
                >
                  {showAdminPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm shadow cursor-pointer"
              >
                دخول لوحة التحكم
              </button>
            </form>
          </div>
        </div>
      )}

      {previewProduct && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div
            className={`bg-white overflow-hidden shadow-2xl border border-slate-200 flex flex-col ${
              isSampleFullscreen
                ? 'fixed inset-0 w-full h-full rounded-none z-[60]'
                : 'rounded-2xl sm:rounded-3xl max-w-5xl w-full my-auto max-h-[94vh]'
            }`}
          >
            <div className="bg-slate-900 text-white px-4 sm:px-6 py-3 flex items-center justify-between shrink-0 gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-4 h-4 text-amber-400 shrink-0" />
                <h3 className="font-black text-xs sm:text-base truncate">
                  {safeText(previewProduct.title)}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    copyTextToClipboard(
                      getProductShareUrl(previewProduct),
                      'تم نسخ رابط المذكرة'
                    )
                  }
                  className="px-2.5 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer touch-manipulation"
                >
                  <Copy className="w-3.5 h-3.5 text-amber-300" />
                  <span>نسخ الرابط</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsSampleFullscreen((prev) => !prev)}
                  className="px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 hover:bg-amber-300 text-xs font-black cursor-pointer touch-manipulation"
                >
                  {isSampleFullscreen ? 'تصغير العرض' : 'ملء الشاشة'}
                </button>
                <button
                  type="button"
                  onClick={closeProductPreview}
                  className="p-1.5 rounded-xl bg-white/15 text-white cursor-pointer touch-manipulation"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-3.5 sm:p-6 space-y-4 overflow-y-auto flex-1">
              {(() => {
                const rawCover = previewProduct.coverImage || previewProduct.coverUrl || '';
                const allGallery = [
                  ...(rawCover ? [rawCover] : []),
                  ...(Array.isArray(previewProduct.sampleImages) ? previewProduct.sampleImages : [])
                ].map((u) => resolveDirectImageUrl(u));

                const rawSamplePdf = String(previewProduct.samplePdfUrl || '').trim();
                const samplePdfEmbedUrl = resolveGithubSamplePdfUrl(rawSamplePdf);
                const hasImages = allGallery.length > 0;
                const hasSamplePdf = Boolean(samplePdfEmbedUrl);
                const activeView =
                  previewMode === 'pdf' && hasSamplePdf
                    ? 'pdf'
                    : previewMode === 'images' && hasImages
                    ? 'images'
                    : hasSamplePdf && (previewProduct.sampleImages || []).length === 0
                    ? 'pdf'
                    : hasImages
                    ? 'images'
                    : hasSamplePdf
                    ? 'pdf'
                    : 'none';

                return (
                  <div className="space-y-2.5">
                    {hasImages && hasSamplePdf && (
                      <div className="flex items-center gap-2 p-1 rounded-2xl bg-slate-100 border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setPreviewMode('pdf')}
                          className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                            activeView === 'pdf'
                              ? 'bg-rose-600 text-white shadow-sm'
                              : 'text-slate-700 hover:bg-white'
                          }`}
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>ملف PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewMode('images')}
                          className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                            activeView === 'images'
                              ? 'bg-blue-600 text-white shadow-sm'
                              : 'text-slate-700 hover:bg-white'
                          }`}
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>صور المعاينة ({allGallery.length})</span>
                        </button>
                      </div>
                    )}

                    {activeView === 'pdf' && hasSamplePdf && (
                      <div className="rounded-2xl border border-slate-200 bg-slate-900 text-white overflow-hidden">
                        <div className="hidden md:block">
                          <div className="flex items-center justify-between px-4 py-2.5 bg-slate-950 border-b border-white/10 text-xs">
                            <span className="font-bold text-slate-200 flex items-center gap-1.5">
                              <FileText className="w-4 h-4 text-rose-400" />
                              <span>معاينة ملف PDF بالعرض الكامل</span>
                            </span>
                            <a
                              href={samplePdfEmbedUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black transition"
                            >
                              <span>فتح في نافذة جديدة</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                          <iframe
                            src={samplePdfEmbedUrl}
                            title={`معاينة ${safeText(previewProduct.title)}`}
                            className={`w-full bg-white border-0 ${
                              isSampleFullscreen ? 'h-[82vh]' : 'h-[650px]'
                            }`}
                          />
                        </div>

                        <div className="md:hidden p-5 text-center space-y-3">
                          <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-400/30 text-rose-300 flex items-center justify-center mx-auto">
                            <FileText className="w-6 h-6" />
                          </div>
                          <div className="space-y-1">
                            <div className="text-sm font-black">
                              ملف عينة PDF جاهز للفتح المباشر
                            </div>
                            <p className="text-xs text-slate-300">
                              سيتم فتح الملف في نافذة مستقلة لعرضه أو حفظه على هاتفك بوضوح
                            </p>
                          </div>
                          <a
                            href={samplePdfEmbedUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs shadow-lg transition"
                          >
                            <span>فتح ملف PDF</span>
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        </div>
                      </div>
                    )}

                    {activeView === 'images' && hasImages && (
                      <>
                        <div
                          onTouchStart={(e) => {
                            touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
                          }}
                          onTouchEnd={(e) => {
                            const startX = touchStartXRef.current;
                            const endX = e.changedTouches?.[0]?.clientX ?? null;
                            touchStartXRef.current = null;
                            if (startX === null || endX === null || allGallery.length <= 1) return;
                            const diff = endX - startX;
                            if (Math.abs(diff) > 35) {
                              if (diff > 0) {
                                setActiveSampleIndex((prev) =>
                                  prev > 0 ? prev - 1 : allGallery.length - 1
                                );
                              } else {
                                setActiveSampleIndex((prev) =>
                                  prev < allGallery.length - 1 ? prev + 1 : 0
                                );
                              }
                            }
                          }}
                          className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-950 flex items-center justify-center select-none touch-pan-y"
                        >
                          <img
                            src={allGallery[activeSampleIndex] || allGallery[0]}
                            alt={safeText(previewProduct.title)}
                            className={`w-full object-contain mx-auto transition-all pointer-events-none ${
                              isSampleFullscreen ? 'max-h-[72vh]' : 'max-h-72 sm:max-h-96'
                            }`}
                          />
                          {renderDiscountBadge(previewProduct)}

                          {allGallery.length > 1 && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveSampleIndex((prev) =>
                                    prev > 0 ? prev - 1 : allGallery.length - 1
                                  )
                                }
                                className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-slate-900 shadow-lg flex items-center justify-center cursor-pointer touch-manipulation z-10"
                              >
                                <ChevronRight className="w-5 h-5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveSampleIndex((prev) =>
                                    prev < allGallery.length - 1 ? prev + 1 : 0
                                  )
                                }
                                className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-slate-900 shadow-lg flex items-center justify-center cursor-pointer touch-manipulation z-10"
                              >
                                <ChevronLeft className="w-5 h-5" />
                              </button>
                              <span className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-slate-900/85 text-white text-xs font-black z-10">
                                صفحة {activeSampleIndex + 1} من {allGallery.length}
                              </span>
                            </>
                          )}
                        </div>
                        {allGallery.length > 1 && (
                          <div className="flex gap-2 overflow-x-auto pb-1">
                            {allGallery.map((img, idx) => (
                              <button
                                type="button"
                                key={idx}
                                onClick={() => setActiveSampleIndex(idx)}
                                className={`w-14 h-16 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer touch-manipulation ${
                                  activeSampleIndex === idx
                                    ? 'border-blue-600'
                                    : 'border-transparent opacity-70'
                                }`}
                              >
                                <img
                                  src={img}
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}

                    {activeView === 'none' && (
                      <div className="p-4 rounded-2xl bg-slate-100 border border-slate-200 text-center text-xs text-slate-700 font-bold">
                        لا توجد عينة PDF مرفوعة لهذه المذكرة حالياً.
                      </div>
                    )}
                  </div>
                );
              })()}

              {settings.generalNoticePosition === 'top' && renderGeneralNoticeBox()}
              {settings.tipNoticePosition === 'above-desc' &&
                renderProductTipBox(previewProduct.tipText, false)}

              <div className="space-y-1.5">
                <h4 className="text-base sm:text-xl font-black text-slate-900">
                  {safeText(previewProduct.title)}
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {safeText(previewProduct.description)}
                </p>
              </div>

              {(settings.tipNoticePosition === 'below-desc' || !settings.tipNoticePosition) &&
                renderProductTipBox(previewProduct.tipText, false)}

              {(settings.generalNoticePosition === 'bottom' || !settings.generalNoticePosition) &&
                renderGeneralNoticeBox()}

              {settings.tipNoticePosition === 'before-actions' &&
                renderProductTipBox(previewProduct.tipText, false)}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-slate-100">
                <div>
                  <span className="text-xl sm:text-2xl font-black text-blue-600">
                    {previewProduct.price} ج.م
                  </span>
                  {Number(previewProduct.oldPrice) > Number(previewProduct.price) && (
                    <span className="text-xs sm:text-sm text-slate-500 line-through mr-2">
                      {previewProduct.oldPrice} ج.م
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {previewProduct.driveSampleUrl && (
                    <a
                      href={previewProduct.driveSampleUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-black inline-flex items-center gap-1 hover:bg-emerald-100"
                    >
                      <span>معاينة Google Drive</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      addToCart(previewProduct, 'product');
                      closeProductPreview();
                    }}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-black shadow cursor-pointer"
                  >
                    اطلبها مخصصة باسمك
                  </button>
                </div>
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
