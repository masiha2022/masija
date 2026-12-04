import React, { useState } from 'react';
import { CheckCircle2, Download, Smartphone, WifiOff } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWA';
import { BottomSheet } from './BottomSheet';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, offlineReady, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) setGuideOpen(true);
    } else {
      setGuideOpen(true);
    }
  };

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 flex items-center gap-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>نسخه آفلاین مسیجا روی دستگاه شما نصب است و بدون اینترنت کار می‌کند.</span>
        </div>
      );
    }
    return null;
  }

  return (
    <>
      {variant === 'card' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[48px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
        >
          <Download className="w-4 h-4" />
          <span>نصب مسیجا برای استفاده آفلاین</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          aria-label="نصب نسخه آفلاین مسیجا"
          title="نصب مسیجا روی گوشی برای استفاده آفلاین"
          className="min-h-[38px] px-2.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-xs font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>نصب</span>
        </button>
      )}

      <BottomSheet
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="نصب مسیجا برای استفاده آفلاین"
        footer={
          <button
            type="button"
            onClick={() => setGuideOpen(false)}
            className="w-full min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold"
          >
            متوجه شدم
          </button>
        }
      >
        <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-center gap-2.5 text-xs">
            <WifiOff className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              {offlineReady
                ? 'حافظه آفلاین برنامه آماده است؛ پس از نصب بدون اینترنت اجرا می‌شود.'
                : 'تمام مخاطبان، لیست‌ها و قالب‌ها روی حافظه گوشی ذخیره می‌شوند و آفلاین کار می‌کنند.'}
            </span>
          </div>

          {isInstallable && (
            <button
              type="button"
              onClick={async () => {
                const ok = await install();
                if (ok) setGuideOpen(false);
              }}
              className="w-full min-h-[46px] rounded-xl bg-blue-600 text-white text-sm font-bold flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>نصب مستقیم روی صفحه اصلی</span>
            </button>
          )}

          {isIOS ? (
            <div className="space-y-2">
              <p className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-blue-600" />
                راهنمای نصب در آیفون (Safari)
              </p>
              <ol className="space-y-1.5 text-xs sm:text-sm pr-1">
                <li>۱. در نوار پایین مرورگر سافاری روی آیکون <strong>Share</strong> (مربع و فلش رو به بالا) بزنید.</li>
                <li>۲. صفحه را به پایین بکشید و گزینه <strong>Add to Home Screen</strong> را انتخاب کنید.</li>
                <li>۳. در بالا روی <strong>Add</strong> بزنید تا آیکون «مسیجا» اضافه شود.</li>
              </ol>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-blue-600" />
                راهنمای نصب در اندروید ۸ و بالاتر
              </p>
              <ol className="space-y-1.5 text-xs sm:text-sm pr-1">
                <li>۱. برنامه را در مرورگر <strong>Chrome</strong> یا <strong>Samsung Internet</strong> باز کنید.</li>
                <li>۲. منوی سه‌نقطه (⋮) گوشه بالا را بزنید.</li>
                <li>۳. گزینه <strong>نصب برنامه (Install app)</strong> یا <strong>افزودن به صفحه اصلی (Add to Home screen)</strong> را انتخاب کنید.</li>
                <li>۴. بعد از نصب، آیکون «مسیجا» مثل یک اپلیکیشن مستقل روی گوشی ظاهر می‌شود و بدون اینترنت باز خواهد شد.</li>
              </ol>
            </div>
          )}
        </div>
      </BottomSheet>
    </>
  );
};
