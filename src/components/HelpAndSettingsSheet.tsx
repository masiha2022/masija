import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Info,
  Layers,
  MessageSquare,
  Minus,
  Moon,
  Phone,
  Plus,
  RotateCcw,
  Settings,
  Smartphone,
  Sun,
  Type,
  WifiOff,
} from 'lucide-react';
import { AndroidSmsSeparator } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { copyTextSafe } from '../utils/sms';
import { clampBatchSize, clampUiScale } from '../utils/storage';
import { BottomSheet } from './BottomSheet';
import { PWAInstallButton } from './PWAInstallButton';

interface HelpAndSettingsSheetProps {
  open: boolean;
  initialTab?: 'help' | 'settings';
  onClose: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  uiScale: number;
  onChangeUiScale: (scale: number) => void;
  batchSize: number;
  onChangeBatchSize: (size: number) => void;
  androidSeparator: AndroidSmsSeparator;
  onChangeAndroidSeparator: (sep: AndroidSmsSeparator) => void;
  onOpenBackup: () => void;
  onOpenGatewaySettings: () => void;
}

interface HelpTopic {
  id: string;
  title: string;
  items: string[];
}

const HELP_TOPICS: HelpTopic[] = [
  {
    id: 'install',
    title: '۱. نصب آفلاین و مستقل (بدون نیاز به سرور یا Billing)',
    items: [
      'این برنامه به‌صورت ۱۰۰٪ مستقل و محلی روی حافظه گوشی شما کار می‌کند و نیازی به اتصال دیتابیس ابری، کلید گوگل یا حساب پرداخت ندارد.',
      'با لمس دکمه «نصب» در نوار بالای صفحه یا بخش تنظیمات، آیکون «مسیجا» به صفحه اصلی گوشی اضافه می‌شود و پس از آن بدون اینترنت هم اجرا می‌گردد.',
      'در اندروید ۸ و بالاتر با مرورگر Chrome، از منوی سه‌نقطه گزینه «افزودن به صفحه اصلی (Add to Home screen)» و در آیفون از دکمه Share > Add to Home Screen استفاده کنید.',
      'برای انتقال اطلاعات بین گوشی‌ها از دکمه «پشتیبان آفلاین» (فایل JSON یا کپی متن پشتیبان) استفاده کنید.',
    ],
  },
  {
    id: 'contacts',
    title: '۲. روش‌های افزودن شماره و مدیریت لیست‌ها',
    items: [
      'افزودن تکی: ثبت شماره به همراه نام، کد اختصاصی ({کد}) و یادداشت؛ با تبدیل خودکار اعداد فارسی و تشخیص اپراتور.',
      'چسباندن متن (Bulk): هر متن یا پیامی (یا متن کپی‌شده از عکس توسط گالری گوشی) که حاوی شماره باشد را بچسبانید تا شماره‌ها خودکار استخراج و شماره‌های تکراری حذف شوند.',
      'فایل و دفترچه تلفن: فایل‌های VCF (خروجی مخاطبان گوشی)، CSV (اکسل) یا TXT را وارد کنید یا مستقیم از دفترچه تلفن گوشی انتخاب کنید.',
      'ساخت رنج شماره: تولید خودکار شماره‌های متوالی بر اساس پیش‌شماره و عدد شروع.',
      'مدیریت سریع: در صفحه مخاطبان، کشیدن هر ردیف به چپ گزینه‌های «مسدود (لیست سیاه)» و «حذف» را نمایش می‌دهد. از منوی ابزارها می‌توانید خروجی CSV / TXT / VCF یا فایل پشتیبان JSON بگیرید.',
    ],
  },
  {
    id: 'compose',
    title: '۳. ارسال گروهی، صف ارسال و شخصی‌سازی پیام',
    items: [
      'شخصی‌سازی خودکار: با زدن دکمه‌های {نام}، {نام_کوچک} و {کد}، متن هر پیامک به صورت اختصاصی برای هر مخاطب تغییر می‌کند.',
      'متن متغیر (Spintax): با نوشتن عباراتی مثل {سلام|درود|وقت بخیر}، به صورت چرخشی از سلام‌های متفاوت استفاده می‌شود.',
      'صف ارسال موبایل: بهترین روش برای ارسال اختصاصی به تک‌تک افراد؛ با یک لمس، برنامه پیامک گوشی با شماره و متن همان شخص باز می‌شود و وضعیت ارسال ثبت می‌گردد.',
      'ارسال یکجای گروهی: مخاطبان در بسته‌های ۲۰تایی آماده می‌شوند تا در برنامه پیامک گوشی به صورت گروهی ارسال شوند.',
      'لیست سیاه خودکار: شماره‌های مسدودشده هنگام ارسال به صورت خودکار از لیست گیرندگان کنار گذاشته می‌شوند.',
    ],
  },
  {
    id: 'android8',
    title: '۴. محدودیت ارسال گوشی‌ها، اندروید ۸ و درگاه پیامکی',
    items: [
      'بسیاری از گوشی‌ها و نسخه‌های اندروید اجازه ارسال همزمان تعداد زیادی پیامک (مثلاً بیش از ۱۰ یا ۲۰ نفر) را در یک مرحله نمی‌دهند. با تنظیم «تعداد در هر دسته» روی ۵ یا ۱۰ شماره، لیست مخاطبان به دسته‌های کوچک‌تر و سازگار تقسیم می‌شود.',
      'در دسته‌های ارسال، تایمر مکث اختیاری بین دسته‌ها قرار دارد و در صورت مسدود شدن ارسال گروهی توسط برخی رام‌های گوشی، دکمه کپی شماره‌های همان دسته در دسترس است.',
      'در برخی گوشی‌های اندروید ۸ (مانند بعضی مدل‌های سامسونگ، هواوی یا شیائومی)، اپلیکیشن پیام‌رسان گوشی به جای کاما (,) از سمی‌کالن (;) پشتیبانی می‌کند که از بخش تنظیمات قابل تغییر است.',
      'در پیامک فارسی، صفحه اول حداکثر ۷۰ کاراکتر و صفحات بعدی ۶۷ کاراکتر است و پنل‌های پیامکی وب‌هوک نیز از تب تاریخچه قابل تنظیم هستند.',
    ],
  },
];

