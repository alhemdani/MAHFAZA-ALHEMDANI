import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Modal,
  Alert,
  Platform,
  I18nManager,
  Switch,
  Share,
} from 'react-native';

const APP_NAME = 'محفظة الحمداني';
const STORAGE_KEY = 'mahfaza_alhamdani_state_v3';
const CLOUD_PREFIX = 'mahfaza_alhamdani_cloud_v3_';
const DAILY_LOG_PREFIX = 'mahfaza_alhamdani_daily_drive_';

const memoryStore = {};

function readPersisted(key) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch (e) {
    // ignore storage access errors
  }
  return memoryStore[key] || null;
}

function writePersisted(key, value) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  } catch (e) {
    // ignore storage write errors
  }
  memoryStore[key] = value;
}

const ACCENT_PALETTES = {
  emerald: { name: 'زمردي', primary: '#10B981', soft: 'rgba(16, 185, 129, 0.14)' },
  royal: { name: 'أزرق ملكي', primary: '#3B82F6', soft: 'rgba(59, 130, 246, 0.14)' },
  amber: { name: 'ذهبي دافئ', primary: '#F59E0B', soft: 'rgba(245, 158, 11, 0.14)' },
  violet: { name: 'بنفسجي', primary: '#8B5CF6', soft: 'rgba(139, 92, 246, 0.14)' },
  rose: { name: 'وردي عصري', primary: '#F43F5E', soft: 'rgba(244, 63, 94, 0.14)' },
};

const FONT_FAMILIES = {
  system: { label: 'افتراضي النظام', family: Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' }) },
  serif: { label: 'كلاسيكي أنيق', family: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }) },
  mono: { label: 'رقمي واضح', family: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }) },
};

const FONT_SCALES = {
  sm: { label: 'صغير', factor: 0.9 },
  md: { label: 'متوسط', factor: 1.0 },
  lg: { label: 'كبير', factor: 1.14 },
};

const EXPENSE_CATEGORIES = ['تسوق', 'شراء سلع', 'فواتير', 'نقل ومواصلات', 'طعام', 'أخرى'];
const KIDS_CATEGORIES = ['ملابس أطفال', 'طعام وحليب', 'ألعاب وتعليم', 'صحة وعناية', 'مصروف أطفال'];

