import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  BookOpen,
  ShoppingCart,
  Search,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  Award,
  Layers,
  Tag,
  Package,
  Truck,
  Phone,
  MessageCircle,
  Copy,
  Check,
  X,
  Plus,
  Trash2,
  Edit3,
  Eye,
  EyeOff,
  Star,
  ExternalLink,
  Download,
  Upload,
  RefreshCw,
  LogOut,
  Lock,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  FileText,
  Image as ImageIcon,
  AlertCircle,
  Settings,
  Sliders,
  Home,
  Gift,
  Users,
  ArrowUp,
  ArrowDown,
  Save
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  onSnapshot,
  enableNetwork
} from 'firebase/firestore';

// تهيئة Firebase
const defaultFirebaseConfig = {
  apiKey: "AIzaSyDummyKeyForPlatformInitialization12345",
  authDomain: "el3bakera-edu.firebaseapp.com",
  projectId: "el3bakera-edu",
  storageBucket: "el3bakera-edu.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef1234567890"
};

const firebaseConfig =
  typeof __firebase_config !== 'undefined' && __firebase_config
    ? JSON.parse(__firebase_config)
    : defaultFirebaseConfig;

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
enableNetwork(db).catch(() => {});

const PROJECT_ID = firebaseConfig.projectId || 'el3bakera-edu';
const FIRESTORE_REST_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

// دوال تحويل Firestore REST API
function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    Object.entries(val).forEach(([k, v]) => {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    });
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function fromFirestoreValue(v) {
  if (!v || typeof v !== 'object') return null;
  if ('nullValue' in v) return null;
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('stringValue' in v) return String(v.stringValue);
  if ('arrayValue' in v) {
    return Array.isArray(v.arrayValue?.values)
      ? v.arrayValue.values.map((item) => fromFirestoreValue(item))
      : [];
  }
  if ('mapValue' in v) {
    const obj = {};
    const fields = v.mapValue?.fields || {};
    Object.entries(fields).forEach(([k, val]) => {
      obj[k] = fromFirestoreValue(val);
    });
    return obj;
  }
  return null;
}

function fromFirestoreFields(fields) {
  const result = {};
  if (!fields) return result;
  Object.entries(fields).forEach(([k, v]) => {
    result[k] = fromFirestoreValue(v);
  });
  return result;
}

async function getAuthTokenSafe() {
  try {
    if (auth.currentUser) {
      return await auth.currentUser.getIdToken();
    }
    if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
      const cred = await signInWithCustomToken(auth, __initial_auth_token);
      return await cred.user.getIdToken();
    }
    const anon = await signInAnonymously(auth);
    return await anon.user.getIdToken();
  } catch {
    return '';
  }
}

async function restGetDoc(docPath, token = '') {
  try {
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const res = await fetch(`${FIRESTORE_REST_BASE}/${docPath}`, { headers });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json || !json.fields) return null;
    const id = json.name ? json.name.split('/').pop() : docPath.split('/').pop();
    return { id, ...fromFirestoreFields(json.fields) };
  } catch {
    return null;
  }
}