export const HelpAndSettingsSheet: React.FC<HelpAndSettingsSheetProps> = ({
  open,
  initialTab = 'help',
  onClose,
  theme,
  onToggleTheme,
  uiScale,
  onChangeUiScale,
  batchSize,
  onChangeBatchSize,
  androidSeparator,
  onChangeAndroidSeparator,
  onOpenBackup,
  onOpenGatewaySettings,
}) => {
  const [tab, setTab] = useState<'help' | 'settings'>(initialTab);
  const [expandedId, setExpandedId] = useState<string>('install');
  const [copiedPhone, setCopiedPhone] = useState(false);

  React.useEffect(() => {
    if (open) {
      setTab(initialTab);
      setCopiedPhone(false);
    }
  }, [open, initialTab]);

  const handleCopyDevPhone = async () => {
    const ok = await copyTextSafe('09128357950');
    if (ok) {
      triggerHaptic(10);
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 2000);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="مسیجا · راهنما و تنظیمات"
      subtitle="سازگار با موبایل و اندروید ۸ · قابل استفاده آفلاین"
      maxWidthClass="sm:max-w-xl"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-sm font-semibold"
        >
          بستن
        </button>
      }
    >
      <div className="space-y-4">
        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/90">
          <button
            type="button"
            onClick={() => setTab('help')}
            className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'help'
                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>راهنمای استفاده</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'settings'
                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>تنظیمات و درباره</span>
          </button>
        </div>

        {tab === 'help' ? (
          <div className="space-y-2.5">
            {HELP_TOPICS.map((topic) => {
              const isOpen = expandedId === topic.id;
              return (
                <div
                  key={topic.id}
                  className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-slate-50/50 dark:bg-slate-950/40"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? '' : topic.id)}
                    className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-2 text-right"
                  >
                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                      {topic.title}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <ul className="px-4 pb-3.5 pt-1 space-y-2 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {topic.items.map((line, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}

            {/* Compact Creator Footer in Help */}
            <div className="p-3.5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/60 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                سازنده برنامه مسیجا: کریمی
              </span>
              <a
                href="tel:09128357950"
                dir="ltr"
                className="font-mono-num font-bold text-blue-700 dark:text-blue-300"
              >
                09128357950
              </a>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Font & UI Scale Settings */}
            <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <Type className="w-4 h-4 text-blue-600" />
                  <span>اندازه فونت و مقیاس برنامه</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                    {uiScale}٪
                  </span>
                  {uiScale !== 100 && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(8);
                        onChangeUiScale(100);
                      }}
                      aria-label="بازنشانی اندازه فونت"
                      title="بازنشانی به حالت استاندارد"
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={uiScale <= 85}
                  onClick={() => {
                    triggerHaptic(8);
                    onChangeUiScale(clampUiScale(uiScale - 5));
                  }}
                  aria-label="کاهش اندازه فونت"
                  className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 flex items-center justify-center bg-white dark:bg-slate-950"
                >
                  <Minus className="w-4 h-4" />
                </button>

                <input
                  type="range"
                  min={85}
                  max={135}
                  step={5}
                  value={uiScale}
                  onChange={(e) => onChangeUiScale(clampUiScale(Number(e.target.value)))}
                  aria-label="تنظیم اندازه فونت و عناصر"
                  className="flex-1 accent-blue-600 cursor-pointer h-2"
                />

                <button
                  type="button"
                  disabled={uiScale >= 135}
                  onClick={() => {
                    triggerHaptic(8);
                    onChangeUiScale(clampUiScale(uiScale + 5));
                  }}
                  aria-label="افزایش اندازه فونت"
                  className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 flex items-center justify-center bg-white dark:bg-slate-950"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { label: 'کوچک', value: 90 },
                  { label: 'استاندارد', value: 100 },
                  { label: 'بزرگ', value: 115 },
                  { label: 'خیلی بزرگ', value: 130 },
                ].map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      onChangeUiScale(preset.value);
                    }}
                    className={`min-h-[38px] px-1 rounded-xl border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      uiScale === preset.value
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
                <span>نمونه خوانایی متن و دکمه‌ها</span>
                <span dir="ltr" className="font-mono-num text-slate-500">09123456789</span>
              </div>
            </div>

            {/* Offline Install Card */}
            <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                <WifiOff className="w-4 h-4 text-blue-600" />
                <span>نصب برنامه و استفاده آفلاین</span>
              </div>
              <PWAInstallButton variant="card" />
            </div>

            {/* Batch Size Compatibility Setting */}
            <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <Layers className="w-4 h-4 text-blue-600" />
                  <span>تعداد شماره در هر دسته ارسال</span>
                </div>
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                  {batchSize} شماره
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                برای عبور از محدودیت ارسال گوشی‌ها، تعداد کم (۵ یا ۱۰) بیشترین سازگاری را دارد.
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {[3, 5, 10, 15, 20].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      onChangeBatchSize(val);
                    }}
                    className={`min-h-[38px] rounded-xl border text-xs font-semibold tabular-nums transition-colors ${
                      batchSize === val
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">مقدار دلخواه (۱ تا ۵۰):</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  dir="ltr"
                  value={batchSize}
                  onChange={(e) => {
                    const num = parseInt(e.target.value, 10);
                    if (!isNaN(num)) onChangeBatchSize(clampBatchSize(num));
                  }}
                  className="w-20 min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num text-center"
                />
              </div>
            </div>

            {/* Android 8 SMS Compatibility Setting */}
            <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                <Smartphone className="w-4 h-4 text-blue-600" />
                <span>جداکننده شماره در ارسال یکجای اندروید</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                در برخی گوشی‌های اندروید ۸، اگر ارسال یکجای گروهی شماره‌ها را جدا نکرد، گزینه «;» را انتخاب کنید.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    onChangeAndroidSeparator(',');
                  }}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold ${
                    androidSeparator === ','
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  کاما (,) · پیش‌فرض
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    onChangeAndroidSeparator(';');
                  }}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold ${
                    androidSeparator === ';'
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  سمی‌کالن (;) · اندروید ۸
                </button>
              </div>
            </div>

            {/* Quick Preferences */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onToggleTheme}
                className="min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-2"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-slate-600" />}
                <span>{theme === 'dark' ? 'حالت روشن' : 'حالت تیره'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenBackup();
                }}
                className="min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4 text-blue-600" />
                <span>پشتیبان‌گیری آفلاین</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenGatewaySettings();
              }}
              className="w-full min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <Settings className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              <span>تنظیمات درگاه وب‌هوک پنل پیامکی</span>
            </button>

            {/* About & Creator Section */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-blue-600 shrink-0" />
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                  درباره برنامه مسیجا
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                اپلیکیشن مستقل ارسال پیامک گروهی موبایل با قابلیت ذخیره و مدیریت لیست مخاطبان، ارسال دسته‌ای قابل تنظیم، شخصی‌سازی پیام، کارکرد ۱۰۰٪ آفلاین روی حافظه دستگاه (بدون نیاز به سرور ابری یا Billing) و سازگار با اندروید ۸ و بالاتر.
              </p>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">سازنده:</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">کریمی</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">شماره تماس و پشتیبانی:</span>
                  <span dir="ltr" className="font-mono-num font-bold text-slate-900 dark:text-slate-100">
                    09128357950
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <a
                    href="tel:09128357950"
                    className="min-h-[40px] rounded-xl bg-blue-600 text-white text-xs font-semibold flex items-center justify-center gap-1"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>تماس</span>
                  </a>
                  <a
                    href="sms:09128357950"
                    className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center justify-center gap-1"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                    <span>پیامک</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyDevPhone}
                    className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center justify-center gap-1"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedPhone ? 'کپی شد' : 'کپی'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