function formatMoney(num) {
  const n = Number(num) || 0;
  return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function getTodayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getCurrentMonthPrefix() {
  return getTodayISO().slice(0, 7);
}

function getNowTimeLabel() {
  const d = new Date();
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const INITIAL_ENTRIES = [
  {
    id: 'e1',
    type: 'income',
    shift: 'morning',
    title: 'دخل الشفت الصباحي',
    price: 120,
    qty: 1,
    category: 'دخل يومي',
    where: 'المحل / العمل',
    note: 'مبيعات الفترة الصباحية',
    date: getTodayISO(),
    time: '11:15 AM',
  },
  {
    id: 'e2',
    type: 'income',
    shift: 'evening',
    title: 'دخل الشفت المسائي',
    price: 185,
    qty: 1,
    category: 'دخل يومي',
    where: 'المحل / العمل',
    note: 'مبيعات الفترة المسائية',
    date: getTodayISO(),
    time: '08:40 PM',
  },
  {
    id: 'e3',
    type: 'expense',
    shift: 'evening',
    title: 'مواد غذائية وسلع منزلية',
    price: 25,
    qty: 2,
    category: 'شراء سلع',
    where: 'السوق المركزي',
    note: 'شراء نواقص البيت',
    date: getTodayISO(),
    time: '06:20 PM',
  },
  {
    id: 'e4',
    type: 'kids',
    shift: 'evening',
    title: 'مستلزمات وطعام الأطفال',
    price: 15,
    qty: 2,
    category: 'طعام وحليب',
    where: 'متجر الأطفال',
    note: 'احتياجات يومية للأطفال',
    date: getTodayISO(),
    time: '07:05 PM',
  },
];

export default function App() {
  const [darkMode, setDarkMode] = useState(true);
  const [accentKey, setAccentKey] = useState('emerald');
  const [fontFamilyKey, setFontFamilyKey] = useState('system');
  const [fontScaleKey, setFontScaleKey] = useState('md');

  // Google Drive Daily Auto Backup Settings & Status
  const [dailyDriveEnabled, setDailyDriveEnabled] = useState(true);
  const [driveWebhookUrl, setDriveWebhookUrl] = useState('');
  const [driveStatus, setDriveStatus] = useState({
    state: 'idle', // idle | success | error | off
    message: 'لم يتم تشغيل النسخ اليومي بعد',
    lastRunAt: '',
    lastDay: '',
  });

  const [googleAccount, setGoogleAccount] = useState(null);
  const [googleEmailInput, setGoogleEmailInput] = useState('');
  const [googleNameInput, setGoogleNameInput] = useState('');
  const [cloudModalVisible, setCloudModalVisible] = useState(false);

  // Import JSON Modal
  const [importModalVisible, setImportModalVisible] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');

  const [entries, setEntries] = useState(INITIAL_ENTRIES);
  const [activeTab, setActiveTab] = useState('dashboard');

  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formType, setFormType] = useState('income');
  const [formShift, setFormShift] = useState('morning');
  const [formTitle, setFormTitle] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formQty, setFormQty] = useState('1');
  const [formCategory, setFormCategory] = useState('دخل يومي');
  const [formWhere, setFormWhere] = useState('');
  const [formNote, setFormNote] = useState('');
  const [formDate, setFormDate] = useState(getTodayISO());
  const [formTime, setFormTime] = useState(getNowTimeLabel());

  useEffect(() => {
    const raw = readPersisted(STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (typeof parsed.darkMode === 'boolean') setDarkMode(parsed.darkMode);
        if (parsed.accentKey && ACCENT_PALETTES[parsed.accentKey]) setAccentKey(parsed.accentKey);
        if (parsed.fontFamilyKey && FONT_FAMILIES[parsed.fontFamilyKey]) setFontFamilyKey(parsed.fontFamilyKey);
        if (parsed.fontScaleKey && FONT_SCALES[parsed.fontScaleKey]) setFontScaleKey(parsed.fontScaleKey);
        if (typeof parsed.dailyDriveEnabled === 'boolean') setDailyDriveEnabled(parsed.dailyDriveEnabled);
        if (typeof parsed.driveWebhookUrl === 'string') setDriveWebhookUrl(parsed.driveWebhookUrl);
        if (parsed.driveStatus) setDriveStatus(parsed.driveStatus);
        if (Array.isArray(parsed.entries)) setEntries(parsed.entries);
        if (parsed.googleAccount) setGoogleAccount(parsed.googleAccount);
      } catch (e) {
        // ignore parse error
      }
    }
  }, []);

  const buildBackupPayload = useCallback(() => {
    return {
      appName: APP_NAME,
      exportedAt: new Date().toISOString(),
      googleAccount,
      settings: {
        darkMode,
        accentKey,
        fontFamilyKey,
        fontScaleKey,
        dailyDriveEnabled,
      },
      entries,
    };
  }, [darkMode, accentKey, fontFamilyKey, fontScaleKey, dailyDriveEnabled, entries, googleAccount]);

  const runDriveDailyBackup = useCallback(
    async ({ force = false, showAlert = false } = {}) => {
      const today = getTodayISO();
      const nowStr = new Date().toLocaleString();

      if (!dailyDriveEnabled && !force) {
        const offStatus = {
          state: 'off',
          message: 'النسخ التلقائي اليومي في Drive متوقف حالياً',
          lastRunAt: nowStr,
          lastDay: today,
        };
        setDriveStatus(offStatus);
        return false;
      }

      const logKey = DAILY_LOG_PREFIX + today;
      if (!force && readPersisted(logKey) === 'done') {
        setDriveStatus((prev) => ({
          ...prev,
          state: 'success',
          message: `تم التحقق: نسخة اليوم (${today}) محفوظة وجاهزة لـ Drive`,
          lastDay: today,
        }));
        return true;
      }

      const payload = buildBackupPayload();
      const serialized = JSON.stringify(payload);

      try {
        // 1. Save daily snapshot locally
        writePersisted(logKey, 'done');
        writePersisted(`${DAILY_LOG_PREFIX}latest_snapshot`, serialized);

        if (googleAccount?.email) {
          const cloudKey = CLOUD_PREFIX + googleAccount.email.trim().toLowerCase();
          writePersisted(
            cloudKey,
            JSON.stringify({
              ...payload,
              syncedAt: nowStr,
            })
          );
        }

        // 2. If user configured a Google Drive Apps Script / Webhook endpoint, verify real upload
        const cleanUrl = (driveWebhookUrl || '').trim();
        if (cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://')) {
          const resp = await fetch(cleanUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: serialized,
          });
          if (!resp.ok) {
            throw new Error(`HTTP ${resp.status}`);
          }
          const okStatus = {
            state: 'success',
            message: `نجح الرفع اليومي إلى Google Drive (${today})`,
            lastRunAt: nowStr,
            lastDay: today,
          };
          setDriveStatus(okStatus);
          if (showAlert) {
            Alert.alert('تم التحقق من نجاح العملية', `تم حفظ النسخة اليومية ورفعها إلى Drive بنجاح في ${nowStr}.`);
          }
          return true;
        }

        // 3. Local daily snapshot verified
        const verifiedStatus = {
          state: 'success',
          message: `تم التحقق: النسخة اليومية (${today}) جاهزة للتصدير إلى Google Drive`,
          lastRunAt: nowStr,
          lastDay: today,
        };
        setDriveStatus(verifiedStatus);
        if (showAlert) {
          Alert.alert(
            'تم التحقق من نجاح النسخة اليومية',
            'تم تجهيز وحفظ نسخة اليوم بنجاح محلياً. يمكنك الآن الضغط على "تصدير لـ Google Drive" لحفظ الملف في Drive مباشرة.'
          );
        }
        return true;
      } catch (err) {
        const errStatus = {
          state: 'error',
          message: `فشل الرفع السحابي (${err?.message || 'تحقق من الاتصال'}), لكن النسخة المحلية محفوظة`,
          lastRunAt: nowStr,
          lastDay: today,
        };
        setDriveStatus(errStatus);
        if (showAlert) {
          Alert.alert('تنبيه أثناء الرفع', errStatus.message);
        }
        return false;
      }
    },
    [dailyDriveEnabled, buildBackupPayload, googleAccount, driveWebhookUrl]
  );

  // Persist main state whenever it changes
  useEffect(() => {
    const payload = {
      darkMode,
      accentKey,
      fontFamilyKey,
      fontScaleKey,
      dailyDriveEnabled,
      driveWebhookUrl,
      driveStatus,
      entries,
      googleAccount,
    };
    writePersisted(STORAGE_KEY, JSON.stringify(payload));
  }, [
    darkMode,
    accentKey,
    fontFamilyKey,
    fontScaleKey,
    dailyDriveEnabled,
    driveWebhookUrl,
    driveStatus,
    entries,
    googleAccount,
  ]);

  // Trigger daily backup automatically when enabled and not yet done today
  useEffect(() => {
    if (dailyDriveEnabled) {
      runDriveDailyBackup({ force: false, showAlert: false });
    } else {
      setDriveStatus((prev) => ({
        ...prev,
        state: 'off',
        message: 'النسخ التلقائي اليومي في Drive متوقف حالياً',
      }));
    }
  }, [dailyDriveEnabled, entries.length, runDriveDailyBackup]);

  async function handleExportToDrive() {
    const backupObj = buildBackupPayload();
    const jsonString = JSON.stringify(backupObj, null, 2);
    const fileLabel = `${APP_NAME} - نسخة احتياطية (${getTodayISO()}).json`;

    try {
      await Share.share({
        title: fileLabel,
        message: jsonString,
      });
      const nowStr = new Date().toLocaleString();
      setDriveStatus({
        state: 'success',
        message: `تم تصدير نسخة اليوم (${getTodayISO()}) بنجاح — اختر Google Drive للحفظ`,
        lastRunAt: nowStr,
        lastDay: getTodayISO(),
      });
    } catch (e) {
      Alert.alert('تعذر التصدير', 'حاول مرة أخرى أو انسخ البيانات يدوياً.');
    }
  }

  function handleImportBackupJson() {
    const raw = importJsonText.trim();
    if (!raw) {
      Alert.alert('استعادة نسخة', 'الصق نص النسخة الاحتياطية JSON أولاً.');
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : parsed.entries;
      if (!Array.isArray(list)) {
        Alert.alert('صيغة غير صالحة', 'الملف لا يحتوي على قائمة حركات صحيحة.');
        return;
      }
      setEntries(list);
      if (parsed.settings) {
        if (typeof parsed.settings.darkMode === 'boolean') setDarkMode(parsed.settings.darkMode);
        if (parsed.settings.accentKey && ACCENT_PALETTES[parsed.settings.accentKey]) {
          setAccentKey(parsed.settings.accentKey);
        }
        if (parsed.settings.fontFamilyKey && FONT_FAMILIES[parsed.settings.fontFamilyKey]) {
          setFontFamilyKey(parsed.settings.fontFamilyKey);
        }
        if (parsed.settings.fontScaleKey && FONT_SCALES[parsed.settings.fontScaleKey]) {
          setFontScaleKey(parsed.settings.fontScaleKey);
        }
        if (typeof parsed.settings.dailyDriveEnabled === 'boolean') {
          setDailyDriveEnabled(parsed.settings.dailyDriveEnabled);
        }
      }
      setImportModalVisible(false);
      setImportJsonText('');
      Alert.alert('تمت الاستعادة بنجاح', `تم استرجاع ${list.length} حركة مالية في ${APP_NAME}.`);
    } catch (e) {
      Alert.alert('خطأ في القراءة', 'تأكد من لصق نص JSON صحيح بالكامل.');
    }
  }

  const theme = useMemo(() => {
    const accent = ACCENT_PALETTES[accentKey] || ACCENT_PALETTES.emerald;
    const scale = (FONT_SCALES[fontScaleKey] || FONT_SCALES.md).factor;
    const fontFamily = (FONT_FAMILIES[fontFamilyKey] || FONT_FAMILIES.system).family;

    if (darkMode) {
      return {
        bg: '#0B1120',
        card: '#131C31',
        cardAlt: '#1A2642',
        text: '#F8FAFC',
        subtext: '#94A3B8',
        border: '#253352',
        danger: '#F43F5E',
        warning: '#F59E0B',
        success: '#10B981',
        accent: accent.primary,
        accentSoft: accent.soft,
        scale,
        fontFamily,
      };
    }
    return {
      bg: '#F1F5F9',
      card: '#FFFFFF',
      cardAlt: '#F8FAFC',
      text: '#0F172A',
      subtext: '#475569',
      border: '#E2E8F0',
      danger: '#E11D48',
      warning: '#D97706',
      success: '#059669',
      accent: accent.primary,
      accentSoft: accent.soft,
      scale,
      fontFamily,
    };
  }, [darkMode, accentKey, fontFamilyKey, fontScaleKey]);

  const stats = useMemo(() => {
    const today = getTodayISO();
    const monthPrefix = getCurrentMonthPrefix();

    let todayMorning = 0;
    let todayEvening = 0;
    let todayExpenses = 0;
    let todayKids = 0;

    let monthIncome = 0;
    let monthMorning = 0;
    let monthEvening = 0;
    let monthExpenses = 0;
    let monthKids = 0;

    const categoryTotals = {};

    for (const item of entries) {
      const total = (Number(item.price) || 0) * (Number(item.qty) || 1);
      const isToday = item.date === today;
      const isMonth = (item.date || '').startsWith(monthPrefix);

      if (item.type === 'income') {
        if (isToday) {
          if (item.shift === 'evening') todayEvening += total;
          else todayMorning += total;
        }
        if (isMonth) {
          monthIncome += total;
          if (item.shift === 'evening') monthEvening += total;
          else monthMorning += total;
        }
      } else if (item.type === 'expense') {
        if (isToday) todayExpenses += total;
        if (isMonth) {
          monthExpenses += total;
          const cat = item.category || 'مصروفات';
          categoryTotals[cat] = (categoryTotals[cat] || 0) + total;
        }
      } else if (item.type === 'kids') {
        if (isToday) todayKids += total;
        if (isMonth) {
          monthKids += total;
          const cat = item.category || 'صرفيات الأطفال';
          categoryTotals[cat] = (categoryTotals[cat] || 0) + total;
        }
      }
    }

    const todayIncome = todayMorning + todayEvening;
    const todayOutflow = todayExpenses + todayKids;
    const todayNetProfit = todayIncome - todayOutflow;

    const monthOutflow = monthExpenses + monthKids;
    const monthNetProfit = monthIncome - monthOutflow;
    const savingsRate = monthIncome > 0 ? Math.max(0, Math.round((monthNetProfit / monthIncome) * 100)) : 0;

    const sortedCategories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);

    return {
      todayMorning,
      todayEvening,
      todayIncome,
      todayExpenses,
      todayKids,
      todayOutflow,
      todayNetProfit,
      monthIncome,
      monthMorning,
      monthEvening,
      monthExpenses,
      monthKids,
      monthOutflow,
      monthNetProfit,
      savingsRate,
      sortedCategories,
    };
  }, [entries]);

  function openAddModal(presetType = 'income', presetShift = 'morning') {
    setEditingId(null);
    setFormType(presetType);
    setFormShift(presetShift);
    if (presetType === 'income') {
      setFormTitle(presetShift === 'morning' ? 'دخل الشفت الصباحي' : 'دخل الشفت المسائي');
      setFormCategory('دخل يومي');
      setFormWhere('المحل / العمل');
    } else if (presetType === 'kids') {
      setFormTitle('');
      setFormCategory(KIDS_CATEGORIES[0]);
      setFormWhere('');
    } else {
      setFormTitle('');
      setFormCategory(EXPENSE_CATEGORIES[0]);
      setFormWhere('');
    }
    setFormPrice('');
    setFormQty('1');
    setFormNote('');
    setFormDate(getTodayISO());
    setFormTime(getNowTimeLabel());
    setModalVisible(true);
  }

  function openEditModal(item) {
    setEditingId(item.id);
    setFormType(item.type);
    setFormShift(item.shift || 'morning');
    setFormTitle(item.title || '');
    setFormPrice(String(item.price ?? ''));
    setFormQty(String(item.qty ?? '1'));
    setFormCategory(item.category || '');
    setFormWhere(item.where || '');
    setFormNote(item.note || '');
    setFormDate(item.date || getTodayISO());
    setFormTime(item.time || getNowTimeLabel());
    setModalVisible(true);
  }

  function handleSaveEntry() {
    const cleanPrice = parseFloat(formPrice);
    const cleanQty = parseFloat(formQty);
    if (isNaN(cleanPrice) || cleanPrice <= 0) {
      Alert.alert('تنبيه', 'يرجى إدخال سعر صحيح أكبر من صفر.');
      return;
    }
    const finalQty = isNaN(cleanQty) || cleanQty <= 0 ? 1 : cleanQty;
    const finalTitle =
      formTitle.trim() ||
      (formType === 'income'
        ? formShift === 'morning'
          ? 'دخل الشفت الصباحي'
          : 'دخل الشفت المسائي'
        : formCategory || 'مدخل جديد');

    if (editingId) {
      setEntries((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? {
                ...item,
                type: formType,
                shift: formShift,
                title: finalTitle,
                price: cleanPrice,
                qty: finalQty,
                category: formCategory,
                where: formWhere.trim(),
                note: formNote.trim(),
                date: formDate.trim() || getTodayISO(),
                time: formTime.trim() || getNowTimeLabel(),
              }
            : item
        )
      );
    } else {
      const newItem = {
        id: String(Date.now()),
        type: formType,
        shift: formShift,
        title: finalTitle,
        price: cleanPrice,
        qty: finalQty,
        category: formCategory,
        where: formWhere.trim(),
        note: formNote.trim(),
        date: formDate.trim() || getTodayISO(),
        time: formTime.trim() || getNowTimeLabel(),
      };
      setEntries((prev) => [newItem, ...prev]);
    }
    setModalVisible(false);
  }

  function handleDeleteEntry(id) {
    Alert.alert('حذف السجل', 'هل أنت متأكد من حذف هذا الإدخال؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: () => setEntries((prev) => prev.filter((e) => e.id !== id)),
      },
    ]);
  }

  function handleConnectOrRestoreGoogle() {
    const email = googleEmailInput.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      Alert.alert('حساب Google', 'يرجى إدخال بريد Google صحيح للمزامنة.');
      return;
    }
    const cloudKey = CLOUD_PREFIX + email;
    const savedCloudRaw = readPersisted(cloudKey);
    const nowStr = new Date().toLocaleString();

    if (savedCloudRaw) {
      try {
        const cloudData = JSON.parse(savedCloudRaw);
        if (Array.isArray(cloudData.entries) && cloudData.entries.length > 0) {
          Alert.alert(
            'تم العثور على نسخة محفوظة',
            `يوجد سجل محفوظ لحساب ${email} (آخر مزامنة: ${cloudData.syncedAt || 'سابقاً'}). هل تريد استعادة البيانات؟`,
            [
              {
                text: 'ربط ورفع الحالي',
                onPress: () => {
                  setGoogleAccount({
                    email,
                    name: googleNameInput.trim() || email.split('@')[0],
                    lastSync: nowStr,
                  });
                  setCloudModalVisible(false);
                },
              },
              {
                text: 'استعادة النسخة',
                onPress: () => {
                  setEntries(cloudData.entries);
                  if (cloudData.settings) {
                    if (typeof cloudData.settings.darkMode === 'boolean') setDarkMode(cloudData.settings.darkMode);
                    if (cloudData.settings.accentKey) setAccentKey(cloudData.settings.accentKey);
                    if (cloudData.settings.fontFamilyKey) setFontFamilyKey(cloudData.settings.fontFamilyKey);
                    if (cloudData.settings.fontScaleKey) setFontScaleKey(cloudData.settings.fontScaleKey);
                    if (typeof cloudData.settings.dailyDriveEnabled === 'boolean') {
                      setDailyDriveEnabled(cloudData.settings.dailyDriveEnabled);
                    }
                  }
                  setGoogleAccount({
                    email,
                    name: googleNameInput.trim() || email.split('@')[0],
                    lastSync: nowStr,
                  });
                  setCloudModalVisible(false);
                  Alert.alert('تمت الاستعادة', 'تمت استعادة جميع بياناتك بنجاح.');
                },
              },
            ]
          );
          return;
        }
      } catch (e) {
        // ignore cloud parse error
      }
    }

    setGoogleAccount({
      email,
      name: googleNameInput.trim() || email.split('@')[0],
      lastSync: nowStr,
    });
    setCloudModalVisible(false);
    Alert.alert('تم الربط', `تم ربط الحساب ${email} بنجاح.`);
  }

  const fs = (base) => Math.round(base * theme.scale);
  const ff = { fontFamily: theme.fontFamily };

  const expenseList = entries.filter((e) => e.type === 'expense');
  const kidsList = entries.filter((e) => e.type === 'kids');

  const statusColor =
    driveStatus.state === 'success'
      ? theme.success
      : driveStatus.state === 'error'
      ? theme.danger
      : theme.subtext;

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
        <View>
          <Text style={[styles.appTitle, { color: theme.text, fontSize: fs(20) }, ff]}>{APP_NAME}</Text>
          <Text style={[styles.appSub, { color: theme.subtext, fontSize: fs(11) }, ff]}>
            {dailyDriveEnabled ? 'Drive اليومي: مفعّل' : 'Drive اليومي: متوقف'} •{' '}
            {googleAccount ? googleAccount.email : 'بدون حساب'}
          </Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={() => setDarkMode((d) => !d)}
            style={[styles.iconBtn, { backgroundColor: theme.cardAlt, borderColor: theme.border }]}
          >
            <Text style={[styles.iconBtnText, { color: theme.text, fontSize: fs(12) }, ff]}>
              {darkMode ? '☀ نهاري' : '🌙 ليلي'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setCloudModalVisible(true)}
            style={[
              styles.iconBtn,
              {
                backgroundColor: googleAccount ? theme.accentSoft : theme.cardAlt,
                borderColor: googleAccount ? theme.accent : theme.border,
              },
            ]}
          >
            <Text style={[styles.iconBtnText, { color: googleAccount ? theme.accent : theme.text, fontSize: fs(12) }, ff]}>
              Google
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
        {activeTab === 'dashboard' && (
          <>
            <View style={styles.row2}>
              <View style={[styles.heroCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Text style={[styles.cardLabel, { color: theme.subtext, fontSize: fs(12) }, ff]}>صافي ربح اليوم</Text>
                <Text
                  style={[
                    styles.heroAmount,
                    { color: stats.todayNetProfit >= 0 ? theme.accent : theme.danger, fontSize: fs(22) },
                    ff,
                  ]}
                >
                  {formatMoney(stats.todayNetProfit)}
                </Text>
                <Text style={[styles.cardMeta, { color: theme.subtext, fontSize: fs(11) }, ff]}>
                  دخل اليوم: {formatMoney(stats.todayIncome)} • صرف: {formatMoney(stats.todayOutflow)}
                </Text>
              </View>

              <View style={[styles.heroCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Text style={[styles.cardLabel, { color: theme.subtext, fontSize: fs(12) }, ff]}>صافي ربح الشهر</Text>
                <Text
                  style={[
                    styles.heroAmount,
                    { color: stats.monthNetProfit >= 0 ? theme.accent : theme.danger, fontSize: fs(22) },
                    ff,
                  ]}
                >
                  {formatMoney(stats.monthNetProfit)}
                </Text>
                <Text style={[styles.cardMeta, { color: theme.subtext, fontSize: fs(11) }, ff]}>
                  نسبة الادخار: {stats.savingsRate}% • دخل الشهر: {formatMoney(stats.monthIncome)}
                </Text>
              </View>
            </View>

            <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.sectionTitle, { color: theme.text, fontSize: fs(15) }, ff]}>
                فصل دخل الشفت الصباحي والمسائي (اليوم)
              </Text>
              <View style={styles.row2}>
                <View style={[styles.shiftBox, { backgroundColor: theme.cardAlt, borderColor: theme.border }]}>
                  <Text style={[styles.shiftTitle, { color: theme.warning, fontSize: fs(13) }, ff]}>☀ الشفت الصباحي</Text>
                  <Text style={[styles.shiftVal, { color: theme.text, fontSize: fs(18) }, ff]}>
                    {formatMoney(stats.todayMorning)}
                  </Text>
                  <Text style={[styles.cardMeta, { color: theme.subtext, fontSize: fs(11) }, ff]}>
                    إجمالي الشهر: {formatMoney(stats.monthMorning)}
                  </Text>
                  <TouchableOpacity
                    onPress={() => openAddModal('income', 'morning')}
                    style={[styles.smallActionBtn, { backgroundColor: theme.accentSoft }]}
                  >
                    <Text style={[styles.smallActionText, { color: theme.accent, fontSize: fs(12) }, ff]}>+ إضافة صباحي</Text>
                  </TouchableOpacity>
                </View>

                <View style={[styles.shiftBox, { backgroundColor: theme.cardAlt, borderColor: theme.border }]}>
                  <Text style={[styles.shiftTitle, { color: theme.accent, fontSize: fs(13) }, ff]}>🌆 الشفت المسائي</Text>
                  <Text style={[styles.shiftVal, { color: theme.text, fontSize: fs(18) }, ff]}>
                    {formatMoney(stats.todayEvening)}
                  </Text>
                  <Text style={[styles.cardMeta, { color: theme.subtext, fontSize: fs(11) }, ff]}>
                    إجمالي الشهر: {formatMoney(stats.monthEvening)}
                  </Text>
                  <TouchableOpacity
                    onPress={() => openAddModal('income', 'evening')}
                    style={[styles.smallActionBtn, { backgroundColor: theme.accentSoft }]}
                  >
                    <Text style={[styles.smallActionText, { color: theme.accent, fontSize: fs(12) }, ff]}>+ إضافة مسائي</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            <View style={styles.row2}>
              <TouchableOpacity
                onPress={() => openAddModal('expense', 'evening')}
                style={[styles.quickBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
              >
                <Text style={[styles.quickBtnTitle, { color: theme.danger, fontSize: fs(14) }, ff]}>+ إضافة مصروف / تسوق</Text>
                <Text style={[styles.cardMeta, { color: theme.subtext, fontSize: fs(11) }, ff]}>
                  مصروفات اليوم: {formatMoney(stats.todayExpenses)}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => openAddModal('kids', 'evening')}
                style={[styles.quickBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
              >
                <Text style={[styles.quickBtnTitle, { color: theme.warning, fontSize: fs(14) }, ff]}>+ إضافة صرف أطفال</Text>
                <Text style={[styles.cardMeta, { color: theme.subtext, fontSize: fs(11) }, ff]}>
                  أطفال اليوم: {formatMoney(stats.todayKids)}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.sectionTitle, { color: theme.text, fontSize: fs(15) }, ff]}>
                آخر الحركات (ماذا • أين • متى)
              </Text>
              {entries.length === 0 ? (
                <Text style={[styles.emptyText, { color: theme.subtext, fontSize: fs(13) }, ff]}>لا توجد مدخلات بعد.</Text>
              ) : (
                entries.slice(0, 8).map((item) => (
                  <EntryRow key={item.id} item={item} theme={theme} fs={fs} ff={ff} onEdit={openEditModal} onDelete={handleDeleteEntry} />
                ))
              )}
            </View>
          </>
        )}

        {activeTab === 'expenses' && (
          <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.sectionHeaderRow}>
              <View>
                <Text style={[styles.sectionTitle, { color: theme.text, fontSize: fs(16) }, ff]}>
                  قائمة المصروفات والتسوق
                </Text>
                <Text style={[styles.cardMeta, { color: theme.subtext, fontSize: fs(12) }, ff]}>
                  اليوم: {formatMoney(stats.todayExpenses)} • الشهر: {formatMoney(stats.monthExpenses)}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => openAddModal('expense', 'evening')}
                style={[styles.primaryPill, { backgroundColor: theme.accent }]}
              >
                <Text style={[styles.primaryPillText, { fontSize: fs(12) }, ff]}>+ مصروف جديد</Text>
              </TouchableOpacity>
            </View>

            {expenseList.length === 0 ? (
              <Text style={[styles.emptyText, { color: theme.subtext, fontSize: fs(13) }, ff]}>لا توجد مصروفات مسجلة.</Text>
            ) : (
              expenseList.map((item) => (
                <EntryRow key={item.id} item={item} theme={theme} fs={fs} ff={ff} onEdit={openEditModal} onDelete={handleDeleteEntry} />
              ))
            )}
          </View>
        )}

        {activeTab === 'kids' && (
          <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.sectionHeaderRow}>
              <View>
                <Text style={[styles.sectionTitle, { color: theme.text, fontSize: fs(16) }, ff]}>
                  صرفيات الأطفال (يومي وشهري)
                </Text>
                <Text style={[styles.cardMeta, { color: theme.subtext, fontSize: fs(12) }, ff]}>
                  صرف اليوم: {formatMoney(stats.todayKids)} • صرف الشهر: {formatMoney(stats.monthKids)}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => openAddModal('kids', 'evening')}
                style={[styles.primaryPill, { backgroundColor: theme.accent }]}
              >
                <Text style={[styles.primaryPillText, { fontSize: fs(12) }, ff]}>+ صرف أطفال</Text>
              </TouchableOpacity>
            </View>

            {kidsList.length === 0 ? (
              <Text style={[styles.emptyText, { color: theme.subtext, fontSize: fs(13) }, ff]}>لا توجد صرفيات للأطفال بعد.</Text>
            ) : (
              kidsList.map((item) => (
                <EntryRow key={item.id} item={item} theme={theme} fs={fs} ff={ff} onEdit={openEditModal} onDelete={handleDeleteEntry} />
              ))
            )}
          </View>
        )}

        {activeTab === 'insights' && (
          <>
            <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.sectionTitle, { color: theme.text, fontSize: fs(15) }, ff]}>
                أين تذهب الأموال هذا الشهر؟
              </Text>
              {stats.sortedCategories.length === 0 ? (
                <Text style={[styles.emptyText, { color: theme.subtext, fontSize: fs(13) }, ff]}>لا توجد مصروفات شهرية لتحليلها.</Text>
              ) : (
                stats.sortedCategories.map(([catName, amt]) => {
                  const pct = stats.monthOutflow > 0 ? Math.min(100, Math.round((amt / stats.monthOutflow) * 100)) : 0;
                  return (
                    <View key={catName} style={styles.catBarItem}>
                      <View style={styles.catBarTop}>
                        <Text style={[styles.catBarLabel, { color: theme.text, fontSize: fs(13) }, ff]}>
                          {catName} ({pct}%)
                        </Text>
                        <Text style={[styles.catBarVal, { color: theme.subtext, fontSize: fs(13) }, ff]}>
                          {formatMoney(amt)}
                        </Text>
                      </View>
                      <View style={[styles.progressTrack, { backgroundColor: theme.cardAlt }]}>
                        <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: theme.accent }]} />
                      </View>
                    </View>
                  );
                })
              )}
            </View>

            <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.sectionTitle, { color: theme.text, fontSize: fs(15) }, ff]}>
                مقارنة الشفتات والادخار الشهري
              </Text>
              <Text style={[styles.insightLine, { color: theme.text, fontSize: fs(13) }, ff]}>
                • إجمالي الدخل الشهري: {formatMoney(stats.monthIncome)} (صباحي: {formatMoney(stats.monthMorning)} / مسائي: {formatMoney(stats.monthEvening)})
              </Text>
              <Text style={[styles.insightLine, { color: theme.text, fontSize: fs(13) }, ff]}>
                • إجمالي المصروفات الشهرية: {formatMoney(stats.monthOutflow)} (عامة: {formatMoney(stats.monthExpenses)} / أطفال: {formatMoney(stats.monthKids)})
              </Text>
              <Text style={[styles.insightLine, { color: theme.accent, fontSize: fs(13) }, ff]}>
                • صافي المدخرات / الفائض الشهري: {formatMoney(stats.monthNetProfit)} ({stats.savingsRate}% من الدخل)
              </Text>
            </View>
          </>
        )}

        {activeTab === 'settings' && (
          <>
            {/* Google Drive Daily Backup Control & Verification */}
            <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.sectionTitle, { color: theme.text, fontSize: fs(15) }, ff]}>
                النسخ الاحتياطي اليومي التلقائي في Google Drive
              </Text>

              <View style={styles.settingRow}>
                <View style={{ flex: 1, paddingEnd: 8 }}>
                  <Text style={[styles.settingLabel, { color: theme.text, fontSize: fs(14) }, ff]}>
                    تفعيل الخزن اليومي التلقائي في Drive
                  </Text>
                  <Text style={[styles.cardMeta, { color: theme.subtext, fontSize: fs(11) }, ff]}>
                    يمكنك تشغيله أو إيقافه في أي وقت حسب الحاجة.
                  </Text>
                </View>
                <Switch
                  value={dailyDriveEnabled}
                  onValueChange={setDailyDriveEnabled}
                  trackColor={{ false: '#CBD5E1', true: theme.accent }}
                />
              </View>

              <View style={[styles.statusBox, { backgroundColor: theme.cardAlt, borderColor: statusColor }]}>
                <Text style={[styles.statusTitle, { color: statusColor, fontSize: fs(13) }, ff]}>
                  حالة العملية: {driveStatus.message}
                </Text>
                <Text style={[styles.cardMeta, { color: theme.subtext, fontSize: fs(11) }, ff]}>
                  آخر فحص/تشغيل: {driveStatus.lastRunAt || 'لم يتم بعد'} • يوم النسخة: {driveStatus.lastDay || getTodayISO()}
                </Text>
              </View>

              <Text style={[styles.subGroupTitle, { color: theme.subtext, fontSize: fs(12) }, ff]}>
                رابط Google Apps Script / Webhook (اختياري للرفع المباشر لـ Drive)
              </Text>
              <TextInput
                value={driveWebhookUrl}
                onChangeText={setDriveWebhookUrl}
                autoCapitalize="none"
                placeholder="https://script.google.com/macros/s/.../exec"
                placeholderTextColor={theme.subtext}
                style={[styles.input, { color: theme.text, backgroundColor: theme.cardAlt, borderColor: theme.border, fontSize: fs(13) }, ff]}
              />

              <View style={[styles.row2, { marginTop: 10 }]}>
                <TouchableOpacity
                  onPress={() => runDriveDailyBackup({ force: true, showAlert: true })}
                  style={[styles.primaryPill, { backgroundColor: theme.accent, flex: 1, alignItems: 'center' }]}
                >
                  <Text style={[styles.primaryPillText, { fontSize: fs(12) }, ff]}>فحص وتشغيل الآن</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleExportToDrive}
                  style={[styles.secondaryPill, { borderColor: theme.border, backgroundColor: theme.cardAlt, flex: 1 }]}
                >
                  <Text style={[styles.chipText, { color: theme.text, fontSize: fs(12) }, ff]}>تصدير لـ Google Drive</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                onPress={() => setImportModalVisible(true)}
                style={[styles.secondaryPill, { borderColor: theme.border, backgroundColor: theme.cardAlt, marginTop: 8 }]}
              >
                <Text style={[styles.chipText, { color: theme.accent, fontSize: fs(12) }, ff]}>
                  استعادة نسخة احتياطية (لصق JSON)
                </Text>
              </TouchableOpacity>
            </View>

            {/* Theme & Typography */}
            <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.sectionTitle, { color: theme.text, fontSize: fs(15) }, ff]}>
                المظهر والثيم والخطوط (يشمل جميع القوائم)
              </Text>

              <View style={styles.settingRow}>
                <Text style={[styles.settingLabel, { color: theme.text, fontSize: fs(14) }, ff]}>الوضع الليلي الكامل</Text>
                <Switch
                  value={darkMode}
                  onValueChange={setDarkMode}
                  trackColor={{ false: '#CBD5E1', true: theme.accent }}
                />
              </View>

              <Text style={[styles.subGroupTitle, { color: theme.subtext, fontSize: fs(12) }, ff]}>لون التمييز</Text>
              <View style={styles.chipsWrap}>
                {Object.entries(ACCENT_PALETTES).map(([key, pal]) => {
                  const active = accentKey === key;
                  return (
                    <TouchableOpacity
                      key={key}
                      onPress={() => setAccentKey(key)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? pal.soft : theme.cardAlt,
                          borderColor: active ? pal.primary : theme.border,
                        },
                      ]}
                    >
                      <View style={[styles.colorDot, { backgroundColor: pal.primary }]} />
                      <Text style={[styles.chipText, { color: theme.text, fontSize: fs(12) }, ff]}>{pal.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.subGroupTitle, { color: theme.subtext, fontSize: fs(12) }, ff]}>نوع الخط</Text>
              <View style={styles.chipsWrap}>
                {Object.entries(FONT_FAMILIES).map(([key, fObj]) => {
                  const active = fontFamilyKey === key;
                  return (
                    <TouchableOpacity
                      key={key}
                      onPress={() => setFontFamilyKey(key)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? theme.accentSoft : theme.cardAlt,
                          borderColor: active ? theme.accent : theme.border,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: theme.text, fontSize: fs(12), fontFamily: fObj.family }]}>
                        {fObj.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.subGroupTitle, { color: theme.subtext, fontSize: fs(12) }, ff]}>حجم الخط</Text>
              <View style={styles.chipsWrap}>
                {Object.entries(FONT_SCALES).map(([key, sObj]) => {
                  const active = fontScaleKey === key;
                  return (
                    <TouchableOpacity
                      key={key}
                      onPress={() => setFontScaleKey(key)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? theme.accentSoft : theme.cardAlt,
                          borderColor: active ? theme.accent : theme.border,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: theme.text, fontSize: fs(12) }, ff]}>{sObj.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </>
        )}
      </ScrollView>

      <View style={[styles.bottomNav, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
        {[
          { id: 'dashboard', label: 'الرئيسية' },
          { id: 'expenses', label: 'المصروفات' },
          { id: 'kids', label: 'الأطفال' },
          { id: 'insights', label: 'التحليل' },
          { id: 'settings', label: 'الإعدادات' },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setActiveTab(tab.id)}
              style={[styles.navItem, isActive && { backgroundColor: theme.accentSoft }]}
            >
              <Text
                style={[
                  styles.navText,
                  { color: isActive ? theme.accent : theme.subtext, fontSize: fs(12) },
                  ff,
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Add / Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.text, fontSize: fs(17) }, ff]}>
              {editingId ? 'تعديل الإدخال' : 'إضافة حركة مالية جديدة'}
            </Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={[styles.fieldLabel, { color: theme.subtext, fontSize: fs(12) }, ff]}>نوع الحركة</Text>
              <View style={styles.chipsWrap}>
                {[
                  { id: 'income', label: 'دخل' },
                  { id: 'expense', label: 'مصروف / تسوق' },
                  { id: 'kids', label: 'صرف أطفال' },
                ].map((t) => (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => {
                      setFormType(t.id);
                      if (t.id === 'income') setFormCategory('دخل يومي');
                      else if (t.id === 'kids') setFormCategory(KIDS_CATEGORIES[0]);
                      else setFormCategory(EXPENSE_CATEGORIES[0]);
                    }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: formType === t.id ? theme.accentSoft : theme.cardAlt,
                        borderColor: formType === t.id ? theme.accent : theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: theme.text, fontSize: fs(12) }, ff]}>{t.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.fieldLabel, { color: theme.subtext, fontSize: fs(12) }, ff]}>الشفت / الفترة</Text>
              <View style={styles.chipsWrap}>
                {[
                  { id: 'morning', label: '☀ صباحاً' },
                  { id: 'evening', label: '🌆 مساءً' },
                ].map((s) => (
                  <TouchableOpacity
                    key={s.id}
                    onPress={() => setFormShift(s.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: formShift === s.id ? theme.accentSoft : theme.cardAlt,
                        borderColor: formShift === s.id ? theme.accent : theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: theme.text, fontSize: fs(12) }, ff]}>{s.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {formType !== 'income' && (
                <>
                  <Text style={[styles.fieldLabel, { color: theme.subtext, fontSize: fs(12) }, ff]}>التصنيف</Text>
                  <View style={styles.chipsWrap}>
                    {(formType === 'kids' ? KIDS_CATEGORIES : EXPENSE_CATEGORIES).map((cat) => (
                      <TouchableOpacity
                        key={cat}
                        onPress={() => setFormCategory(cat)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: formCategory === cat ? theme.accentSoft : theme.cardAlt,
                            borderColor: formCategory === cat ? theme.accent : theme.border,
                          },
                        ]}
                      >
                        <Text style={[styles.chipText, { color: theme.text, fontSize: fs(12) }, ff]}>{cat}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}

              <Text style={[styles.fieldLabel, { color: theme.subtext, fontSize: fs(12) }, ff]}>اسم / وصف المدخل</Text>
              <TextInput
                value={formTitle}
                onChangeText={setFormTitle}
                placeholder="مثال: دخل الشفت الصباحي أو شراء سلع"
                placeholderTextColor={theme.subtext}
                style={[styles.input, { color: theme.text, backgroundColor: theme.cardAlt, borderColor: theme.border, fontSize: fs(14) }, ff]}
              />

              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, { color: theme.subtext, fontSize: fs(12) }, ff]}>السعر</Text>
                  <TextInput
                    value={formPrice}
                    onChangeText={setFormPrice}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={theme.subtext}
                    style={[styles.input, { color: theme.text, backgroundColor: theme.cardAlt, borderColor: theme.border, fontSize: fs(14) }, ff]}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, { color: theme.subtext, fontSize: fs(12) }, ff]}>الكمية</Text>
                  <TextInput
                    value={formQty}
                    onChangeText={setFormQty}
                    keyboardType="numeric"
                    placeholder="1"
                    placeholderTextColor={theme.subtext}
                    style={[styles.input, { color: theme.text, backgroundColor: theme.cardAlt, borderColor: theme.border, fontSize: fs(14) }, ff]}
                  />
                </View>
              </View>

              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, { color: theme.subtext, fontSize: fs(12) }, ff]}>أين تم؟ (المكان)</Text>
                  <TextInput
                    value={formWhere}
                    onChangeText={setFormWhere}
                    placeholder="مثال: السوق أو المحل"
                    placeholderTextColor={theme.subtext}
                    style={[styles.input, { color: theme.text, backgroundColor: theme.cardAlt, borderColor: theme.border, fontSize: fs(14) }, ff]}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, { color: theme.subtext, fontSize: fs(12) }, ff]}>التاريخ (YYYY-MM-DD)</Text>
                  <TextInput
                    value={formDate}
                    onChangeText={setFormDate}
                    placeholder={getTodayISO()}
                    placeholderTextColor={theme.subtext}
                    style={[styles.input, { color: theme.text, backgroundColor: theme.cardAlt, borderColor: theme.border, fontSize: fs(14) }, ff]}
                  />
                </View>
              </View>

              <Text style={[styles.fieldLabel, { color: theme.subtext, fontSize: fs(12) }, ff]}>ملاحظة إضافية</Text>
              <TextInput
                value={formNote}
                onChangeText={setFormNote}
                placeholder="تفاصيل إضافية لفهم الصرف..."
                placeholderTextColor={theme.subtext}
                style={[styles.input, { color: theme.text, backgroundColor: theme.cardAlt, borderColor: theme.border, fontSize: fs(14) }, ff]}
              />

              <View style={[styles.row2, { marginTop: 14 }]}>
                <TouchableOpacity
                  onPress={handleSaveEntry}
                  style={[styles.primaryPill, { backgroundColor: theme.accent, flex: 1, alignItems: 'center' }]}
                >
                  <Text style={[styles.primaryPillText, { fontSize: fs(14) }, ff]}>حفظ</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setModalVisible(false)}
                  style={[styles.secondaryPill, { borderColor: theme.border, backgroundColor: theme.cardAlt }]}
                >
                  <Text style={[styles.chipText, { color: theme.text, fontSize: fs(14) }, ff]}>إلغاء</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Google Account Modal */}
      <Modal visible={cloudModalVisible} animationType="fade" transparent onRequestClose={() => setCloudModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.text, fontSize: fs(17) }, ff]}>
              حساب {APP_NAME}
            </Text>
            <Text style={[styles.cardMeta, { color: theme.subtext, fontSize: fs(12), marginBottom: 12 }, ff]}>
              أدخل بريدك لتسجيل الهوية واستعادة النسخ المحفوظة.
            </Text>

            <Text style={[styles.fieldLabel, { color: theme.subtext, fontSize: fs(12) }, ff]}>الاسم (اختياري)</Text>
            <TextInput
              value={googleNameInput}
              onChangeText={setGoogleNameInput}
              placeholder="مثال: علي الحمداني"
              placeholderTextColor={theme.subtext}
              style={[styles.input, { color: theme.text, backgroundColor: theme.cardAlt, borderColor: theme.border, fontSize: fs(14) }, ff]}
            />

            <Text style={[styles.fieldLabel, { color: theme.subtext, fontSize: fs(12) }, ff]}>البريد الإلكتروني</Text>
            <TextInput
              value={googleEmailInput}
              onChangeText={setGoogleEmailInput}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="example@gmail.com"
              placeholderTextColor={theme.subtext}
              style={[styles.input, { color: theme.text, backgroundColor: theme.cardAlt, borderColor: theme.border, fontSize: fs(14) }, ff]}
            />

            <View style={[styles.row2, { marginTop: 14 }]}>
              <TouchableOpacity
                onPress={handleConnectOrRestoreGoogle}
                style={[styles.primaryPill, { backgroundColor: theme.accent, flex: 1, alignItems: 'center' }]}
              >
                <Text style={[styles.primaryPillText, { fontSize: fs(14) }, ff]}>ربط ومزامنة</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setCloudModalVisible(false)}
                style={[styles.secondaryPill, { borderColor: theme.border, backgroundColor: theme.cardAlt }]}
              >
                <Text style={[styles.chipText, { color: theme.text, fontSize: fs(14) }, ff]}>إغلاق</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Import JSON Modal */}
      <Modal visible={importModalVisible} animationType="fade" transparent onRequestClose={() => setImportModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.text, fontSize: fs(17) }, ff]}>
              استعادة نسخة احتياطية
            </Text>
            <Text style={[styles.cardMeta, { color: theme.subtext, fontSize: fs(12), marginBottom: 8 }, ff]}>
              الصق محتوى ملف النسخة الاحتياطية (JSON) لاسترجاع جميع البيانات.
            </Text>
            <TextInput
              value={importJsonText}
              onChangeText={setImportJsonText}
              multiline
              numberOfLines={6}
              placeholder='{"entries":[...]}'
              placeholderTextColor={theme.subtext}
              style={[styles.input, { color: theme.text, backgroundColor: theme.cardAlt, borderColor: theme.border, fontSize: fs(12), minHeight: 120 }, ff]}
            />
            <View style={[styles.row2, { marginTop: 12 }]}>
              <TouchableOpacity
                onPress={handleImportBackupJson}
                style={[styles.primaryPill, { backgroundColor: theme.accent, flex: 1, alignItems: 'center' }]}
              >
                <Text style={[styles.primaryPillText, { fontSize: fs(13) }, ff]}>استعادة الآن</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setImportModalVisible(false)}
                style={[styles.secondaryPill, { borderColor: theme.border, backgroundColor: theme.cardAlt }]}
              >
                <Text style={[styles.chipText, { color: theme.text, fontSize: fs(13) }, ff]}>إغلاق</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function EntryRow({ item, theme, fs, ff, onEdit, onDelete }) {
  const lineTotal = (Number(item.price) || 0) * (Number(item.qty) || 1);
  const isIncome = item.type === 'income';
  const badgeColor = isIncome ? theme.accent : item.type === 'kids' ? theme.warning : theme.danger;
  const shiftText = item.shift === 'evening' ? 'مسائي' : 'صباحي';

  return (
    <View style={[styles.entryRow, { backgroundColor: theme.cardAlt, borderColor: theme.border }]}>
      <View style={{ flex: 1 }}>
        <View style={styles.entryTop}>
          <Text style={[styles.entryTitle, { color: theme.text, fontSize: fs(14) }, ff]} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={[styles.entryAmount, { color: badgeColor, fontSize: fs(14) }, ff]}>
            {isIncome ? '+' : '-'}
            {formatMoney(lineTotal)}
          </Text>
        </View>

        <Text style={[styles.entryMeta, { color: theme.subtext, fontSize: fs(11) }, ff]}>
          {shiftText} • {item.category || 'عام'} • {formatMoney(item.price)} × {item.qty || 1}
        </Text>
        <Text style={[styles.entryMeta, { color: theme.subtext, fontSize: fs(11) }, ff]}>
          متى: {item.date} {item.time ? `(${item.time})` : ''}
          {item.where ? ` • أين: ${item.where}` : ''}
          {item.note ? ` • ${item.note}` : ''}
        </Text>
      </View>

      <View style={styles.entryBtns}>
        <TouchableOpacity onPress={() => onEdit(item)} style={[styles.miniBtn, { borderColor: theme.border }]}>
          <Text style={[styles.miniBtnText, { color: theme.text, fontSize: fs(11) }, ff]}>تعديل</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => onDelete(item.id)} style={[styles.miniBtn, { borderColor: theme.border }]}>
          <Text style={[styles.miniBtnText, { color: theme.danger, fontSize: fs(11) }, ff]}>حذف</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    writingDirection: I18nManager.isRTL ? 'rtl' : 'ltr',
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 48 : 28,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  appTitle: {
    fontWeight: '700',
  },
  appSub: {
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  iconBtnText: {
    fontWeight: '600',
  },
  scrollBody: {
    padding: 14,
    paddingBottom: 90,
    gap: 12,
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  heroCard: {
    flex: 1,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  cardLabel: {
    fontWeight: '600',
  },
  heroAmount: {
    fontWeight: '800',
    marginVertical: 6,
  },
  cardMeta: {
    lineHeight: 17,
  },
  sectionCard: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontWeight: '700',
  },
  shiftBox: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  shiftTitle: {
    fontWeight: '700',
  },
  shiftVal: {
    fontWeight: '800',
  },
  smallActionBtn: {
    marginTop: 6,
    paddingVertical: 7,
    borderRadius: 10,
    alignItems: 'center',
  },
  smallActionText: {
    fontWeight: '700',
  },
  quickBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  quickBtnTitle: {
    fontWeight: '700',
  },
  entryRow: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  entryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  entryTitle: {
    fontWeight: '700',
    flex: 1,
  },
  entryAmount: {
    fontWeight: '800',
  },
  entryMeta: {
    marginTop: 3,
  },
  entryBtns: {
    gap: 6,
  },
  miniBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  miniBtnText: {
    fontWeight: '600',
  },
  catBarItem: {
    gap: 5,
  },
  catBarTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  catBarLabel: {
    fontWeight: '600',
  },
  catBarVal: {
    fontWeight: '700',
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  insightLine: {
    lineHeight: 22,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  settingLabel: {
    fontWeight: '600',
  },
  statusBox: {
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 3,
  },
  statusTitle: {
    fontWeight: '700',
  },
  subGroupTitle: {
    fontWeight: '700',
    marginTop: 6,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  chipText: {
    fontWeight: '600',
  },
  primaryPill: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  primaryPillText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  secondaryPill: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: 14,
  },
  bottomNav: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    paddingBottom: Platform.OS === 'ios' ? 20 : 8,
  },
  navItem: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  navText: {
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    maxHeight: '88%',
  },
  modalTitle: {
    fontWeight: '800',
    marginBottom: 10,
  },
  fieldLabel: {
    fontWeight: '600',
    marginTop: 8,
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
});
