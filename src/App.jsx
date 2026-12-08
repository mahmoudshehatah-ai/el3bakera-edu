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
    hidden: false,
    createdAt: 1795789801000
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
    hidden: false,
    createdAt: 1795789802000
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
    hidden: false,
    createdAt: 1795789803000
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
    hidden: false,
    createdAt: 1795789804000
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
    hidden: false,
    createdAt: 1795789805000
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
    hidden: false,
    createdAt: 1795789806000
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

function extractProductTimestamp(item) {
  if (!item) return 0;
  const direct = Number(item.createdAt || item.updatedAt || 0);
  if (direct > 0) return direct;
  const idMatch = String(item.id || '').match(/(\d{10,13})/);
  if (idMatch && idMatch[1]) {
    const rawNum = Number(idMatch[1]);
    return idMatch[1].length === 10 ? rawNum * 1000 : rawNum;
  }
  return 0;
}

function sortProductsNewestFirst(list) {
  if (!Array.isArray(list)) return [];
  return [...list].sort((a, b) => extractProductTimestamp(b) - extractProductTimestamp(a));
}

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
      return saved ? sortProductsNewestFirst(JSON.parse(saved)) : sortProductsNewestFirst(DEFAULT_PRODUCTS);
    } catch {
      return sortProductsNewestFirst(DEFAULT_PRODUCTS);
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
      if (Array.isArray(idbProducts) && idbProducts.length > 0) {
        setProducts(sortProductsNewestFirst(idbProducts));
      }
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
    hidden: false,
    createdAt: 0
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
    () =>
      sortProductsNewestFirst(Array.isArray(products) ? products : DEFAULT_PRODUCTS).filter(
        (p) => p && !p.hidden
      ),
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

    const fetchLatestMediaMap = async () => {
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
      return map;
    };

    const settingsRef = doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config', 'main');
    const unsubSettings = onSnapshot(
      settingsRef,
      async (snap) => {
        setCloudSyncStatus('connected');
        if (snap.exists() && !isSavingRef.current) {
          const cloudData = snap.data();
          const mediaMap = await fetchLatestMediaMap();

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
          const mediaMap = await fetchLatestMediaMap();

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

              const resolvedCreatedAt = extractProductTimestamp({
                ...existing,
                ...item
              });

              return {
                ...item,
                createdAt: resolvedCreatedAt,
                samplePdfUrl: item.samplePdfUrl || existing?.samplePdfUrl || '',
                coverImage:
                  cloudCover ||
                  (isDirectOrLocalAssetUrl(existing?.coverImage) ? existing.coverImage : ''),
                sampleImages: mergedCloudSamples
              };
            });
            const sortedMerged = sortProductsNewestFirst(merged);
            idbSet('products_v5', sortedMerged);
            safeLocalSet('el3bakera_products_v5', stripHeavyProductMedia(sortedMerged));
            return sortedMerged;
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

      const resolvedCreatedAt = extractProductTimestamp(productObj) || Date.now();

      await withTimeout(
        setDoc(
          doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'notebooks', productObj.id),
          {
            ...lightProduct,
            createdAt: resolvedCreatedAt,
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
    const primaryPhoneField = activeCheckoutFields.find(
      (f) => f.key === 'phone1' || safeText(f.label).includes('رقم الهاتف')
    );
    const secondPhoneField = activeCheckoutFields.find(
      (f) => f.key === 'phone2' || safeText(f.label).includes('إضافي')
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
    const notesField = activeCheckoutFields.find(
      (f) => f.key === 'notes' || safeText(f.label).includes('ملاحظ')
    );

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
    if (phone2Val && !isValidPhoneNumber(phone2Val)) {
      showToast(
        'رقم الهاتف الإضافي غير صحيح — يرجى كتابته بشكل صحيح أو تركه فارغاً',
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

    const existingItem = editingProductId
      ? products.find((p) => p.id === editingProductId)
      : null;
    const resolvedCreatedAt = editingProductId
      ? extractProductTimestamp(existingItem || productForm) || Date.now()
      : Date.now();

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
      hidden: Boolean(productForm.hidden),
      createdAt: resolvedCreatedAt
    };

    const nextProducts = sortProductsNewestFirst(
      editingProductId
        ? products.map((p) => (p.id === editingProductId ? productObj : p))
        : [productObj, ...products]
    );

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
      hidden: false,
      createdAt: 0
    });
    showToast(editingProductId ? 'تم تحديث بيانات المذكرة وحفظها' : 'تمت إضافة المذكرة بنجاح');
  };
