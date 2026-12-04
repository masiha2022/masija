در ادامه، فایل کامل `src/components/AddContactsSheet.tsx` با یکپارچه‌سازی `@capacitor/core` و `@capacitor-community/contacts` برای خواندن مخاطبین در اندروید ۸ و حفظ سایر قابلیت‌های موجود قرار داده شده است:

```tsx
import React, { useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Contacts } from '@capacitor-community/contacts';
import {
  ClipboardPaste,
  FileSpreadsheet,
  FolderPlus,
  Hash,
  Smartphone,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { ContactList, ParsedContactCandidate } from '../types';
import { triggerHaptic } from '../utils/haptics';
import {
  buildCandidate,
  generatePhoneRange,
  parseBulkText,
  parseCsvOrTxtContent,
  parseVcfContent,
} from '../utils/phone';
import { readFileAsText } from '../utils/sms';
import { BottomSheet } from './BottomSheet';

type ImportMode = 'single' | 'bulk' | 'file' | 'range';

interface AddContactsSheetProps {
  open: boolean;
  onClose: () => void;
  lists: ContactList[];
  defaultListId: string;
  initialBulkText?: string;
  existingPhones: Set<string>;
  onCreateList: (name: string) => ContactList;
  onImportCandidates: (
    candidates: ParsedContactCandidate[],
    targetListIds: string[],
    options: { skipInvalid: boolean; skipDuplicates: boolean }
  ) => { added: number; updated: number; skipped: number };
}

interface NavigatorWithContacts extends Navigator {
  contacts?: {
    select: (
      properties: string[],
      options?: { multiple?: boolean }
    ) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
  };
}

export const AddContactsSheet: React.FC<AddContactsSheetProps> = ({
  open,
  onClose,
  lists,
  defaultListId,
  initialBulkText = '',
  existingPhones,
  onCreateList,
  onImportCandidates,
}) => {
  const [mode, setMode] = useState<ImportMode>('single');
  const [selectedListIds, setSelectedListIds] = useState<string[]>(() =>
    defaultListId && defaultListId !== 'all' ? [defaultListId] : lists[0] ? [lists[0].id] : []
  );

  const [creatingList, setCreatingList] = useState(false);
  const [newListName, setNewListName] = useState('');

  // Single
  const [singleName, setSingleName] = useState('');
  const [singlePhone, setSinglePhone] = useState('');
  const [singleCustom, setSingleCustom] = useState('');
  const [singleNote, setSingleNote] = useState('');

  // Bulk
  const [bulkText, setBulkText] = useState(initialBulkText);
  const [skipInvalid, setSkipInvalid] = useState(true);
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  // File / Picker
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileCandidates, setFileCandidates] = useState<ParsedContactCandidate[]>([]);
  const [pickerFeedback, setPickerFeedback] = useState('');

  // Range
  const [rangePrefix, setRangePrefix] = useState('0912');
  const [rangeStart, setRangeStart] = useState('1000000');
  const [rangeCount, setRangeCount] = useState('25');

  const [feedback, setFeedback] = useState('');

  React.useEffect(() => {
    if (open) {
      setFeedback('');
      setPickerFeedback('');
      if (initialBulkText) {
        setBulkText(initialBulkText);
        setMode('bulk');
      }
      if (defaultListId && defaultListId !== 'all') {
        setSelectedListIds([defaultListId]);
      } else if (selectedListIds.length === 0 && lists[0]) {
        setSelectedListIds([lists[0].id]);
      }
    }
  }, [open, defaultListId, lists, initialBulkText]);

  const singleCandidate = useMemo(
    () => (singlePhone.trim() ? buildCandidate(singlePhone, singleName, singleCustom, singleNote) : null),
    [singlePhone, singleName, singleCustom, singleNote]
  );

  const bulkParsed = useMemo(() => {
    if (!bulkText.trim()) return { candidates: [], duplicateInInput: 0 };
    return parseBulkText(bulkText);
  }, [bulkText]);

  const rangeCandidates = useMemo(() => {
    const startNum = parseInt(rangeStart.replace(/\D/g, ''), 10);
    const cnt = parseInt(rangeCount.replace(/\D/g, ''), 10);
    if (isNaN(startNum) || isNaN(cnt) || cnt <= 0 || !rangePrefix.trim()) return [];
    return generatePhoneRange(rangePrefix, startNum, cnt);
  }, [rangePrefix, rangeStart, rangeCount]);

  const activeCandidates: ParsedContactCandidate[] = useMemo(() => {
    if (mode === 'single') return singleCandidate ? [singleCandidate] : [];
    if (mode === 'bulk') return bulkParsed.candidates;
    if (mode === 'file') return fileCandidates;
    return rangeCandidates;
  }, [mode, singleCandidate, bulkParsed.candidates, fileCandidates, rangeCandidates]);

  const summary = useMemo(() => {
    let valid = 0;
    let invalid = 0;
    let existing = 0;
    for (const c of activeCandidates) {
      if (c.isValid) valid++;
      else invalid++;
      if (c.normalizedPhone && existingPhones.has(c.normalizedPhone)) existing++;
    }
    return { total: activeCandidates.length, valid, invalid, existing };
  }, [activeCandidates, existingPhones]);

  const toggleListId = (id: string) => {
    setSelectedListIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleQuickCreateList = () => {
    const trimmed = newListName.trim();
    if (!trimmed) return;
    const created = onCreateList(trimmed);
    setSelectedListIds((prev) => [...prev, created.id]);
    setNewListName('');
    setCreatingList(false);
  };

  const handleClipboardPaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        triggerHaptic(10);
        setBulkText((prev) => (prev ? `${prev}\n${text}` : text));
      } else {
        setFeedback('حافظه موقت خالی است.');
      }
    } catch {
      setFeedback('متن را مستقیماً Paste کنید.');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPickerFeedback('');
    try {
      const text = await readFileAsText(file);
      const parsed = file.name.toLowerCase().endsWith('.vcf')
        ? parseVcfContent(text)
        : parseCsvOrTxtContent(text).candidates;
      setFileCandidates(parsed);
      if (parsed.length === 0) setPickerFeedback('شماره‌ای یافت نشد.');
    } catch {
      setPickerFeedback('خطا در خواندن فایل.');
    }
    e.target.value = '';
  };

  const handleNativeContactPicker = async () => {
    setPickerFeedback('');
    const candidates: ParsedContactCandidate[] = [];
    const seen = new Set<string>();

    const addNumber = (rawPhone: string | undefined, name: string) => {
      if (!rawPhone) return;
      const c = buildCandidate(rawPhone, name);
      if (c.normalizedPhone && !seen.has(c.normalizedPhone)) {
        seen.add(c.normalizedPhone);
        candidates.push(c);
      }
    };

    if (Capacitor.isNativePlatform()) {
      try {
        let perm = await Contacts.checkPermissions();
        if (perm.contacts !== 'granted') {
          perm = await Contacts.requestPermissions();
        }
        if (perm.contacts !== 'granted') {
          setPickerFeedback('دسترسی داده نشد.');
          return;
        }

        const res = await Contacts.getContacts({
          projection: {
            name: true,
            phones: true,
          },
        });

        for (const person of res.contacts || []) {
          const personName = person.name?.display || '';
          for (const phoneObj of person.phones || []) {
            addNumber(phoneObj.number, personName);
          }
        }

        setFileCandidates(candidates);
        if (candidates.length === 0) {
          setPickerFeedback('شماره‌ای در دفترچه تلفن یافت نشد.');
        }
        return;
      } catch {
        setPickerFeedback('خطا در خواندن دفترچه تلفن گوشی.');
        return;
      }
    }

    const nav = navigator as NavigatorWithContacts;
    if (!nav.contacts?.select) {
      setPickerFeedback('در این مرورگر فعال نیست؛ فایل VCF را بارگذاری کنید.');
      return;
    }
    try {
      const picked = await nav.contacts.select(['name', 'tel'], { multiple: true });
      for (const person of picked) {
        const personName = person.name?.[0] || '';
        for (const tel of person.tel || []) {
          addNumber(tel, personName);
        }
      }
      setFileCandidates(candidates);
    } catch {
      setPickerFeedback('دسترسی داده نشد.');
    }
  };

  const handleSubmit = () => {
    if (activeCandidates.length === 0) return;
    const result = onImportCandidates(activeCandidates, selectedListIds, {
      skipInvalid: mode === 'single' ? false : skipInvalid,
      skipDuplicates,
    });
    if (result.added === 0 && result.updated === 0) {
      setFeedback('شماره جدیدی ثبت نشد.');
      return;
    }
    triggerHaptic(15);
    setSingleName('');
    setSinglePhone('');
    setSingleCustom('');
    setSingleNote('');
    setBulkText('');
    setFileCandidates([]);
    onClose();
  };

  const modes: Array<{ id: ImportMode; label: string; icon: React.ReactNode }> = [
    { id: 'single', label: 'تکی', icon: <UserPlus className="w-4 h-4" /> },
    { id: 'bulk', label: 'متن', icon: <Users className="w-4 h-4" /> },
    { id: 'file', label: 'فایل', icon: <FileSpreadsheet className="w-4 h-4" /> },
    { id: 'range', label: 'رنج', icon: <Hash className="w-4 h-4" /> },
  ];

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="افزودن شماره"
      maxWidthClass="sm:max-w-xl"
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500 tabular-nums truncate">
            {summary.total > 0 ? `${summary.valid} معتبر` : '۰ شماره'}
            {summary.invalid > 0 && ` · ${summary.invalid} نامعتبر`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              بستن
            </button>
            <button
              type="button"
              disabled={activeCandidates.length === 0}
              onClick={handleSubmit}
              className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs sm:text-sm font-semibold whitespace-nowrap"
            >
              ذخیره ({activeCandidates.length})
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* 4 Offline Mode Tabs */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/90">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                setFeedback('');
              }}
              className={`min-h-[44px] px-1 rounded-xl flex flex-col sm:flex-row items-center justify-center gap-1 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === m.id
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {m.icon}
              <span>{m.label}</span>
            </button>
          ))}
        </div>

        {/* Target Saved Lists */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">لیست مقصد</span>
            <button
              type="button"
              onClick={() => setCreatingList((v) => !v)}
              className="min-h-[36px] px-2 rounded-lg text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>لیست جدید</span>
            </button>
          </div>

          {creatingList && (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleQuickCreateList()}
                placeholder="نام لیست..."
                className="flex-1 min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <button
                type="button"
                onClick={handleQuickCreateList}
                className="min-h-[42px] px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
              >
                ثبت
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {lists.map((list) => {
              const checked = selectedListIds.includes(list.id);
              return (
                <button
                  key={list.id}
                  type="button"
                  onClick={() => toggleListId(list.id)}
                  className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                    checked
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {checked ? '✓ ' : ''}
                  {list.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Single */}
        {mode === 'single' && (
          <div className="space-y-3">
            <div>
              <input
                type="tel"
                inputMode="tel"
                dir="ltr"
                value={singlePhone}
                onChange={(e) => setSinglePhone(e.target.value)}
                placeholder="09123456789"
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-base font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {singleCandidate && (
                <p className="mt-1 text-xs text-slate-500">
                  <span dir="ltr" className="font-mono-num">{singleCandidate.normalizedPhone || 'نامعتبر'}</span> · {singleCandidate.operator}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={singleName}
                onChange={(e) => setSingleName(e.target.value)}
                placeholder="نام (اختیاری)"
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <input
                type="text"
                value={singleCustom}
                onChange={(e) => setSingleCustom(e.target.value)}
                placeholder="کد / مقدار {کد}"
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <input
              type="text"
              value={singleNote}
              onChange={(e) => setSingleNote(e.target.value)}
              placeholder="یادداشت (اختیاری)"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
        )}

        {/* Bulk */}
        {mode === 'bulk' && (
          <div className="space-y-3">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleClipboardPaste}
                className="min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold flex items-center gap-1.5"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>چسباندن از کلیپ‌بورد</span>
              </button>
            </div>
            <textarea
              rows={5}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder="شماره‌ها یا نام و شماره را وارد کنید..."
              className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <div className="flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-400">
              <label className="flex items-center gap-2 min-h-[36px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipInvalid}
                  onChange={(e) => setSkipInvalid(e.target.checked)}
                  className="w-4 h-4 accent-blue-600 rounded"
                />
                <span>حذف نامعتبرها</span>
              </label>
              <label className="flex items-center gap-2 min-h-[36px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="w-4 h-4 accent-blue-600 rounded"
                />
                <span>حذف تکراری‌ها</span>
              </label>
            </div>
          </div>
        )}

        {/* File & Phone Picker */}
        {mode === 'file' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[84px] p-3 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center gap-1.5 text-xs font-semibold"
              >
                <Upload className="w-5 h-5 text-blue-600" />
                <span>فایل VCF / CSV / TXT</span>
              </button>
              <button
                type="button"
                onClick={handleNativeContactPicker}
                className="min-h-[84px] p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 flex flex-col items-center justify-center gap-1.5 text-xs font-semibold"
              >
                <Smartphone className="w-5 h-5 text-blue-600" />
                <span>دفترچه تلفن گوشی</span>
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".vcf,.csv,.txt,text/vcard,text/csv,text/plain"
              onChange={handleFileUpload}
              className="hidden"
            />
            {pickerFeedback && <p className="text-xs text-amber-600 dark:text-amber-400">{pickerFeedback}</p>}
          </div>
        )}

        {/* Range */}
        {mode === 'range' && (
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              dir="ltr"
              value={rangePrefix}
              onChange={(e) => setRangePrefix(e.target.value)}
              placeholder="پیش‌شماره"
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-left"
            />
            <input
              type="text"
              dir="ltr"
              inputMode="numeric"
              value={rangeStart}
              onChange={(e) => setRangeStart(e.target.value)}
              placeholder="شروع"
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-left"
            />
            <input
              type="number"
              min={1}
              max={500}
              dir="ltr"
              value={rangeCount}
              onChange={(e) => setRangeCount(e.target.value)}
              placeholder="تعداد"
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-left"
            />
          </div>
        )}

        {/* Preview Extracted List for Bulk / File */}
        {(mode === 'bulk' || mode === 'file') && activeCandidates.length > 0 && (
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-40 overflow-y-auto">
            {activeCandidates.slice(0, 30).map((c, idx) => (
              <div key={`${c.phone}-${idx}`} className="flex items-center justify-between px-3 py-2 text-xs">
                <span className="font-medium truncate">{c.name || 'بدون نام'}</span>
                <span dir="ltr" className="font-mono-num text-slate-600 dark:text-slate-300">
                  {c.normalizedPhone || c.phone}
                </span>
              </div>
            ))}
          </div>
        )}

        {feedback && <p className="text-xs text-blue-600 dark:text-blue-400">{feedback}</p>}
      </div>
    </BottomSheet>
  );
};
```[cite: 2]

این فایل را در مسیر `src/components/AddContactsSheet.tsx` قرار دهید و پوش کنید تا همراه با `build-android.yml` نسخه جدید APK روی اندروید ۸ ساخته شود[cite: 2].

```