async function restSetDoc(docPath, dataObj, token = '') {
  const fields = {};
  Object.entries(dataObj || {}).forEach(([k, v]) => {
    if (v !== undefined && k !== 'id') fields[k] = toFirestoreValue(v);
  });
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
  const res = await fetch(`${FIRESTORE_REST_BASE}/${docPath}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ fields })
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return true;
}

async function restDeleteDoc(docPath, token = '') {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  await fetch(`${FIRESTORE_REST_BASE}/${docPath}`, { method: 'DELETE', headers }).catch(() => {});
}

async function restListCollection(colPath, token = '') {
  try {
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const res = await fetch(`${FIRESTORE_REST_BASE}/${colPath}?pageSize=300`, { headers });
    if (!res.ok) return [];
    const json = await res.json();
    if (!Array.isArray(json.documents)) return [];
    return json.documents.map((docItem) => {
      const id = docItem.name ? docItem.name.split('/').pop() : '';
      return { id, ...fromFirestoreFields(docItem.fields) };
    });
  } catch {
    return [];
  }
}

// التخزين المحلي واسع السعة IndexedDB
const IDB_NAME = 'El3bakeraPlatformDB';
const IDB_STORE = 'keyval';

function openIdb() {
  return new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (e) {
      reject(e);
    }
  });
}

async function idbGet(key) {
  try {
    const database = await openIdb();
    return await new Promise((resolve) => {
      const tx = database.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbSet(key, val) {
  try {
    const database = await openIdb();
    await new Promise((resolve) => {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(val, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    // تجاهل
  }
}

function makeCoverSvg(title, subtitle = '', color1 = '#1e3a8a', color2 = '#2563eb') {
  const safeTitle = String(title || '').slice(0, 34);
  const safeSub = String(subtitle || '').slice(0, 34);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${color1}"/>
        <stop offset="100%" stop-color="${color2}"/>
      </linearGradient>
    </defs>
    <rect width="600" height="400" rx="28" fill="url(#g)"/>
    <circle cx="520" cy="70" r="95" fill="rgba(255,255,255,0.08)"/>
    <circle cx="80" cy="340" r="110" fill="rgba(255,255,255,0.06)"/>
    <text x="50%" y="48%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="Cairo, Tajawal, sans-serif" font-size="30" font-weight="800">${safeTitle}</text>
    <text x="50%" y="62%" dominant-baseline="middle" text-anchor="middle" fill="#fde047" font-family="Cairo, Tajawal, sans-serif" font-size="18" font-weight="600">${safeSub}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// ضغط الصور للرفع السحابي السريع
function compressImageFile(file, maxWidth = 1000, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxWidth) {
          h = Math.round((h * maxWidth) / w);
          w = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = ev.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// قراءة الملف بالجودة الكاملة الأصلية بدون أي ضغط
function readFileOriginalQuality(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => resolve(ev.target.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function normalizeItems(items, fallback) {
  if (!Array.isArray(items) || items.length === 0) return fallback;
  return items.map((item, idx) =>
    typeof item === 'string'
      ? { id: `item_${idx}_${item}`, name: item }
      : { id: item.id || `item_${idx}`, ...item }
  );
}

const DEFAULT_CATEGORIES = [
  {
    id: 'cat_term1',
    name: 'مذكرات الفصل الدراسي الأول',
    coverImage: makeCoverSvg('مذكرات الفصل الدراسي الأول', 'شرح وتدريبات متكاملة', '#1e3a8a', '#2563eb')
  },
  {
    id: 'cat_term2',
    name: 'مذكرات الفصل الدراسي الثاني',
    coverImage: makeCoverSvg('مذكرات الفصل الدراسي الثاني', 'منسقة وجاهزة للطباعة', '#065f46', '#10b981')
  },
  {
    id: 'cat_reviews',
    name: 'مراجعات وبنوك أسئلة',
    coverImage: makeCoverSvg('مراجعات وبنوك أسئلة', 'توقعات وتقييمات الوزارة', '#7c2d12', '#ea580c')
  },
  {
    id: 'cat_booklets',
    name: 'بوكليت الامتحانات الشاملة',
    coverImage: makeCoverSvg('بوكليت الامتحانات الشاملة', 'نماذج استرشادية مجابة', '#4c1d95', '#7c3aed')
  }
];

const DEFAULT_STAGES = [
  {
    id: 'stage_prep',
    name: 'المرحلة الإعدادية',
    grades: ['الصف الأول الإعدادي', 'الصف الثاني الإعدادي', 'الصف الثالث الإعدادي']
  },
  {
    id: 'stage_sec',
    name: 'المرحلة الثانوية',
    grades: ['الصف الأول الثانوي', 'الصف الثاني الثانوي', 'الصف الثالث الثانوي']
  },
  {
    id: 'stage_prim',
    name: 'المرحلة الابتدائية',
    grades: ['الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي']
  }
];

const DEFAULT_SETTINGS = {
  platformName: 'منصة العباقرة للمذكرات التعليمية',
  tagline: 'مذكرات دراسية احترافية مخصصة باسمك وبياناتك الخاصة',
  whatsappNumber: '201068481536',
  paymentNumber: '01068481536',
  adminPasscode: '7906',
  logoImage: '',
  heroBgImage: '',
  heroOverlayOpacity: 75,
  heroBadge: 'تخصيص كامل باسم المعلم ورقم هاتفه وشعاره',
  heroTitle: 'مذكرتك التعليمية الجاهزة... باسمك وشعارك وهويتك الاحترافية',
  heroSubtitle:
    'نوفر للمعلمين مذكرات دراسية منسقة ومحدثة وفق أحدث المناهج بصيغة PDF عالية الدقة، مع إضافة بيانات المعلم.',
  stat1Num: '+50',
  stat1Label: 'مذكرة وبنك أسئلة',
  stat2Num: '+500',
  stat2Label: 'معلم يثق بنا',
  stat3Num: '100%',
  stat3Label: 'تخصيص باسمك وشعارك',
  trustTitle: 'لماذا يثق بنا المعلمون؟',
  trustSubtitle: 'جودة تعليمية وتخصيص احترافي 100%',
  trustPoints: [
    {
      title: 'محتوى متكامل ومطابق لأحدث المواصفات',
      desc: 'مذكرات منسقة باحترافية وتشمل أسئلة الكتاب المدرسي والتقييمات.'
    },
    {
      title: 'تخصيص كامل باسمك ورقم هاتفك وشعارك',
      desc: 'نضع بياناتك الخاصة على الغلاف وجميع الصفحات كعلامة مائية احترافية.'
    },
    {
      title: 'جاهزة للطباعة الفورية بصيغة PDF',
      desc: 'ملفات عالية الدقة ومراجعة لغوياً وفنياً لتوفير وقتك ومجهودك.'
    }
  ],
  promoActive: true,
  promoText: 'عرض خاص للمعلمين: خصم 15% على جميع المذكرات بمناسبة إطلاق المنصة',
  promoCode: 'M20',
  promoBgColor: '#0654d0',
  promoTextColor: '#fde047',
  homeProductsTitle: 'أحدث المذكرات المضافة',
  homeProductsSubtitle: 'اختر المذكرة لمعاينة صفحات العينة وطلبها مخصصة باسمك وشعارك',
  homeDisplayMode: 'auto', // 'auto' | 'manual'
  homeMaxCount: 8,
  homeFeaturedProductIds: [],
  showGlobalTip: true,
  globalTipTitle: 'تنبيه هام للمعلمين قبل تأكيد الطلب:',
  globalTipText:
    '• يتم تسليم المذكرة بصيغة PDF عالية الدقة جاهزة للطباعة ببيانات المعلم الخاصة دون أي بيانات تخصنا.\n• تُوضع العلامة المائية باسم المعلم أو اسم السلسلة الخاص به على كافة الصفحات، وغير متاح إرسال المذكرات بدونها.',
  globalTipBgColor: '#fefce8',
  globalTipTextColor: '#713f12',
  globalTipPosition: 'top', // 'top' | 'bottom'
  productTipPosition: 'below_desc', // 'above_desc' | 'below_desc'
  productTipShowInPreview: true,
  productTipShowInCard: true,
  productTipBgColor: '#eff6ff',
  productTipTextColor: '#1e3a8a',
  driveButtonLabel: 'معاينة عينة Google Drive',
  driveButtonBgColor: '#ecfdf5',
  driveButtonTextColor: '#065f46',
  discountBadgeShowPercent: true,
  discountBadgeShowAmount: false,
  discountBadgePosition: 'top-right',
  discountBadgeBgColor: '#dc2626',
  discountBadgeTextColor: '#ffffff',
  categories: DEFAULT_CATEGORIES,
  stages: DEFAULT_STAGES,
  socialLinks: [
    { id: 'soc_fb', label: 'صفحة الفيسبوك', url: 'https://www.facebook.com/share/17bS2p2v12/', color: '#1877f2' },
    { id: 'soc_wa', label: 'جروب الواتساب', url: 'https://chat.whatsapp.com/I8vT9t7k8t60H5H7s5X2yG', color: '#16a34a' },
    { id: 'soc_tg', label: 'قناة التيليجرام', url: 'https://t.me/el3bakera_edu', color: '#0284c7' }
  ],
  upcomingItems: [
    {
      id: 'up_1',
      title: 'مذكرة المراجعة النهائية للصف الأول الثانوي',
      stage: 'المرحلة الثانوية',
      status: 'قيد المراجعة النهائية والتنسيق',
      eta: 'قريباً جداً'
    },
    {
      id: 'up_2',
      title: 'بنك الأسئلة الشامل للصف السادس الابتدائي',
      stage: 'المرحلة الابتدائية',
      status: 'جاري التنسيق وإضافة نماذج الوزارة',
      eta: 'الأسبوع القادم'
    },
    {
      id: 'up_3',
      title: 'مذكرات الترم الثاني المطورة',
      stage: 'جميع المراحل',
      status: 'جاري التجهيز والتنسيق',
      eta: 'قريباً'
    }
  ],
  testimonialsTitle: 'آراء وتقييمات المعلمين في مذكراتنا',
  testimonialsSubtitle: 'تجارب حقيقية لمعلمين استخدموا مذكراتنا المخصصة في فصولهم ومجموعاتهم',
  testimonials: [
    {
      id: 'test_1',
      author: 'أ/ محمود عبد الرحمن',
      role: 'معلم أول لغة عربية',
      text: 'مذكرات منسقة باحترافية عالية جداً وتغني الطالب عن أي مصدر خارجي، والتخصيص بالاسم والشعار ممتاز.',
      rating: 5,
      image: ''
    },
    {
      id: 'test_2',
      author: 'أ/ سارة السيد',
      role: 'معلمة لغة عربية للمرحلة الإعدادية',
      text: 'سرعة في التسليم وجودة طباعة مبهرة، وبنوك المراجعة شاملة لكل أسئلة التقييمات والكتاب المدرسي.',
      rating: 5,
      image: ''
    }
  ]
};

const DEFAULT_PRODUCTS = [
  {
    id: 'prod_1',
    title: 'بنك مراجعة الصف الثالث الإعدادي',
    subject: 'اللغة العربية',
    stage: 'المرحلة الإعدادية',
    grade: 'الصف الثالث الإعدادي',
    category: 'مراجعات وبنوك أسئلة',
    pagesCount: 109,
    price: 199,
    oldPrice: 250,
    badge: 'الأكثر طلباً للمراجعة النهائية',
    tipText: 'يشمل جميع أسئلة الكتاب المدرسي والتقييمات الأسبوعية مجابة بالكامل.',
    driveUrl: '',
    description:
      'بنك مراجعة شامل ومنسق بأحدث المواصفات للصف الثالث الإعدادي، جاهز للطباعة الفورية باسمك وشعار سلسلتك.',
    coverImage: makeCoverSvg('بنك مراجعة الصف الثالث الإعدادي', '109 صفحة • شاملة الإجابات', '#1e3a8a', '#2563eb'),
    sampleImages: [],
    hidden: false
  },
  {
    id: 'prod_2',
    title: 'بنك مراجعة الصف الثاني الإعدادي',
    subject: 'اللغة العربية',
    stage: 'المرحلة الإعدادية',
    grade: 'الصف الثاني الإعدادي',
    category: 'مراجعات وبنوك أسئلة',
    pagesCount: 106,
    price: 149,
    oldPrice: 200,
    badge: 'محدث وفق أحدث التعديلات',
    tipText: '',
    driveUrl: '',
    description:
      'بنك مراجعة متكامل للصف الثاني الإعدادي يغطي كافة فروع المادة بتدريبات متنوعة ونماذج امتحانات.',
    coverImage: makeCoverSvg('بنك مراجعة الصف الثاني الإعدادي', '106 صفحة • منسقة باحترافية', '#065f46', '#059669'),
    sampleImages: [],
    hidden: false
  },
  {
    id: 'prod_3',
    title: 'بوكليت الاختبارات الشاملة للصف الثاني الإعدادي',
    subject: 'اللغة العربية',
    stage: 'المرحلة الإعدادية',
    grade: 'الصف الثاني الإعدادي',
    category: 'بوكليت الامتحانات الشاملة',
    pagesCount: 48,
    price: 99,
    oldPrice: 150,
    badge: 'نماذج استرشادية مجابة',
    tipText: 'للمراجعة المُثلى اطلبه مع بنك المراجعة.',
    driveUrl: '',
    description: 'بوكليت اختبارات نهائية شاملة على المنهج بالكامل لتدريب الطلاب على نظام الورقة الامتحانية.',
    coverImage: makeCoverSvg('بوكليت الاختبارات الشاملة', 'الصف الثاني الإعدادي • 48 صفحة', '#4c1d95', '#7c3aed'),
    sampleImages: [],
    hidden: false
  },
  {
    id: 'prod_4',
    title: 'بنك مراجعة الصف الأول الإعدادي',
    subject: 'اللغة العربية',
    stage: 'المرحلة الإعدادية',
    grade: 'الصف الأول الإعدادي',
    category: 'مراجعات وبنوك أسئلة',
    pagesCount: 98,
    price: 149,
    oldPrice: 200,
    badge: 'المنهج الجديد المطور',
    tipText: '',
    driveUrl: '',
    description: 'بنك مراجعة متكامل وفق المنهج الجديد للصف الأول الإعدادي شامل التقييمات والأداءات الصفية.',
    coverImage: makeCoverSvg('بنك مراجعة الصف الأول الإعدادي', 'المنهج الجديد • 98 صفحة', '#0f766e', '#14b8a6'),
    sampleImages: [],
    hidden: false
  },
  {
    id: 'prod_5',
    title: 'بوكليت الامتحانات النهائية للصف الثالث الإعدادي',
    subject: 'اللغة العربية',
    stage: 'المرحلة الإعدادية',
    grade: 'الصف الثالث الإعدادي',
    category: 'بوكليت الامتحانات الشاملة',
    pagesCount: 52,
    price: 99,
    oldPrice: 150,
    badge: 'توقعات ليلة الامتحان',
    tipText: '',
    driveUrl: '',
    description: 'بوكليت امتحانات شاملة ومطابقة لمواصفات الورقة الامتحانية للشهادة الإعدادية.',
    coverImage: makeCoverSvg('بوكليت الامتحانات النهائية', 'الصف الثالث الإعدادي • 52 صفحة', '#9a3412', '#ea580c'),
    sampleImages: [],
    hidden: false
  },
  {
    id: 'prod_6',
    title: 'منهج الترم الثاني للصف الثالث الثانوي 2027',
    subject: 'اللغة العربية',
    stage: 'المرحلة الثانوية',
    grade: 'الصف الثالث الثانوي',
    category: 'مذكرات الفصل الدراسي الثاني',
    pagesCount: 140,
    price: 249,
    oldPrice: 300,
    badge: 'إصدار خاص للثانوية العامة',
    tipText: '',
    driveUrl: '',
    description: 'شرح وتدريبات متدرجة وفق نظام التقييم الحديث للثانوية العامة.',
    coverImage: makeCoverSvg('منهج الترم الثاني 2027', 'الصف الثالث الثانوي • 140 صفحة', '#312e81', '#4f46e5'),
    sampleImages: [],
    hidden: false
  }
];

const DEFAULT_BUNDLES = [
  {
    id: 'bundle_prep_all',
    title: 'باقة مراجعات التقفيل الشاملة للمرحلة الإعدادية',
    subtitle: 'احصل على بنوك المراجعة وبوكليت الامتحانات للمرحلة الإعدادية بخصم خاص',
    productIds: ['prod_1', 'prod_2', 'prod_3', 'prod_4', 'prod_5'],
    price: 649,
    oldPrice: 895,
    badge: 'وفر 246 ج.م دفعة واحدة',
    driveUrl: '',
    allowCoupon: false
  }
];

const DEFAULT_COUPONS = [
  {
    id: 'cp_m20',
    code: 'M20',
    discountPercent: 15,
    active: true,
    label: 'خصم إطلاق المنصة 15%'
  },
  {
    id: 'cp_next15',
    code: 'NEXT15',
    discountPercent: 15,
    active: true,
    label: 'خصم خاص للمعلمين 15%'
  },
  {
    id: 'cp_vip',
    code: 'VIP7906',
    discountPercent: 25,
    active: true,
    label: 'خصم كبار المعلمين 25%'
  }
];

const DEFAULT_MULTI_OFFERS = [
  {
    id: 'offer_multi_2',
    title: 'عرض خاص عند طلب أكثر من مذكرة!',
    subtitle: 'اطلب مذكرتين فأكثر واحصل على خصم تلقائي 15% يطبق مباشرة في سلة الطلبات مخصصة باسمك وشعارك.',
    minCount: 2,
    discountType: 'percent', // 'percent' | 'fixed'
    discountValue: 15,
    maxDiscountAmount: 150,
    productIds: [], // فارغ = يسري على أي مذكرات، أو محدد بمذكرات معينة
    allowCoupon: false,
    active: true
  }
];

// حدود أخطاء لمنع توقف التطبيق
class PlatformErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans"
        >
          <div className="bg-white rounded-3xl shadow-xl border border-slate-200 p-8 max-w-md w-full text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-black text-slate-900">حدث تعارض مؤقت في البيانات المخزنة</h2>
            <p className="text-sm text-slate-500">
              اضغط على الزر بالأسفل لإعادة تشغيل المنصة وتحديث الذاكرة المؤقتة فوراً.
            </p>
            <button
              onClick={() => {
                try {
                  localStorage.clear();
                } catch {}
                window.location.reload();
              }}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md transition"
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

function MuzakkiratiPlatformInner() {
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'library' | 'bundles' | 'track' | 'admin'
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [products, setProducts] = useState(DEFAULT_PRODUCTS);
  const [bundles, setBundles] = useState(DEFAULT_BUNDLES);
  const [coupons, setCoupons] = useState(DEFAULT_COUPONS);
  const [multiOffers, setMultiOffers] = useState(DEFAULT_MULTI_OFFERS);
  const [orders, setOrders] = useState([]);

  // السلة والطلبات
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [orderForm, setOrderForm] = useState({
    teacherName: '',
    phone: '',
    seriesName: '',
    altPhone: '',
    logoMode: 'whatsapp', // 'whatsapp' | 'upload' | 'text'
    logoText: '',
    logoDataUrl: '',
    logoFileName: '',
    notes: ''
  });
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [lastOrderSuccess, setLastOrderSuccess] = useState(null);
  const logoGalleryInputRef = useRef(null);

  // البحث والفلترة في المكتبة
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStage, setSelectedStage] = useState('all');
  const [selectedGrade, setSelectedGrade] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // تتبع الطلب
  const [trackPhone, setTrackPhone] = useState('');

  // نافذة المعاينة والعينات
  const [previewProduct, setPreviewProduct] = useState(null);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [isFullscreenSample, setIsFullscreenSample] = useState(false);
  const [isLoadingSamples, setIsLoadingSamples] = useState(false);
  const touchStartXRef = useRef(null);
  const mouseStartXRef = useRef(null);

  // نافذة تواصل معنا
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);

  // الإدارة والمصادقة
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(() => {
    try {
      return sessionStorage.getItem('el3bakera_admin_auth') === '1';
    } catch {
      return false;
    }
  });
  const [showAdminLoginModal, setShowAdminLoginModal] = useState(false);
  const [adminPassInput, setAdminPassInput] = useState('');
  const [logoClickCount, setLogoClickCount] = useState(0);
  const [adminUserEmail, setAdminUserEmail] = useState('');
  const [adminSubTab, setAdminSubTab] = useState('products');
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [isDownloadingBackup, setIsDownloadingBackup] = useState(false);

  // نماذج الإدارة (المذكرات)
  const [editingProductId, setEditingProductId] = useState(null);
  const [prodForm, setProdForm] = useState({
    title: '',
    subject: 'اللغة العربية',
    stage: DEFAULT_STAGES[0].name,
    grade: DEFAULT_STAGES[0].grades[0],
    category: DEFAULT_CATEGORIES[0].name,
    pagesCount: 80,
    price: 149,
    oldPrice: 200,
    badge: 'الخيار الأفضل للمراجعة وتهيئة الطالب قبل الامتحان',
    tipText: '',
    driveUrl: '',
    description: '',
    coverImage: '',
    sampleImages: [],
    hidden: false
  });

  // نماذج الإدارة (الباقات)
  const [editingBundleId, setEditingBundleId] = useState(null);
  const [bundleForm, setBundleForm] = useState({
    title: '',
    subtitle: '',
    productIds: [],
    price: 0,
    oldPrice: 0,
    badge: 'باقة التوفير الشاملة',
    driveUrl: '',
    allowCoupon: false
  });

  // نماذج الإدارة (الكوبونات والعروض)
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponPercent, setNewCouponPercent] = useState(15);
  const [newCouponLabel, setNewCouponLabel] = useState('');

  const [editingOfferId, setEditingOfferId] = useState(null);
  const [offerForm, setOfferForm] = useState({
    title: '',
    subtitle: '',
    minCount: 2,
    discountType: 'percent',
    discountValue: 15,
    maxDiscountAmount: 150,
    productIds: [],
    allowCoupon: false,
    active: true
  });

  // نماذج الإدارة (الأقسام والمراحل)
  const [newCatName, setNewCatName] = useState('');
  const [newStageName, setNewStageName] = useState('');
  const [newGradeStageId, setNewGradeStageId] = useState(DEFAULT_STAGES[0].id);
  const [newGradeName, setNewGradeName] = useState('');

  // نماذج الإدارة (الهوية والروابط والتقييمات وقريباً)
  const [newSocialLabel, setNewSocialLabel] = useState('');
  const [newSocialUrl, setNewSocialUrl] = useState('');
  const [newSocialColor, setNewSocialColor] = useState('#2563eb');

  const [newUpcoming, setNewUpcoming] = useState({
    title: '',
    stage: 'المرحلة الإعدادية',
    status: 'جاري التجهيز والتنسيق',
    eta: 'قريباً'
  });

  const [newTestimonial, setNewTestimonial] = useState({
    author: '',
    role: 'معلم',
    text: '',
    rating: 5,
    image: ''
  });

  // إشعارات Toast
  const [toast, setToast] = useState(null);
  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 3200 ? null : prev));
    }, 3500);
  };

  // مراقبة الرابط #admin وحالة المصادقة
  useEffect(() => {
    const checkHash = () => {
      if (window.location.hash === '#admin') {
        if (isAdminAuthenticated) {
          setActiveTab('admin');
        } else {
          setShowAdminLoginModal(true);
        }
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    getRedirectResult(auth)
      .then((res) => {
        if (res?.user) {
          setAdminUserEmail(res.user.email || '');
          setIsAdminAuthenticated(true);
          try {
            sessionStorage.setItem('el3bakera_admin_auth', '1');
          } catch {}
          setShowAdminLoginModal(false);
          setActiveTab('admin');
        }
      })
      .catch(() => {});
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      if (u && u.email) {
        setAdminUserEmail(u.email);
      } else {
        setAdminUserEmail('');
      }
    });
    return () => {
      window.removeEventListener('hashchange', checkHash);
      unsubAuth();
    };
  }, [isAdminAuthenticated]);

  // تحميل البيانات من IndexedDB ثم المزامنة الخفيفة مع السحابة
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [savedSettings, savedSettingsV6, savedProds, savedProdsV5, savedBundles, savedCoupons, savedOffers, savedOrders] =
          await Promise.all([
            idbGet('settings_v7'),
            idbGet('settings_v6'),
            idbGet('products_v6'),
            idbGet('products_v5'),
            idbGet('bundles_v6'),
            idbGet('coupons_v6'),
            idbGet('multi_offers_v6'),
            idbGet('orders_v6')
          ]);

        if (!mounted) return;
        const effectiveSettings = savedSettings || savedSettingsV6;
        if (effectiveSettings) {
          setSettings((prev) => ({
            ...prev,
            ...effectiveSettings,
            categories: normalizeItems(effectiveSettings.categories, prev.categories),
            stages: normalizeItems(effectiveSettings.stages, prev.stages)
          }));
        }
        const effectiveProds = savedProds || savedProdsV5;
        if (Array.isArray(effectiveProds) && effectiveProds.length > 0) {
          setProducts(effectiveProds);
        }
        if (Array.isArray(savedBundles) && savedBundles.length > 0) {
          setBundles(savedBundles);
        }
        if (Array.isArray(savedCoupons) && savedCoupons.length > 0) {
          setCoupons(savedCoupons);
        }
        if (Array.isArray(savedOffers) && savedOffers.length > 0) {
          setMultiOffers(savedOffers);
        }
        if (Array.isArray(savedOrders) && savedOrders.length > 0) {
          setOrders(savedOrders);
        }
      } catch {
        // تجاهل
      }

      // جلب خفيف من السحابة عبر REST API (إعدادات + مذكرات + باقات + كوبونات)
      try {
        const token = await getAuthTokenSafe();
        const candidateBases = ['artifacts/el3bakera-edu/public/data', 'artifacts/default-app-id/public/data', ''];
        for (const bPath of candidateBases) {
          const prefix = bPath ? `${bPath}/` : '';
          const [sMain, cMain, cloudProds, cloudBundles, cloudCoupons, cloudOffers] = await Promise.all([
            restGetDoc(`${prefix}settings/main`, token),
            restGetDoc(`${prefix}config/main`, token),
            restListCollection(`${prefix}notebooks`, token),
            restListCollection(`${prefix}bundles`, token),
            restListCollection(`${prefix}coupons`, token),
            restListCollection(`${prefix}multi_offers`, token)
          ]);

          if (!mounted) return;
          const mergedCloudSettings =
            sMain || cMain ? { ...(cMain || {}), ...(sMain || {}) } : null;
          if (mergedCloudSettings || cloudProds.length > 0) {
            if (mergedCloudSettings) {
              const [logoDoc, heroDoc] = await Promise.all([
                restGetDoc(`${prefix}config/media_logo`, token),
                restGetDoc(`${prefix}config/media_hero_bg`, token)
              ]);
              setSettings((prev) => {
                const next = {
                  ...prev,
                  ...mergedCloudSettings,
                  logoImage: logoDoc?.dataUrl || mergedCloudSettings.logoImage || prev.logoImage,
                  heroBgImage: heroDoc?.dataUrl || mergedCloudSettings.heroBgImage || prev.heroBgImage,
                  categories: normalizeItems(mergedCloudSettings.categories, prev.categories).map((c) => ({
                    ...c,
                    coverImage: c.coverImage || makeCoverSvg(c.name, '', '#1e3a8a', '#2563eb')
                  }))
                };
                idbSet('settings_v7', next);
                return next;
              });
            }

            if (cloudProds.length > 0) {
              // جلب الأغلفة فقط في الخلفية
              const prodsWithCovers = await Promise.all(
                cloudProds.map(async (p) => {
                  const coverDoc = await restGetDoc(`${prefix}config/media_prod_cover_${p.id}`, token);
                  return {
                    ...p,
                    coverImage: coverDoc?.dataUrl || p.coverImage || '',
                    sampleImages: Array.isArray(p.sampleImages) ? p.sampleImages : []
                  };
                })
              );
              if (mounted) {
                setProducts(prodsWithCovers);
                idbSet('products_v6', prodsWithCovers);
              }
            }

            if (cloudBundles.length > 0 && mounted) {
              setBundles(cloudBundles);
              idbSet('bundles_v6', cloudBundles);
            }
            if (cloudCoupons.length > 0 && mounted) {
              setCoupons(cloudCoupons);
              idbSet('coupons_v6', cloudCoupons);
            }
            if (cloudOffers.length > 0 && mounted) {
              setMultiOffers(cloudOffers);
              idbSet('multi_offers_v6', cloudOffers);
            }
            break;
          }
        }
      } catch {
        // تجاهل
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // جلب الطلبات للمدير أو عند فتح التتبع
  useEffect(() => {
    if (!isAdminAuthenticated && activeTab !== 'track') return;
    let cancelled = false;
    (async () => {
      const token = await getAuthTokenSafe();
      const candidateBases = ['artifacts/el3bakera-edu/public/data', 'artifacts/default-app-id/public/data', ''];
      for (const bPath of candidateBases) {
        const prefix = bPath ? `${bPath}/` : '';
        const list = await restListCollection(`${prefix}orders`, token);
        if (!cancelled && list.length > 0) {
          const clean = list
            .filter((o) => !String(o.id).includes('_logo_'))
            .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
          setOrders(clean);
          idbSet('orders_v6', clean);
          break;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAdminAuthenticated, activeTab]);

  // تحميل صور العينات عند الطلب فقط عند فتح المعاينة لتسريع المنصة 10 أضعاف
  const loadProductSamplesOnDemand = async (prod) => {
    if (!prod || !prod.id) return;
    if (Array.isArray(prod.sampleImages) && prod.sampleImages.length > 0) return;
    setIsLoadingSamples(true);
    try {
      const token = await getAuthTokenSafe();
      const candidateBases = [
        'artifacts/el3bakera-edu/public/data',
        'artifacts/default-app-id/public/data',
        ''
      ];

      for (const bPath of candidateBases) {
        const prefix = bPath ? `${bPath}/` : '';
        const legacyDoc = await restGetDoc(`${prefix}notebook_samples/${prod.id}`, token).catch(() => null);
        if (legacyDoc) {
          const imgs = Array.isArray(legacyDoc.sampleImages)
            ? legacyDoc.sampleImages
            : Array.isArray(legacyDoc.images)
            ? legacyDoc.images
            : [];
          if (imgs.length > 0) {
            setPreviewProduct((prev) => (prev && prev.id === prod.id ? { ...prev, sampleImages: imgs } : prev));
            setProducts((prev) => {
              const next = prev.map((p) => (p.id === prod.id ? { ...p, sampleImages: imgs } : p));
              idbSet('products_v6', next);
              return next;
            });
            return;
          }
        }

        const sampleDocs = await Promise.all(
          Array.from({ length: 20 }, (_, idx) =>
            restGetDoc(`${prefix}config/media_prod_sample_${prod.id}_${idx}`, token).catch(() => null)
          )
        );
        const loadedImgs = sampleDocs
          .filter((d) => d && typeof d.dataUrl === 'string' && d.dataUrl.length > 0)
          .map((d) => d.dataUrl);

        if (loadedImgs.length > 0) {
          setPreviewProduct((prev) => (prev && prev.id === prod.id ? { ...prev, sampleImages: loadedImgs } : prev));
          setProducts((prev) => {
            const next = prev.map((p) => (p.id === prod.id ? { ...p, sampleImages: loadedImgs } : p));
            idbSet('products_v6', next);
            return next;
          });
          return;
        }
      }
    } catch {
      // تجاهل الأخطاء الصامتة
    } finally {
      setIsLoadingSamples(false);
    }
  };

  const openProductPreview = (prod) => {
    setPreviewProduct(prod);
    setPreviewIndex(0);
    setIsFullscreenSample(false);
    loadProductSamplesOnDemand(prod);
  };

  // قائمة صور المعاينة (الغلاف + صفحات العينة الداخلية)
  const previewImagesList = useMemo(() => {
    if (!previewProduct) return [];
    const list = [];
    if (previewProduct.coverImage) list.push(previewProduct.coverImage);
    if (Array.isArray(previewProduct.sampleImages)) {
      previewProduct.sampleImages.forEach((img) => {
        if (img && img !== previewProduct.coverImage) list.push(img);
      });
    }
    return list;
  }, [previewProduct]);

  const goNextSample = () => {
    if (previewImagesList.length <= 1) return;
    setPreviewIndex((prev) => (prev + 1) % previewImagesList.length);
  };

  const goPrevSample = () => {
    if (previewImagesList.length <= 1) return;
    setPreviewIndex((prev) => (prev - 1 + previewImagesList.length) % previewImagesList.length);
  };

  const handleSampleTouchStart = (e) => {
    if (e.touches && e.touches.length > 0) {
      touchStartXRef.current = e.touches[0].clientX;
    }
  };

  const handleSampleTouchEnd = (e) => {
    if (touchStartXRef.current === null || !e.changedTouches || e.changedTouches.length === 0) return;
    const diffX = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(diffX) > 40) {
      if (diffX > 0) {
        goNextSample();
      } else {
        goPrevSample();
      }
    }
  };

  const handleSampleMouseDown = (e) => {
    mouseStartXRef.current = e.clientX;
  };

  const handleSampleMouseUp = (e) => {
    if (mouseStartXRef.current === null) return;
    const diffX = e.clientX - mouseStartXRef.current;
    mouseStartXRef.current = null;
    if (Math.abs(diffX) > 45) {
      if (diffX > 0) {
        goNextSample();
      } else {
        goPrevSample();
      }
    }
  };

  useEffect(() => {
    if (!previewProduct) return;
    const onKeyDown = (e) => {
      if (e.key === 'ArrowRight') goPrevSample();
      if (e.key === 'ArrowLeft') goNextSample();
      if (e.key === 'Escape') {
        if (isFullscreenSample) setIsFullscreenSample(false);
        else setPreviewProduct(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // سحب كافة الصور والبيانات من السحابة
  const handleForcePullFromCloud = async () => {
    setIsSyncingCloud(true);
    try {
      const token = await getAuthTokenSafe();
      const candidateBases = [
        'artifacts/el3bakera-edu/public/data',
        'artifacts/default-app-id/public/data',
        ''
      ];

      let allConfigDocs = [];
      let pulledProdsRaw = [];
      let pulledBundles = [];
      let pulledCoupons = [];
      let pulledOffers = [];
      let activeSettingsCloud = null;
      let pulledOrders = [];

      for (const bPath of candidateBases) {
        const prefix = bPath ? `${bPath}/` : '';
        const [cfgDocs, prods, bnds, cps, offs, sData, cfgMainData, ords] = await Promise.all([
          restListCollection(`${prefix}config`, token),
          restListCollection(`${prefix}notebooks`, token),
          restListCollection(`${prefix}bundles`, token),
          restListCollection(`${prefix}coupons`, token),
          restListCollection(`${prefix}multi_offers`, token),
          restGetDoc(`${prefix}settings/main`, token),
          restGetDoc(`${prefix}config/main`, token),
          restListCollection(`${prefix}orders`, token)
        ]);

        if (cfgDocs.length > 0) allConfigDocs = [...allConfigDocs, ...cfgDocs];
        if (prods.length > pulledProdsRaw.length) pulledProdsRaw = prods;
        if (bnds.length > pulledBundles.length) pulledBundles = bnds;
        if (cps.length > pulledCoupons.length) pulledCoupons = cps;
        if (offs.length > pulledOffers.length) pulledOffers = offs;
        if (!activeSettingsCloud && (sData || cfgMainData)) {
          activeSettingsCloud = sData || cfgMainData;
        }
        if (ords.length > pulledOrders.length) pulledOrders = ords;
      }

      const mediaMap = {};
      allConfigDocs.forEach((d) => {
        if (String(d.id).startsWith('media_') && d.dataUrl) {
          mediaMap[d.id] = d.dataUrl;
        }
      });

      if (activeSettingsCloud) {
        const mergedSettings = {
          ...settings,
          ...activeSettingsCloud,
          logoImage: mediaMap.media_logo || settings.logoImage,
          heroBgImage: mediaMap.media_hero_bg || settings.heroBgImage,
          categories: normalizeItems(activeSettingsCloud.categories, settings.categories).map((c) => ({
            ...c,
            coverImage: mediaMap[`media_cat_${c.id}`] || c.coverImage || makeCoverSvg(c.name, '', '#1e3a8a', '#2563eb')
          }))
        };
        setSettings(mergedSettings);
        await idbSet('settings_v7', mergedSettings);
      }

      if (pulledProdsRaw.length > 0) {
        const pulledProds = pulledProdsRaw.map((p) => {
          const samples = [];
          for (let i = 0; i < 25; i++) {
            const key = `media_prod_sample_${p.id}_${i}`;
            if (mediaMap[key]) samples.push(mediaMap[key]);
          }
          return {
            ...p,
            coverImage: mediaMap[`media_prod_cover_${p.id}`] || p.coverImage || '',
            sampleImages: samples.length > 0 ? samples : p.sampleImages || []
          };
        });
        setProducts(pulledProds);
        await idbSet('products_v6', pulledProds);
      }

      if (pulledBundles.length > 0) {
        setBundles(pulledBundles);
        await idbSet('bundles_v6', pulledBundles);
      }

      if (pulledCoupons.length > 0) {
        setCoupons(pulledCoupons);
        await idbSet('coupons_v6', pulledCoupons);
      }

      if (pulledOffers.length > 0) {
        setMultiOffers(pulledOffers);
        await idbSet('multi_offers_v6', pulledOffers);
      }

      if (pulledOrders.length > 0) {
        const cleanOrders = pulledOrders
          .filter((o) => !String(o.id).includes('_logo_'))
          .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setOrders(cleanOrders);
        await idbSet('orders_v6', cleanOrders);
      }

      showToast(
        `تم سحب ${pulledProdsRaw.length} مذكرة و ${Object.keys(mediaMap).length} صورة من السحابة بنجاح!`
      );
    } catch (err) {
      showToast(`تعذر السحب من السحابة: ${err?.message || ''}`, 'error');
    } finally {
      setIsSyncingCloud(false);
    }
  };

  // حفظ ونشر جميع التعديلات والصور إلى السحابة
  const handlePublishAllToCloud = async (
    customSettings = settings,
    customProducts = products,
    customBundles = bundles,
    customCoupons = coupons,
    customOffers = multiOffers
  ) => {
    setIsSyncingCloud(true);
    try {
      const token = await getAuthTokenSafe();
      const base = 'artifacts/el3bakera-edu/public/data';

      // فصل الصور الكبيرة عن مستند الإعدادات
      const cleanCategories = (customSettings.categories || []).map((c) => {
        const { coverImage, ...rest } = c;
        return rest;
      });
      const { logoImage, heroBgImage, ...cleanSettingsPayload } = customSettings;
      cleanSettingsPayload.categories = cleanCategories;

      await Promise.all([
        restSetDoc(`${base}/settings/main`, cleanSettingsPayload, token),
        restSetDoc(`${base}/config/main`, cleanSettingsPayload, token)
      ]);

      if (logoImage && logoImage.startsWith('data:')) {
        await restSetDoc(`${base}/config/media_logo`, { dataUrl: logoImage }, token);
      }
      if (heroBgImage && heroBgImage.startsWith('data:')) {
        await restSetDoc(`${base}/config/media_hero_bg`, { dataUrl: heroBgImage }, token);
      }
      for (const cat of customSettings.categories || []) {
        if (cat.coverImage && cat.coverImage.startsWith('data:image/') && !cat.coverImage.startsWith('data:image/svg')) {
          await restSetDoc(`${base}/config/media_cat_${cat.id}`, { dataUrl: cat.coverImage }, token);
        }
      }

      // نشر المذكرات وصورها
      for (const prod of customProducts) {
        const { coverImage, sampleImages, ...cleanProd } = prod;
        await restSetDoc(`${base}/notebooks/${prod.id}`, cleanProd, token);
        if (coverImage && coverImage.startsWith('data:image/') && !coverImage.startsWith('data:image/svg')) {
          await restSetDoc(`${base}/config/media_prod_cover_${prod.id}`, { dataUrl: coverImage }, token);
        }
        if (Array.isArray(sampleImages)) {
          for (let idx = 0; idx < sampleImages.length; idx++) {
            const sImg = sampleImages[idx];
            if (sImg && sImg.startsWith('data:')) {
              await restSetDoc(`${base}/config/media_prod_sample_${prod.id}_${idx}`, { dataUrl: sImg }, token);
            }
          }
        }
      }

      // نشر الباقات
      for (const bnd of customBundles) {
        await restSetDoc(`${base}/bundles/${bnd.id}`, bnd, token);
      }

      // نشر الكوبونات
      for (const cp of customCoupons) {
        await restSetDoc(`${base}/coupons/${cp.id}`, cp, token);
      }

      // نشر عروض التجميع
      for (const off of customOffers) {
        await restSetDoc(`${base}/multi_offers/${off.id}`, off, token);
      }

      await Promise.all([
        idbSet('settings_v7', customSettings),
        idbSet('products_v6', customProducts),
        idbSet('bundles_v6', customBundles),
        idbSet('coupons_v6', customCoupons),
        idbSet('multi_offers_v6', customOffers)
      ]);

      showToast('تم حفظ ونشر جميع التعديلات والصور للعملاء بنجاح!');
    } catch (err) {
      showToast(`حدث خطأ أثناء النشر السحابي: ${err?.message || ''}`, 'error');
    } finally {
      setIsSyncingCloud(false);
    }
  };

  // تحميل نسخة احتياطية JSON شاملة
  const handleDownloadBackupFile = async () => {
    setIsDownloadingBackup(true);
    try {
      const backupPayload = {
        version: 'el3bakera_v7',
        exportedAt: new Date().toISOString(),
        settings,
        products,
        bundles,
        coupons,
        multiOffers,
        orders
      };
      const jsonStr = JSON.stringify(backupPayload, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `el3bakera_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      showToast('تم تحميل النسخة الاحتياطية على جهازك بنجاح!');
    } catch {
      showToast('تعذر تحميل ملف النسخة الاحتياطية', 'error');
    } finally {
      setIsDownloadingBackup(false);
    }
  };

  const handleImportBackupFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (parsed.settings) {
          setSettings((prev) => ({ ...prev, ...parsed.settings }));
          await idbSet('settings_v7', parsed.settings);
        }
        if (Array.isArray(parsed.products)) {
          setProducts(parsed.products);
          await idbSet('products_v6', parsed.products);
        }
        if (Array.isArray(parsed.bundles)) {
          setBundles(parsed.bundles);
          await idbSet('bundles_v6', parsed.bundles);
        }
        if (Array.isArray(parsed.coupons)) {
          setCoupons(parsed.coupons);
          await idbSet('coupons_v6', parsed.coupons);
        }
        if (Array.isArray(parsed.multiOffers)) {
          setMultiOffers(parsed.multiOffers);
          await idbSet('multi_offers_v6', parsed.multiOffers);
        }
        showToast('تم استيراد النسخة الاحتياطية بنجاح! اضغط "حفظ ونشر" لمزامنتها.');
      } catch {
        showToast('ملف النسخة الاحتياطية غير صالح', 'error');
      }
    };
    reader.readAsText(file);
  };

  // حسابات السلة والخصومات (كوبونات + عروض أكثر من مذكرة + استثناء الباقات)
  const cartSummary = useMemo(() => {
    const subtotal = cart.reduce((acc, item) => acc + Number(item.price || 0) * (item.qty || 1), 0);
    const totalNotebooksCount = cart.reduce((acc, item) => {
      if (item.type === 'bundle') {
        return acc + (Array.isArray(item.productIds) ? item.productIds.length : 1);
      }
      return acc + (item.qty || 1);
    }, 0);

    // المبلغ المؤهل للكوبونات (استثناء الباقات غير المسموح لها بالكوبون)
    const couponEligibleSubtotal = cart.reduce((acc, item) => {
      if (item.type === 'bundle' && !item.allowCoupon) return acc;
      return acc + Number(item.price || 0) * (item.qty || 1);
    }, 0);

    // حساب أفضل عرض تجميعي (أكثر من مذكرة)
    let bestMultiDiscount = 0;
    let appliedMultiOffer = null;
    for (const offer of multiOffers) {
      if (!offer.active) continue;
      let matchingSubtotal = 0;
      let matchingCount = 0;
      cart.forEach((item) => {
        if (item.type === 'bundle') return;
        const isMatch =
          !Array.isArray(offer.productIds) ||
          offer.productIds.length === 0 ||
          offer.productIds.includes(item.id);
        if (isMatch) {
          matchingSubtotal += Number(item.price || 0) * (item.qty || 1);
          matchingCount += item.qty || 1;
        }
      });

      if (matchingCount >= Number(offer.minCount || 2)) {
        let calc = 0;
        if (offer.discountType === 'fixed') {
          calc = Math.min(matchingSubtotal, Number(offer.discountValue || 0));
        } else {
          calc = Math.round((matchingSubtotal * Number(offer.discountValue || 0)) / 100);
          if (Number(offer.maxDiscountAmount || 0) > 0) {
            calc = Math.min(calc, Number(offer.maxDiscountAmount));
          }
        }
        if (calc > bestMultiDiscount) {
          bestMultiDiscount = calc;
          appliedMultiOffer = offer;
        }
      }
    }

    // حساب خصم الكوبون
    let couponDiscount = 0;
    if (appliedCoupon && appliedCoupon.active !== false) {
      const pct = Number(
        appliedCoupon.discountPercent ?? appliedCoupon.discount ?? appliedCoupon.value ?? 0
      );
      if (pct > 0 && couponEligibleSubtotal > 0) {
        couponDiscount = Math.round((couponEligibleSubtotal * pct) / 100);
      }
    }

    // تحديد الخصم النهائي (دمج أم اختيار الأعلى)
    let finalDiscount = 0;
    let discountReason = '';
    if (appliedMultiOffer && couponDiscount > 0) {
      if (appliedMultiOffer.allowCoupon) {
        finalDiscount = Math.min(subtotal, bestMultiDiscount + couponDiscount);
        discountReason = `${appliedMultiOffer.title} + كوبون ${appliedCoupon.code}`;
      } else if (couponDiscount > bestMultiDiscount) {
        finalDiscount = couponDiscount;
        discountReason = `كوبون ${appliedCoupon.code}`;
      } else {
        finalDiscount = bestMultiDiscount;
        discountReason = appliedMultiOffer.title;
      }
    } else if (couponDiscount > 0) {
      finalDiscount = couponDiscount;
      discountReason = `كوبون ${appliedCoupon.code}`;
    } else if (bestMultiDiscount > 0) {
      finalDiscount = bestMultiDiscount;
      discountReason = appliedMultiOffer.title;
    }

    const total = Math.max(0, subtotal - finalDiscount);
    return {
      subtotal,
      totalNotebooksCount,
      couponEligibleSubtotal,
      bestMultiDiscount,
      appliedMultiOffer,
      couponDiscount,
      finalDiscount,
      discountReason,
      total
    };
  }, [cart, appliedCoupon, multiOffers]);

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    const found = coupons.find((c) => String(c.code || '').trim().toUpperCase() === code && c.active !== false);
    if (!found) {
      showToast('كود الكوبون غير صحيح أو منتهي الصلاحية', 'error');
      return;
    }
    setAppliedCoupon(found);
    showToast(`تم تطبيق كوبون الخصم (${found.code}) بنجاح!`);
  };

  const addToCart = (item, type = 'product') => {
    setCart((prev) => {
      const existing = prev.find((x) => x.id === item.id && x.type === type);
      if (existing) {
        showToast('تمت إضافة المذكرة إلى سلة الطلبات');
        return prev;
      }
      showToast(`تمت إضافة "${item.title}" إلى السلة`);
      return [...prev, { ...item, type, qty: 1 }];
    });
  };

  const removeFromCart = (id) => {
    setCart((prev) => prev.filter((x) => x.id !== id));
  };

  // تأكيد الطلب وحفظه في السحابة أولاً ثم التوجيه إلى واتساب
  const handleConfirmOrder = async () => {
    if (cart.length === 0) {
      showToast('سلة الطلبات فارغة', 'error');
      return;
    }
    if (!orderForm.teacherName.trim() || !orderForm.phone.trim()) {
      showToast('يرجى إدخال اسم المعلم ورقم الهاتف الأساسي', 'error');
      return;
    }
    if (orderForm.logoMode === 'upload' && !orderForm.logoDataUrl) {
      showToast('يرجى اختيار صورة الشعار من معرض الصور أولاً أو اختيار وسيلة أخرى', 'error');
      return;
    }
    if (orderForm.logoMode === 'text' && !orderForm.logoText.trim()) {
      showToast('يرجى كتابة نص الشعار المطلوب وضعه على المذكرة', 'error');
      return;
    }

    setIsSubmittingOrder(true);
    try {
      const token = await getAuthTokenSafe();
      const base = 'artifacts/el3bakera-edu/public/data';
      const orderId = `ORD-${Math.floor(100000 + Math.random() * 900000)}`;

      let logoStatusLabel = 'سأرسله على واتساب';
      if (orderForm.logoMode === 'upload') {
        logoStatusLabel = 'تم رفع صورة الشعار بالجودة الكاملة';
      } else if (orderForm.logoMode === 'text') {
        logoStatusLabel = `شعار نصي: ${orderForm.logoText.trim()}`;
      }

      const orderPayload = {
        id: orderId,
        teacherName: orderForm.teacherName.trim(),
        phone: orderForm.phone.trim(),
        altPhone: orderForm.altPhone.trim(),
        seriesName: orderForm.seriesName.trim(),
        logoMode: orderForm.logoMode,
        logoText: orderForm.logoText.trim(),
        logoStatusLabel,
        hasUploadedLogo: orderForm.logoMode === 'upload' && Boolean(orderForm.logoDataUrl),
        logoFileName: orderForm.logoFileName || `${orderId}_logo.png`,
        notes: orderForm.notes.trim(),
        items: cart.map((c) => ({
          id: c.id,
          title: c.title,
          price: Number(c.price || 0),
          type: c.type || 'product'
        })),
        subtotal: cartSummary.subtotal,
        discount: cartSummary.finalDiscount,
        discountReason: cartSummary.discountReason,
        total: cartSummary.total,
        status: 'قيد المراجعة والتجهيز',
        createdAt: new Date().toLocaleString('ar-EG'),
        createdAtMs: Date.now()
      };

      // حفظ الطلب في السحابة عبر REST API
      await restSetDoc(`${base}/orders/${orderId}`, orderPayload, token);

      // حفظ الشعار بالجودة الكاملة مقسماً لأجزاء صغيرة لضمان نجاح الرفع 100%
      if (orderForm.logoMode === 'upload' && orderForm.logoDataUrl) {
        const chunkSize = 400000;
        const totalChunks = Math.ceil(orderForm.logoDataUrl.length / chunkSize);
        for (let i = 0; i < totalChunks; i++) {
          const chunkData = orderForm.logoDataUrl.slice(i * chunkSize, (i + 1) * chunkSize);
          await restSetDoc(
            `${base}/orders/${orderId}_logo_${i}`,
            {
              orderId,
              chunkIndex: i,
              totalChunks,
              fileName: orderForm.logoFileName || `${orderId}_logo.png`,
              dataUrl: chunkData
            },
            token
          );
        }
      }

      setOrders((prev) => {
        const next = [orderPayload, ...prev];
        idbSet('orders_v6', next);
        return next;
      });

      const itemsLines = cart.map((c, idx) => `${idx + 1}. ${c.title} (${c.price} ج.م)`).join('\n');
      const waMsg = [
        `*طلب جديد من ${settings.platformName}*`,
        `*رقم الطلب:* #${orderId}`,
        `*اسم المعلم:* ${orderPayload.teacherName}`,
        `*رقم الهاتف:* ${orderPayload.phone}`,
        orderPayload.altPhone ? `*هاتف إضافي:* ${orderPayload.altPhone}` : '',
        orderPayload.seriesName ? `*اسم السلسلة:* ${orderPayload.seriesName}` : '',
        `*الشعار:* ${logoStatusLabel}`,
        `*المذكرات المطلوبة:*\n${itemsLines}`,
        cartSummary.finalDiscount > 0
          ? `*الخصم (${cartSummary.discountReason}):* -${cartSummary.finalDiscount} ج.م`
          : '',
        `*الإجمالي النهائي:* ${cartSummary.total} ج.م`,
        orderPayload.notes ? `*ملاحظات:* ${orderPayload.notes}` : ''
      ]
        .filter(Boolean)
        .join('\n');

      const waUrl = `https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(waMsg)}`;
      setLastOrderSuccess({ orderId, waUrl });
      setCart([]);
      showToast('تم تسجيل طلبك بنجاح! جاري تحويلك إلى واتساب...');

      const win = window.open(waUrl, '_blank');
      if (!win) {
        window.location.href = waUrl;
      }
    } catch (err) {
      showToast(`تعذر إرسال الطلب للسحابة: ${err?.message || 'تأكد من اتصال الإنترنت'}`, 'error');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  // تحميل شعار المعلم بالجودة الكاملة من لوحة الإدارة
  const handleDownloadOrderLogo = async (order) => {
    try {
      const token = await getAuthTokenSafe();
      const candidateBases = ['artifacts/el3bakera-edu/public/data', 'artifacts/default-app-id/public/data', ''];
      let assembledDataUrl = '';
      let fileName = order.logoFileName || `${order.id}_logo.png`;

      for (const bPath of candidateBases) {
        const prefix = bPath ? `${bPath}/` : '';
        const firstChunk = await restGetDoc(`${prefix}orders/${order.id}_logo_0`, token);
        if (firstChunk && firstChunk.dataUrl) {
          const totalChunks = Number(firstChunk.totalChunks || 1);
          fileName = firstChunk.fileName || fileName;
          const parts = [firstChunk.dataUrl];
          for (let i = 1; i < totalChunks; i++) {
            const cDoc = await restGetDoc(`${prefix}orders/${order.id}_logo_${i}`, token);
            if (cDoc && cDoc.dataUrl) parts.push(cDoc.dataUrl);
          }
          assembledDataUrl = parts.join('');
          break;
        }
        const legacyLogo = await restGetDoc(`${prefix}config/order_logo_${order.id}`, token);
        if (legacyLogo && legacyLogo.dataUrl) {
          assembledDataUrl = legacyLogo.dataUrl;
          break;
        }
      }

      if (!assembledDataUrl) {
        showToast('ملف الشعار غير متوفر لهذا الطلب', 'error');
        return;
      }

      const a = document.createElement('a');
      a.href = assembledDataUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('تم تحميل شعار المعلم بالجودة الكاملة!');
    } catch {
      showToast('حدث خطأ أثناء تحميل الشعار', 'error');
    }
  };

  // تحديث حالة الطلب أو حذفه
  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    try {
      const token = await getAuthTokenSafe();
      const base = 'artifacts/el3bakera-edu/public/data';
      const target = orders.find((o) => o.id === orderId);
      if (target) {
        await restSetDoc(`${base}/orders/${orderId}`, { ...target, status: newStatus }, token);
      }
      setOrders((prev) => {
        const next = prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o));
        idbSet('orders_v6', next);
        return next;
      });
      showToast('تم تحديث حالة الطلب');
    } catch {
      showToast('تعذر تحديث حالة الطلب', 'error');
    }
  };

  const handleDeleteOrder = async (orderId) => {
    try {
      const token = await getAuthTokenSafe();
      const base = 'artifacts/el3bakera-edu/public/data';
      await restDeleteDoc(`${base}/orders/${orderId}`, token);
      for (let i = 0; i < 10; i++) {
        await restDeleteDoc(`${base}/orders/${orderId}_logo_${i}`, token);
      }
      setOrders((prev) => {
        const next = prev.filter((o) => o.id !== orderId);
        idbSet('orders_v6', next);
        return next;
      });
      showToast('تم حذف الطلب بنجاح');
    } catch {
      showToast('تعذر حذف الطلب', 'error');
    }
  };

  const handleDeleteCompletedOrders = async () => {
    const completed = orders.filter((o) => o.status === 'تم التسليم ومكتمل');
    if (completed.length === 0) {
      showToast('لا توجد طلبات مكتملة لحذفها', 'error');
      return;
    }
    for (const ord of completed) {
      await handleDeleteOrder(ord.id);
    }
    showToast(`تم حذف ${completed.length} طلب مكتمل`);
  };

  // المذكرات المرئية للعملاء
  const visibleProducts = useMemo(() => products.filter((p) => !p.hidden), [products]);

  // المذكرات المعروضة على الشاشة الرئيسية حسب إعدادات التحكم الكامل
  const homeDisplayedProducts = useMemo(() => {
    if (settings.homeDisplayMode === 'manual') {
      const ids = Array.isArray(settings.homeFeaturedProductIds) ? settings.homeFeaturedProductIds : [];
      const mapped = ids
        .map((id) => visibleProducts.find((p) => p.id === id))
        .filter(Boolean);
      return mapped.length > 0 ? mapped : visibleProducts.slice(0, Number(settings.homeMaxCount || 8));
    }
    return visibleProducts.slice(0, Number(settings.homeMaxCount || 8));
  }, [visibleProducts, settings.homeDisplayMode, settings.homeFeaturedProductIds, settings.homeMaxCount]);

  // المذكرات المفلترة في صفحة المكتبة
  const filteredLibraryProducts = useMemo(() => {
    return visibleProducts.filter((p) => {
      if (selectedStage !== 'all' && p.stage !== selectedStage) return false;
      if (selectedGrade !== 'all' && p.grade !== selectedGrade) return false;
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${p.title} ${p.description || ''} ${p.subject || ''} ${p.grade || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [visibleProducts, selectedStage, selectedGrade, selectedCategory, searchQuery]);

  // شارة الخصم على بطاقة المذكرة
  const renderDiscountBadge = (price, oldPrice) => {
    const p = Number(price || 0);
    const oldP = Number(oldPrice || 0);
    if (oldP <= p || p <= 0) return null;
    const diff = oldP - p;
    const pct = Math.round((diff / oldP) * 100);
    const parts = [];
    if (settings.discountBadgeShowPercent !== false) parts.push(`خصم ${pct}%`);
    if (settings.discountBadgeShowAmount) parts.push(`وفر ${diff} ج.م`);
    if (parts.length === 0) return null;

    const posClass =
      settings.discountBadgePosition === 'top-left' ? 'top-3 left-3' : 'top-3 right-3';

    return (
      <span
        style={{
          backgroundColor: settings.discountBadgeBgColor || '#dc2626',
          color: settings.discountBadgeTextColor || '#ffffff'
        }}
        className={`absolute ${posClass} z-10 px-2.5 py-1 rounded-xl text-xs font-extrabold shadow-md`}
      >
        {parts.join(' • ')}
      </span>
    );
  };

  // حساب السعر الأصلي التلقائي للباقة في لوحة الإدارة
  const bundleAutoOldPrice = useMemo(() => {
    return (bundleForm.productIds || []).reduce((sum, id) => {
      const prod = products.find((p) => p.id === id);
      return sum + Number(prod?.price || 0);
    }, 0);
  }, [bundleForm.productIds, products]);

  // حساب المبلغ الإجمالي لعروض الحصول على أكثر من مذكرة في لوحة الإدارة
  const offerAutoSummary = useMemo(() => {
    const selectedIds = Array.isArray(offerForm.productIds) ? offerForm.productIds : [];
    const totalSelected = selectedIds.reduce((sum, id) => {
      const prod = products.find((p) => p.id === id);
      return sum + Number(prod?.price || 0);
    }, 0);
    let discountVal = 0;
    if (totalSelected > 0) {
      if (offerForm.discountType === 'fixed') {
        discountVal = Math.min(totalSelected, Number(offerForm.discountValue || 0));
      } else {
        discountVal = Math.round((totalSelected * Number(offerForm.discountValue || 0)) / 100);
        if (Number(offerForm.maxDiscountAmount || 0) > 0) {
          discountVal = Math.min(discountVal, Number(offerForm.maxDiscountAmount));
        }
      }
    }
    return {
      totalSelected,
      discountVal,
      afterDiscount: Math.max(0, totalSelected - discountVal)
    };
  }, [offerForm.productIds, offerForm.discountType, offerForm.discountValue, offerForm.maxDiscountAmount, products]);

  // تسجيل الدخول السري للإدارة
  const handleLogoSecretClick = () => {
    const next = logoClickCount + 1;
    if (next >= 5) {
      setLogoClickCount(0);
      if (isAdminAuthenticated) {
        setActiveTab('admin');
      } else {
        setShowAdminLoginModal(true);
      }
    } else {
      setLogoClickCount(next);
      setTimeout(() => setLogoClickCount(0), 2500);
    }
  };

  const handleAdminPassLogin = (e) => {
    e.preventDefault();
    if (adminPassInput.trim() === String(settings.adminPasscode || '7906')) {
      setIsAdminAuthenticated(true);
      try {
        sessionStorage.setItem('el3bakera_admin_auth', '1');
      } catch {}
      setShowAdminLoginModal(false);
      setAdminPassInput('');
      setActiveTab('admin');
      showToast('مرحباً بك في لوحة إدارة منصة العباقرة');
    } else {
      showToast('رمز الدخول غير صحيح', 'error');
    }
  };

  const handleGoogleAdminLogin = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const res = await signInWithPopup(auth, provider);
      if (res.user) {
        setAdminUserEmail(res.user.email || '');
        setIsAdminAuthenticated(true);
        try {
          sessionStorage.setItem('el3bakera_admin_auth', '1');
        } catch {}
        setShowAdminLoginModal(false);
        setActiveTab('admin');
        showToast(`تم تسجيل الدخول بحساب ${res.user.email}`);
      }
    } catch (err) {
      if (
        err?.code === 'auth/popup-blocked' ||
        err?.code === 'auth/cancelled-popup-request' ||
        err?.code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch {}
      }
      showToast(`تعذر تسجيل الدخول عبر جوجل (${err?.code || 'استخدم رمز الإدارة 7906'})`, 'error');
    }
  };

  const handleAdminLogout = async () => {
    setIsAdminAuthenticated(false);
    try {
      sessionStorage.removeItem('el3bakera_admin_auth');
      if (window.location.hash === '#admin') {
        window.history.replaceState(null, '', window.location.pathname);
      }
    } catch {}
    await signOut(auth).catch(() => {});
    setActiveTab('home');
    showToast('تم تسجيل الخروج من لوحة الإدارة');
  };

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-blue-600 selection:text-white">
      {/* الشريط العلوي المثبت والمطور */}
      <header className="fixed top-0 inset-x-0 z-40 shadow-sm">
        {/* الشريط الترويجي العلوي المدمج */}
        {settings.promoActive && (
          <div
            style={{
              backgroundColor: settings.promoBgColor || '#0654d0',
              color: settings.promoTextColor || '#fde047'
            }}
            className="w-full py-1.5 px-3 text-center text-xs sm:text-sm font-bold flex items-center justify-center gap-2 flex-wrap"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>{settings.promoText}</span>
            {settings.promoCode && (
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(settings.promoCode);
                  setCouponInput(settings.promoCode);
                  showToast(`تم نسخ كود الخصم: ${settings.promoCode}`);
                }}
                className="inline-flex items-center gap-1 bg-yellow-300 text-slate-950 px-2 py-0.5 rounded-md text-xs font-black hover:bg-yellow-200 transition"
              >
                <span>{settings.promoCode}</span>
                <Copy className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {/* شريط التنقل الرئيسي */}
        <div className="bg-white/95 backdrop-blur-md border-b border-slate-200/80">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
            {/* الشعار واسم المنصة */}
            <div
              onClick={handleLogoSecretClick}
              className="flex items-center gap-2.5 cursor-pointer select-none shrink-0"
            >
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-blue-700 to-indigo-900 text-white flex items-center justify-center font-black text-lg shadow-md overflow-hidden border border-blue-200">
                {settings.logoImage ? (
                  <img
                    src={settings.logoImage}
                    alt={settings.platformName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>ع</span>
                )}
              </div>
              <div className="hidden xs:block sm:block">
                <h1 className="text-sm sm:text-base font-black text-slate-900 leading-tight">
                  {settings.platformName}
                </h1>
                <p className="text-[11px] text-slate-500 hidden md:block leading-tight">
                  {settings.tagline}
                </p>
              </div>
            </div>

            {/* أزرار التنقل الوسطى */}
            <nav className="flex items-center bg-slate-100/90 p-1 rounded-2xl border border-slate-200/70 overflow-x-auto no-scrollbar">
              {[
                { id: 'home', label: 'الرئيسية', icon: Home },
                { id: 'library', label: 'المذكرات', icon: BookOpen },
                { id: 'bundles', label: 'العروض والباقات', icon: Gift },
                { id: 'track', label: 'تتبع طلبك', icon: Truck }
              ].map((nav) => {
                const IconComp = nav.icon;
                const isActive = activeTab === nav.id;
                return (
                  <button
                    key={nav.id}
                    onClick={() => setActiveTab(nav.id)}
                    className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                    }`}
                  >
                    <IconComp className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    <span>{nav.label}</span>
                  </button>
                );
              })}

              {isAdminAuthenticated && (
                <button
                  onClick={() => setActiveTab('admin')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all mr-1 ${
                    activeTab === 'admin'
                      ? 'bg-slate-900 text-amber-400 shadow-sm'
                      : 'bg-slate-800 text-white hover:bg-slate-900'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>الإدارة</span>
                </button>
              )}
            </nav>

            {/* أزرار التواصل والسلة */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                onClick={() => setIsContactModalOpen(true)}
                className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs sm:text-sm font-bold transition"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">تواصل معنا</span>
              </button>

              <button
                onClick={() => setIsCartOpen(true)}
                className="relative flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold shadow-sm transition"
              >
                <ShoppingCart className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="hidden sm:inline">السلة</span>
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black leading-none">
                  {cart.length}
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* مسافة تعويضية دقيقة أسفل الهيدر المثبت */}
      <div className={settings.promoActive ? 'h-24 sm:h-28' : 'h-16 sm:h-20'} />

      {/* المحتوى الرئيسي حسب التبويب */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 pb-20">
        {/* ================= 1. الصفحة الرئيسية ================= */}
        {activeTab === 'home' && (
          <div className="space-y-12">
            {/* واجهة البطل Hero */}
            <section className="relative rounded-3xl overflow-hidden bg-slate-950 text-white shadow-xl border border-slate-800">
              {settings.heroBgImage && (
                <img
                  src={settings.heroBgImage}
                  alt="خلفية المنصة"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}
              <div
                style={{
                  backgroundColor: `rgba(10, 18, 42, ${Number(settings.heroOverlayOpacity ?? 75) / 100})`
                }}
                className="absolute inset-0"
              />
              <div className="relative z-10 p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-7 space-y-5">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs sm:text-sm font-bold">
                    <Sparkles className="w-4 h-4" />
                    <span>{settings.heroBadge}</span>
                  </div>

                  <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black leading-tight">
                    {settings.heroTitle}
                  </h2>

                  <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl">
                    {settings.heroSubtitle}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      onClick={() => setActiveTab('library')}
                      className="flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black text-sm sm:text-base shadow-lg shadow-blue-600/30 transition"
                    >
                      <BookOpen className="w-5 h-5" />
                      <span>استعراض جميع المذكرات</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('bundles')}
                      className="flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white border border-white/15 font-bold text-sm sm:text-base transition"
                    >
                      <Gift className="w-5 h-5 text-amber-400" />
                      <span>باقات التوفير والعروض</span>
                    </button>
                  </div>

                  {/* إحصائيات المنصة */}
                  <div className="grid grid-cols-3 gap-3 pt-4">
                    <div className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-3.5 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-lg sm:text-xl font-black text-amber-400">{settings.stat1Num}</div>
                        <div className="text-xs text-slate-300">{settings.stat1Label}</div>
                      </div>
                    </div>
                    <div className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-3.5 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-lg sm:text-xl font-black text-emerald-400">{settings.stat2Num}</div>
                        <div className="text-xs text-slate-300">{settings.stat2Label}</div>
                      </div>
                    </div>
                    <div className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-3.5 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-lg sm:text-xl font-black text-sky-400">{settings.stat3Num}</div>
                        <div className="text-xs text-slate-300">{settings.stat3Label}</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* بطاقة لماذا يثق بنا المعلمون */}
                <div className="lg:col-span-5">
                  <div className="bg-slate-900/80 backdrop-blur-md border border-white/15 rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl">
                    <div className="flex items-center gap-3 pb-2 border-b border-white/10">
                      <div className="w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow">
                        <Sparkles className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-base sm:text-lg font-black text-white">{settings.trustTitle}</h3>
                        <p className="text-xs text-amber-300 font-bold">{settings.trustSubtitle}</p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {(settings.trustPoints || DEFAULT_SETTINGS.trustPoints).map((pt, i) => (
                        <div
                          key={i}
                          className="bg-white/5 border border-white/10 rounded-2xl p-3.5 flex items-start gap-3"
                        >
                          <div className="w-9 h-9 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center shrink-0 mt-0.5">
                            {i === 0 ? (
                              <BookOpen className="w-4 h-4" />
                            ) : i === 1 ? (
                              <Award className="w-4 h-4" />
                            ) : (
                              <ShieldCheck className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-white">{pt.title}</h4>
                            <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{pt.desc}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* شريط عروض الحصول على أكثر من مذكرة */}
            {multiOffers.filter((o) => o.active).map((offer) => (
              <section
                key={offer.id}
                className="bg-slate-900 text-white rounded-3xl p-5 sm:p-7 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg border border-slate-800"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                    <Gift className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base sm:text-xl font-black">{offer.title}</h3>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
                        {offer.discountType === 'fixed'
                          ? `وفر ${offer.discountValue} ج.م تلقائياً`
                          : `خصم ${offer.discountValue}% تلقائياً`}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-300">{offer.subtitle}</p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveTab('library')}
                  className="px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm whitespace-nowrap transition shrink-0"
                >
                  اختر مذكراتك الآن
                </button>
              </section>
            ))}

            {/* الأقسام الدراسية */}
            <section className="space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xl sm:text-2xl font-black text-slate-900">الأقسام الدراسية</h3>
                <button
                  onClick={() => {
                    setSelectedCategory('all');
                    setActiveTab('library');
                  }}
                  className="text-sm font-bold text-blue-600 hover:text-blue-700"
                >
                  عرض الكل ({visibleProducts.length})
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {(settings.categories || []).map((cat) => {
                  const count = visibleProducts.filter((p) => p.category === cat.name).length;
                  return (
                    <div
                      key={cat.id}
                      onClick={() => {
                        setSelectedCategory(cat.name);
                        setActiveTab('library');
                      }}
                      className="group cursor-pointer bg-white rounded-3xl overflow-hidden border border-slate-200/80 shadow-sm hover:shadow-md transition"
                    >
                      <div className="relative h-40 overflow-hidden bg-slate-100">
                        <img
                          src={cat.coverImage || makeCoverSvg(cat.name)}
                          alt={cat.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                        <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-xl bg-slate-900/80 text-white text-xs font-bold backdrop-blur-sm">
                          {count} مذكرة
                        </span>
                      </div>
                      <div className="p-4 flex items-center justify-between">
                        <h4 className="font-black text-slate-900 text-sm sm:text-base">{cat.name}</h4>
                        <ChevronLeft className="w-5 h-5 text-blue-600 group-hover:-translate-x-1 transition" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* المذكرات المعروضة على الشاشة الرئيسية */}
            <section className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                    {settings.homeProductsTitle || 'أحدث المذكرات المضافة'}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    {settings.homeProductsSubtitle || 'اختر المذكرة لمعاينة صفحات العينة وطلبها مخصصة باسمك وشعارك'}
                  </p>
                </div>
                <button
                  onClick={() => setActiveTab('library')}
                  className="text-sm font-bold text-blue-600 hover:text-blue-700 self-start sm:self-auto"
                >
                  تصفح كل المذكرات ←
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {homeDisplayedProducts.map((prod) => (
                  <div
                    key={prod.id}
                    className="bg-white rounded-3xl border border-slate-200/80 shadow-sm hover:shadow-lg transition flex flex-col overflow-hidden"
                  >
                    <div
                      onClick={() => openProductPreview(prod)}
                      className="relative h-52 bg-slate-100 cursor-pointer overflow-hidden group"
                    >
                      {renderDiscountBadge(prod.price, prod.oldPrice)}
                      <img
                        src={prod.coverImage || makeCoverSvg(prod.title, prod.grade)}
                        alt={prod.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                      <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-xl bg-slate-950/75 text-white text-xs font-bold backdrop-blur-sm">
                        {prod.pagesCount} صفحة
                      </span>
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        {prod.badge && (
                          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                            <span>{prod.badge}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-2 text-xs font-bold text-blue-600">
                          <span>{prod.stage}</span>
                          <span>•</span>
                          <span>{prod.grade}</span>
                        </div>
                        <h4
                          onClick={() => openProductPreview(prod)}
                          className="text-base sm:text-lg font-black text-slate-900 cursor-pointer hover:text-blue-600 transition"
                        >
                          {prod.title}
                        </h4>
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {prod.description}
                        </p>

                        {prod.tipText && settings.productTipShowInCard !== false && (
                          <div
                            style={{
                              backgroundColor: settings.productTipBgColor || '#eff6ff',
                              color: settings.productTipTextColor || '#1e3a8a'
                            }}
                            className="p-2.5 rounded-xl text-xs font-bold"
                          >
                            {prod.tipText}
                          </div>
                        )}

                        {prod.driveUrl && (
                          <a
                            href={prod.driveUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              backgroundColor: settings.driveButtonBgColor || '#ecfdf5',
                              color: settings.driveButtonTextColor || '#065f46'
                            }}
                            className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl text-xs font-extrabold border border-emerald-200/60 hover:opacity-90 transition"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>{settings.driveButtonLabel || 'معاينة عينة Google Drive'}</span>
                          </a>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="text-xl font-black text-blue-600">{prod.price} ج.م</span>
                          {Number(prod.oldPrice) > Number(prod.price) && (
                            <span className="text-xs text-slate-400 line-through">{prod.oldPrice} ج.م</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => openProductPreview(prod)}
                            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>العينات</span>
                          </button>
                          <button
                            onClick={() => addToCart(prod, 'product')}
                            className="flex items-center gap-1 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition"
                          >
                            <ShoppingCart className="w-3.5 h-3.5" />
                            <span>اطلبها</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* مذكرات وبنوك أسئلة قيد التجهيز */}
            {Array.isArray(settings.upcomingItems) && settings.upcomingItems.length > 0 && (
              <section className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 space-y-6 border border-slate-800 shadow-lg">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-lg sm:text-2xl font-black">مذكرات وبنوك أسئلة قيد التجهيز والإصدار قريباً</h3>
                      <p className="text-xs sm:text-sm text-slate-400">
                        نعمل حالياً على إعداد وتنسيق هذه الإصدارات لتكون متاحة للحجز والتخصيص قريباً
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
                    قريباً على المنصة
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {settings.upcomingItems.map((up) => (
                    <div
                      key={up.id}
                      className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="px-2.5 py-0.5 rounded-lg bg-sky-500/20 text-sky-300 text-xs font-bold">
                            {up.stage}
                          </span>
                          <span className="text-xs font-bold text-amber-400">{up.eta}</span>
                        </div>
                        <h4 className="text-sm sm:text-base font-black text-white">{up.title}</h4>
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-slate-950/60 text-xs text-slate-300 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-400" />
                        <span>{up.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* آراء وتقييمات المعلمين */}
            {Array.isArray(settings.testimonials) && settings.testimonials.length > 0 && (
              <section className="space-y-5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                      {settings.testimonialsTitle || 'آراء وتقييمات المعلمين في مذكراتنا'}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1">
                      {settings.testimonialsSubtitle || 'تجارب حقيقية لمعلمين استخدموا مذكراتنا المخصصة في فصولهم ومجموعاتهم'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-amber-400">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className="w-4 h-4 fill-amber-400" />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {settings.testimonials.map((t) => (
                    <div
                      key={t.id}
                      className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                          تقييم موثق
                        </span>
                        <div className="flex items-center gap-0.5 text-amber-400">
                          {Array.from({ length: Number(t.rating || 5) }).map((_, i) => (
                            <Star key={i} className="w-4 h-4 fill-amber-400" />
                          ))}
                        </div>
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed font-medium">"{t.text}"</p>
                      {t.image && (
                        <img
                          src={t.image}
                          alt="صورة تقييم"
                          loading="lazy"
                          className="w-full max-h-56 object-contain rounded-2xl border border-slate-100 bg-slate-50"
                        />
                      )}
                      <div className="pt-2 border-t border-slate-100 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center font-black text-sm">
                          {(t.author || t.name || 'م')[0]}
                        </div>
                        <div>
                          <div className="text-sm font-black text-slate-900">{t.author || t.name}</div>
                          <div className="text-xs text-slate-500">{t.role || 'معلم'}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* ================= 2. مكتبة المذكرات ================= */}
        {activeTab === 'library' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900">مكتبة المذكرات وبنوك الأسئلة</h2>
                  <p className="text-xs sm:text-sm text-slate-500">
                    ابحث بالمرحلة أو الصف أو القسم واطلب مذكرتك مخصصة باسمك وشعارك
                  </p>
                </div>
                <span className="px-3 py-1 rounded-xl bg-blue-50 text-blue-700 text-xs font-black self-start">
                  {filteredLibraryProducts.length} مذكرة متاحة
                </span>
              </div>

              {/* أدوات البحث والفلترة */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث باسم المذكرة أو الصف..."
                    className="w-full pr-10 pl-3 py-2.5 rounded-2xl border border-slate-200 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>

                <select
                  value={selectedStage}
                  onChange={(e) => {
                    setSelectedStage(e.target.value);
                    setSelectedGrade('all');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-sm font-bold bg-white focus:outline-none focus:border-blue-500"
                >
                  <option value="all">جميع المراحل الدراسية</option>
                  {(settings.stages || []).map((st) => (
                    <option key={st.id} value={st.name}>
                      {st.name}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedGrade}
                  onChange={(e) => setSelectedGrade(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-sm font-bold bg-white focus:outline-none focus:border-blue-500"
                >
                  <option value="all">جميع الصفوف الدراسية</option>
                  {(settings.stages || [])
                    .filter((st) => selectedStage === 'all' || st.name === selectedStage)
                    .flatMap((st) => st.grades || [])
                    .map((g, idx) => (
                      <option key={idx} value={g}>
                        {g}
                      </option>
                    ))}
                </select>
              </div>

              {/* أزرار الأقسام */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                    selectedCategory === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  الكل
                </button>
                {(settings.categories || []).map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.name)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                      selectedCategory === cat.name
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            {/* قائمة المذكرات */}
            {filteredLibraryProducts.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 space-y-3">
                <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
                <h3 className="text-lg font-black text-slate-800">لا توجد مذكرات مطابقة لبحثك</h3>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedStage('all');
                    setSelectedGrade('all');
                    setSelectedCategory('all');
                  }}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
                >
                  إعادة ضبط الفلاتر
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredLibraryProducts.map((prod) => (
                  <div
                    key={prod.id}
                    className="bg-white rounded-3xl border border-slate-200/80 shadow-sm hover:shadow-lg transition flex flex-col overflow-hidden"
                  >
                    <div
                      onClick={() => openProductPreview(prod)}
                      className="relative h-52 bg-slate-100 cursor-pointer overflow-hidden group"
                    >
                      {renderDiscountBadge(prod.price, prod.oldPrice)}
                      <img
                        src={prod.coverImage || makeCoverSvg(prod.title, prod.grade)}
                        alt={prod.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                      <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-xl bg-slate-950/75 text-white text-xs font-bold">
                        {prod.pagesCount} صفحة
                      </span>
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-blue-600">
                          <span>{prod.stage}</span>
                          <span>•</span>
                          <span>{prod.grade}</span>
                        </div>
                        <h4
                          onClick={() => openProductPreview(prod)}
                          className="text-base sm:text-lg font-black text-slate-900 cursor-pointer hover:text-blue-600 transition"
                        >
                          {prod.title}
                        </h4>
                        <p className="text-xs text-slate-500 line-clamp-2">{prod.description}</p>
                        {prod.tipText && settings.productTipShowInCard !== false && (
                          <div
                            style={{
                              backgroundColor: settings.productTipBgColor || '#eff6ff',
                              color: settings.productTipTextColor || '#1e3a8a'
                            }}
                            className="p-2.5 rounded-xl text-xs font-bold"
                          >
                            {prod.tipText}
                          </div>
                        )}
                        {prod.driveUrl && (
                          <a
                            href={prod.driveUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              backgroundColor: settings.driveButtonBgColor || '#ecfdf5',
                              color: settings.driveButtonTextColor || '#065f46'
                            }}
                            className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl text-xs font-extrabold border border-emerald-200/60"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>{settings.driveButtonLabel || 'معاينة عينة Google Drive'}</span>
                          </a>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="text-xl font-black text-blue-600">{prod.price} ج.م</span>
                          {Number(prod.oldPrice) > Number(prod.price) && (
                            <span className="text-xs text-slate-400 line-through">{prod.oldPrice} ج.م</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => openProductPreview(prod)}
                            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>العينات</span>
                          </button>
                          <button
                            onClick={() => addToCart(prod, 'product')}
                            className="flex items-center gap-1 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                          >
                            <ShoppingCart className="w-3.5 h-3.5" />
                            <span>اطلبها</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= 3. الباقات والعروض المخفضة ================= */}
        {activeTab === 'bundles' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-l from-slate-900 to-blue-950 text-white rounded-3xl p-6 sm:p-8 shadow-lg">
              <h2 className="text-xl sm:text-3xl font-black">باقات التوفير المجمعة وعروض الكميات</h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1.5">
                اختر الباقة المناسبة واحصل على مجموعة مذكرات متكاملة بخصم كبير مخصصة بالكامل باسمك وشعارك
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {bundles.map((bnd) => {
                const includedProds = (bnd.productIds || [])
                  .map((id) => products.find((p) => p.id === id))
                  .filter(Boolean);
                return (
                  <div
                    key={bnd.id}
                    className="bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-lg transition overflow-hidden flex flex-col justify-between"
                  >
                    {/* غلاف الباقة بمحتويات المذكرات على هيئة أيقونات صغيرة وفوقها اسم المذكرة */}
                    <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 p-5 text-white space-y-4">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        {bnd.badge && (
                          <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
                            {bnd.badge}
                          </span>
                        )}
                        <span className="text-xs text-blue-200 font-bold">
                          تضم {includedProds.length} مذكرات
                        </span>
                      </div>

                      {/* شبكة مصغرات المذكرات وفوقها اسم المذكرة */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                        {includedProds.map((incProd) => (
                          <div
                            key={incProd.id}
                            onClick={() => openProductPreview(incProd)}
                            className="cursor-pointer bg-white/10 hover:bg-white/15 border border-white/15 rounded-2xl p-2 flex flex-col items-center text-center gap-1.5 transition group"
                          >
                            <span className="text-[11px] font-extrabold text-amber-200 line-clamp-2 leading-snug min-h-[2rem] flex items-center">
                              {incProd.title}
                            </span>
                            <div className="w-12 h-14 rounded-xl overflow-hidden bg-slate-800 border border-white/20 shadow shrink-0">
                              <img
                                src={incProd.coverImage || makeCoverSvg(incProd.title)}
                                alt={incProd.title}
                                loading="lazy"
                                className="w-full h-full object-cover group-hover:scale-105 transition"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="p-5 sm:p-6 space-y-4">
                      <div>
                        <h3 className="text-lg sm:text-xl font-black text-slate-900">{bnd.title}</h3>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1">{bnd.subtitle}</p>
                      </div>

                      {bnd.driveUrl && (
                        <a
                          href={bnd.driveUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-extrabold transition"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>معاينة عينات الباقة على Google Drive</span>
                        </a>
                      )}

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                        <div className="flex items-baseline gap-2">
                          <span className="text-2xl font-black text-blue-600">{bnd.price} ج.م</span>
                          {Number(bnd.oldPrice) > Number(bnd.price) && (
                            <span className="text-sm text-slate-400 line-through">{bnd.oldPrice} ج.م</span>
                          )}
                        </div>
                        <button
                          onClick={() => addToCart(bnd, 'bundle')}
                          className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-black shadow-md transition"
                        >
                          <ShoppingCart className="w-4 h-4" />
                          <span>اطلب الباقة الآن</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= 4. تتبع طلبك ================= */}
        {activeTab === 'track' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Truck className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-slate-900">تتبع حالة طلبك</h2>
                  <p className="text-xs sm:text-sm text-slate-500">
                    أدخل رقم الهاتف المسجل في الطلب لعرض حالة التجهيز والتسليم
                  </p>
                </div>
              </div>

              <input
                type="tel"
                value={trackPhone}
                onChange={(e) => setTrackPhone(e.target.value)}
                placeholder="أدخل رقم الهاتف (مثال: 010xxxxxxxx)"
                className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-sm font-bold focus:outline-none focus:border-blue-500"
              />
            </div>

            {trackPhone.trim().length >= 6 && (
              <div className="space-y-3">
                {orders
                  .filter((o) => String(o.phone || '').includes(trackPhone.trim()))
                  .map((ord) => (
                    <div
                      key={ord.id}
                      className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3"
                    >
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="text-sm font-black text-blue-600">#{ord.id}</span>
                        <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-extrabold">
                          {ord.status}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-slate-800">
                        المعلم: {ord.teacherName} {ord.seriesName ? `(${ord.seriesName})` : ''}
                      </div>
                      <div className="text-xs text-slate-500">
                        المذكرات: {(ord.items || []).map((i) => i.title).join(' + ')}
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-100">
                        <span>{ord.createdAt}</span>
                        <span className="text-sm font-black text-emerald-600">{ord.total} ج.م</span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* ================= 5. لوحة الإدارة ================= */}
        {activeTab === 'admin' && isAdminAuthenticated && (
          <div className="space-y-6">
            {/* شريط تحكم الإدارة العلوي */}
            <div className="bg-slate-950 text-white rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xl">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-black">لوحة إدارة منصة العباقرة</h2>
                  <p className="text-xs text-slate-400">
                    {adminUserEmail ? `متصل بحساب (${adminUserEmail})` : 'وضع المدير المعتمد'} — جاهز للنشر السحابي الفوري
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handlePublishAllToCloud()}
                  disabled={isSyncingCloud}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-black transition"
                >
                  <RefreshCw className={`w-4 h-4 ${isSyncingCloud ? 'animate-spin' : ''}`} />
                  <span>حفظ ونشر جميع التعديلات للعملاء</span>
                </button>

                <button
                  onClick={handleDownloadBackupFile}
                  disabled={isDownloadingBackup}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black transition"
                >
                  <Download className="w-4 h-4" />
                  <span>تحميل نسخة احتياطية</span>
                </button>

                <button
                  onClick={handleForcePullFromCloud}
                  disabled={isSyncingCloud}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black transition"
                >
                  <Download className="w-4 h-4" />
                  <span>سحب الصور من السحابة</span>
                </button>

                <button
                  onClick={handleAdminLogout}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            </div>

            {/* تبويبات الإدارة */}
            <div className="bg-white rounded-2xl p-2 border border-slate-200 flex items-center gap-1.5 overflow-x-auto">
              {[
                { id: 'products', label: `المذكرات والعينات (${products.length})`, icon: BookOpen },
                { id: 'bundles', label: `الباقات (${bundles.length})`, icon: Package },
                { id: 'taxonomy', label: 'المراحل والصفوف والأقسام', icon: Layers },
                { id: 'offers', label: `الكوبونات والعروض (${coupons.length})`, icon: Tag },
                { id: 'orders', label: `الطلبات (${orders.length})`, icon: ShoppingCart },
                { id: 'identity', label: 'الهوية والشعار والروابط', icon: Sliders },
                { id: 'backup', label: 'النسخ الاحتياطي JSON', icon: Download }
              ].map((t) => {
                const IconComp = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => setAdminSubTab(t.id)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black whitespace-nowrap transition ${
                      adminSubTab === t.id
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <IconComp className="w-4 h-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* -------- تبويب 1: المذكرات والعينات + التحكم في الشاشة الرئيسية -------- */}
            {adminSubTab === 'products' && (
              <div className="space-y-6">
                {/* لوحة التحكم في التنبيهات وزر Google Drive */}
                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h3 className="text-base sm:text-lg font-black text-slate-900">
                      التحكم في التنبيهات وصندوق تنبيه المذكرة وزر Google Drive
                    </h3>
                    <button
                      onClick={() => handlePublishAllToCloud()}
                      className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-black"
                    >
                      حفظ ونشر تعديلات التنبيهات وزر Google Drive
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-slate-800">1. التنبيه العام (في نافذة المعاينة)</span>
                        <label className="flex items-center gap-1.5 text-xs font-bold text-blue-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(settings.showGlobalTip)}
                            onChange={(e) => setSettings({ ...settings, showGlobalTip: e.target.checked })}
                          />
                          <span>إظهار التنبيه العام</span>
                        </label>
                      </div>
                      <input
                        type="text"
                        value={settings.globalTipTitle || ''}
                        onChange={(e) => setSettings({ ...settings, globalTipTitle: e.target.value })}
                        placeholder="عنوان التنبيه العام"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                      />
                      <textarea
                        rows={3}
                        value={settings.globalTipText || ''}
                        onChange={(e) => setSettings({ ...settings, globalTipText: e.target.value })}
                        placeholder="نص التنبيه العام"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">لون الخلفية</label>
                          <input
                            type="color"
                            value={settings.globalTipBgColor || '#fefce8'}
                            onChange={(e) => setSettings({ ...settings, globalTipBgColor: e.target.value })}
                            className="w-full h-8 rounded-lg border cursor-pointer"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">لون النص</label>
                          <input
                            type="color"
                            value={settings.globalTipTextColor || '#713f12'}
                            onChange={(e) => setSettings({ ...settings, globalTipTextColor: e.target.value })}
                            className="w-full h-8 rounded-lg border cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="text-xs font-black text-slate-800">2. التنبيه الخاص بكل مذكرة</span>
                        <div className="flex items-center gap-3 text-xs font-bold">
                          <label className="flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={settings.productTipShowInCard !== false}
                              onChange={(e) =>
                                setSettings({ ...settings, productTipShowInCard: e.target.checked })
                              }
                            />
                            <span>بالبطاقة</span>
                          </label>
                          <label className="flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={settings.productTipShowInPreview !== false}
                              onChange={(e) =>
                                setSettings({ ...settings, productTipShowInPreview: e.target.checked })
                              }
                            />
                            <span>بالمعاينة</span>
                          </label>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">لون الخلفية</label>
                          <input
                            type="color"
                            value={settings.productTipBgColor || '#eff6ff'}
                            onChange={(e) => setSettings({ ...settings, productTipBgColor: e.target.value })}
                            className="w-full h-8 rounded-lg border cursor-pointer"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">لون النص</label>
                          <input
                            type="color"
                            value={settings.productTipTextColor || '#1e3a8a'}
                            onChange={(e) => setSettings({ ...settings, productTipTextColor: e.target.value })}
                            className="w-full h-8 rounded-lg border cursor-pointer"
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-200 space-y-2">
                        <span className="block text-xs font-black text-slate-800">3. التحكم في زر معاينة Google Drive</span>
                        <input
                          type="text"
                          value={settings.driveButtonLabel || ''}
                          onChange={(e) => setSettings({ ...settings, driveButtonLabel: e.target.value })}
                          placeholder="نص الزر"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">لون الزر</label>
                            <input
                              type="color"
                              value={settings.driveButtonBgColor || '#ecfdf5'}
                              onChange={(e) => setSettings({ ...settings, driveButtonBgColor: e.target.value })}
                              className="w-full h-8 rounded-lg border cursor-pointer"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">لون النص</label>
                            <input
                              type="color"
                              value={settings.driveButtonTextColor || '#065f46'}
                              onChange={(e) => setSettings({ ...settings, driveButtonTextColor: e.target.value })}
                              className="w-full h-8 rounded-lg border cursor-pointer"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* لوحة التحكم الكامل في المذكرات الظاهرة على الشاشة الرئيسية */}
                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h3 className="text-base sm:text-lg font-black text-slate-900">
                        التحكم الكامل في المذكرات الظاهرة على الشاشة الرئيسية
                      </h3>
                      <p className="text-xs text-slate-500">
                        تحكم في عنوان القسم، واختيار العرض التلقائي أو تحديد وترتيب مذكرات معينة للظهور في الرئيسية
                      </p>
                    </div>
                    <button
                      onClick={() => handlePublishAllToCloud()}
                      className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-black"
                    >
                      حفظ إعدادات الرئيسية
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">عنوان القسم في الرئيسية</label>
                      <input
                        type="text"
                        value={settings.homeProductsTitle || ''}
                        onChange={(e) => setSettings({ ...settings, homeProductsTitle: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">وصف القسم</label>
                      <input
                        type="text"
                        value={settings.homeProductsSubtitle || ''}
                        onChange={(e) => setSettings({ ...settings, homeProductsSubtitle: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">طريقة العرض في الرئيسية</label>
                      <select
                        value={settings.homeDisplayMode || 'auto'}
                        onChange={(e) => setSettings({ ...settings, homeDisplayMode: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold bg-white"
                      >
                        <option value="auto">عرض تلقائي لأحدث المذكرات</option>
                        <option value="manual">اختيار وترتيب مذكرات مخصصة يدوياً</option>
                      </select>
                    </div>
                  </div>

                  {settings.homeDisplayMode === 'auto' ? (
                    <div className="flex items-center gap-3">
                      <label className="text-xs font-bold text-slate-700">عدد المذكرات المعروضة في الرئيسية:</label>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={settings.homeMaxCount || 8}
                        onChange={(e) => setSettings({ ...settings, homeMaxCount: Number(e.target.value) })}
                        className="w-24 px-3 py-1.5 rounded-xl border border-slate-200 text-sm font-black"
                      />
                    </div>
                  ) : (
                    <div className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                      <div className="text-xs font-black text-slate-700">
                        المذكرات المختارة للظهور في الرئيسية بالترتيب ({(settings.homeFeaturedProductIds || []).length}):
                      </div>
                      <div className="space-y-1.5">
                        {(settings.homeFeaturedProductIds || []).map((fid, idx) => {
                          const pObj = products.find((p) => p.id === fid);
                          if (!pObj) return null;
                          return (
                            <div
                              key={fid}
                              className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                            >
                              <span>
                                {idx + 1}. {pObj.title}
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => {
                                    if (idx === 0) return;
                                    const arr = [...settings.homeFeaturedProductIds];
                                    [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                                    setSettings({ ...settings, homeFeaturedProductIds: arr });
                                  }}
                                  className="p-1 rounded bg-slate-100 hover:bg-slate-200"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    const arr = [...settings.homeFeaturedProductIds];
                                    if (idx >= arr.length - 1) return;
                                    [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
                                    setSettings({ ...settings, homeFeaturedProductIds: arr });
                                  }}
                                  className="p-1 rounded bg-slate-100 hover:bg-slate-200"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() =>
                                    setSettings({
                                      ...settings,
                                      homeFeaturedProductIds: settings.homeFeaturedProductIds.filter((id) => id !== fid)
                                    })
                                  }
                                  className="p-1 rounded bg-rose-50 text-rose-600"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* نموذج إضافة/تعديل مذكرة + قائمة المذكرات */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-5 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base sm:text-lg font-black text-slate-900">
                        {editingProductId ? 'تعديل المذكرة' : 'إضافة مذكرة جديدة'}
                      </h3>
                      {editingProductId && (
                        <button
                          onClick={() => {
                            setEditingProductId(null);
                            setProdForm({
                              title: '',
                              subject: 'اللغة العربية',
                              stage: DEFAULT_STAGES[0].name,
                              grade: DEFAULT_STAGES[0].grades[0],
                              category: DEFAULT_CATEGORIES[0].name,
                              pagesCount: 80,
                              price: 149,
                              oldPrice: 200,
                              badge: 'الخيار الأفضل للمراجعة وتهيئة الطالب قبل الامتحان',
                              tipText: '',
                              driveUrl: '',
                              description: '',
                              coverImage: '',
                              sampleImages: [],
                              hidden: false
                            });
                          }}
                          className="text-xs font-bold text-rose-600"
                        >
                          إلغاء التعديل
                        </button>
                      )}
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">عنوان المذكرة *</label>
                        <input
                          type="text"
                          value={prodForm.title}
                          onChange={(e) => setProdForm({ ...prodForm, title: e.target.value })}
                          placeholder="مثال: بنك مراجعة الصف الثالث الإعدادي"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">المرحلة</label>
                          <select
                            value={prodForm.stage}
                            onChange={(e) => {
                              const st = (settings.stages || []).find((s) => s.name === e.target.value);
                              setProdForm({
                                ...prodForm,
                                stage: e.target.value,
                                grade: st?.grades?.[0] || ''
                              });
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                          >
                            {(settings.stages || []).map((st) => (
                              <option key={st.id} value={st.name}>
                                {st.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">الصف الدراسي</label>
                          <select
                            value={prodForm.grade}
                            onChange={(e) => setProdForm({ ...prodForm, grade: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                          >
                            {(
                              (settings.stages || []).find((s) => s.name === prodForm.stage)?.grades || []
                            ).map((g, i) => (
                              <option key={i} value={g}>
                                {g}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">القسم</label>
                          <select
                            value={prodForm.category}
                            onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                          >
                            {(settings.categories || []).map((c) => (
                              <option key={c.id} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">عدد الصفحات</label>
                          <input
                            type="number"
                            value={prodForm.pagesCount}
                            onChange={(e) => setProdForm({ ...prodForm, pagesCount: Number(e.target.value) })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">السعر بعد الخصم (ج.م)</label>
                          <input
                            type="number"
                            value={prodForm.price}
                            onChange={(e) => setProdForm({ ...prodForm, price: Number(e.target.value) })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-black text-blue-600"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">السعر قبل الخصم (ج.م)</label>
                          <input
                            type="number"
                            value={prodForm.oldPrice}
                            onChange={(e) => setProdForm({ ...prodForm, oldPrice: Number(e.target.value) })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">الشريط الذهبي فوق المذكرة</label>
                        <input
                          type="text"
                          value={prodForm.badge}
                          onChange={(e) => setProdForm({ ...prodForm, badge: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">التنبيه الخاص بالمذكرة</label>
                        <input
                          type="text"
                          value={prodForm.tipText}
                          onChange={(e) => setProdForm({ ...prodForm, tipText: e.target.value })}
                          placeholder="مثال: للمراجعة المثلى اطلبها مع البوكليت"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">رابط عينة Google Drive</label>
                        <input
                          type="url"
                          value={prodForm.driveUrl}
                          onChange={(e) => setProdForm({ ...prodForm, driveUrl: e.target.value })}
                          placeholder="https://drive.google.com/..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">وصف المذكرة</label>
                        <textarea
                          rows={2}
                          value={prodForm.description}
                          onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>

                      {/* رفع صورة الغلاف */}
                      <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2">
                        <label className="block text-xs font-black text-blue-900">صورة غلاف المذكرة</label>
                        <input
                          type="file"
                          accept="image/png, image/jpeg, image/jpg, image/webp"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const compressed = await compressImageFile(file, 900, 0.85);
                            setProdForm((prev) => ({ ...prev, coverImage: compressed }));
                            showToast('تم تجهيز صورة الغلاف');
                          }}
                          className="text-xs w-full"
                        />
                        {prodForm.coverImage && (
                          <img
                            src={prodForm.coverImage}
                            alt="غلاف"
                            className="h-24 rounded-xl object-cover border border-blue-200"
                          />
                        )}
                      </div>

                      {/* رفع صور صفحات العينة الداخلية */}
                      <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                        <label className="block text-xs font-black text-emerald-900">
                          صور صفحات العينة الداخلية ({(prodForm.sampleImages || []).length})
                        </label>
                        <input
                          type="file"
                          multiple
                          accept="image/png, image/jpeg, image/jpg, image/webp"
                          onChange={async (e) => {
                            const files = Array.from(e.target.files || []);
                            if (files.length === 0) return;
                            const compressedArr = await Promise.all(
                              files.map((f) => compressImageFile(f, 1100, 0.82))
                            );
                            setProdForm((prev) => ({
                              ...prev,
                              sampleImages: [...(prev.sampleImages || []), ...compressedArr]
                            }));
                            showToast(`تمت إضافة ${compressedArr.length} صفحة عينة`);
                          }}
                          className="text-xs w-full"
                        />
                        {Array.isArray(prodForm.sampleImages) && prodForm.sampleImages.length > 0 && (
                          <div className="grid grid-cols-4 gap-2 pt-1">
                            {prodForm.sampleImages.map((img, i) => (
                              <div key={i} className="relative group">
                                <img
                                  src={img}
                                  alt={`عينة ${i + 1}`}
                                  className="h-16 w-full object-cover rounded-lg border"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setProdForm((prev) => ({
                                      ...prev,
                                      sampleImages: prev.sampleImages.filter((_, idx) => idx !== i)
                                    }))
                                  }
                                  className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-xs"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        onClick={async () => {
                          if (!prodForm.title.trim()) {
                            showToast('يرجى إدخال عنوان المذكرة', 'error');
                            return;
                          }
                          let updatedList = [];
                          if (editingProductId) {
                            updatedList = products.map((p) =>
                              p.id === editingProductId ? { ...p, ...prodForm } : p
                            );
                            setEditingProductId(null);
                          } else {
                            const newProd = {
                              ...prodForm,
                              id: `prod_${Date.now()}`,
                              coverImage:
                                prodForm.coverImage || makeCoverSvg(prodForm.title, prodForm.grade)
                            };
                            updatedList = [newProd, ...products];
                          }
                          setProducts(updatedList);
                          await idbSet('products_v6', updatedList);
                          setProdForm({
                            title: '',
                            subject: 'اللغة العربية',
                            stage: DEFAULT_STAGES[0].name,
                            grade: DEFAULT_STAGES[0].grades[0],
                            category: DEFAULT_CATEGORIES[0].name,
                            pagesCount: 80,
                            price: 149,
                            oldPrice: 200,
                            badge: 'الخيار الأفضل للمراجعة وتهيئة الطالب قبل الامتحان',
                            tipText: '',
                            driveUrl: '',
                            description: '',
                            coverImage: '',
                            sampleImages: [],
                            hidden: false
                          });
                          showToast('تم حفظ المذكرة! اضغط "حفظ ونشر" لتحديثها عند العملاء');
                        }}
                        className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-black shadow-md transition"
                      >
                        {editingProductId ? 'حفظ التعديلات على المذكرة' : 'إضافة المذكرة للمنصة'}
                      </button>
                    </div>
                  </div>

                  {/* قائمة المذكرات الحالية */}
                  <div className="lg:col-span-7 space-y-3">
                    {products.map((prod) => {
                      const isFeatured = (settings.homeFeaturedProductIds || []).includes(prod.id);
                      return (
                        <div
                          key={prod.id}
                          className={`bg-white rounded-2xl p-4 border flex items-center justify-between gap-3 shadow-sm ${
                            prod.hidden ? 'border-amber-300 bg-amber-50/30 opacity-80' : 'border-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={prod.coverImage || makeCoverSvg(prod.title)}
                              alt={prod.title}
                              className="w-14 h-16 rounded-xl object-cover border shrink-0"
                            />
                            <div className="min-w-0">
                              <h4 className="text-sm font-black text-slate-900 truncate">{prod.title}</h4>
                              <div className="text-xs text-slate-500 mt-0.5">
                                {prod.price} ج.م • {prod.pagesCount} صفحة •{' '}
                                <span className="text-emerald-600 font-bold">
                                  {(prod.sampleImages || []).length} عينة
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {/* زر التثبيت في الشاشة الرئيسية */}
                            <button
                              title="تثبيت/إزالة من الشاشة الرئيسية"
                              onClick={() => {
                                const current = settings.homeFeaturedProductIds || [];
                                const next = current.includes(prod.id)
                                  ? current.filter((id) => id !== prod.id)
                                  : [...current, prod.id];
                                setSettings({
                                  ...settings,
                                  homeDisplayMode: 'manual',
                                  homeFeaturedProductIds: next
                                });
                                showToast(
                                  current.includes(prod.id)
                                    ? 'تمت إزالة المذكرة من الرئيسية'
                                    : 'تم تثبيت المذكرة في الشاشة الرئيسية'
                                );
                              }}
                              className={`p-2 rounded-xl transition ${
                                isFeatured
                                  ? 'bg-amber-400 text-slate-950'
                                  : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                              }`}
                            >
                              <Star className="w-4 h-4" />
                            </button>

                            {/* إخفاء / إظهار */}
                            <button
                              title={prod.hidden ? 'إظهار للعملاء' : 'إخفاء عن العملاء'}
                              onClick={() => {
                                const next = products.map((p) =>
                                  p.id === prod.id ? { ...p, hidden: !p.hidden } : p
                                );
                                setProducts(next);
                                idbSet('products_v6', next);
                              }}
                              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                            >
                              {prod.hidden ? <EyeOff className="w-4 h-4 text-amber-600" /> : <Eye className="w-4 h-4" />}
                            </button>

                            {/* تعديل */}
                            <button
                              onClick={() => {
                                setEditingProductId(prod.id);
                                setProdForm({ ...prod });
                                loadProductSamplesOnDemand(prod);
                              }}
                              className="p-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-600"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>

                            {/* حذف */}
                            <button
                              onClick={async () => {
                                const next = products.filter((p) => p.id !== prod.id);
                                setProducts(next);
                                await idbSet('products_v6', next);
                                const token = await getAuthTokenSafe();
                                await restDeleteDoc(
                                  `artifacts/el3bakera-edu/public/data/notebooks/${prod.id}`,
                                  token
                                );
                                showToast('تم حذف المذكرة');
                              }}
                              className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600"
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

            {/* -------- تبويب 2: الباقات المجمعة -------- */}
            {adminSubTab === 'bundles' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    {editingBundleId ? 'تعديل الباقة' : 'إنشاء باقة توفير جديدة'}
                  </h3>

                  <div className="space-y-3">
                    <input
                      type="text"
                      value={bundleForm.title}
                      onChange={(e) => setBundleForm({ ...bundleForm, title: e.target.value })}
                      placeholder="اسم الباقة (مثال: باقة التقفيل الشاملة)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                    />
                    <input
                      type="text"
                      value={bundleForm.subtitle}
                      onChange={(e) => setBundleForm({ ...bundleForm, subtitle: e.target.value })}
                      placeholder="وصف مختصر للباقة"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
                    />

                    {/* اختيار مذكرات الباقة */}
                    <div className="space-y-2">
                      <label className="block text-xs font-black text-slate-700">
                        اختر المذكرات المشمولة في الباقة:
                      </label>
                      <div className="max-h-48 overflow-y-auto space-y-1.5 p-2.5 rounded-2xl bg-slate-50 border border-slate-200">
                        {products.map((p) => {
                          const checked = (bundleForm.productIds || []).includes(p.id);
                          return (
                            <label
                              key={p.id}
                              className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-slate-100 cursor-pointer text-xs font-bold"
                            >
                              <div className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    const nextIds = e.target.checked
                                      ? [...(bundleForm.productIds || []), p.id]
                                      : (bundleForm.productIds || []).filter((id) => id !== p.id);
                                    const autoTotal = nextIds.reduce((sum, id) => {
                                      const item = products.find((x) => x.id === id);
                                      return sum + Number(item?.price || 0);
                                    }, 0);
                                    setBundleForm({
                                      ...bundleForm,
                                      productIds: nextIds,
                                      oldPrice: autoTotal
                                    });
                                  }}
                                />
                                <span>{p.title}</span>
                              </div>
                              <span className="text-blue-600 font-black">{p.price} ج.م</span>
                            </label>
                          );
                        })}
                      </div>

                      {/* عرض المبلغ الإجمالي التلقائي بمجرد اختيار المذكرات */}
                      <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-between text-xs font-black text-blue-900">
                        <span>إجمالي أسعار المذكرات المختارة تلقائياً:</span>
                        <span className="text-base">{bundleAutoOldPrice} ج.م</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">سعر الباقة المخفض (ج.م)</label>
                        <input
                          type="number"
                          value={bundleForm.price}
                          onChange={(e) => setBundleForm({ ...bundleForm, price: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-black text-emerald-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">السعر الأصلي قبل الخصم</label>
                        <input
                          type="number"
                          value={bundleForm.oldPrice || bundleAutoOldPrice}
                          onChange={(e) => setBundleForm({ ...bundleForm, oldPrice: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        رابط عينات الباقة على Google Drive (اختياري)
                      </label>
                      <input
                        type="url"
                        value={bundleForm.driveUrl}
                        onChange={(e) => setBundleForm({ ...bundleForm, driveUrl: e.target.value })}
                        placeholder="https://drive.google.com/..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                      />
                    </div>

                    {/* التحكم في تطبيق كوبونات الخصم على هذه الباقة */}
                    <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-amber-50 border border-amber-200 cursor-pointer text-xs font-bold text-amber-900">
                      <input
                        type="checkbox"
                        checked={Boolean(bundleForm.allowCoupon)}
                        onChange={(e) => setBundleForm({ ...bundleForm, allowCoupon: e.target.checked })}
                      />
                      <span>السماح بتطبيق كوبونات الخصم الإضافية على هذه الباقة (افتراضياً مستثناة)</span>
                    </label>

                    <button
                      onClick={async () => {
                        if (!bundleForm.title.trim()) {
                          showToast('يرجى إدخال اسم الباقة', 'error');
                          return;
                        }
                        const payload = {
                          ...bundleForm,
                          oldPrice: Number(bundleForm.oldPrice || bundleAutoOldPrice)
                        };
                        let next = [];
                        if (editingBundleId) {
                          next = bundles.map((b) => (b.id === editingBundleId ? { ...b, ...payload } : b));
                          setEditingBundleId(null);
                        } else {
                          next = [{ ...payload, id: `bnd_${Date.now()}` }, ...bundles];
                        }
                        setBundles(next);
                        await idbSet('bundles_v6', next);
                        setBundleForm({
                          title: '',
                          subtitle: '',
                          productIds: [],
                          price: 0,
                          oldPrice: 0,
                          badge: 'باقة التوفير الشاملة',
                          driveUrl: '',
                          allowCoupon: false
                        });
                        showToast('تم حفظ الباقة بنجاح');
                      }}
                      className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-black"
                    >
                      {editingBundleId ? 'حفظ تعديلات الباقة' : 'حفظ الباقة'}
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6 space-y-3">
                  {bundles.map((bnd) => (
                    <div
                      key={bnd.id}
                      className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center justify-between gap-3"
                    >
                      <div>
                        <h4 className="text-sm font-black text-slate-900">{bnd.title}</h4>
                        <div className="text-xs text-slate-500 mt-1">
                          {bnd.price} ج.م (بدلاً من {bnd.oldPrice} ج.م) • {(bnd.productIds || []).length} مذكرات •{' '}
                          <span className={bnd.allowCoupon ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>
                            {bnd.allowCoupon ? 'تقبل الكوبون' : 'مستثناة من الكوبون'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setEditingBundleId(bnd.id);
                            setBundleForm({ ...bnd });
                          }}
                          className="p-2 rounded-xl bg-blue-50 text-blue-600"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={async () => {
                            const next = bundles.filter((b) => b.id !== bnd.id);
                            setBundles(next);
                            await idbSet('bundles_v6', next);
                            const token = await getAuthTokenSafe();
                            await restDeleteDoc(`artifacts/el3bakera-edu/public/data/bundles/${bnd.id}`, token);
                            showToast('تم حذف الباقة');
                          }}
                          className="p-2 rounded-xl bg-rose-50 text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* -------- تبويب 3: المراحل والصفوف والأقسام -------- */}
            {adminSubTab === 'taxonomy' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* الأقسام الدراسية */}
                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                  <h3 className="text-base sm:text-lg font-black text-slate-900">الأقسام الدراسية</h3>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="اسم القسم الجديد..."
                      className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                    />
                    <button
                      onClick={() => {
                        if (!newCatName.trim()) return;
                        const newCat = {
                          id: `cat_${Date.now()}`,
                          name: newCatName.trim(),
                          coverImage: makeCoverSvg(newCatName.trim())
                        };
                        setSettings({
                          ...settings,
                          categories: [...(settings.categories || []), newCat]
                        });
                        setNewCatName('');
                        showToast('تمت إضافة القسم');
                      }}
                      className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-black"
                    >
                      إضافة
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {(settings.categories || []).map((cat) => (
                      <div
                        key={cat.id}
                        className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={cat.coverImage || makeCoverSvg(cat.name)}
                            alt={cat.name}
                            className="w-12 h-12 rounded-xl object-cover border"
                          />
                          <div>
                            <div className="text-sm font-black text-slate-900">{cat.name}</div>
                            <label className="text-[11px] text-blue-600 font-bold cursor-pointer hover:underline">
                              تغيير صورة الغلاف
                              <input
                                type="file"
                                accept="image/png, image/jpeg, image/webp"
                                className="hidden"
                                onChange={async (e) => {
                                  const f = e.target.files?.[0];
                                  if (!f) return;
                                  const img = await compressImageFile(f, 800, 0.82);
                                  setSettings({
                                    ...settings,
                                    categories: settings.categories.map((c) =>
                                      c.id === cat.id ? { ...c, coverImage: img } : c
                                    )
                                  });
                                  showToast('تم تحديث صورة القسم');
                                }}
                              />
                            </label>
                          </div>
                        </div>
                        <button
                          onClick={() =>
                            setSettings({
                              ...settings,
                              categories: settings.categories.filter((c) => c.id !== cat.id)
                            })
                          }
                          className="p-2 rounded-xl bg-rose-50 text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* المراحل والصفوف */}
                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                  <h3 className="text-base sm:text-lg font-black text-slate-900">المراحل والصفوف الدراسية</h3>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newStageName}
                      onChange={(e) => setNewStageName(e.target.value)}
                      placeholder="إضافة مرحلة جديدة..."
                      className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                    />
                    <button
                      onClick={() => {
                        if (!newStageName.trim()) return;
                        setSettings({
                          ...settings,
                          stages: [
                            ...(settings.stages || []),
                            { id: `stage_${Date.now()}`, name: newStageName.trim(), grades: [] }
                          ]
                        });
                        setNewStageName('');
                        showToast('تمت إضافة المرحلة');
                      }}
                      className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-black"
                    >
                      إضافة مرحلة
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <select
                      value={newGradeStageId}
                      onChange={(e) => setNewGradeStageId(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                    >
                      {(settings.stages || []).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={newGradeName}
                      onChange={(e) => setNewGradeName(e.target.value)}
                      placeholder="اسم الصف الجديد..."
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                    />
                    <button
                      onClick={() => {
                        if (!newGradeName.trim()) return;
                        setSettings({
                          ...settings,
                          stages: settings.stages.map((s) =>
                            s.id === newGradeStageId
                              ? { ...s, grades: [...(s.grades || []), newGradeName.trim()] }
                              : s
                          )
                        });
                        setNewGradeName('');
                        showToast('تمت إضافة الصف');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black"
                    >
                      إضافة صف
                    </button>
                  </div>

                  <div className="space-y-3">
                    {(settings.stages || []).map((st) => (
                      <div key={st.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-black text-slate-900">{st.name}</span>
                          <button
                            onClick={() =>
                              setSettings({
                                ...settings,
                                stages: settings.stages.filter((s) => s.id !== st.id)
                              })
                            }
                            className="text-xs text-rose-600 font-bold"
                          >
                            حذف المرحلة
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(st.grades || []).map((g, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold"
                            >
                              <span>{g}</span>
                              <button
                                onClick={() =>
                                  setSettings({
                                    ...settings,
                                    stages: settings.stages.map((s) =>
                                      s.id === st.id
                                        ? { ...s, grades: s.grades.filter((_, i) => i !== idx) }
                                        : s
                                    )
                                  })
                                }
                                className="text-rose-500 font-black"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* -------- تبويب 4: الكوبونات وعروض الحصول على أكثر من مذكرة -------- */}
            {adminSubTab === 'offers' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* كوبونات الخصم */}
                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                  <h3 className="text-base sm:text-lg font-black text-slate-900">كوبونات الخصم</h3>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={newCouponCode}
                      onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                      placeholder="الكود (M20)"
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-black uppercase"
                    />
                    <input
                      type="number"
                      value={newCouponPercent}
                      onChange={(e) => setNewCouponPercent(Number(e.target.value))}
                      placeholder="نسبة %"
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-black"
                    />
                    <button
                      onClick={async () => {
                        if (!newCouponCode.trim()) return;
                        const newCp = {
                          id: `cp_${Date.now()}`,
                          code: newCouponCode.trim().toUpperCase(),
                          discountPercent: Number(newCouponPercent || 10),
                          label: newCouponLabel || `خصم ${newCouponPercent}%`,
                          active: true
                        };
                        const next = [newCp, ...coupons];
                        setCoupons(next);
                        await idbSet('coupons_v6', next);
                        setNewCouponCode('');
                        setNewCouponLabel('');
                        showToast('تم إنشاء الكوبون');
                      }}
                      className="px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-black"
                    >
                      إضافة كوبون
                    </button>
                  </div>

                  <div className="space-y-2">
                    {coupons.map((cp) => (
                      <div
                        key={cp.id}
                        className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between"
                      >
                        <div>
                          <span className="px-2.5 py-0.5 rounded-lg bg-amber-300 text-slate-950 text-xs font-black ml-2">
                            {cp.code}
                          </span>
                          <span className="text-xs font-bold text-slate-700">
                            خصم {cp.discountPercent}%
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              const next = coupons.map((c) =>
                                c.id === cp.id ? { ...c, active: !c.active } : c
                              );
                              setCoupons(next);
                              idbSet('coupons_v6', next);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                              cp.active !== false
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {cp.active !== false ? 'مفعّل' : 'معطّل'}
                          </button>
                          <button
                            onClick={async () => {
                              const next = coupons.filter((c) => c.id !== cp.id);
                              setCoupons(next);
                              await idbSet('coupons_v6', next);
                              const token = await getAuthTokenSafe();
                              await restDeleteDoc(`artifacts/el3bakera-edu/public/data/coupons/${cp.id}`, token);
                            }}
                            className="p-1.5 rounded-lg bg-rose-50 text-rose-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* عروض الحصول على أكثر من مذكرة */}
                <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    عروض الحصول على أكثر من مذكرة
                  </h3>

                  <div className="space-y-3">
                    <input
                      type="text"
                      value={offerForm.title}
                      onChange={(e) => setOfferForm({ ...offerForm, title: e.target.value })}
                      placeholder="عنوان العرض (مثال: خصم خاص عند طلب مذكرتين فأكثر)"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={offerForm.subtitle}
                      onChange={(e) => setOfferForm({ ...offerForm, subtitle: e.target.value })}
                      placeholder="وصف العرض للعملاء"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">الحد الأدنى للمذكرات</label>
                        <input
                          type="number"
                          min={2}
                          value={offerForm.minCount}
                          onChange={(e) => setOfferForm({ ...offerForm, minCount: Number(e.target.value) })}
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-black"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">نوع الخصم</label>
                        <select
                          value={offerForm.discountType}
                          onChange={(e) => setOfferForm({ ...offerForm, discountType: e.target.value })}
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                        >
                          <option value="percent">نسبة مئوية (%)</option>
                          <option value="fixed">مبلغ ثابت (ج.م)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          {offerForm.discountType === 'fixed' ? 'مبلغ الخصم (ج.م)' : 'نسبة الخصم (%)'}
                        </label>
                        <input
                          type="number"
                          value={offerForm.discountValue}
                          onChange={(e) => setOfferForm({ ...offerForm, discountValue: Number(e.target.value) })}
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-black text-blue-600"
                        />
                      </div>
                    </div>

                    {/* اختيار مذكرات العرض مع إظهار المبلغ الإجمالي تلقائياً */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        حدد مذكرات العرض (اتركها فارغة ليسري العرض على أي مذكرات):
                      </label>
                      <div className="max-h-36 overflow-y-auto space-y-1 p-2 rounded-xl bg-slate-50 border border-slate-200">
                        {products.map((p) => {
                          const checked = (offerForm.productIds || []).includes(p.id);
                          return (
                            <label
                              key={p.id}
                              className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-white text-xs font-bold cursor-pointer"
                            >
                              <div className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    const nextIds = e.target.checked
                                      ? [...(offerForm.productIds || []), p.id]
                                      : (offerForm.productIds || []).filter((id) => id !== p.id);
                                    setOfferForm({ ...offerForm, productIds: nextIds });
                                  }}
                                />
                                <span>{p.title}</span>
                              </div>
                              <span className="text-blue-600">{p.price} ج.م</span>
                            </label>
                          );
                        })}
                      </div>

                      {/* المبلغ الإجمالي التلقائي للمذكرات المختارة في العرض */}
                      {(offerForm.productIds || []).length > 0 && (
                        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-black text-emerald-900 flex items-center justify-between flex-wrap gap-2">
                          <span>الإجمالي المختار: {offerAutoSummary.totalSelected} ج.م</span>
                          <span>الخصم: -{offerAutoSummary.discountVal} ج.م</span>
                          <span>الصافي: {offerAutoSummary.afterDiscount} ج.م</span>
                        </div>
                      )}
                    </div>

                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(offerForm.allowCoupon)}
                        onChange={(e) => setOfferForm({ ...offerForm, allowCoupon: e.target.checked })}
                      />
                      <span>السماح بدمج كوبون خصم إضافي مع هذا العرض (غير مفعّل = تطبيق الخصم الأعلى فقط)</span>
                    </label>

                    <button
                      onClick={async () => {
                        if (!offerForm.title.trim()) {
                          showToast('يرجى إدخال عنوان العرض', 'error');
                          return;
                        }
                        let next = [];
                        if (editingOfferId) {
                          next = multiOffers.map((o) =>
                            o.id === editingOfferId ? { ...o, ...offerForm } : o
                          );
                          setEditingOfferId(null);
                        } else {
                          next = [{ ...offerForm, id: `offer_${Date.now()}` }, ...multiOffers];
                        }
                        setMultiOffers(next);
                        await idbSet('multi_offers_v6', next);
                        setOfferForm({
                          title: '',
                          subtitle: '',
                          minCount: 2,
                          discountType: 'percent',
                          discountValue: 15,
                          maxDiscountAmount: 150,
                          productIds: [],
                          allowCoupon: false,
                          active: true
                        });
                        showToast('تم حفظ العرض بنجاح');
                      }}
                      className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-black"
                    >
                      {editingOfferId ? 'حفظ تعديلات العرض' : 'إضافة العرض'}
                    </button>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    {multiOffers.map((off) => (
                      <div
                        key={off.id}
                        className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-black text-slate-900">{off.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {off.discountType === 'fixed'
                              ? `خصم ثابت ${off.discountValue} ج.م`
                              : `خصم ${off.discountValue}%`}{' '}
                            • {off.allowCoupon ? 'يُدمج مع الكوبون' : 'لا يُدمج مع الكوبون'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setEditingOfferId(off.id);
                              setOfferForm({ ...off });
                            }}
                            className="p-1.5 rounded-lg bg-blue-50 text-blue-600"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={async () => {
                              const next = multiOffers.filter((o) => o.id !== off.id);
                              setMultiOffers(next);
                              await idbSet('multi_offers_v6', next);
                            }}
                            className="p-1.5 rounded-lg bg-rose-50 text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* -------- تبويب 5: سجل طلبات المعلمين -------- */}
            {adminSubTab === 'orders' && (
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    سجل طلبات المعلمين ({orders.length})
                  </h3>
                  <button
                    onClick={handleDeleteCompletedOrders}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-black transition"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>حذف جميع الطلبات المكتملة</span>
                  </button>
                </div>

                {orders.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-8">لا توجد طلبات مسجلة حالياً</p>
                ) : (
                  <div className="space-y-3">
                    {orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2.5"
                      >
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black text-blue-600">
                              #{ord.id} — {ord.teacherName} ({ord.phone})
                            </span>
                            {ord.seriesName && (
                              <span className="px-2.5 py-0.5 rounded-lg bg-white border border-slate-200 text-xs font-bold">
                                سلسلة: {ord.seriesName}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-emerald-600">{ord.total} ج.م</span>
                            <select
                              value={ord.status || 'قيد المراجعة والتجهيز'}
                              onChange={(e) => handleUpdateOrderStatus(ord.id, e.target.value)}
                              className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                            >
                              <option value="قيد المراجعة والتجهيز">قيد المراجعة والتجهيز</option>
                              <option value="جاري التنفيذ والتخصيص">جاري التنفيذ والتخصيص</option>
                              <option value="تم التسليم ومكتمل">تم التسليم ومكتمل</option>
                            </select>
                            <button
                              onClick={() => handleDeleteOrder(ord.id)}
                              title="حذف الطلب"
                              className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="text-xs text-slate-700 font-bold">
                          المذكرات: {(ord.items || []).map((i) => i.title).join(' + ')}
                        </div>

                        <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
                          <span className="text-xs text-slate-500">
                            الشعار: {ord.logoStatusLabel || ord.hasLogo || 'غير محدد'}
                          </span>
                          {(ord.hasUploadedLogo || ord.logoMode === 'upload') && (
                            <button
                              onClick={() => handleDownloadOrderLogo(ord)}
                              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-sm"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>تحميل شعار المعلم بالجودة الكاملة</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* -------- تبويب 6: الهوية والشعار والروابط والتقييمات -------- */}
            {adminSubTab === 'identity' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* الهوية البصرية والشعار والشريط الترويجي */}
                  <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                    <h3 className="text-base sm:text-lg font-black text-slate-900">الهوية البصرية والشعار والواجهة</h3>
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">اسم المنصة</label>
                          <input
                            type="text"
                            value={settings.platformName}
                            onChange={(e) => setSettings({ ...settings, platformName: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">الشعار الوصفي (Tagline)</label>
                          <input
                            type="text"
                            value={settings.tagline}
                            onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">رقم الواتساب</label>
                          <input
                            type="text"
                            value={settings.whatsappNumber}
                            onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">رقم الدفع / التحويل</label>
                          <input
                            type="text"
                            value={settings.paymentNumber || ''}
                            onChange={(e) => setSettings({ ...settings, paymentNumber: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">رمز الإدارة السري</label>
                          <input
                            type="text"
                            value={settings.adminPasscode}
                            onChange={(e) => setSettings({ ...settings, adminPasscode: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-black"
                          />
                        </div>
                      </div>

                      {/* الشريط الترويجي العلوي */}
                      <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-blue-900">الشريط الترويجي العلوي</span>
                          <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(settings.promoActive)}
                              onChange={(e) => setSettings({ ...settings, promoActive: e.target.checked })}
                            />
                            <span>تفعيل الشريط</span>
                          </label>
                        </div>
                        <input
                          type="text"
                          value={settings.promoText || ''}
                          onChange={(e) => setSettings({ ...settings, promoText: e.target.value })}
                          placeholder="نص العرض الترويجي العلوي"
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                        />
                        <div className="grid grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={settings.promoCode || ''}
                            onChange={(e) => setSettings({ ...settings, promoCode: e.target.value.toUpperCase() })}
                            placeholder="الكود (M20)"
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-black bg-white"
                          />
                          <input
                            type="color"
                            value={settings.promoBgColor || '#0654d0'}
                            onChange={(e) => setSettings({ ...settings, promoBgColor: e.target.value })}
                            title="لون خلفية الشريط"
                            className="w-full h-8 rounded-lg border cursor-pointer"
                          />
                          <input
                            type="color"
                            value={settings.promoTextColor || '#fde047'}
                            onChange={(e) => setSettings({ ...settings, promoTextColor: e.target.value })}
                            title="لون نص الشريط"
                            className="w-full h-8 rounded-lg border cursor-pointer"
                          />
                        </div>
                      </div>

                      {/* نصوص الواجهة الرئيسية Hero */}
                      <div className="space-y-2 pt-1">
                        <label className="block text-xs font-black text-slate-800">نصوص واجهة البطل (Hero)</label>
                        <input
                          type="text"
                          value={settings.heroTitle || ''}
                          onChange={(e) => setSettings({ ...settings, heroTitle: e.target.value })}
                          placeholder="العنوان الرئيسي"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                        />
                        <textarea
                          rows={2}
                          value={settings.heroSubtitle || ''}
                          onChange={(e) => setSettings({ ...settings, heroSubtitle: e.target.value })}
                          placeholder="الوصف الفرعي"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-bold text-slate-600">تعتيم الخلفية ({settings.heroOverlayOpacity ?? 75}%):</span>
                          <input
                            type="range"
                            min={0}
                            max={95}
                            value={settings.heroOverlayOpacity ?? 75}
                            onChange={(e) => setSettings({ ...settings, heroOverlayOpacity: Number(e.target.value) })}
                            className="flex-1"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 rounded-2xl bg-slate-50 border">
                          <label className="block text-xs font-bold mb-1">شعار المنصة</label>
                          <input
                            type="file"
                            accept="image/png, image/jpeg, image/webp"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              const img = await compressImageFile(f, 400, 0.9);
                              setSettings({ ...settings, logoImage: img });
                              showToast('تم تحديث شعار المنصة');
                            }}
                            className="text-xs w-full"
                          />
                        </div>
                        <div className="p-3 rounded-2xl bg-slate-50 border">
                          <label className="block text-xs font-bold mb-1">خلفية الواجهة الرئيسية</label>
                          <input
                            type="file"
                            accept="image/png, image/jpeg, image/webp"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              const img = await compressImageFile(f, 1400, 0.82);
                              setSettings({ ...settings, heroBgImage: img });
                              showToast('تم تحديث خلفية الرئيسية');
                            }}
                            className="text-xs w-full"
                          />
                        </div>
                      </div>

                      {/* تخصيص شارة الخصم */}
                      <div className="p-3 rounded-2xl bg-rose-50/60 border border-rose-200 space-y-2">
                        <span className="block text-xs font-black text-rose-900">تخصيص شارة الخصم على المذكرات</span>
                        <div className="flex items-center gap-4 text-xs font-bold">
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={settings.discountBadgeShowPercent !== false}
                              onChange={(e) =>
                                setSettings({ ...settings, discountBadgeShowPercent: e.target.checked })
                              }
                            />
                            <span>إظهار النسبة %</span>
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(settings.discountBadgeShowAmount)}
                              onChange={(e) =>
                                setSettings({ ...settings, discountBadgeShowAmount: e.target.checked })
                              }
                            />
                            <span>إظهار مبلغ التوفير</span>
                          </label>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <select
                            value={settings.discountBadgePosition || 'top-right'}
                            onChange={(e) => setSettings({ ...settings, discountBadgePosition: e.target.value })}
                            className="px-2 py-1.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                          >
                            <option value="top-right">أعلى اليمين</option>
                            <option value="top-left">أعلى اليسار</option>
                          </select>
                          <input
                            type="color"
                            value={settings.discountBadgeBgColor || '#dc2626'}
                            onChange={(e) => setSettings({ ...settings, discountBadgeBgColor: e.target.value })}
                            className="w-full h-8 rounded-lg border cursor-pointer"
                          />
                          <input
                            type="color"
                            value={settings.discountBadgeTextColor || '#ffffff'}
                            onChange={(e) => setSettings({ ...settings, discountBadgeTextColor: e.target.value })}
                            className="w-full h-8 rounded-lg border cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* روابط التواصل + قريباً على المنصة + آراء وتقييمات المعلمين */}
                  <div className="space-y-6">
                    {/* روابط التواصل الاجتماعي */}
                    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-3">
                      <h3 className="text-base sm:text-lg font-black text-slate-900">روابط التواصل الاجتماعي</h3>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={newSocialLabel}
                          onChange={(e) => setNewSocialLabel(e.target.value)}
                          placeholder="اسم الرابط (فيسبوك)"
                          className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                        />
                        <input
                          type="url"
                          value={newSocialUrl}
                          onChange={(e) => setNewSocialUrl(e.target.value)}
                          placeholder="https://..."
                          className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                        <button
                          onClick={() => {
                            if (!newSocialLabel.trim() || !newSocialUrl.trim()) return;
                            setSettings({
                              ...settings,
                              socialLinks: [
                                ...(settings.socialLinks || []),
                                {
                                  id: `soc_${Date.now()}`,
                                  label: newSocialLabel.trim(),
                                  url: newSocialUrl.trim(),
                                  color: newSocialColor
                                }
                              ]
                            });
                            setNewSocialLabel('');
                            setNewSocialUrl('');
                            showToast('تمت إضافة الرابط');
                          }}
                          className="px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-black"
                        >
                          إضافة رابط
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {(settings.socialLinks || []).map((s) => (
                          <div
                            key={s.id}
                            className="px-3 py-2 rounded-xl bg-slate-50 border flex items-center justify-between text-xs font-bold"
                          >
                            <span className="truncate">{s.label} — {s.url}</span>
                            <button
                              onClick={() =>
                                setSettings({
                                  ...settings,
                                  socialLinks: settings.socialLinks.filter((x) => x.id !== s.id)
                                })
                              }
                              className="p-1 rounded bg-rose-50 text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* ركن قريباً على المنصة */}
                    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-3">
                      <h3 className="text-base sm:text-lg font-black text-slate-900">ركن (قريباً على المنصة)</h3>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={newUpcoming.title}
                          onChange={(e) => setNewUpcoming({ ...newUpcoming, title: e.target.value })}
                          placeholder="عنوان الإصدار القادم..."
                          className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                        />
                        <input
                          type="text"
                          value={newUpcoming.stage}
                          onChange={(e) => setNewUpcoming({ ...newUpcoming, stage: e.target.value })}
                          placeholder="المرحلة"
                          className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                        />
                        <input
                          type="text"
                          value={newUpcoming.status}
                          onChange={(e) => setNewUpcoming({ ...newUpcoming, status: e.target.value })}
                          placeholder="الحالة الحالية"
                          className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={newUpcoming.eta}
                            onChange={(e) => setNewUpcoming({ ...newUpcoming, eta: e.target.value })}
                            placeholder="موعد الإصدار"
                            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                          />
                          <button
                            onClick={() => {
                              if (!newUpcoming.title.trim()) return;
                              setSettings({
                                ...settings,
                                upcomingItems: [
                                  ...(settings.upcomingItems || []),
                                  { ...newUpcoming, id: `up_${Date.now()}` }
                                ]
                              });
                              setNewUpcoming({
                                title: '',
                                stage: 'المرحلة الإعدادية',
                                status: 'جاري التجهيز والتنسيق',
                                eta: 'قريباً'
                              });
                              showToast('تمت إضافة الإصدار القادم');
                            }}
                            className="px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-black"
                          >
                            إضافة
                          </button>
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        {(settings.upcomingItems || []).map((u) => (
                          <div
                            key={u.id}
                            className="px-3 py-2 rounded-xl bg-slate-50 border flex items-center justify-between text-xs font-bold"
                          >
                            <span>{u.title} ({u.eta})</span>
                            <button
                              onClick={() =>
                                setSettings({
                                  ...settings,
                                  upcomingItems: settings.upcomingItems.filter((x) => x.id !== u.id)
                                })
                              }
                              className="p-1 rounded bg-rose-50 text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* إدارة آراء وتقييمات المعلمين */}
                    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
                      <h3 className="text-base sm:text-lg font-black text-slate-900">آراء وتقييمات المعلمين</h3>
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={newTestimonial.author}
                            onChange={(e) => setNewTestimonial({ ...newTestimonial, author: e.target.value })}
                            placeholder="اسم المعلم (أ/ ...)"
                            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                          />
                          <input
                            type="text"
                            value={newTestimonial.role}
                            onChange={(e) => setNewTestimonial({ ...newTestimonial, role: e.target.value })}
                            placeholder="التخصص / المرحلة"
                            className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={newTestimonial.text}
                          onChange={(e) => setNewTestimonial({ ...newTestimonial, text: e.target.value })}
                          placeholder="نص التقييم..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-bold text-blue-600 cursor-pointer">
                            + إرفاق صورة/سكرين شوت للتقييم (اختياري)
                            <input
                              type="file"
                              accept="image/png, image/jpeg, image/webp"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                const img = await compressImageFile(f, 800, 0.82);
                                setNewTestimonial({ ...newTestimonial, image: img });
                                showToast('تم إرفاق صورة التقييم');
                              }}
                            />
                          </label>
                          <button
                            onClick={() => {
                              if (!newTestimonial.author.trim() || !newTestimonial.text.trim()) return;
                              setSettings({
                                ...settings,
                                testimonials: [
                                  { ...newTestimonial, id: `test_${Date.now()}` },
                                  ...(settings.testimonials || [])
                                ]
                              });
                              setNewTestimonial({ author: '', role: 'معلم', text: '', rating: 5, image: '' });
                              showToast('تمت إضافة التقييم');
                            }}
                            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-black"
                          >
                            إضافة تقييم جديد
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {(settings.testimonials || []).map((t) => (
                          <div
                            key={t.id}
                            className="p-2.5 rounded-xl bg-slate-50 border flex items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <div className="font-black">{t.author || t.name}</div>
                              <div className="text-slate-500 line-clamp-1">{t.text}</div>
                            </div>
                            <button
                              onClick={() =>
                                setSettings({
                                  ...settings,
                                  testimonials: settings.testimonials.filter((x) => x.id !== t.id)
                                })
                              }
                              className="p-1.5 rounded-lg bg-rose-50 text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* -------- تبويب 7: النسخ الاحتياطي JSON -------- */}
            {adminSubTab === 'backup' && (
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm max-w-2xl space-y-4">
                <h3 className="text-lg font-black text-slate-900">النسخ الاحتياطي واستعادة البيانات (JSON)</h3>
                <p className="text-xs sm:text-sm text-slate-500">
                  قم بتحميل نسخة احتياطية كاملة على جهازك لحفظ كافة المذكرات والصور والباقات والإعدادات، أو استعدها في أي وقت.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={handleDownloadBackupFile}
                    disabled={isDownloadingBackup}
                    className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-black shadow"
                  >
                    <Download className="w-4 h-4" />
                    <span>تحميل ملف النسخة الاحتياطية الآن</span>
                  </button>

                  <label className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-black cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>استيراد نسخة احتياطية JSON</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportBackupFile}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ================= نافذة معاينة العينات (تدعم السحب باللمس والفأرة + ملء الشاشة) ================= */}
      {previewProduct && (
        <div
          className={`fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center ${
            isFullscreenSample ? 'p-0' : 'p-3 sm:p-6'
          }`}
        >
          <div
            className={`bg-white overflow-hidden flex flex-col shadow-2xl ${
              isFullscreenSample
                ? 'w-full h-full rounded-none'
                : 'w-full max-w-3xl max-h-[92vh] rounded-3xl border border-slate-200'
            }`}
          >
            {/* رأس النافذة */}
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-4 h-4 text-amber-400 shrink-0" />
                <h3 className="text-sm sm:text-base font-black truncate">{previewProduct.title}</h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setIsFullscreenSample(!isFullscreenSample)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition"
                >
                  {isFullscreenSample ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5" />
                      <span>تصغير</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>ملء الشاشة</span>
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    setIsFullscreenSample(false);
                    setPreviewProduct(null);
                  }}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* منطقة عرض الصورة القابلة للسحب لليمين واليسار */}
            <div
              onTouchStart={handleSampleTouchStart}
              onTouchEnd={handleSampleTouchEnd}
              onMouseDown={handleSampleMouseDown}
              onMouseUp={handleSampleMouseUp}
              className={`relative bg-slate-950 flex items-center justify-center select-none touch-pan-y overflow-hidden ${
                isFullscreenSample ? 'flex-1' : 'h-72 sm:h-96'
              }`}
            >
              {isLoadingSamples && previewImagesList.length <= 1 && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-blue-600/90 text-white text-xs font-bold">
                  جاري تحميل صفحات العينة...
                </div>
              )}

              {previewImagesList.length > 0 && (
                <img
                  src={previewImagesList[previewIndex] || previewImagesList[0]}
                  alt={`صفحة ${previewIndex + 1}`}
                  draggable={false}
                  className="max-h-full max-w-full object-contain pointer-events-none"
                />
              )}

              {previewImagesList.length > 1 && (
                <>
                  <button
                    onClick={goPrevSample}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/20 hover:bg-white/35 text-white flex items-center justify-center backdrop-blur-sm transition"
                  >
                    <ChevronRight className="w-6 h-6" />
                  </button>
                  <button
                    onClick={goNextSample}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/20 hover:bg-white/35 text-white flex items-center justify-center backdrop-blur-sm transition"
                  >
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                </>
              )}

              <span className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-slate-900/80 text-white text-xs font-bold backdrop-blur-sm">
                صفحة {previewIndex + 1} من {previewImagesList.length || 1} (اسحب يميناً أو يساراً)
              </span>
            </div>

            {/* تفاصيل المذكرة أسفل الصورة */}
            {!isFullscreenSample && (
              <div className="p-4 sm:p-5 overflow-y-auto space-y-3">
                {settings.showGlobalTip && settings.globalTipText && (
                  <div
                    style={{
                      backgroundColor: settings.globalTipBgColor || '#fefce8',
                      color: settings.globalTipTextColor || '#713f12'
                    }}
                    className="p-3 rounded-2xl text-xs leading-relaxed whitespace-pre-line font-bold border border-amber-200/70"
                  >
                    <div className="font-black mb-1">{settings.globalTipTitle}</div>
                    {settings.globalTipText}
                  </div>
                )}

                <div>
                  <h4 className="font-black text-slate-900 text-sm sm:text-base">{previewProduct.title}</h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{previewProduct.description}</p>
                </div>

                {previewProduct.tipText && (
                  <div
                    style={{
                      backgroundColor: settings.productTipBgColor || '#eff6ff',
                      color: settings.productTipTextColor || '#1e3a8a'
                    }}
                    className="p-2.5 rounded-xl text-xs font-bold"
                  >
                    {previewProduct.tipText}
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xl font-black text-blue-600">{previewProduct.price} ج.م</span>
                  <div className="flex items-center gap-2">
                    {previewProduct.driveUrl && (
                      <a
                        href={previewProduct.driveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{settings.driveButtonLabel || 'معاينة عينة Google Drive'}</span>
                      </a>
                    )}
                    <button
                      onClick={() => {
                        addToCart(previewProduct, 'product');
                        setPreviewProduct(null);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow"
                    >
                      اطلبها مخصصة باسمك
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= سلة الطلبات والتخصيص ================= */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex justify-end">
          <div className="bg-white w-full max-w-lg h-full flex flex-col shadow-2xl overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-amber-400" />
                <h3 className="text-base font-black">سلة الطلبات والتخصيص ({cart.length})</h3>
              </div>
              <button
                onClick={() => setIsCartOpen(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
              {lastOrderSuccess && cart.length === 0 && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2 text-center">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                  <div className="font-black text-sm">تم تسجيل طلبك رقم #{lastOrderSuccess.orderId} بنجاح!</div>
                  <a
                    href={lastOrderSuccess.waUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>اضغط هنا لفتح المحادثة على واتساب</span>
                  </a>
                </div>
              )}

              {cart.length === 0 ? (
                <div className="text-center py-12 space-y-3">
                  <ShoppingCart className="w-12 h-12 text-slate-300 mx-auto" />
                  <p className="text-sm font-bold text-slate-500">سلة الطلبات فارغة حالياً</p>
                  <button
                    onClick={() => {
                      setIsCartOpen(false);
                      setActiveTab('library');
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
                  >
                    تصفح المذكرات
                  </button>
                </div>
              ) : (
                <>
                  {/* عناصر السلة */}
                  <div className="space-y-2">
                    {cart.map((item) => (
                      <div
                        key={`${item.type}_${item.id}`}
                        className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs sm:text-sm font-black text-slate-900">{item.title}</div>
                          <div className="text-xs font-bold text-blue-600 mt-0.5">{item.price} ج.م</div>
                        </div>
                        <button
                          onClick={() => removeFromCart(item.id)}
                          className="p-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* كود الكوبون */}
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="لديك كود خصم؟ أدخله هنا..."
                        className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-black uppercase"
                      />
                      <button
                        onClick={handleApplyCoupon}
                        className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-black"
                      >
                        تطبيق
                      </button>
                    </div>
                    {appliedCoupon && (
                      <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                        <span>كوبون مفعّل: {appliedCoupon.code}</span>
                        <button onClick={() => setAppliedCoupon(null)} className="text-rose-600 font-black">
                          إلغاء
                        </button>
                      </div>
                    )}
                  </div>

                  {/* ملخص الفاتورة */}
                  <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-1.5 text-xs font-bold">
                    <div className="flex justify-between text-slate-600">
                      <span>المجموع الفرعي:</span>
                      <span>{cartSummary.subtotal} ج.م</span>
                    </div>
                    {cartSummary.finalDiscount > 0 && (
                      <div className="flex justify-between text-emerald-700 font-black">
                        <span>الخصم ({cartSummary.discountReason}):</span>
                        <span>-{cartSummary.finalDiscount} ج.م</span>
                      </div>
                    )}
                    <div className="flex justify-between text-base font-black text-slate-950 pt-2 border-t border-blue-200">
                      <span>الإجمالي النهائي:</span>
                      <span className="text-blue-700">{cartSummary.total} ج.م</span>
                    </div>
                  </div>

                  {/* بيانات التخصيص */}
                  <div className="space-y-3 pt-2 border-t border-slate-200">
                    <h4 className="text-sm font-black text-slate-900">بيانات التخصيص (تُطبع على الغلاف والصفحات)</h4>

                    <input
                      type="text"
                      value={orderForm.teacherName}
                      onChange={(e) => setOrderForm({ ...orderForm, teacherName: e.target.value })}
                      placeholder="اسم المعلم بالكامل *"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="tel"
                        value={orderForm.phone}
                        onChange={(e) => setOrderForm({ ...orderForm, phone: e.target.value })}
                        placeholder="رقم الهاتف الأساسي *"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold"
                      />
                      <input
                        type="tel"
                        value={orderForm.altPhone}
                        onChange={(e) => setOrderForm({ ...orderForm, altPhone: e.target.value })}
                        placeholder="رقم هاتف إضافي (اختياري)"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                      />
                    </div>

                    <input
                      type="text"
                      value={orderForm.seriesName}
                      onChange={(e) => setOrderForm({ ...orderForm, seriesName: e.target.value })}
                      placeholder="اسم السلسلة أو السنتر (اختياري)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold"
                    />

                    {/* خيارات الشعار: واتساب / صورة من المعرض / نص */}
                    <div className="space-y-2 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                      <label className="block text-xs font-black text-slate-800">طريقة إرسال الشعار الخاص بك:</label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { id: 'whatsapp', label: 'عبر واتساب' },
                          { id: 'upload', label: 'رفع صورة' },
                          { id: 'text', label: 'كتابة نص' }
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setOrderForm({ ...orderForm, logoMode: m.id })}
                            className={`py-2 px-2 rounded-xl text-xs font-black border transition ${
                              orderForm.logoMode === m.id
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>

                      {orderForm.logoMode === 'upload' && (
                        <div className="pt-2 space-y-2">
                          <input
                            ref={logoGalleryInputRef}
                            type="file"
                            accept="image/png, image/jpeg, image/jpg, image/webp, image/gif"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const orig = await readFileOriginalQuality(file);
                              setOrderForm((prev) => ({
                                ...prev,
                                logoDataUrl: orig,
                                logoFileName: file.name
                              }));
                              showToast('تم اختيار صورة الشعار بالجودة الكاملة!');
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => logoGalleryInputRef.current?.click()}
                            className="w-full py-3 px-4 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-dashed border-blue-400 text-xs font-black flex items-center justify-center gap-2"
                          >
                            <ImageIcon className="w-4 h-4" />
                            <span>
                              {orderForm.logoDataUrl
                                ? `تم اختيار: ${orderForm.logoFileName}`
                                : 'اضغط لاختيار صورة الشعار من المعرض'}
                            </span>
                          </button>
                          {orderForm.logoDataUrl && (
                            <img
                              src={orderForm.logoDataUrl}
                              alt="معاينة الشعار"
                              className="h-16 mx-auto rounded-xl border bg-white p-1 object-contain"
                            />
                          )}
                        </div>
                      )}

                      {orderForm.logoMode === 'text' && (
                        <input
                          type="text"
                          value={orderForm.logoText}
                          onChange={(e) => setOrderForm({ ...orderForm, logoText: e.target.value })}
                          placeholder="اكتب نص الشعار المطلوب (مثال: سلسلة الأوائل)"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold mt-1"
                        />
                      )}
                    </div>

                    <textarea
                      rows={2}
                      value={orderForm.notes}
                      onChange={(e) => setOrderForm({ ...orderForm, notes: e.target.value })}
                      placeholder="أي ملاحظات إضافية للتصميم..."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-4 border-t border-slate-200 bg-white shrink-0">
                <button
                  onClick={handleConfirmOrder}
                  disabled={isSubmittingOrder}
                  className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-black shadow-lg flex items-center justify-center gap-2 transition"
                >
                  <MessageCircle className="w-5 h-5" />
                  <span>
                    {isSubmittingOrder
                      ? 'جاري تسجيل الطلب وإرساله...'
                      : `تأكيد الطلب وإرساله عبر واتساب (${cartSummary.total} ج.م)`}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= نافذة تواصل معنا ================= */}
      {isContactModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">تواصل معنا وتابعنا</h3>
              <button
                onClick={() => setIsContactModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <a
              href={`https://wa.me/${settings.whatsappNumber}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm shadow"
            >
              <MessageCircle className="w-5 h-5" />
              <span>محادثة مباشرة على واتساب</span>
            </a>

            <div className="space-y-2">
              {(settings.socialLinks || []).map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between w-full px-4 py-3 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-sm font-bold text-slate-800"
                >
                  <span>{link.label}</span>
                  <ExternalLink className="w-4 h-4 text-blue-600" />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= نافذة تسجيل دخول الإدارة ================= */}
      {showAdminLoginModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-black text-slate-900">دخول لوحة الإدارة</h3>
              </div>
              <button
                onClick={() => setShowAdminLoginModal(false)}
                className="p-1.5 rounded-xl bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAdminPassLogin} className="space-y-3">
              <input
                type="password"
                name="admin_pin_code"
                autoComplete="new-password"
                value={adminPassInput}
                onChange={(e) => setAdminPassInput(e.target.value)}
                placeholder="أدخل رمز الإدارة السري (7906)..."
                className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-center text-base font-black tracking-widest"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-black"
              >
                دخول
              </button>
            </form>

            <button
              onClick={handleGoogleAdminLogin}
              className="w-full py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
            >
              تسجيل الدخول بحساب Google المعتمد
            </button>
          </div>
        </div>
      )}

      {/* التذييل Footer */}
      <footer className="bg-slate-950 text-slate-300 py-10 px-4 sm:px-6 border-t border-slate-800">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-2">
            <h4 className="text-base font-black text-white">{settings.platformName}</h4>
            <p className="text-xs text-slate-400 leading-relaxed">{settings.tagline}</p>
          </div>

          <div className="space-y-2">
            <h5 className="text-sm font-black text-white">روابط سريعة</h5>
            <div className="flex flex-col gap-1.5 text-xs">
              <button onClick={() => setActiveTab('home')} className="text-right hover:text-white">
                الرئيسية
              </button>
              <button onClick={() => setActiveTab('library')} className="text-right hover:text-white">
                مكتبة المذكرات
              </button>
              <button onClick={() => setActiveTab('bundles')} className="text-right hover:text-white">
                الباقات والعروض
              </button>
              <button onClick={() => setActiveTab('track')} className="text-right hover:text-white">
                تتبع طلبك
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <h5 className="text-sm font-black text-white">تواصل معنا وتابعنا</h5>
            <div className="flex flex-wrap gap-2">
              {(settings.socialLinks || []).map((s) => (
                <a
                  key={s.id}
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold"
                >
                  {s.label}
                </a>
              ))}
            </div>
          </div>
        </div>
      </footer>

      {/* إشعار Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 left-5 z-50 px-4 py-3 rounded-2xl shadow-xl text-white text-xs sm:text-sm font-black flex items-center gap-2 ${
            toast.type === 'error' ? 'bg-rose-600' : 'bg-slate-900'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <PlatformErrorBoundary>
      <MuzakkiratiPlatformInner />
    </PlatformErrorBoundary>
  );
}
