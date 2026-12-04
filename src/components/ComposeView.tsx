import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  FileText,
  Globe,
  Layers,
  ListChecks,
  MessageSquarePlus,
  Plus,
  Send,
  Share2,
  UserPlus,
} from 'lucide-react';
import {
  AndroidSmsSeparator,
  BlacklistEntry,
  CampaignRecord,
  Contact,
  ContactList,
  DevicePlatform,
  GatewayConfig,
  SmsTemplate,
} from '../types';
import { triggerHaptic } from '../utils/haptics';
import { normalizePhoneNumber, parseBulkText } from '../utils/phone';
import {
  analyzeSmsText,
  buildNativeSmsUri,
  copyTextSafe,
  hasPersonalizationTokens,
  renderPersonalizedMessage,
} from '../utils/sms';
import { createId, clampBatchSize } from '../utils/storage';
import { BottomSheet } from './BottomSheet';

interface ComposeViewProps {
  contacts: Contact[];
  lists: ContactList[];
  blacklist: BlacklistEntry[];
  templates: SmsTemplate[];
  gatewayConfig: GatewayConfig;
  platform: DevicePlatform;
  onPlatformChange: (p: DevicePlatform) => void;
  androidSeparator: AndroidSmsSeparator;
  batchSize: number;
  onBatchSizeChange: (size: number) => void;
  selectedListIds: string[];
  onSelectedListIdsChange: (ids: string[]) => void;
  selectedContactIds: string[];
  onSelectedContactIdsChange: (ids: string[]) => void;
  messageText: string;
  onMessageTextChange: (val: string) => void;
  onOpenAddContacts: () => void;
  onSaveTemplate: (title: string, category: string, body: string) => void;
  onStartQueueCampaign: (campaign: CampaignRecord) => void;
  onRecordCampaign: (campaign: CampaignRecord) => void;
  onSaveAdHocToContacts: (rawText: string, listId: string) => number;
}

