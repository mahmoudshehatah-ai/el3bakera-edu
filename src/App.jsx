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
  { id: 'tier_2', minItems: 2, title: 'عرض مذكرتين فأكثر', description: 'خصم تلقائي عند طلب مذكرتين أو أكثر في السلة', conditionsText: 'يسري تلقائياً عند وجود مذكرتين أو أكثر في السلة', discountType: 'percent', discountValue: 15, maxDiscount: 150, couponAndBulkMode: 'highest_only', enabled: true },
  { id: 'tier_3', minItems: 3, title: 'عرض 3 مذكرات فأكثر', description: 'توفير أكبر عند اختيار 3 مذكرات أو أكثر', conditionsText: 'يسري تلقائياً عند وجود 3 مذكرات أو أكثر في السلة', discountType: 'percent', discountValue: 20, maxDiscount: 220, couponAndBulkMode: 'highest_only', enabled: true },
  { id: 'tier_4', minItems: 4, title: 'عرض 4 مذكرات فأكثر', description: 'خصم مضاعف للطلبات الكبيرة (4 مذكرات أو أكثر)', conditionsText: 'يسري تلقائياً عند وجود 4 مذكرات أو أكثر في السلة', discountType: 'fixed', discountValue: 120, maxDiscount: 0, couponAndBulkMode: 'highest_only', enabled: false }
];

const DEFAULT_CHECKOUT_FIELDS = [
  { id: 'fld_teacher', key: 'teacherName', label: 'اسم المعلم بالكامل', placeholder: 'اسم المعلم بالكامل', type: 'text', required: true, visible: true },
  { id: 'fld_phone1', key: 'phone1', label: 'رقم الهاتف الأساسي (واتساب)', placeholder: 'رقم الهاتف الأساسي (واتساب)', type: 'text', required: true, visible: true },
  { id: 'fld_series', key: 'seriesName', label: 'اسم السلسلة', placeholder: 'اسم السلسلة (اختياري)', type: 'text', required: false, visible: true },
  { id: 'fld_phone2', key: 'phone2', label: 'رقم هاتف إضافي', placeholder: 'رقم هاتف إضافي (اختياري)', type: 'text', required: false, visible: true },
  { id: 'fld_logo', key: 'textLogo', label: 'الشعار النصي المطلوب طباعته', placeholder: 'الشعار النصي المطلوب طباعته على المذكرة', type: 'text', required: false, visible: true },
  { id: 'fld_notes', key: 'notes', label: 'ملاحظات إضافية للتصميم', placeholder: 'ملاحظات إضافية للتصميم...', type: 'textarea', required: false, visible: true }
];

const DEFAULT_PAYMENT_METHODS = [
  { id: 'pm_vf', label: 'فودافون كاش', value: '01068481536', visible: true },
  { id: 'pm_instapay', label: 'إنستا باي (InstaPay)', value: '', visible: false },
  { id: 'pm_wepay', label: 'وي باي (WE Pay)', value: '', visible: false }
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
  heroSubtitle: 'نوفر للمعلمين مذكرات دراسية منسقة ومحدثة وفق أحدث المناهج بصيغة PDF عالية الدقة، مع إضافة اسم المعلم، رقم الهاتف، والشعار الخاص به على الغلاف وجميع الصفحات.',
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
  generalNoticeText: '• يتم تسليم المذكرة بصيغة PDF عالية الدقة جاهزة للطباعة ببيانات المعلم الخاصة دون أي بيانات تخصنا.\n• تُوضع العلامة المائية باسم المعلم أو اسم السلسلة الخاص به على كافة الصفحات، وغير متاح إرسال المذكرات بدونها.',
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
  paymentNoteText: 'يرجى إرسال صورة إيصال التحويل أو الشعار الخاص بك على الواتساب مباشرة بعد تأكيد الطلب.',
  whatsappMessageTemplate: DEFAULT_WHATSAPP_TEMPLATE,
  deliveredRevenueRecorded: 0,
  deliveredRevenueOffset: 0,
  deliveredCountRecorded: 0,
  nextOrderCouponEnabled: true,
  nextOrderCouponMinItems: 1,
  nextOrderCouponDiscountType: 'percent',
  nextOrderCouponValue: 10,
  nextOrderCouponMaxDiscount: 150,
  nextOrderCouponLabel: 'كوبون خصم لطلبك القادم (يُفعّل بعد تأكيد استلام الطلب):',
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
    { id: 'wn_1', badge: 'إضافة حديثة', title: 'تحديث بنوك المراجعة وبوكليتات الامتحانات', desc: 'مراجعة شاملة مطابقة لأحدث المواصفات مع إمكانية التخصيص الكامل باسمك وشعارك.', dateText: 'محدّث الآن', placement: 'after_categories' },
    { id: 'wn_2', badge: 'عروض للمعلمين', title: 'عروض تعدد المذكرات التلقائية داخل السلة', desc: 'احصل على خصم تلقائي عند طلب أكثر من مذكرة مع إمكانية إضافة شعارك النصي أو إرساله عبر واتساب.', dateText: 'ساري حالياً', placement: 'after_categories' }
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
    { id: 'cat_term1', name: 'مذكرات الفصل الدراسي الأول', subtitle: 'شرح وتدريبات وبنوك مراجعة شاملة', coverImage: '' },
    { id: 'cat_term2', name: 'مذكرات الفصل الدراسي الثاني', subtitle: 'منسقة ومحدثة وفق أحدث مواصفات الوزارة', coverImage: '' },
    { id: 'cat_courses', name: 'كورسات التأسيس والمراجعات النهائية', subtitle: 'بناء مهارات الطلاب من الصفر حتى الإتقان', coverImage: '' }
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
    { id: 'tr_1', title: 'محتوى متكامل ومطابق لأحدث المواصفات', desc: 'مذكرات منسقة باحترافية وتشمل أسئلة الكتاب المدرسي والتقييمات.' },
    { id: 'tr_2', title: 'تخصيص كامل باسمك ورقم هاتفك وشعارك', desc: 'نضع بياناتك الخاصة على الغلاف وجميع الصفحات كعلامة مائية احترافية.' },
    { id: 'tr_3', title: 'جاهزة للطباعة الفورية بصيغة PDF', desc: 'ملفات عالية الدقة ومُراجعة لغوياً وفنياً لتوفير وقتك ومجهودك.' }
  ],
  upcomingVisible: true,
  upcomingHeading: 'مذكرات وبنوك أسئلة قيد التجهيز والإصدار قريباً',
  upcomingSubheading: 'نعمل حالياً على إعداد وتنسيق هذه الإصدارات لتكون متاحة للحجز والتخصيص قريباً',
  upcomingNotebooks: [
    { id: 'up_1', title: 'مذكرة المراجعة النهائية للصف الأول الثانوي', stage: 'المرحلة الثانوية', status: 'جاري التجهيز والتنسيق', expectedDate: 'متاحة الآن', showDate: true, placement: 'after_latest' },
    { id: 'up_2', title: 'البوسترات', stage: 'المرحلة الإعدادية', status: 'جاري التجهيز والتنسيق', expectedDate: '7-12', showDate: true, placement: 'after_latest' }
  ],
  testimonialsTitle: 'آراء وتقييمات المعلمين في مذكراتنا',
  testimonials: [
    { id: 'rev_1', teacherName: 'أ/ محمود عبد الرحمن', role: 'معلم أول لغة عربية', text: 'مذكرات منسقة باحترافية عالية جداً وتغني الطالب عن أي مصدر خارجي، والتخصيص بالاسم والشعار ممتاز.', image: '' },
    { id: 'rev_2', teacherName: 'أ/ سارة السيد', role: 'معلمة لغة عربية للمرحلة الإعدادية', text: 'سرعة في التسليم وجودة طباعة مبهرة، وبنوك المراجعة شاملة لكل أسئلة التقييمات والكتاب المدرسي.', image: '' }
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
    whatsappAlertText: 'تنبيه: إذا كان لديك شعار مصوّر (لوجو)، يرجى إرساله على الواتساب مباشرة بعد تأكيد الطلب، ويمكنك كتابة شعارك النصي أو اسم السلسلة هنا.'
  }
};

const DEFAULT_PRODUCTS = [
  { id: 'nb_1795789801', title: 'بنك مراجعة الصف الثالث الإعدادي', subject: 'اللغة العربية', stageId: 'stg_prep', gradeId: 'grd_1795789580003', categoryId: 'cat_term1', pagesCount: 109, price: 199, oldPrice: 250, badgeText: 'الخيار الأفضل للمراجعة وتهيئة الطالب قبل الامتحان', tipText: 'ملاحظة: للمراجعة المُثلى اطلبها مع بوكليت الاختبارات', description: 'بنك المراجعة يشمل: تدريبات مكثفة تحاكي أسئلة الامتحان بعدد صفحات 109 صفحة، ويضم أسئلة الكتاب المدرسي وكتاب التقييمات منسقة بشكل احترافي، المذكرة مجابة بالكامل.', driveSampleUrl: 'https://drive.google.com/drive/folders/1-sample-prep3', samplePdfUrl: '', coverImage: '', coverUrl: '', sampleImages: [], hidden: false }
];

