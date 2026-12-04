import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  MessageSquare,
  SkipForward,
  Smartphone,
} from 'lucide-react';
import { AndroidSmsSeparator, CampaignRecipientStatus, CampaignRecord, DevicePlatform } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { buildNativeSmsUri, copyTextSafe, exportCampaignCsv } from '../utils/sms';
import { BottomSheet } from './BottomSheet';

interface SendingQueueSheetProps {
  campaign: CampaignRecord | null;
  platform: DevicePlatform;
  onPlatformChange: (p: DevicePlatform) => void;
  androidSeparator: AndroidSmsSeparator;
  batchSize: number;
  onClose: () => void;
  onUpdateItemStatus: (
    campaignId: string,
    itemId: string,
    status: CampaignRecipientStatus
  ) => void;
}

export const SendingQueueSheet: React.FC<SendingQueueSheetProps> = ({
  campaign,
  platform,
  onPlatformChange,
  androidSeparator,
  batchSize,
  onClose,
  onUpdateItemStatus,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sessionSentCount, setSessionSentCount] = useState(0);

  React.useEffect(() => {
    if (!campaign) return;
    setSessionSentCount(0);
    const firstPending = campaign.items.findIndex((i) => i.status === 'pending');
    setCurrentIndex(firstPending >= 0 ? firstPending : 0);
  }, [campaign?.id]);

  const stats = useMemo(() => {
    if (!campaign) return { total: 0, sent: 0, pending: 0, skipped: 0, progress: 0 };
    let sent = 0;
    let pending = 0;
    let skipped = 0;
    for (const item of campaign.items) {
      if (item.status === 'sent') sent++;
      else if (item.status === 'skipped') skipped++;
      else pending++;
    }
    const total = campaign.items.length;
    const progress = total > 0 ? Math.round(((total - pending) / total) * 100) : 0;
    return { total, sent, pending, skipped, progress };
  }, [campaign]);

  if (!campaign) return null;

  const currentItem = campaign.items[currentIndex] || campaign.items[0];
  const isFinished = stats.pending === 0 && stats.total > 0;

  const moveNextPending = (fromIndex: number) => {
    const nextAfter = campaign.items.findIndex((item, idx) => idx > fromIndex && item.status === 'pending');
    if (nextAfter >= 0) {
      setCurrentIndex(nextAfter);
      return;
    }
    const firstPending = campaign.items.findIndex((item, idx) => idx !== fromIndex && item.status === 'pending');
    if (firstPending >= 0) setCurrentIndex(firstPending);
    else if (fromIndex + 1 < campaign.items.length) setCurrentIndex(fromIndex + 1);
  };

  const handleOpenSms = () => {
    if (!currentItem) return;
    triggerHaptic(16);
    window.location.href = buildNativeSmsUri(
      [currentItem.phone],
      currentItem.renderedBody,
      platform,
      androidSeparator
    );
    if (autoAdvance) {
      setSessionSentCount((c) => c + 1);
      onUpdateItemStatus(campaign.id, currentItem.id, 'sent');
      setTimeout(() => moveNextPending(currentIndex), 250);
    }
  };

  const handleMarkAndNext = (status: CampaignRecipientStatus) => {
    if (!currentItem) return;
    triggerHaptic(12);
    if (status === 'sent') setSessionSentCount((c) => c + 1);
    onUpdateItemStatus(campaign.id, currentItem.id, status);
    moveNextPending(currentIndex);
  };

  const handleCopyText = async () => {
    if (!currentItem) return;
    const ok = await copyTextSafe(currentItem.renderedBody);
    if (ok) {
      triggerHaptic(8);
      setCopiedId(currentItem.id);
      setTimeout(() => setCopiedId(null), 1500);
    }
  };

  return (
    <BottomSheet
      open={!!campaign}
      onClose={onClose}
      title="صف ارسال"
      subtitle={`${stats.sent} از ${stats.total}`}
      maxWidthClass="sm:max-w-xl"
      footer={
        currentItem && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleOpenSms}
              className="w-full min-h-[50px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center justify-center gap-2"
            >
              <MessageSquare className="w-5 h-5" />
              <span>باز کردن پیامک ({currentItem.name || currentItem.phone})</span>
            </button>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-xs font-semibold flex items-center justify-center gap-1"
              >
                <ChevronRight className="w-4 h-4" />
                <span>قبلی</span>
              </button>
              <button
                type="button"
                onClick={() => handleMarkAndNext('skipped')}
                className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1"
              >
                <SkipForward className="w-4 h-4" />
                <span>رد کردن</span>
              </button>
              <button
                type="button"
                onClick={() => handleMarkAndNext('sent')}
                className="min-h-[44px] rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-1"
              >
                <Check className="w-4 h-4" />
                <span>ثبت</span>
              </button>
            </div>
          </div>
        )
      }
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="text-slate-500">
              {stats.sent} ارسال · {stats.pending} باقی‌مانده · {stats.skipped} ردشده
            </span>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => onPlatformChange('android')}
                className={`min-h-[28px] px-2 rounded-md text-xs font-semibold ${
                  platform === 'android' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                اندروید
              </button>
              <button
                type="button"
                onClick={() => onPlatformChange('ios')}
                className={`min-h-[28px] px-2 rounded-md text-xs font-semibold ${
                  platform === 'ios' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                iOS
              </button>
            </div>
          </div>
          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-blue-600 transition-all duration-300" style={{ width: `${stats.progress}%` }} />
          </div>
        </div>

        {sessionSentCount > 0 && sessionSentCount % batchSize === 0 && stats.pending > 0 && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200">
            {sessionSentCount} پیام در این نوبت ارسال شد؛ در صورت محدودیت گوشی کمی مکث کنید یا ادامه دهید.
          </div>
        )}

        {isFinished && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-800 dark:text-emerald-200">صف تکمیل شد</span>
            <button
              type="button"
              onClick={() => exportCampaignCsv(campaign)}
              className="min-h-[36px] px-3 rounded-lg bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>
        )}

        {currentItem && (
          <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-blue-600/10 text-blue-600 flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-bold">{currentItem.name || 'بدون نام'}</p>
                  <p dir="ltr" className="text-xs font-mono-num text-slate-500 text-right">
                    {currentItem.phone}
                  </p>
                </div>
              </div>
              <span className="text-xs text-slate-400 tabular-nums">
                {currentIndex + 1}/{stats.total}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm leading-relaxed whitespace-pre-wrap">
              {currentItem.renderedBody}
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-slate-500 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAdvance}
                  onChange={(e) => setAutoAdvance(e.target.checked)}
                  className="w-4 h-4 accent-blue-600 rounded"
                />
                <span>ثبت خودکار</span>
              </label>
              <button
                type="button"
                onClick={handleCopyText}
                className="min-h-[34px] px-2.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 font-semibold flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedId === currentItem.id ? 'کپی شد' : 'کپی'}</span>
              </button>
            </div>
          </div>
        )}

        <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-44 overflow-y-auto">
          {campaign.items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              className={`w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                idx === currentIndex ? 'bg-blue-50/70 dark:bg-blue-950/40' : ''
              }`}
            >
              <span className="font-semibold truncate">
                {idx + 1}. {item.name || item.phone}
              </span>
              <span
                className={`font-semibold shrink-0 ${
                  item.status === 'sent'
                    ? 'text-emerald-600'
                    : item.status === 'skipped'
                    ? 'text-slate-400'
                    : 'text-amber-600'
                }`}
              >
                {item.status === 'sent' ? 'ارسال شد' : item.status === 'skipped' ? 'رد شد' : 'در انتظار'}
              </span>
            </button>
          ))}
        </div>
      </div>
    </BottomSheet>
  );
};