export const ComposeView: React.FC<ComposeViewProps> = ({
  contacts,
  lists,
  blacklist,
  templates,
  gatewayConfig,
  platform,
  onPlatformChange,
  androidSeparator,
  batchSize,
  onBatchSizeChange,
  selectedListIds,
  onSelectedListIdsChange,
  selectedContactIds,
  onSelectedContactIdsChange,
  messageText,
  onMessageTextChange,
  onOpenAddContacts,
  onSaveTemplate,
  onStartQueueCampaign,
  onRecordCampaign,
  onSaveAdHocToContacts,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [adHocText, setAdHocText] = useState('');
  const [campaignTitle, setCampaignTitle] = useState('');
  const [previewIdx, setPreviewIdx] = useState(0);
  const [templateSheetOpen, setTemplateSheetOpen] = useState(false);
  const [saveTplSheetOpen, setSaveTplSheetOpen] = useState(false);
  const [newTplTitle, setNewTplTitle] = useState('');
  const [newTplCategory, setNewTplCategory] = useState('عمومی');
  const [batchSheetOpen, setBatchSheetOpen] = useState(false);
  const [sentBatchIndices, setSentBatchIndices] = useState<number[]>([]);
  const [copiedBatchIdx, setCopiedBatchIdx] = useState<number | null>(null);
  const [batchCooldownSec, setBatchCooldownSec] = useState<number>(10);
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);
  const [batchRecorded, setBatchRecorded] = useState(false);
  const [actionFeedback, setActionFeedback] = useState('');
  const [gatewaySending, setGatewaySending] = useState(false);

  const blacklistSet = useMemo(
    () => new Set(blacklist.map((b) => normalizePhoneNumber(b.phone) || b.phone)),
    [blacklist]
  );

  const { recipients, duplicatesRemoved, blacklistedSkipped } = useMemo(() => {
    const map = new Map<string, Pick<Contact, 'id' | 'name' | 'phone' | 'customField'>>();
    let duplicates = 0;
    let blocked = 0;

    const addCandidate = (c: Pick<Contact, 'id' | 'name' | 'phone' | 'customField'>, key: string) => {
      if (blacklistSet.has(key)) {
        blocked++;
        return;
      }
      if (map.has(key)) {
        duplicates++;
      } else {
        map.set(key, c);
      }
    };

    for (const contact of contacts) {
      if (!contact.isValid) continue;
      const inSelectedList = contact.listIds.some((lid) => selectedListIds.includes(lid));
      const inSelectedIds = selectedContactIds.includes(contact.id);
      if (inSelectedList || inSelectedIds) {
        addCandidate(contact, contact.normalizedPhone || contact.phone);
      }
    }

    if (adHocText.trim()) {
      const parsed = parseBulkText(adHocText);
      duplicates += parsed.duplicateInInput;
      for (const p of parsed.candidates) {
        if (!p.isValid) continue;
        addCandidate(
          {
            id: `adhoc-${p.normalizedPhone}`,
            name: p.name,
            phone: p.normalizedPhone,
            customField: p.customField,
          },
          p.normalizedPhone
        );
      }
    }

    return {
      recipients: Array.from(map.values()),
      duplicatesRemoved: duplicates,
      blacklistedSkipped: blocked,
    };
  }, [contacts, selectedListIds, selectedContactIds, adHocText, blacklistSet]);

  const smsStats = useMemo(() => analyzeSmsText(messageText), [messageText]);
  const totalSmsSegments = smsStats.segments * recipients.length;
  const usesDynamic = useMemo(() => hasPersonalizationTokens(messageText), [messageText]);

  const listContactCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const l of lists) counts[l.id] = 0;
    for (const c of contacts) {
      if (!c.isValid) continue;
      for (const lid of c.listIds) {
        if (counts[lid] !== undefined) counts[lid]++;
      }
    }
    return counts;
  }, [contacts, lists]);

  const safePreviewIdx = recipients.length > 0 ? Math.min(previewIdx, recipients.length - 1) : 0;
  const previewRecipient = recipients[safePreviewIdx] || {
    id: 'sample',
    name: 'سارا محمدی',
    phone: '09123456789',
    customField: 'OFF20',
  };
  const previewRendered = useMemo(
    () =>
      messageText
        ? renderPersonalizedMessage(messageText, previewRecipient, safePreviewIdx)
        : 'پیش‌نمایش پیامک',
    [messageText, previewRecipient, safePreviewIdx]
  );

  const toggleListSelection = (listId: string) => {
    triggerHaptic(8);
    onSelectedListIdsChange(
      selectedListIds.includes(listId)
        ? selectedListIds.filter((id) => id !== listId)
        : [...selectedListIds, listId]
    );
  };

  const insertToken = (token: string) => {
    triggerHaptic(8);
    const el = textareaRef.current;
    if (!el) {
      onMessageTextChange(messageText + token);
      return;
    }
    const start = el.selectionStart ?? messageText.length;
    const end = el.selectionEnd ?? messageText.length;
    const next = messageText.slice(0, start) + token + messageText.slice(end);
    onMessageTextChange(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    }, 0);
  };

  const buildCampaignObject = (mode: CampaignRecord['mode']): CampaignRecord => {
    const selectedNames = lists.filter((l) => selectedListIds.includes(l.id)).map((l) => l.name);
    if (adHocText.trim()) selectedNames.push('دستی');
    return {
      id: createId('cmp'),
      title: campaignTitle.trim() || selectedNames.join('، ') || 'ارسال گروهی',
      messageTemplate: messageText,
      listNames: selectedNames,
      mode,
      createdAt: Date.now(),
      items: recipients.map((r, idx) => ({
        id: createId('item'),
        contactId: r.id.startsWith('adhoc-') ? undefined : r.id,
        name: r.name,
        phone: r.phone,
        customField: r.customField,
        renderedBody: renderPersonalizedMessage(messageText, r, idx),
        status: mode === 'native-batch' ? 'sent' : 'pending',
        updatedAt: Date.now(),
      })),
    };
  };

  const handleLaunchQueue = () => {
    if (recipients.length === 0 || !messageText.trim()) return;
    triggerHaptic(15);
    onStartQueueCampaign(buildCampaignObject('native-queue'));
  };

  const safeBatchSize = clampBatchSize(batchSize);

  const batchChunks = useMemo(() => {
    const chunks: Array<typeof recipients> = [];
    for (let i = 0; i < recipients.length; i += safeBatchSize) {
      chunks.push(recipients.slice(i, i + safeBatchSize));
    }
    return chunks;
  }, [recipients, safeBatchSize]);

  useEffect(() => {
    setSentBatchIndices([]);
    setBatchRecorded(false);
    setCooldownRemaining(0);
  }, [safeBatchSize, recipients.length]);

  useEffect(() => {
    if (cooldownRemaining <= 0) return;
    const timer = setTimeout(() => setCooldownRemaining((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldownRemaining]);

  const handleBatchSend = () => {
    if (recipients.length === 0 || !messageText.trim()) return;
    triggerHaptic(15);
    if (batchChunks.length === 1 && !usesDynamic) {
      const uri = buildNativeSmsUri(
        recipients.map((r) => r.phone),
        renderPersonalizedMessage(messageText, recipients[0], 0),
        platform,
        androidSeparator
      );
      onRecordCampaign(buildCampaignObject('native-batch'));
      window.location.href = uri;
    } else {
      setBatchSheetOpen(true);
    }
  };

  const handleCopyNumbers = async () => {
    if (recipients.length === 0) return;
    const ok = await copyTextSafe(recipients.map((r) => r.phone).join('\n'));
    if (ok) {
      triggerHaptic(10);
      setActionFeedback(`${recipients.length} شماره کپی شد.`);
      setTimeout(() => setActionFeedback(''), 2000);
    }
  };

  const handleWebShare = async () => {
    if (!messageText.trim()) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: campaignTitle || 'پیامک', text: previewRendered });
        if (recipients.length > 0) onRecordCampaign(buildCampaignObject('share'));
      } catch {
        // cancelled
      }
    } else {
      const ok = await copyTextSafe(previewRendered);
      if (ok) {
        setActionFeedback('متن کپی شد.');
        setTimeout(() => setActionFeedback(''), 2000);
      }
    }
  };

  const handleGatewayDispatch = async () => {
    if (!gatewayConfig.enabled || !gatewayConfig.endpointUrl || recipients.length === 0 || !messageText.trim()) {
      return;
    }
    setGatewaySending(true);
    setActionFeedback('');
    const campaign = buildCampaignObject('gateway');
    let sentCount = 0;
    let failCount = 0;

    let extraPayload: Record<string, unknown> = {};
    try {
      extraPayload = gatewayConfig.extraJson.trim() ? JSON.parse(gatewayConfig.extraJson) : {};
    } catch {
      extraPayload = {};
    }

    const updatedItems = [...campaign.items];
    for (let i = 0; i < updatedItems.length; i++) {
      const item = updatedItems[i];
      try {
        const res = await fetch('/api/gateway/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            endpointUrl: gatewayConfig.endpointUrl,
            method: gatewayConfig.method,
            authHeaderName: gatewayConfig.authHeaderName,
            authHeaderValue: gatewayConfig.authHeaderValue,
            payload: {
              ...extraPayload,
              [gatewayConfig.phoneField || 'receptor']: item.phone,
              [gatewayConfig.messageField || 'message']: item.renderedBody,
            },
          }),
        });
        if (res.ok) {
          updatedItems[i] = { ...item, status: 'sent', updatedAt: Date.now() };
          sentCount++;
        } else {
          updatedItems[i] = { ...item, status: 'failed', updatedAt: Date.now() };
          failCount++;
        }
      } catch {
        updatedItems[i] = { ...item, status: 'failed', updatedAt: Date.now() };
        failCount++;
      }
    }

    onRecordCampaign({ ...campaign, items: updatedItems });
    setGatewaySending(false);
    triggerHaptic(18);
    setActionFeedback(`${sentCount} موفق · ${failCount} ناموفق`);
  };

  const segmentFillPercent = Math.min(
    100,
    smsStats.length === 0
      ? 0
      : Math.round(
          ((smsStats.limitPerSegment - smsStats.remainingInSegment) / smsStats.limitPerSegment) *
            100
        )
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Main Composer */}
      <div className="lg:col-span-7 space-y-4">
        {/* Recipients */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">گیرندگان</h2>
              <span aria-hidden="true">·</span>
              <span>{recipients.length} نفر</span>
              {duplicatesRemoved > 0 && <span>· {duplicatesRemoved} تکراری</span>}
              {blacklistedSkipped > 0 && <span>· {blacklistedSkipped} لیست سیاه</span>}
            </div>
            <button
              type="button"
              onClick={onOpenAddContacts}
              className="min-h-[38px] px-3 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>افزودن</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {lists.map((list) => {
              const active = selectedListIds.includes(list.id);
              const count = listContactCounts[list.id] || 0;
              return (
                <button
                  key={list.id}
                  type="button"
                  onClick={() => toggleListSelection(list.id)}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span>{list.name}</span>
                  <span className={`tabular-nums ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedContactIds.length > 0 && (
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-xs">
              <span className="font-semibold text-blue-800 dark:text-blue-200 tabular-nums">
                {selectedContactIds.length} مخاطب منتخب
              </span>
              <button
                type="button"
                onClick={() => onSelectedContactIdsChange([])}
                className="text-blue-700 dark:text-blue-300 font-semibold"
              >
                حذف
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            <textarea
              rows={2}
              value={adHocText}
              onChange={(e) => setAdHocText(e.target.value)}
              placeholder="شماره‌های دستی (مثلاً 09123456789)..."
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {adHocText.trim() && lists[0] && (
              <button
                type="button"
                onClick={() => {
                  const n = onSaveAdHocToContacts(adHocText, selectedListIds[0] || lists[0].id);
                  setActionFeedback(`${n} شماره ذخیره شد.`);
                  setTimeout(() => setActionFeedback(''), 2000);
                }}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>ذخیره در لیست</span>
              </button>
            )}
          </div>
        </section>

        {/* Message Box */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold">متن پیامک</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTemplateSheetOpen(true)}
                className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"
              >
                <FileText className="w-3.5 h-3.5 text-blue-600" />
                <span>قالب</span>
              </button>
              <button
                type="button"
                disabled={!messageText.trim()}
                onClick={() => setSaveTplSheetOpen(true)}
                className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-xs font-semibold flex items-center gap-1"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>ذخیره</span>
              </button>
            </div>
          </div>

          <input
            type="text"
            value={campaignTitle}
            onChange={(e) => setCampaignTitle(e.target.value)}
            placeholder="عنوان ارسال (اختیاری)"
            className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm"
          />

          <div className="flex flex-wrap gap-1.5">
            {[
              { token: '{نام}', label: 'نام' },
              { token: '{نام_کوچک}', label: 'نام کوچک' },
              { token: '{کد}', label: 'کد' },
              { token: '{سلام|درود}', label: 'متن متغیر' },
            ].map((item) => (
              <button
                key={item.token}
                type="button"
                onClick={() => insertToken(item.token)}
                className="min-h-[34px] px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-xs font-medium whitespace-nowrap"
              >
                + {item.label}
              </button>
            ))}
          </div>

          <textarea
            ref={textareaRef}
            rows={5}
            dir="auto"
            value={messageText}
            onChange={(e) => onMessageTextChange(e.target.value)}
            placeholder="متن پیامک..."
            className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm sm:text-base leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600"
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>
                {smsStats.length} کاراکتر · {smsStats.segments} صفحه ({smsStats.encoding})
              </span>
              <span>مجموع: {totalSmsSegments} پیامک</span>
            </div>
            <div className="h-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-200"
                style={{ width: `${segmentFillPercent}%` }}
              />
            </div>
          </div>
        </section>
      </div>

      {/* Preview & Send */}
      <div className="lg:col-span-5 space-y-4">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">پیش‌نمایش</h2>
            {recipients.length > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewIdx((i) => (i - 1 + recipients.length) % recipients.length)}
                  aria-label="قبلی"
                  className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <span className="text-xs text-slate-500 tabular-nums px-1">
                  {safePreviewIdx + 1}/{recipients.length}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewIdx((i) => (i + 1) % recipients.length)}
                  aria-label="بعدی"
                  className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-950 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {previewRecipient.name || 'بدون نام'}
              </span>
              <span dir="ltr" className="font-mono-num">
                {previewRecipient.phone}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 text-sm leading-relaxed whitespace-pre-wrap">
              {previewRendered}
            </div>
          </div>
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">ارسال</h2>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => onPlatformChange('android')}
                className={`min-h-[32px] px-2.5 rounded-md text-xs font-semibold ${
                  platform === 'android'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                اندروید
              </button>
              <button
                type="button"
                onClick={() => onPlatformChange('ios')}
                className={`min-h-[32px] px-2.5 rounded-md text-xs font-semibold ${
                  platform === 'ios'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                iOS
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled={recipients.length === 0 || !messageText.trim()}
              onClick={handleLaunchQueue}
              className="w-full min-h-[50px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <ListChecks className="w-5 h-5" />
              <span>صف ارسال موبایل ({recipients.length})</span>
            </button>

            <div className="space-y-1.5">
              <button
                type="button"
                disabled={recipients.length === 0 || !messageText.trim()}
                onClick={handleBatchSend}
                className="w-full min-h-[46px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4 text-blue-600" />
                <span>
                  {recipients.length > safeBatchSize
                    ? `ارسال در دسته‌های ${safeBatchSize} تایی (${batchChunks.length} دسته)`
                    : `ارسال یکجای گروهی (حداکثر ${safeBatchSize} تایی)`}
                </span>
              </button>

              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">اندازه هر دسته:</span>
                <div className="flex items-center gap-1">
                  {[5, 10, 15, 20].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        triggerHaptic(6);
                        onBatchSizeChange(preset);
                      }}
                      className={`min-w-[32px] min-h-[28px] px-2 rounded-lg text-[11px] font-semibold tabular-nums transition-colors ${
                        safeBatchSize === preset
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                  {recipients.length > 1 && (
                    <button
                      type="button"
                      disabled={!messageText.trim()}
                      onClick={() => setBatchSheetOpen(true)}
                      className="min-h-[28px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-[11px] font-semibold text-blue-600 dark:text-blue-400"
                    >
                      دسته‌ها
                    </button>
                  )}
                </div>
              </div>
            </div>

            {gatewayConfig.enabled && gatewayConfig.endpointUrl && (
              <button
                type="button"
                disabled={gatewaySending || recipients.length === 0 || !messageText.trim()}
                onClick={handleGatewayDispatch}
                className="w-full min-h-[46px] px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 disabled:opacity-40 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2"
              >
                <Globe className="w-4 h-4" />
                <span>{gatewaySending ? 'در حال ارسال...' : 'ارسال از درگاه وب‌هوک'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              disabled={recipients.length === 0}
              onClick={handleCopyNumbers}
              className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 disabled:opacity-40 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>کپی شماره‌ها</span>
            </button>
            <button
              type="button"
              disabled={!messageText.trim()}
              onClick={handleWebShare}
              className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 disabled:opacity-40 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>اشتراک‌گذاری</span>
            </button>
          </div>

          {actionFeedback && (
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">{actionFeedback}</p>
          )}
        </section>
      </div>

      {/* Template Picker */}
      <BottomSheet
        open={templateSheetOpen}
        onClose={() => setTemplateSheetOpen(false)}
        title="قالب‌های پیامک"
      >
        <div className="space-y-2">
          {templates.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                onMessageTextChange(tpl.body);
                setTemplateSheetOpen(false);
              }}
              className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-right space-y-1"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 dark:text-slate-100">{tpl.title}</span>
                <span className="text-slate-400">{tpl.category}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{tpl.body}</p>
            </button>
          ))}
        </div>
      </BottomSheet>

      {/* Save Template */}
      <BottomSheet
        open={saveTplSheetOpen}
        onClose={() => setSaveTplSheetOpen(false)}
        title="ذخیره قالب"
        footer={
          <button
            type="button"
            disabled={!newTplTitle.trim()}
            onClick={() => {
              onSaveTemplate(newTplTitle.trim(), newTplCategory.trim() || 'عمومی', messageText);
              setNewTplTitle('');
              setSaveTplSheetOpen(false);
            }}
            className="w-full min-h-[44px] rounded-xl bg-blue-600 disabled:opacity-40 text-white text-sm font-semibold"
          >
            ذخیره
          </button>
        }
      >
        <div className="space-y-3">
          <input
            type="text"
            autoFocus
            value={newTplTitle}
            onChange={(e) => setNewTplTitle(e.target.value)}
            placeholder="عنوان قالب"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <input
            type="text"
            value={newTplCategory}
            onChange={(e) => setNewTplCategory(e.target.value)}
            placeholder="دسته‌بندی"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
        </div>
      </BottomSheet>

      {/* Batch Chunks with Limit Control & Tracking */}
      <BottomSheet
        open={batchSheetOpen}
        onClose={() => setBatchSheetOpen(false)}
        title="ارسال در دسته‌های کوچک"
        subtitle={`${sentBatchIndices.length} از ${batchChunks.length} دسته ارسال شد · کل ${recipients.length} نفر`}
      >
        <div className="space-y-3.5">
          {/* Batch Size Adjuster */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200">تعداد در هر دسته:</span>
              <div className="flex items-center gap-1">
                {[3, 5, 10, 15, 20].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      onBatchSizeChange(val);
                    }}
                    className={`min-w-[32px] min-h-[30px] px-1.5 rounded-lg text-xs font-semibold tabular-nums ${
                      safeBatchSize === val
                        ? 'bg-blue-600 text-white'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {val}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={50}
                  dir="ltr"
                  value={safeBatchSize}
                  onChange={(e) => {
                    const num = parseInt(e.target.value, 10);
                    if (!isNaN(num)) onBatchSizeChange(clampBatchSize(num));
                  }}
                  aria-label="تعداد دلخواه در هر دسته"
                  className="w-12 min-h-[30px] px-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono-num text-center"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                فاصله مکث بین دسته‌ها:
              </span>
              <div className="flex items-center gap-1">
                {[0, 10, 20, 30].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setBatchCooldownSec(sec)}
                    className={`min-h-[28px] px-2 rounded-lg text-[11px] font-semibold tabular-nums ${
                      batchCooldownSec === sec
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {sec === 0 ? 'بدون مکث' : `${sec}ث`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {usesDynamic && (
            <p className="text-[11px] px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200">
              متن دارای متغیر است؛ برای درج نام اختصاصی هر شخص، از «صف ارسال موبایل» استفاده کنید.
            </p>
          )}

          {cooldownRemaining > 0 && (
            <div className="px-3.5 py-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 flex items-center justify-between text-xs">
              <span className="font-semibold text-blue-800 dark:text-blue-200 tabular-nums">
                مکث پیشنهادی تا دسته بعدی: {cooldownRemaining} ثانیه
              </span>
              <button
                type="button"
                onClick={() => setCooldownRemaining(0)}
                className="text-blue-700 dark:text-blue-300 font-bold"
              >
                بستن
              </button>
            </div>
          )}

          <div className="space-y-2">
            {batchChunks.map((chunk, idx) => {
              const startOrder = idx * safeBatchSize + 1;
              const endOrder = startOrder + chunk.length - 1;
              const isSent = sentBatchIndices.includes(idx);
              const uri = buildNativeSmsUri(
                chunk.map((r) => r.phone),
                renderPersonalizedMessage(messageText, chunk[0], idx),
                platform,
                androidSeparator
              );

              return (
                <div
                  key={`${safeBatchSize}-${idx}`}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                    isSent
                      ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold">
                      <Layers className={`w-4 h-4 shrink-0 ${isSent ? 'text-emerald-600' : 'text-blue-600'}`} />
                      <span className="tabular-nums">
                        دسته {idx + 1} ({startOrder} تا {endOrder} · {chunk.length} نفر)
                      </span>
                    </div>
                    <p dir="ltr" className="text-[11px] font-mono-num text-slate-400 truncate text-right mt-0.5">
                      {chunk[0]?.phone}
                      {chunk.length > 1 ? ` … ${chunk[chunk.length - 1]?.phone}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyTextSafe(chunk.map((r) => r.phone).join('\n'));
                        if (ok) {
                          triggerHaptic(8);
                          setCopiedBatchIdx(idx);
                          setTimeout(() => setCopiedBatchIdx(null), 1500);
                        }
                      }}
                      title="کپی شماره‌های این دسته"
                      aria-label="کپی شماره‌های دسته"
                      className="min-w-[38px] min-h-[38px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1 text-slate-600 dark:text-slate-300"
                    >
                      {copiedBatchIdx === idx ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <a
                      href={uri}
                      onClick={() => {
                        triggerHaptic(12);
                        setSentBatchIndices((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
                        if (batchCooldownSec > 0 && idx < batchChunks.length - 1) {
                          setCooldownRemaining(batchCooldownSec);
                        }
                        if (!batchRecorded) {
                          onRecordCampaign(buildCampaignObject('native-batch'));
                          setBatchRecorded(true);
                        }
                      }}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1 whitespace-nowrap ${
                        isSent
                          ? 'bg-emerald-600 text-white'
                          : 'bg-blue-600 hover:bg-blue-700 text-white'
                      }`}
                    >
                      {isSent ? <Check className="w-3.5 h-3.5" /> : <MessageSquarePlus className="w-3.5 h-3.5" />}
                      <span>{isSent ? 'ارسال شد' : 'ارسال'}</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </BottomSheet>
    </div>
  );
};