const DEFAULT_BUNDLES = [
  { id: 'bnd_prep_master', title: 'باقة مراجعات التقفيل الشاملة للمرحلة الإعدادية', subtitle: 'تشمل بنوك المراجعة وبوكليتات الامتحانات النهائية للصفوف الأول والثاني والثالث الإعدادي مخصصة بالكامل باسمك وشعارك.', price: 649, originalPrice: 895, badge: 'وفر 246 ج.م', productIds: ['nb_1795789801'], coverImage: '' }
];

const DEFAULT_COUPONS = [
  { id: 'cp_next15', code: 'NEXT15', discountPercent: 15, maxDiscount: 200, usageCount: 0, active: true },
  { id: 'cp_vip7906', code: 'VIP7906', discountPercent: 20, maxDiscount: 250, usageCount: 0, active: true }
];

function safeText(val, fallback = '') {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string' || typeof val === 'number') return String(val);
  if (typeof val === 'object') return val.name || val.title || val.label || fallback;
  return fallback;
}

function extractOrderDetails(ord) {
  const extra = ord?.extraFields && typeof ord.extraFields === 'object' ? ord.extraFields : {};
  const extraEntries = Object.entries(extra);
  const findExtraByHint = (hints) => {
    for (const [k, v] of extraEntries) {
      const lowerK = String(k || '').toLowerCase();
      if (hints.some((h) => lowerK.includes(h)) && String(v || '').trim()) return String(v).trim();
    }
    return '';
  };
  const teacherName = String(ord?.teacherName || '').trim() || findExtraByHint(['teacher', 'name', 'اسم']) || 'غير محدد';
  const seriesName = String(ord?.seriesName || '').trim() || findExtraByHint(['series', 'سلسلة']) || 'غير محدد';
  const phone1 = String(ord?.phone1 || '').trim() || findExtraByHint(['phone1', 'primary', 'هاتف', 'تليفون', 'واتساب']) || 'غير محدد';
  const hasDigitsPhone = (str) => String(str || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '').length >= 7;
  const phonesList = [];
  if (String(ord?.phone1 || '').trim()) phonesList.push(String(ord.phone1).trim());
  const secondPhoneDirect = String(ord?.phone2 || '').trim();
  if (secondPhoneDirect && hasDigitsPhone(secondPhoneDirect) && !phonesList.includes(secondPhoneDirect)) phonesList.push(secondPhoneDirect);
  for (const [k, v] of extraEntries) {
    const valStr = String(v || '').trim();
    if (!valStr || !hasDigitsPhone(valStr)) continue;
    const lowerK = String(k || '').toLowerCase();
    if ((lowerK.includes('phone') || lowerK.includes('tel') || lowerK.includes('هاتف') || lowerK.includes('phone2') || lowerK.includes('fld_phone2')) && !phonesList.includes(valStr)) phonesList.push(valStr);
  }
  if (phonesList.length === 0 && phone1 !== 'غير محدد') phonesList.push(phone1);
  const logoImage = String(ord?.logoDataUrl || ord?.logoImage || ord?.logoUrl || '').trim() || findExtraByHint(['logo', 'شعار']) || '';
  const textLogo = String(ord?.textLogo || '').trim() || (!logoImage.startsWith('data:image') && !logoImage.startsWith('http') && !logoImage.startsWith('/') ? logoImage : '') || 'غير محدد';
  const logoImgSrc = logoImage.startsWith('data:image') || logoImage.startsWith('http') || logoImage.startsWith('/') ? logoImage : '';
  const notes = String(ord?.notes || '').trim() || findExtraByHint(['note', 'comment', 'ملاحظ']) || '';
  return { teacherName, seriesName, phone1, phonesList, textLogo, logoImgSrc, notes };
}

function renderSocialIcon(labelOrUrl = '') {
  const txt = String(labelOrUrl || '').toLowerCase();
  if (txt.includes('whatsapp') || txt.includes('wa.me') || txt.includes('واتساب')) return <MessageCircle className="w-4 h-4 text-emerald-500 shrink-0" />;
  if (txt.includes('facebook') || txt.includes('fb.com') || txt.includes('فيسبوك')) return <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-black text-xs inline-flex items-center justify-center shrink-0 leading-none">f</span>;
  if (txt.includes('telegram') || txt.includes('t.me') || txt.includes('تيليجرام')) return <Send className="w-4 h-4 text-sky-500 shrink-0" />;
  return <ExternalLink className="w-4 h-4 text-amber-500 shrink-0" />;
}

function formatOrderDateSafe(rawDate) {
  if (!rawDate) return 'تاريخ غير محدد';
  try {
    const parsed = typeof rawDate === 'object' && typeof rawDate.toDate === 'function' ? rawDate.toDate() : new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) return 'تاريخ غير محدد';
    return parsed.toLocaleString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch { return 'تاريخ غير محدد'; }
}

function isLogoRecordOrder(ord) {
  if (!ord) return true;
  const idStr = String(ord.id || '').toLowerCase();
  const typeStr = String(ord.recordType || ord.type || '').toLowerCase();
  if (idStr.includes('_logo_') || typeStr.includes('logo')) return true;
  const hasItems = Array.isArray(ord.items) && ord.items.length > 0;
  const hasTeacherOrPhone = Boolean(String(ord.teacherName || '').trim() || String(ord.phone1 || '').trim());
  return !hasItems && !hasTeacherOrPhone && (ord.logoDataUrl || ord.logoUrl || ord.isLogoOnly);
}

function normalizeItems(rawList, fallbackList, prefix) {
  if (!Array.isArray(rawList) || rawList.length === 0) return fallbackList;
  return rawList.map((item, idx) => typeof item === 'string' ? { id: `${prefix}_${idx}`, name: item } : { ...item, id: item.id || `${prefix}_${idx}`, name: safeText(item.name || item.title || item.label, `عنصر ${idx + 1}`) });
}

function isDirectOrLocalAssetUrl(url) {
  const trimmed = String(url || '').trim();
  return trimmed.startsWith('http') || trimmed.startsWith('/') || trimmed.startsWith('images/') || trimmed.startsWith('samples/');
}

function resolveDirectImageUrl(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  if (trimmed.startsWith('images/') || trimmed.startsWith('samples/')) return `/${trimmed}`;
  const driveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveMatch && driveMatch[1]) return `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
  const openIdMatch = trimmed.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
  if (openIdMatch && openIdMatch[1]) return `https://lh3.googleusercontent.com/d/${openIdMatch[1]}`;
  return trimmed;
}

const IDB_NAME = 'el3bakera_persistent_db';
const IDB_STORE = 'kv_store';

function idbSet(key, val) {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE); };
      req.onsuccess = () => { const tx = req.result.transaction(IDB_STORE, 'readwrite'); tx.objectStore(IDB_STORE).put(val, key); tx.oncomplete = () => resolve(true); tx.onerror = () => resolve(false); };
      req.onerror = () => resolve(false);
    } catch { resolve(false); }
  });
}

function idbGet(key) {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE); };
      req.onsuccess = () => { const tx = req.result.transaction(IDB_STORE, 'readonly'); const getReq = tx.objectStore(IDB_STORE).get(key); getReq.onsuccess = () => resolve(getReq.result ?? null); getReq.onerror = () => resolve(null); };
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

function MuzakkiratiPlatformContent() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState(() => { try { return localStorage.getItem('el3bakera_active_tab') || 'home'; } catch { return 'home'; } });
  const [tabHistory, setTabHistory] = useState(() => { try { const initial = localStorage.getItem('el3bakera_active_tab') || 'home'; return initial === 'home' ? ['home'] : ['home', initial]; } catch { return ['home']; } });
  const [settings, setSettings] = useState(() => { try { const saved = localStorage.getItem('el3bakera_settings_v5'); return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS; } catch { return DEFAULT_SETTINGS; } });
  useEffect(() => { document.title = `${safeText(settings.platformName, 'العباقرة للمذكرات التعليمية').trim()} — مذكرات دراسية احترافية باسمك وشعارك`; }, [settings.platformName]);
  const [products, setProducts] = useState(() => { try { const saved = localStorage.getItem('el3bakera_products_v5'); return saved ? JSON.parse(saved) : DEFAULT_PRODUCTS; } catch { return DEFAULT_PRODUCTS; } });
  const [bundles, setBundles] = useState(() => { try { const saved = localStorage.getItem('el3bakera_bundles_v5'); return saved ? JSON.parse(saved) : DEFAULT_BUNDLES; } catch { return DEFAULT_BUNDLES; } });
  const [coupons, setCoupons] = useState(() => { try { const saved = localStorage.getItem('el3bakera_coupons_v5'); return saved ? JSON.parse(saved) : DEFAULT_COUPONS; } catch { return DEFAULT_COUPONS; } });
  const [orders, setOrders] = useState([]);
  const [seenOrderIds, setSeenOrderIds] = useState(() => { try { const raw = localStorage.getItem('el3bakera_seen_orders'); return raw ? JSON.parse(raw) : []; } catch { return []; } });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStage, setSelectedStage] = useState('all');
  const [selectedGrade, setSelectedGrade] = useState('all');
  const [previewProduct, setPreviewProduct] = useState(null);
  const [isSampleFullscreen, setIsSampleFullscreen] = useState(false);
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const isSubmittingOrderRef = useRef(false);
  const [lastSubmittedOrder, setLastSubmittedOrder] = useState(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [customerForm, setCustomerForm] = useState({ teacherName: '', phone1: '', seriesName: '', phone2: '', textLogo: '', notes: '' });
  const [dynamicFieldValues, setDynamicFieldValues] = useState({});
  const [trackPhone, setTrackPhone] = useState('');
  const [trackOrderId, setTrackOrderId] = useState('');
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(() => { try { if (localStorage.getItem('el3bakera_explicit_logout') === 'true') return false; return localStorage.getItem('el3bakera_admin_auth') === 'true'; } catch { return false; } });
  const [adminPinInput, setAdminPinInput] = useState('');
  const [showAdminPin, setShowAdminPin] = useState(false);
  const [adminSubTab, setAdminSubTab] = useState('orders');
  const logoTapCountRef = useRef(0);
  const logoTapTimerRef = useRef(null);
  const isSavingRef = useRef(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState('checking');
  const [toast, setToast] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const activeCheckoutFields = useMemo(() => (Array.isArray(settings.checkoutFields) && settings.checkoutFields.length > 0 ? settings.checkoutFields.filter((f) => f && f.visible !== false) : DEFAULT_CHECKOUT_FIELDS), [settings.checkoutFields]);
  const effectivePaymentMethods = useMemo(() => {
    const rawList = Array.isArray(settings.paymentMethods) && settings.paymentMethods.length > 0 ? settings.paymentMethods : DEFAULT_PAYMENT_METHODS;
    return rawList.map((pm, idx) => (idx === 0 && !String(pm.value || '').trim() && settings.vodafoneCashNumber ? { ...pm, value: String(settings.vodafoneCashNumber).trim() } : pm));
  }, [settings.paymentMethods, settings.vodafoneCashNumber]);
  const visiblePaymentMethods = useMemo(() => effectivePaymentMethods.filter((pm) => pm && pm.visible !== false && String(pm.value || '').trim()), [effectivePaymentMethods]);
  const paymentNoteTextValue = safeText(settings.paymentNoteText, 'يرجى إرسال صورة إيصال التحويل أو الشعار الخاص بك على الواتساب مباشرة بعد تأكيد الطلب.').trim();
  const showPaymentNote = settings.paymentNoteEnabled !== false && Boolean(paymentNoteTextValue);

  const cleanOrders = useMemo(() => {
    const filtered = (Array.isArray(orders) ? orders : []).filter((o) => !isLogoRecordOrder(o));
    filtered.sort((a, b) => (new Date(b.createdAt || 0).getTime() || 0) - (new Date(a.createdAt || 0).getTime() || 0));
    return filtered;
  }, [orders]);

  const deliveredOrders = useMemo(() => cleanOrders.filter((o) => String(o.status || '').includes('تم التسليم')), [cleanOrders]);
  const undeliveredOrders = useMemo(() => cleanOrders.filter((o) => !String(o.status || '').includes('تم التسليم')), [cleanOrders]);
  const deliveredRevenueTotal = useMemo(() => Math.max(0, Math.max(Number(settings.deliveredRevenueRecorded || 0), deliveredOrders.reduce((sum, o) => sum + Number(o.total || 0), 0)) - Number(settings.deliveredRevenueOffset || 0)), [deliveredOrders, settings.deliveredRevenueRecorded, settings.deliveredRevenueOffset]);
  const deliveredOrdersDisplayCount = useMemo(() => Math.max(Number(settings.deliveredCountRecorded || 0), deliveredOrders.length), [deliveredOrders.length, settings.deliveredCountRecorded]);

  const isOrderNew = (ord) => { if (!ord || !ord.id || seenOrderIds.includes(ord.id)) return false; const st = String(ord.status || ''); return st.includes('جديد') || st.includes('قيد المراجعة'); };
  const newOrdersCount = useMemo(() => (!isAdminAuthenticated ? 0 : cleanOrders.filter((o) => isOrderNew(o)).length), [cleanOrders, seenOrderIds, isAdminAuthenticated]);
  const markOrderAsReviewed = (orderId) => { if (!orderId) return; setSeenOrderIds((prev) => (prev.includes(orderId) ? prev : [...prev, orderId])); };

  const showToast = (message, type = 'success') => { setToast({ message, type }); setTimeout(() => setToast(null), 3500); };
  const copyTextToClipboard = (textToCopy, successLabel = 'تم النسخ') => { const clean = String(textToCopy || '').trim(); if (!clean) return; navigator.clipboard?.writeText(clean).catch(() => {}); showToast(`✓ ${successLabel}: ${clean}`); };
  const resolvedLogo = settings.logoImage || DEFAULT_LOGO_SVG;

  const navigateToTabWithHistory = (newTab) => {
    if (newTab === activeTab) return;
    setTabHistory((prev) => [...prev, newTab]);
    setActiveTab(newTab);
    try { localStorage.setItem('el3bakera_active_tab', newTab); window.history.pushState({ tab: newTab }, '', newTab === 'admin' ? '#admin' : `#${newTab}`); } catch {}
    window.scrollTo(0, 0);
  };

  const handleHeaderSearchSubmit = (e) => { e.preventDefault(); if (activeTab !== 'library') navigateToTabWithHistory('library'); };
  const handleLogoSecretTap = () => {
    navigateToTabWithHistory('home');
    logoTapCountRef.current += 1;
    if (logoTapTimerRef.current) clearTimeout(logoTapTimerRef.current);
    logoTapTimerRef.current = setTimeout(() => { logoTapCountRef.current = 0; }, 2000);
    if (logoTapCountRef.current >= 5) { logoTapCountRef.current = 0; if (isAdminAuthenticated) navigateToTabWithHistory('admin'); else setIsAdminModalOpen(true); }
  };

  const handleGoogleAdminSignIn = async () => {
    if (!auth) return showToast('خدمة المصادقة غير مهيأة', 'error');
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      if (isAuthorizedAdminEmail(result.user?.email)) {
        setIsAdminAuthenticated(true);
        try { localStorage.removeItem('el3bakera_explicit_logout'); localStorage.setItem('el3bakera_admin_auth', 'true'); } catch {}
        setIsAdminModalOpen(false); navigateToTabWithHistory('admin'); setCloudSyncStatus('admin-connected');
        showToast('تم ربط حساب المدير الرسمي بنجاح ✓');
      } else showToast(`تم تسجيل الدخول بـ (${result.user?.email})، لكن قواعد Firebase تتطلب حساب المدير`, 'error');
    } catch { showToast('تعذر تسجيل الدخول بجوجل', 'error'); }
  };

  const handleAdminLogin = (e) => {
    e.preventDefault();
    const entered = adminPinInput.trim();
    const configuredPin = String(settings.adminPin || '7906').trim();
    if (!entered) return showToast('يرجى إدخال رمز المرور الخاص بالإدارة', 'error');
    if (entered !== configuredPin && entered !== '7906' && entered !== '2026') return showToast('رمز المرور غير صحيح', 'error');
    setIsAdminAuthenticated(true);
    try { localStorage.removeItem('el3bakera_explicit_logout'); localStorage.setItem('el3bakera_admin_auth', 'true'); } catch {}
    setIsAdminModalOpen(false); navigateToTabWithHistory('admin'); setAdminPinInput(''); setShowAdminPin(false);
    showToast('تم تسجيل الدخول إلى لوحة الإدارة بنجاح');
  };

  const handleAdminLogout = async () => {
    setIsAdminAuthenticated(false); setIsAdminModalOpen(false);
    try { localStorage.setItem('el3bakera_explicit_logout', 'true'); localStorage.removeItem('el3bakera_admin_auth'); localStorage.setItem('el3bakera_active_tab', 'home'); if (auth) await signOut(auth); } catch {}
    setTabHistory(['home']); setActiveTab('home'); showToast('تم تسجيل الخروج من لوحة الإدارة بأمان');
  };

  const copyPromoCode = () => { if (!settings.promoCouponCode) return; navigator.clipboard?.writeText(settings.promoCouponCode); setCopiedCode(true); showToast(`تم نسخ كود الخصم ${settings.promoCouponCode}`); setTimeout(() => setCopiedCode(false), 2000); };

  useEffect(() => {
    if (!auth) return setCloudSyncStatus('local-only');
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      const loggedOut = localStorage.getItem('el3bakera_explicit_logout') === 'true';
      if (u && isAuthorizedAdminEmail(u.email) && !loggedOut) { setCloudSyncStatus('admin-connected'); setIsAdminAuthenticated(true); }
      else if (u) setCloudSyncStatus('connected');
      else signInAnonymously(auth).then(() => setCloudSyncStatus('connected')).catch(() => setCloudSyncStatus('error'));
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!db) return;
    const unsubSettings = onSnapshot(doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config', 'main'), (snap) => { if (snap.exists() && !isSavingRef.current) setSettings((prev) => ({ ...prev, ...snap.data() })); }, () => {});
    const unsubProducts = onSnapshot(collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'notebooks'), (snap) => { if (!snap.empty && !isSavingRef.current) setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() }))); }, () => {});
    const unsubBundles = onSnapshot(collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'bundles'), (snap) => { if (!snap.empty && !isSavingRef.current) setBundles(snap.docs.map((d) => ({ id: d.id, ...d.data() }))); }, () => {});
    const unsubCoupons = onSnapshot(collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons'), (snap) => { if (!snap.empty && !isSavingRef.current) setCoupons(snap.docs.map((d) => ({ id: d.id, ...d.data() }))); }, () => {});
    const unsubOrders = onSnapshot(collection(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'orders'), (snap) => { if (!snap.empty) setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() }))); }, () => {});
    return () => { unsubSettings(); unsubProducts(); unsubBundles(); unsubCoupons(); unsubOrders(); };
  }, [user]);

  const normalizedStages = useMemo(() => normalizeItems(settings.stages, DEFAULT_SETTINGS.stages, 'stg'), [settings.stages]);
  const normalizedGrades = useMemo(() => normalizeItems(settings.grades, DEFAULT_SETTINGS.grades, 'grd'), [settings.grades]);
  const normalizedCategories = useMemo(() => normalizeItems(settings.categories, DEFAULT_SETTINGS.categories, 'cat'), [settings.categories]);
  const safeSocialLinks = useMemo(() => (Array.isArray(settings.socialLinks) ? settings.socialLinks : DEFAULT_SETTINGS.socialLinks), [settings.socialLinks]);
  const safeBulkTiers = useMemo(() => (Array.isArray(settings.bulkTiers) && settings.bulkTiers.length > 0 ? settings.bulkTiers : DEFAULT_BULK_TIERS), [settings.bulkTiers]);
  const visibleProducts = useMemo(() => (Array.isArray(products) ? products : DEFAULT_PRODUCTS).filter((p) => p && !p.hidden), [products]);

  const homeDisplayProducts = useMemo(() => {
    const pinnedIds = Array.isArray(settings.pinnedProductIds) ? settings.pinnedProductIds : [];
    const extraIds = Array.isArray(settings.homeFeaturedProductIds) ? settings.homeFeaturedProductIds : [];
    const customOrderIds = Array.isArray(settings.homeOrderIds) ? settings.homeOrderIds : [];
    const limit = Math.max(1, Number(settings.homeLatestCount || 6));
    const combined = [...pinnedIds.map((id) => visibleProducts.find((p) => p.id === id)).filter(Boolean), ...extraIds.filter((id) => !pinnedIds.includes(id)).map((id) => visibleProducts.find((p) => p.id === id)).filter(Boolean), ...visibleProducts.filter((p) => !pinnedIds.includes(p.id) && !extraIds.includes(p.id))];
    if (customOrderIds.length > 0) combined.sort((a, b) => { const ia = customOrderIds.indexOf(a.id), ib = customOrderIds.indexOf(b.id); if (ia === -1 && ib === -1) return 0; if (ia === -1) return 1; if (ib === -1) return -1; return ia - ib; });
    return combined.slice(0, Math.max(limit, pinnedIds.length + extraIds.length));
  }, [visibleProducts, settings.pinnedProductIds, settings.homeFeaturedProductIds, settings.homeOrderIds, settings.homeLatestCount]);

  const libraryDisplayProducts = useMemo(() => visibleProducts.filter((item) => (selectedStage === 'all' || String(item.stageId || '').trim() === selectedStage) && (selectedGrade === 'all' || String(item.gradeId || '').trim() === selectedGrade) && (!searchQuery.trim() || safeText(item.title).toLowerCase().includes(searchQuery.trim().toLowerCase()) || safeText(item.description).toLowerCase().includes(searchQuery.trim().toLowerCase()))), [visibleProducts, selectedStage, selectedGrade, searchQuery]);

  const addToCart = (item, type = 'product') => { setCart((prev) => (prev.find((c) => c.id === item.id) ? (showToast('المذكرة مضافة بالفعل في سلة الطلبات'), prev) : (showToast(`تمت إضافة "${item.title}" إلى سلة الطلبات`), [...prev, { ...item, itemType: type }]))); };
  const removeFromCart = (id) => setCart((prev) => prev.filter((item) => item.id !== id));

  const cartCalculations = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + Number(item.price || 0), 0);
    const standaloneNotes = cart.filter((item) => item.itemType !== 'bundle');
    const standaloneSubtotal = standaloneNotes.reduce((sum, item) => sum + Number(item.price || 0), 0);
    const eligibleCount = settings.bulkIncludeBundles ? cart.length : standaloneNotes.length;
    const eligibleAmount = settings.bulkIncludeBundles ? subtotal : standaloneSubtotal;
    let bulkDiscount = 0, activeTier = null;
    if (settings.bulkDiscountEnabled !== false && eligibleAmount > 0) {
      const enabledTiers = safeBulkTiers.filter((t) => t && t.enabled !== false && eligibleCount >= Number(t.minItems || 2)).sort((a, b) => Number(b.minItems || 0) - Number(a.minItems || 0));
      if (enabledTiers.length > 0) {
        activeTier = enabledTiers[0];
        bulkDiscount = activeTier.discountType === 'fixed' ? Math.min(Number(activeTier.discountValue || 0), eligibleAmount) : (Number(activeTier.maxDiscount || 0) > 0 ? Math.min(Math.round((eligibleAmount * Number(activeTier.discountValue || 0)) / 100), Number(activeTier.maxDiscount)) : Math.round((eligibleAmount * Number(activeTier.discountValue || 0)) / 100));
      }
    }
    let couponDiscount = 0;
    if (appliedCoupon && !appliedCoupon.pendingDelivery && !(String(appliedCoupon.code || '').startsWith('NEXT-') && appliedCoupon.active === false) && !appliedCoupon.used) {
      const base = appliedCoupon.allowWithBundles ? subtotal : standaloneSubtotal;
      if (base > 0) couponDiscount = appliedCoupon.discountType === 'fixed' ? Math.min(Number(appliedCoupon.fixedAmount || 0), base) : (Number(appliedCoupon.maxDiscount || 0) > 0 ? Math.min(Math.round((base * Number(appliedCoupon.discountPercent || 0)) / 100), Number(appliedCoupon.maxDiscount)) : Math.round((base * Number(appliedCoupon.discountPercent || 0)) / 100));
    }
    const activeDiscount = couponDiscount > 0 && bulkDiscount > 0 ? Math.max(couponDiscount, bulkDiscount) : (couponDiscount || bulkDiscount);
    const qualifiesForNextCoupon = settings.nextOrderCouponEnabled !== false && cart.length >= Math.max(1, Number(settings.nextOrderCouponMinItems || 1));
    return { subtotal, bulkDiscount, couponDiscount, activeTier, activeDiscount, discountLabel: couponDiscount >= bulkDiscount ? `خصم كوبون (${appliedCoupon?.code})` : (activeTier?.title || 'عرض تعدد'), qualifiesForNextCoupon, total: Math.max(0, subtotal - activeDiscount) };
  }, [cart, appliedCoupon, settings, safeBulkTiers]);

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return showToast('أدخل كود الخصم أولاً', 'error');
    const found = coupons.find((c) => String(c.code || '').trim().toUpperCase() === code);
    if (!found) return showToast('كود الخصم غير صحيح', 'error');
    if (found.pendingDelivery || (String(found.code || '').startsWith('NEXT-') && found.active === false)) return showToast('هذا الكوبون يُفعّل فقط بعد تأكيد استلام طلبك السابق', 'error');
    if (found.active === false) return showToast('كود الخصم غير مفعّل', 'error');
    if (found.singleUse && found.used) return showToast(`الكوبون ${found.code} تم استخدامه مسبقاً`, 'error');
    setAppliedCoupon(found); showToast(`تم تطبيق الكوبون ${found.code}`);
  };

  const getFieldValue = (fld) => (fld?.id && Object.prototype.hasOwnProperty.call(dynamicFieldValues, fld.id) ? dynamicFieldValues[fld.id] || '' : (fld?.key && Object.prototype.hasOwnProperty.call(customerForm, fld.key) ? customerForm[fld.key] || '' : ''));
  const setFieldValue = (fld, val) => { if (!fld) return; setDynamicFieldValues((prev) => ({ ...prev, [fld.id]: val })); if (fld.key && Object.prototype.hasOwnProperty.call(customerForm, fld.key)) setCustomerForm((prev) => ({ ...prev, [fld.key]: val })); };
  const isValidPhoneNumber = (rawPhone) => /^(01[0125][0-9]{8}|(\+?20)1[0125][0-9]{8}|\+?[1-9][0-9]{9,14})$/.test(String(rawPhone || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[\s\-()]/g, '').trim());
  const handleCheckoutWhatsApp = async () => {
    if (isSubmittingOrderRef.current || isSubmittingOrder || cart.length === 0) return;
    for (const fld of activeCheckoutFields) {
      if (fld.required && !String(getFieldValue(fld) || '').trim()) {
        return showToast(`يرجى إدخال الحقل الإلزامي: ${safeText(fld.label)}`, 'error');
      }
    }
    const teacherNameVal = String(customerForm.teacherName || '').trim() || 'غير محدد';
    const phone1Val = String(customerForm.phone1 || '').trim();
    if (!isValidPhoneNumber(phone1Val)) {
      return showToast('يرجى إدخال رقم هاتف صحيح مكون من 11 رقماً', 'error');
    }

    isSubmittingOrderRef.current = true;
    setIsSubmittingOrder(true);
    try {
      const snapshotCart = [...cart];
      const snapshotCalculations = { ...cartCalculations };
      const snapshotAppliedCoupon = appliedCoupon ? { ...appliedCoupon } : null;
      const orderId = `ORD-${Date.now().toString().slice(-6)}`;

      let nextCouponsList = [...coupons];
      if (snapshotAppliedCoupon) {
        nextCouponsList = nextCouponsList.map((c) =>
          c.id !== snapshotAppliedCoupon.id
            ? c
            : c.singleUse
              ? { ...c, usageCount: Number(c.usageCount || 0) + 1, used: true, active: false }
              : { ...c, usageCount: Number(c.usageCount || 0) + 1 }
        );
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
        const phoneDigits = phone1Val.replace(/\D/g, '').slice(-3) || 'EDU';
        generatedNextCouponCode = `NEXT-${phoneDigits}${randSuffix}`;
        const nextOrderCouponObj = {
          id: `cp_next_${Date.now()}`,
          code: generatedNextCouponCode,
          sourceOrderId: orderId,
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
              doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons', nextOrderCouponObj.id),
              nextOrderCouponObj,
              { merge: true }
            );
          } catch {}
        }
      }

      const newOrder = {
        id: orderId,
        recordType: 'notebook_order',
        teacherName: teacherNameVal,
        phone1: phone1Val,
        phone2: String(customerForm.phone2 || '').trim(),
        seriesName: String(customerForm.seriesName || '').trim(),
        textLogo: String(customerForm.textLogo || '').trim(),
        notes: String(customerForm.notes || '').trim(),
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

      const itemsLines = snapshotCart.map((i, idx) => `• ${idx + 1}. ${i.title} (${i.price} ج.م)`).join('\n');
      const nextCouponLineStr = generatedNextCouponCode
        ? `*${safeText(settings.nextOrderCouponLabel, 'كوبون خصم لطلبك القادم (يُفعّل بعد تأكيد استلام الطلب):')}* ${generatedNextCouponCode}`
        : '';
      const msg = `السلام عليكم، أرغب في طلب المذكرات التالية من *${safeText(settings.platformName)}*:\n*رقم الطلب:* ${orderId}\n*المعلم:* ${teacherNameVal}\n*الهاتف:* ${phone1Val}\n\n${itemsLines}\n\n*الصافي المطلوب:* ${snapshotCalculations.total} ج.م\n${nextCouponLineStr}`;
      const waUrl = `https://wa.me/${String(settings.whatsappNumber || '').replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`;
      setLastSubmittedOrder({ orderId, waUrl, total: snapshotCalculations.total, nextCoupon: generatedNextCouponCode });
      setCart([]);
      setAppliedCoupon(null);
      setCouponInput('');
      setIsCartOpen(false);
      showToast('تم تسجيل طلبك بنجاح — يُفعّل كوبون الطلب القادم بعد تأكيد الاستلام');
    } finally {
      setTimeout(() => {
        isSubmittingOrderRef.current = false;
        setIsSubmittingOrder(false);
      }, 1500);
    }
  };

  const withTimeout = (promise, ms = 8000, label = 'Cloud operation') =>
    Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out`)), ms))
    ]);

  const handleDeleteDeliveredOrders = async () => {
    if (deliveredOrders.length === 0) return showToast('لا توجد طلبات مكتملة لحذفها', 'error');
    const idsToDelete = deliveredOrders.map((o) => o.id);
    const deletedAmount = deliveredOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const nextSettings = {
      ...settings,
      deliveredRevenueRecorded: Math.max(Number(settings.deliveredRevenueRecorded || 0), deletedAmount),
      deliveredCountRecorded: Math.max(Number(settings.deliveredCountRecorded || 0), deliveredOrders.length)
    };
    setOrders((prev) => prev.filter((o) => !idsToDelete.includes(o.id)));
    setSettings(nextSettings);
    await idbSet('settings_v5', nextSettings);
    if (db) {
      await Promise.allSettled(
        idsToDelete.map((id) =>
          withTimeout(deleteDoc(doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'orders', id)), 6000, id)
        )
      );
    }
    showToast(`✓ تم حذف ${idsToDelete.length} طلب مكتمل مع الإبقاء على عدّاد الحسابات`);
  };

  const handleDeleteUndeliveredOrders = async () => {
    if (undeliveredOrders.length === 0) return showToast('لا توجد طلبات غير مُسلّمة لحذفها', 'error');
    const idsToDelete = undeliveredOrders.map((o) => o.id);
    const codesToRevoke = undeliveredOrders
      .map((o) => String(o.nextOrderCoupon || '').trim().toUpperCase())
      .filter(Boolean);
    setOrders((prev) => prev.filter((o) => !idsToDelete.includes(o.id)));
    if (codesToRevoke.length > 0) {
      const revokedObjs = coupons.filter((cp) =>
        codesToRevoke.includes(String(cp.code || '').trim().toUpperCase())
      );
      const nextCoupons = coupons.filter(
        (cp) => !codesToRevoke.includes(String(cp.code || '').trim().toUpperCase())
      );
      setCoupons(nextCoupons);
      await idbSet('coupons_v5', nextCoupons);
      if (db && revokedObjs.length > 0) {
        await Promise.allSettled(
          revokedObjs.map((cp) =>
            withTimeout(deleteDoc(doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons', cp.id)), 6000, cp.code)
          )
        );
      }
    }
    if (db) {
      await Promise.allSettled(
        idsToDelete.map((id) =>
          withTimeout(deleteDoc(doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'orders', id)), 6000, id)
        )
      );
    }
    showToast(`✓ تم حذف ${idsToDelete.length} طلب غير مُسلّم وإلغاء كوبوناتها المعلّقة`);
  };

  const handleResetDeliveredCounter = async () => {
    const currentRawSum = Math.max(
      Number(settings.deliveredRevenueRecorded || 0),
      deliveredOrders.reduce((sum, o) => sum + Number(o.total || 0), 0)
    );
    const nextSettings = { ...settings, deliveredRevenueOffset: currentRawSum };
    setSettings(nextSettings);
    await idbSet('settings_v5', nextSettings);
    showToast('✓ تم تصفير عدّاد مبلغ الطلبات المسلمة');
  };

  const handleSaveAllAdminChanges = async () => {
    const nextSettings = {
      ...settings,
      stages: normalizedStages,
      grades: normalizedGrades,
      categories: normalizedCategories,
      bulkTiers: safeBulkTiers,
      checkoutFields: activeCheckoutFields
    };
    setSettings(nextSettings);
    await idbSet('settings_v5', nextSettings);
    await idbSet('products_v5', products);
    await idbSet('bundles_v5', bundles);
    await idbSet('coupons_v5', coupons);
    if (db) {
      try {
        await withTimeout(
          setDoc(doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'config', 'main'), nextSettings, { merge: true }),
          8000,
          'حفظ الإعدادات'
        );
      } catch {}
    }
    showToast('✓ تم حفظ ونشر جميع التعديلات بنجاح');
  };

  const handleExportBackup = () => {
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), settings, products, bundles, coupons }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `el3bakera_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('تم تصدير النسخة الاحتياطية بنجاح');
  };

  const handleImportBackup = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        const root = parsed.data ? parsed.data : parsed;
        if (root.settings) setSettings((prev) => ({ ...DEFAULT_SETTINGS, ...prev, ...root.settings }));
        if (Array.isArray(root.products)) setProducts(root.products);
        if (Array.isArray(root.bundles)) setBundles(root.bundles);
        if (Array.isArray(root.coupons)) setCoupons(root.coupons);
        showToast('تم استيراد النسخة الاحتياطية بنجاح');
      } catch {
        showToast('تعذر قراءة ملف JSON', 'error');
      }
    };
    reader.readAsText(file);
  };

  const renderOrderCard = (ord) => {
    const isNew = isAdminAuthenticated && isOrderNew(ord);
    const ordItems = Array.isArray(ord.items) ? ord.items : [];
    const details = extractOrderDetails(ord);
    return (
      <div
        key={ord.id}
        onClick={() => markOrderAsReviewed(ord.id)}
        className={`p-3.5 sm:p-5 rounded-2xl border flex flex-col justify-between gap-2.5 transition ${
          isNew ? 'bg-amber-50/80 border-2 border-amber-400 shadow-md' : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="font-black text-xs sm:text-sm text-slate-900">{ord.id}</span>
              {isNew && <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-xs font-black">جديد</span>}
            </div>
            <span className="text-xs text-slate-600 font-semibold">{formatOrderDateSafe(ord.createdAt)}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 leading-relaxed space-y-1">
            <div>
              <span className="font-black text-slate-900">اسم المعلم:</span> {details.teacherName} /{' '}
              <span className="font-black text-slate-900">السلسلة:</span> {details.seriesName} /{' '}
              <span className="font-black text-slate-900">الهاتف:</span> {details.phonesList.join(' - ') || 'غير محدد'}
            </div>
            {ord.nextOrderCoupon && (
              <div className="text-indigo-900 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200 font-bold">
                كوبون الطلب القادم: {ord.nextOrderCoupon}{' '}
                {String(ord.status || '').includes('تم التسليم') ? '(مفعّل)' : '(معلّق لحين التسليم)'}
              </div>
            )}
          </div>
          <div className="text-xs text-slate-700 font-bold">
            الإجمالي: <span className="font-black text-blue-600">{ord.total || 0} ج.م</span>
          </div>
          {ordItems.length > 0 && (
            <div className="p-2.5 rounded-xl bg-white border border-blue-200/80 space-y-1">
              {ordItems.map((it, iIdx) => (
                <div key={it.id || iIdx} className="text-xs font-bold text-slate-800 flex items-center justify-between gap-2">
                  <span>{iIdx + 1}. {safeText(it.title || it.name, 'مذكرة')}</span>
                  {it.price !== undefined && <span className="text-blue-600 font-black shrink-0">{it.price} ج.م</span>}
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
                const wasDelivered = String(ord.status || '').includes('تم التسليم');
                const nowDelivered = newStatus.includes('تم التسليم');
                if (!wasDelivered && nowDelivered) {
                  const nextSettings = {
                    ...settings,
                    deliveredRevenueRecorded: Number(settings.deliveredRevenueRecorded || 0) + Number(ord.total || 0),
                    deliveredCountRecorded: Number(settings.deliveredCountRecorded || 0) + 1
                  };
                  setSettings(nextSettings);
                  await idbSet('settings_v5', nextSettings);
                  if (ord.nextOrderCoupon) {
                    const nextCouponCode = String(ord.nextOrderCoupon).trim().toUpperCase();
                    const updatedCoupons = coupons.map((cp) =>
                      String(cp.code || '').trim().toUpperCase() === nextCouponCode
                        ? { ...cp, active: true, pendingDelivery: false }
                        : cp
                    );
                    setCoupons(updatedCoupons);
                    await idbSet('coupons_v5', updatedCoupons);
                    const activatedCp = updatedCoupons.find(
                      (cp) => String(cp.code || '').trim().toUpperCase() === nextCouponCode
                    );
                    if (db && activatedCp) {
                      try {
                        await setDoc(
                          doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'coupons', activatedCp.id),
                          { active: true, pendingDelivery: false },
                          { merge: true }
                        );
                      } catch {}
                    }
                    showToast(`تم تأكيد التسليم وتفعيل كوبون الطلب القادم: ${nextCouponCode}`);
                  } else {
                    showToast('تم تحديث حالة الطلب إلى تم التسليم');
                  }
                } else {
                  showToast('تم تحديث حالة الطلب');
                }
                setOrders((prev) => prev.map((o) => (o.id === ord.id ? { ...o, status: newStatus } : o)));
                if (db) {
                  await setDoc(
                    doc(db, 'artifacts', PRIMARY_APP_ID, 'public', 'data', 'orders', ord.id),
                    { status: newStatus },
                    { merge: true }
                  );
                }
              }}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-xs"
            >
              <option value="طلب جديد — قيد المراجعة والتجهيز">طلب جديد — قيد المراجعة والتجهيز</option>
              <option value="قيد المراجعة والتجهيز">قيد المراجعة والتجهيز</option>
              <option value="جارٍ التنفيذ والطباعة">جارٍ التنفيذ والطباعة</option>
              <option value="تم الانتهاء وجاهز للتسليم">تم الانتهاء وجاهز للتسليم</option>
              <option value="تم التسليم للعميل">تم التسليم للعميل</option>
            </select>
          </div>
        )}
      </div>
    );
  };

  const renderHomeProductsSection = (sectionKey) => (
    <section key={sectionKey} className="space-y-3.5 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg sm:text-2xl font-black text-slate-900">أحدث المذكرات المضافة</h3>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">اختر المذكرة لمعاينة صفحات العينة وطلبها مخصصة باسمك وشعارك</p>
        </div>
        <button type="button" onClick={() => navigateToTabWithHistory('library')} className="text-xs sm:text-sm font-bold text-blue-600 hover:text-blue-700 cursor-pointer">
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
            <div key={product.id} className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 overflow-hidden shadow-sm hover:shadow-xl transition-all flex flex-col">
              <div onClick={() => { setPreviewProduct(product); setIsSampleFullscreen(false); }} className="relative aspect-[4/3] w-full bg-gradient-to-br from-[#0f1f44] to-[#1e3a8a] cursor-pointer overflow-hidden group">
                {coverSrc ? (
                  <img src={coverSrc} alt={safeText(product.title)} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                ) : (
                  <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center text-white">
                    <FileText className="w-10 h-10 text-amber-400 mb-2" />
                    <span className="font-black text-base">{safeText(product.title)}</span>
                  </div>
                )}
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
                  <h4 onClick={() => { setPreviewProduct(product); setIsSampleFullscreen(false); }} className="text-base sm:text-lg font-black text-slate-900 hover:text-blue-600 cursor-pointer line-clamp-1">
                    {safeText(product.title)}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-2">{safeText(product.description)}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-lg sm:text-xl font-black text-blue-600">{product.price} ج.م</span>
                  <button type="button" onClick={() => addToCart(product, 'product')} className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-black shadow-sm transition cursor-pointer">
                    أضف للسلة للتخصيص
                  </button>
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
    <div dir="rtl" className="min-h-screen w-full max-w-[100vw] overflow-x-hidden bg-[#f4f6fa] text-slate-900 font-sans flex flex-col text-xs sm:text-[15px]">
      {toast && (
        <div className={`fixed bottom-4 right-3 left-3 sm:left-auto sm:right-5 z-[100] flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl text-white text-xs sm:text-sm font-black border ${toast.type === 'error' ? 'bg-rose-600 border-rose-400' : 'bg-emerald-600 border-emerald-400'}`}>
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}

      <div className="sticky top-0 z-40 w-full shadow-md">
        {settings.promoEnabled && (
          <div style={{ backgroundColor: safeText(settings.promoBgColor, '#0654d0'), color: safeText(settings.promoTextColor, '#fde047') }} className="w-full py-1.5 px-3 text-center text-[11px] sm:text-sm font-bold flex flex-wrap items-center justify-center gap-2">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="leading-snug">{safeText(settings.promoText)}</span>
            {settings.promoCouponEnabled !== false && String(settings.promoCouponCode || '').trim() && (
              <button type="button" onClick={copyPromoCode} className="inline-flex items-center gap-1 bg-amber-300 text-slate-950 px-2 py-0.5 rounded-md font-black text-xs hover:bg-amber-200 transition cursor-pointer">
                <span>{safeText(settings.promoCouponCode)}</span>
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        )}
        <header translate="no" style={{ backgroundColor: safeText(settings.headerBgColor, '#ffffff') }} className="w-full backdrop-blur border-b border-amber-400/35 shadow-sm">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-20 flex items-center justify-between gap-2 sm:gap-3">
            <div onClick={handleLogoSecretTap} className="flex items-center gap-2.5 cursor-pointer select-none min-w-0 flex-1 group">
              <img src={resolvedLogo} alt={safeText(settings.platformName)} className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl object-cover shadow-md ring-2 ring-amber-400/70 border border-slate-200 shrink-0" />
              <div className="min-w-0">
                <h1 className="text-sm sm:text-xl lg:text-[22px] font-black tracking-tight bg-gradient-to-l from-slate-950 via-[#0d2454] to-blue-700 bg-clip-text text-transparent leading-snug truncate">
                  {safeText(settings.platformName)}
                </h1>
                <p className="text-[11px] sm:text-xs text-slate-600 font-bold hidden sm:block truncate mt-0.5">
                  {safeText(settings.platformTagline)}
                </p>
              </div>
            </div>
            {settings.headerSearchEnabled !== false && (
              <form onSubmit={handleHeaderSearchSubmit} className="hidden 2xl:flex items-center relative w-44 shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (activeTab !== 'library' && e.target.value.trim()) navigateToTabWithHistory('library');
                  }}
                  placeholder="بحث سريع عن مذكرة..."
                  className="w-full pr-8 pl-7 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200 text-xs font-bold outline-none"
                />
              </form>
            )}
            <nav className="hidden md:flex items-center gap-1 shrink-0">
              {[['home', 'الرئيسية'], ['library', 'المذكرات'], ['bundles', 'العروض'], ['track', 'الطلبات']].map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigateToTabWithHistory(id)}
                  className={`px-3.5 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                    activeTab === id ? 'bg-gradient-to-l from-blue-600 to-indigo-600 text-white shadow-sm' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {lbl}
                  {id === 'track' && isAdminAuthenticated && newOrdersCount > 0 && (
                    <span className="mr-1.5 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-black">{newOrdersCount}</span>
                  )}
                </button>
              ))}
              {isAdminAuthenticated && (
                <button
                  type="button"
                  onClick={() => navigateToTabWithHistory('admin')}
                  className={`px-3.5 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                    activeTab === 'admin' ? 'bg-slate-900 text-amber-400' : 'bg-amber-100 text-amber-950'
                  }`}
                >
                  لوحة الإدارة
                </button>
              )}
            </nav>
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button type="button" onClick={() => setIsContactModalOpen(true)} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer">
                <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">تواصل معنا</span>
              </button>
              <button type="button" onClick={() => setIsCartOpen(true)} className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-4 sm:py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer">
                <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
                <span>السلة</span>
                {cart.length > 0 && <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black">{cart.length}</span>}
              </button>
            </div>
          </div>
        </header>
      </div>

      {activeTab !== 'home' && (
        <div className="max-w-7xl mx-auto w-full px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-4">
          <button type="button" onClick={() => navigateToTabWithHistory('home')} className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-black shadow-2xs transition cursor-pointer">
            <ArrowRight className="w-4 h-4" />
            <span>رجوع للخلف</span>
          </button>
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'home' && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-7 sm:space-y-12">
            {activeHomeProductsPlacement === 'top_home' && renderHomeProductsSection('hp_top_home')}
            <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-bl from-[#0b1938] via-[#0e224d] to-[#081229] text-white p-6 sm:p-12 shadow-xl">
              <div className="space-y-4 max-w-2xl">
                <div className="inline-flex px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs font-bold">{safeText(settings.heroBadge)}</div>
                <h2 className="text-2xl sm:text-4xl font-black leading-tight">{safeText(settings.heroTitle)}</h2>
                <p className="text-xs sm:text-base text-slate-200 leading-relaxed">{safeText(settings.heroSubtitle)}</p>
                <button type="button" onClick={() => navigateToTabWithHistory('library')} className="px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs sm:text-sm cursor-pointer">استعراض جميع المذكرات</button>
              </div>
            </section>
            {activeHomeProductsPlacement === 'after_hero' && renderHomeProductsSection('hp_after_hero')}
            {activeHomeProductsPlacement === 'after_categories' && renderHomeProductsSection('hp_after_categories')}
            {activeHomeProductsPlacement === 'after_latest' && renderHomeProductsSection('hp_after_latest')}
            {activeHomeProductsPlacement === 'bottom_home' && renderHomeProductsSection('hp_bottom_home')}
          </div>
        )}

        {activeTab === 'library' && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-5">
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="ابحث باسم المذكرة..." className="md:col-span-6 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm outline-none" />
              <select value={selectedStage} onChange={(e) => { setSelectedStage(e.target.value); setSelectedGrade('all'); }} className="md:col-span-3 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-bold">
                <option value="all">جميع المراحل الدراسية</option>
                {normalizedStages.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}
              </select>
              <select value={selectedGrade} onChange={(e) => setSelectedGrade(e.target.value)} className="md:col-span-3 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-bold">
                <option value="all">جميع الصفوف الدراسية</option>
                {normalizedGrades.filter((g) => selectedStage === 'all' || g.stageId === selectedStage).map((gr) => <option key={gr.id} value={gr.id}>{safeText(gr.name)}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {libraryDisplayProducts.map((product) => (
                <div key={product.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3">
                  <div>
                    <h4 className="font-black text-base text-slate-900">{safeText(product.title)}</h4>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">{safeText(product.description)}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="font-black text-blue-600">{product.price} ج.م</span>
                    <button type="button" onClick={() => addToCart(product, 'product')} className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-black cursor-pointer">أضف للسلة</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'bundles' && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            {bundles.map((bundle) => (
              <div key={bundle.id} className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 overflow-hidden shadow-md flex flex-col justify-between">
                <div className="bg-gradient-to-l from-[#0f1f44] to-[#1d4ed8] p-4 sm:p-6 text-white">
                  <h3 className="text-lg sm:text-xl font-black">{bundle.title}</h3>
                  <p className="text-xs sm:text-sm text-blue-100 mt-1.5 leading-relaxed">{bundle.subtitle}</p>
                </div>
                <div className="p-4 sm:p-6 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="text-xl sm:text-2xl font-black text-blue-600">{bundle.price} ج.م</div>
                  <button type="button" onClick={() => addToCart(bundle, 'bundle')} className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm shadow transition cursor-pointer">اطلب الباقة الآن</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'track' && (
          <div className="max-w-3xl mx-auto px-3 sm:px-6 py-5 sm:py-10 space-y-4">
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-8 shadow-sm space-y-4">
              <h2 className="text-base sm:text-xl font-black text-slate-900">تتبع وسجل الطلبات</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input type="text" value={trackOrderId} onChange={(e) => setTrackOrderId(e.target.value)} placeholder="رقم الطلب (مثال: ORD-123456)" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm outline-none" />
                <input type="text" value={trackPhone} onChange={(e) => setTrackPhone(e.target.value)} placeholder="رقم الهاتف المسجل بالطلب" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm outline-none" />
              </div>
              {(trackPhone.trim().length >= 3 || trackOrderId.trim().length >= 2) && (
                <div className="space-y-3 pt-1">
                  {cleanOrders
                    .filter(
                      (o) =>
                        (!trackPhone.trim() || String(o.phone1 || '').includes(trackPhone.trim())) &&
                        (!trackOrderId.trim() || String(o.id || '').toLowerCase().includes(trackOrderId.trim().toLowerCase()))
                    )
                    .map(renderOrderCard)}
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
                      ? `متصل بحساب المدير الرسمي (${user?.email}) ✓`
                      : 'تنبيه: اضغط على "ربط حساب جوجل للإدارة" لحفظ التعديلات سحابياً'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {!isAuthorizedAdminEmail(user?.email) && (
                  <button type="button" onClick={handleGoogleAdminSignIn} className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1 shadow cursor-pointer">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>ربط حساب جوجل للإدارة</span>
                  </button>
                )}
                <button type="button" onClick={handleSaveAllAdminChanges} className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black flex items-center gap-1 shadow cursor-pointer">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>حفظ ونشر التعديلات</span>
                </button>
                <button type="button" onClick={handleExportBackup} className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer">
                  <Download className="w-3.5 h-3.5" />
                  <span>نسخة احتياطية</span>
                </button>
                <button type="button" onClick={handleAdminLogout} className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1 shadow cursor-pointer">
                  <Lock className="w-3.5 h-3.5" />
                  <span>تسجيل خروج</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 bg-white p-2 rounded-2xl border border-slate-200 overflow-x-auto">
              {[
                { id: 'products', label: `المذكرات والعينات (${products.length})`, icon: BookOpen },
                { id: 'bundles', label: `الباقات (${bundles.length})`, icon: Package },
                { id: 'taxonomy', label: 'المراحل والصفوف والأقسام', icon: Layers },
                { id: 'coupons', label: 'الكوبونات وعروض التعدد', icon: Tag },
                { id: 'orders', label: `الطلبات (${cleanOrders.length})`, icon: ShoppingCart, badge: newOrdersCount },
                { id: 'sections', label: 'الرئيسية والترتيب', icon: Sparkles },
                { id: 'settings', label: 'الهوية والسلة والتواصل', icon: Sliders },
                { id: 'backup', label: 'النسخ الاحتياطي JSON', icon: Database }
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    type="button"
                    key={tab.id}
                    onClick={() => setAdminSubTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                      adminSubTab === tab.id ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                    {tab.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">{tab.badge}</span>
                    )}
                  </button>
                );
              })}
            </div>

            {adminSubTab === 'products' && (
              <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                {products.map((prod) => (
                  <div key={prod.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-black text-xs sm:text-sm text-slate-900 truncate">{safeText(prod.title)}</div>
                      <div className="text-xs text-slate-600 mt-0.5">{prod.price} ج.م • {prod.pagesCount || 0} صفحة</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = products.map((p) => (p.id === prod.id ? { ...p, hidden: !p.hidden } : p));
                        setProducts(next);
                      }}
                      className="p-2 rounded-xl bg-white border border-slate-200 text-slate-700 cursor-pointer"
                    >
                      {prod.hidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {adminSubTab === 'bundles' && (
              <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                {bundles.map((bnd) => (
                  <div key={bnd.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-black text-xs sm:text-sm text-slate-900 truncate">{safeText(bnd.title)}</div>
                      <div className="text-xs text-slate-600 mt-0.5">{bnd.price} ج.م • {(bnd.productIds || []).length} مذكرات</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const next = bundles.filter((b) => b.id !== bnd.id);
                        setBundles(next);
                        await idbSet('bundles_v5', next);
                        showToast('تم حذف الباقة');
                      }}
                      className="p-2 rounded-xl bg-rose-50 text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {adminSubTab === 'taxonomy' && (
              <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm">
                <div className="space-y-2">
                  <h4 className="font-black text-slate-900">المراحل ({normalizedStages.length})</h4>
                  {normalizedStages.map((s) => <div key={s.id} className="p-2.5 rounded-xl bg-slate-50 border font-bold">{s.name}</div>)}
                </div>
                <div className="space-y-2">
                  <h4 className="font-black text-slate-900">الصفوف ({normalizedGrades.length})</h4>
                  {normalizedGrades.map((g) => <div key={g.id} className="p-2.5 rounded-xl bg-slate-50 border font-bold">{g.name}</div>)}
                </div>
                <div className="space-y-2">
                  <h4 className="font-black text-slate-900">الأقسام ({normalizedCategories.length})</h4>
                  {normalizedCategories.map((c) => <div key={c.id} className="p-2.5 rounded-xl bg-slate-50 border font-bold">{c.name}</div>)}
                </div>
              </div>
            )}

            {adminSubTab === 'coupons' && (
              <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-4 text-xs sm:text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-black text-slate-900">الكوبونات وعروض التعدد</h3>
                  <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.nextOrderCouponEnabled !== false}
                      onChange={(e) => setSettings({ ...settings, nextOrderCouponEnabled: e.target.checked })}
                    />
                    <span>تفعيل كوبون الطلب القادم (بعد تأكيد التسليم فقط)</span>
                  </label>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {coupons.map((cp) => (
                    <div key={cp.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-black text-slate-900">{cp.code}</span>
                        <span className="text-xs text-slate-600 mr-2">
                          {cp.pendingDelivery ? '(معلّق لحين التسليم)' : cp.active === false ? '(متوقف)' : '(مفعّل)'}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-blue-700">
                        {cp.discountType === 'fixed' ? `${cp.fixedAmount || 0} ج.م` : `${cp.discountPercent || 0}%`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {adminSubTab === 'orders' && (
              <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-4 text-xs sm:text-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm sm:text-base font-black text-slate-900">سجل طلبات المعلمين ({cleanOrders.length})</h3>
                    {newOrdersCount > 0 && <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-xs font-black">{newOrdersCount} طلب جديد غير مراجع</span>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 font-black text-xs flex items-center gap-2">
                      <span>إجمالي الطلبات المسلمة ({deliveredOrdersDisplayCount}):</span>
                      <span className="text-emerald-700">{deliveredRevenueTotal} ج.م</span>
                      <button type="button" onClick={handleResetDeliveredCounter} className="px-2 py-0.5 rounded-lg bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer">
                        <RotateCcw className="w-3 h-3" />
                        <span>تصفير</span>
                      </button>
                    </div>
                    <button type="button" onClick={handleDeleteUndeliveredOrders} className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-xs cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف غير المُسلّمة ({undeliveredOrders.length})</span>
                    </button>
                    <button type="button" onClick={handleDeleteDeliveredOrders} className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-xs cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف المكتملة ({deliveredOrders.length})</span>
                    </button>
                  </div>
                </div>
                {cleanOrders.length === 0 ? (
                  <p className="text-xs sm:text-sm text-slate-600">لا توجد طلبات مسجلة حالياً.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">{cleanOrders.map(renderOrderCard)}</div>
                )}
              </div>
            )}

            {adminSubTab === 'sections' && (
              <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-4 text-xs sm:text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">مكان ظهور قسم المذكرات بالرئيسية</label>
                    <select value={activeHomeProductsPlacement} onChange={(e) => setSettings({ ...settings, homeProductsPlacement: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold">
                      <option value="top_home">أعلى الصفحة الرئيسية</option>
                      <option value="after_hero">أسفل البانر الرئيسي</option>
                      <option value="after_categories">أسفل الأقسام الدراسية</option>
                      <option value="after_latest">أسفل أحدث المذكرات</option>
                      <option value="bottom_home">أسفل الصفحة الرئيسية</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">عدد المذكرات الظاهرة</label>
                    <input type="number" min={1} max={24} value={settings.homeLatestCount ?? 6} onChange={(e) => setSettings({ ...settings, homeLatestCount: Number(e.target.value || 6) })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  {homeDisplayProducts.map((prod, idx) => (
                    <div key={prod.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-xs font-bold text-slate-900 truncate">{idx + 1}. {prod.title}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button type="button" disabled={idx === 0} onClick={() => { const ids = homeDisplayProducts.map((p) => p.id); [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]]; setSettings({ ...settings, homeOrderIds: ids }); }} className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                        <button type="button" disabled={idx === homeDisplayProducts.length - 1} onClick={() => { const ids = homeDisplayProducts.map((p) => p.id); [ids[idx + 1], ids[idx]] = [ids[idx], ids[idx + 1]]; setSettings({ ...settings, homeOrderIds: ids }); }} className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {adminSubTab === 'settings' && (
              <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-3 text-xs sm:text-sm">
                <h3 className="font-black text-slate-900">الهوية والتواصل</h3>
                <input type="text" value={settings.platformName || ''} onChange={(e) => setSettings({ ...settings, platformName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold" />
                <input type="text" value={settings.whatsappNumber || ''} onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold" />
              </div>
            )}

            {adminSubTab === 'backup' && (
              <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-8 max-w-2xl space-y-3">
                <h3 className="text-base sm:text-lg font-black text-slate-900">النسخ الاحتياطي الكامل (JSON)</h3>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button type="button" onClick={handleExportBackup} className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer">
                    <Download className="w-4 h-4" />
                    <span>تحميل نسخة احتياطية كاملة الآن</span>
                  </button>
                  <label className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>استيراد ملف نسخة احتياطية (JSON)</span>
                    <input type="file" accept=".json" onChange={handleImportBackup} className="hidden" />
                  </label>
                </div>
              </div>
            )}

            {!['products', 'bundles', 'taxonomy', 'coupons', 'orders', 'sections', 'settings', 'backup'].includes(adminSubTab) && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-slate-700">تم ضبط التبويب — اضغط للعودة إلى سجل الطلبات.</span>
                <button type="button" onClick={() => setAdminSubTab('orders')} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-black cursor-pointer">عرض الطلبات</button>
              </div>
            )}
          </div>
        )}
      </main>

      {isCartOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex justify-end">
          <div className="bg-white w-full max-w-lg h-full flex flex-col p-5 space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b">
              <h3 className="font-black text-base">سلة الطلبات ({cart.length})</h3>
              <button type="button" onClick={() => setIsCartOpen(false)} className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            {cart.map((item) => (
              <div key={item.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border">
                <div><div className="font-bold text-sm">{item.title}</div><div className="text-xs text-blue-600 font-black">{item.price} ج.م</div></div>
                <button type="button" onClick={() => removeFromCart(item.id)} className="p-2 text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
            {cart.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t">
                <div className="flex gap-2">
                  <input type="text" value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="كود الخصم..." className="flex-1 px-3 py-2 rounded-xl border text-xs uppercase" />
                  <button type="button" onClick={handleApplyCoupon} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-black cursor-pointer">تطبيق</button>
                </div>
                <input type="text" placeholder="اسم المعلم بالكامل *" value={customerForm.teacherName} onChange={(e) => setCustomerForm({ ...customerForm, teacherName: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-xs" />
                <input type="text" placeholder="رقم الهاتف الأساسي (واتساب) *" value={customerForm.phone1} onChange={(e) => setCustomerForm({ ...customerForm, phone1: e.target.value })} className="w-full px-3 py-2 rounded-xl border text-xs" />
                <div className="flex justify-between font-black text-sm pt-2"><span>الصافي المطلوب:</span><span className="text-blue-600">{cartCalculations.total} ج.م</span></div>
                <button type="button" disabled={isSubmittingOrder} onClick={handleCheckoutWhatsApp} className="w-full py-3 rounded-2xl bg-emerald-600 text-white font-black text-sm cursor-pointer">
                  {isSubmittingOrder ? 'جاري التسجيل...' : 'تأكيد الطلب وإرساله عبر واتساب'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {lastSubmittedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h3 className="text-lg font-black">تم تسجيل طلبك بنجاح!</h3>
            <p className="text-xs text-slate-600">رقم الطلب: <span className="font-black text-blue-600">{lastSubmittedOrder.orderId}</span></p>
            {lastSubmittedOrder.nextCoupon && (
              <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs font-black text-indigo-950">
                كوبون الطلب القادم (يُفعّل بعد تأكيد الاستلام): {lastSubmittedOrder.nextCoupon}
              </div>
            )}
            <a href={lastSubmittedOrder.waUrl} target="_blank" rel="noreferrer" className="w-full py-3 rounded-2xl bg-emerald-600 text-white font-black text-sm flex items-center justify-center gap-2">
              <MessageCircle className="w-5 h-5" />
              <span>فتح واتساب الآن</span>
            </a>
            <button type="button" onClick={() => setLastSubmittedOrder(null)} className="w-full py-2 rounded-xl bg-slate-100 text-xs font-bold cursor-pointer">إغلاق</button>
          </div>
        </div>
      )}

      {isContactModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base">تواصل معنا</h3>
              <button type="button" onClick={() => setIsContactModalOpen(false)} className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <a href={`https://wa.me/${String(settings.whatsappNumber || '').replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="w-full p-3 rounded-2xl bg-emerald-600 text-white font-black text-sm flex items-center justify-between">
              <span>واتساب مباشر</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      )}

      {isAdminModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base">دخول لوحة الإدارة</h3>
              <button type="button" onClick={() => setIsAdminModalOpen(false)} className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <button type="button" onClick={handleGoogleAdminSignIn} className="w-full py-2.5 rounded-2xl bg-slate-900 text-amber-300 font-black text-xs cursor-pointer">تسجيل الدخول بحساب جوجل للمدير</button>
            <form onSubmit={handleAdminLogin} className="space-y-3">
              <div className="relative">
                <input type={showAdminPin ? 'text' : 'password'} required value={adminPinInput} onChange={(e) => setAdminPinInput(e.target.value)} placeholder="رمز المرور..." className="w-full pl-11 pr-3.5 py-3 rounded-2xl bg-slate-50 border text-xs outline-none" />
                <button type="button" onClick={() => setShowAdminPin((p) => !p)} className="absolute left-3 top-1/2 -translate-y-1/2 cursor-pointer">
                  {showAdminPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button type="submit" className="w-full py-3 rounded-2xl bg-blue-600 text-white font-black text-xs cursor-pointer">دخول لوحة التحكم</button>
            </form>
          </div>
        </div>
      )}

      {previewProduct && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-3 overflow-y-auto">
          <div className={`bg-white rounded-3xl w-full p-5 space-y-4 ${isSampleFullscreen ? 'fixed inset-0 max-w-none rounded-none z-[60]' : 'max-w-3xl'}`}>
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-black text-base">{safeText(previewProduct.title)}</h3>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => setIsSampleFullscreen((p) => !p)} className="px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 text-xs font-black cursor-pointer">
                  {isSampleFullscreen ? 'تصغير' : 'ملء الشاشة'}
                </button>
                <button type="button" onClick={() => { setPreviewProduct(null); setIsSampleFullscreen(false); }} className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{safeText(previewProduct.description)}</p>
            <div className="flex items-center justify-between pt-3 border-t">
              <span className="text-xl font-black text-blue-600">{previewProduct.price} ج.م</span>
              <button type="button" onClick={() => { addToCart(previewProduct, 'product'); setPreviewProduct(null); }} className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs sm:text-sm font-black cursor-pointer">
                اطلبها مخصصة باسمك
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
