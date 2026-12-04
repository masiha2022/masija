import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  HardDrive,
  HelpCircle,
  History,
  Moon,
  Plus,
  Send,
  Sun,
  Upload,
  Users,
} from 'lucide-react';
import { AddContactsSheet } from './components/AddContactsSheet';
import { BottomSheet } from './components/BottomSheet';
import { ComposeView } from './components/ComposeView';
import { ContactsView } from './components/ContactsView';
import { HelpAndSettingsSheet } from './components/HelpAndSettingsSheet';
import { HistoryView } from './components/HistoryView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SendingQueueSheet } from './components/SendingQueueSheet';
import { TemplatesView } from './components/TemplatesView';
import { useOnlineStatus } from './hooks/usePWA';
import {
  ActiveTab,
  AndroidSmsSeparator,
  BlacklistEntry,
  CampaignRecipientStatus,
  CampaignRecord,
  Contact,
  ContactList,
  DevicePlatform,
  GatewayConfig,
  ParsedContactCandidate,
  SmsTemplate,
} from './types';
import { triggerHaptic } from './utils/haptics';
import { buildCandidate, normalizePhoneNumber, parseBulkText } from './utils/phone';
import {
  copyTextSafe,
  detectMobilePlatform,
  readFileAsText,
  triggerFileDownload,
} from './utils/sms';
import {
  applyUiScale,
  createId,
  DEFAULT_LISTS,
  loadAndroidSmsSeparator,
  loadBatchSize,
  loadBlacklist,
  loadCampaigns,
  loadContacts,
  loadGatewayConfig,
  loadLists,
  loadTemplates,
  loadTheme,
  loadUiScale,
  saveAndroidSmsSeparator,
  saveBatchSize,
  saveBlacklist,
  saveCampaigns,
  saveContacts,
  saveGatewayConfig,
  saveLists,
  saveTemplates,
  saveTheme,
  saveUiScale,
} from './utils/storage';

class ErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen-safe flex items-center justify-center p-6 text-center bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
          <div className="space-y-3 max-w-sm">
            <p className="text-sm font-bold">خطایی رخ داد</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 rounded-xl bg-blue-600 text-white text-xs font-semibold"
            >
              بارگذاری مجدد
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppContent() {
  const isOnline = useOnlineStatus();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [activeTab, setActiveTab] = useState<ActiveTab>('compose');
  const [platform, setPlatform] = useState<DevicePlatform>(() => detectMobilePlatform());
  const [androidSeparator, setAndroidSeparator] = useState<AndroidSmsSeparator>(() =>
    loadAndroidSmsSeparator()
  );
  const [uiScale, setUiScale] = useState<number>(() => loadUiScale());
  const [batchSize, setBatchSize] = useState<number>(() => loadBatchSize());
  const [helpSheetOpen, setHelpSheetOpen] = useState(false);
  const [helpInitialTab, setHelpInitialTab] = useState<'help' | 'settings'>('help');

  const [contacts, setContacts] = useState<Contact[]>(() => loadContacts());
  const [lists, setLists] = useState<ContactList[]>(() => loadLists());
  const [templates, setTemplates] = useState<SmsTemplate[]>(() => loadTemplates());
  const [blacklist, setBlacklist] = useState<BlacklistEntry[]>(() => loadBlacklist());
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>(() => loadCampaigns());
  const [gatewayConfig, setGatewayConfig] = useState<GatewayConfig>(() => loadGatewayConfig());

  // Local Offline Backup & Restore Sheet
  const [backupSheetOpen, setBackupSheetOpen] = useState(false);
  const [backupPasteText, setBackupPasteText] = useState('');
  const [backupCopied, setBackupCopied] = useState(false);
  const [backupStatus, setBackupStatus] = useState('');
  const backupFileRef = useRef<HTMLInputElement>(null);

  // Contacts view state
  const [activeListId, setActiveListId] = useState<string>('all');
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [addSheetDefaultListId, setAddSheetDefaultListId] = useState<string>('all');
  const [sharedBulkText, setSharedBulkText] = useState('');

  // Compose view state
  const [composeListIds, setComposeListIds] = useState<string[]>(() => {
    const initialLists = loadLists();
    return initialLists[0] ? [initialLists[0].id] : [];
  });
  const [composeContactIds, setComposeContactIds] = useState<string[]>([]);
  const [messageText, setMessageText] = useState('');
  const [activeQueueCampaignId, setActiveQueueCampaignId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? '' : prev)), 2600);
  };

  // Handle Web Share Target query params (?text=...&title=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shared = [params.get('title'), params.get('text'), params.get('url')]
      .filter(Boolean)
      .join('\n')
      .trim();
    if (!shared) return;

    const parsed = parseBulkText(shared);
    if (parsed.candidates.some((c) => c.isValid)) {
      setSharedBulkText(shared);
      setAddSheetOpen(true);
    } else {
      setMessageText(shared);
    }
    window.history.replaceState({}, '', window.location.pathname);
  }, []);

  // Theme sync
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    saveTheme(theme);
  }, [theme]);

  // Local persistence
  useEffect(() => saveContacts(contacts), [contacts]);
  useEffect(() => saveLists(lists), [lists]);
  useEffect(() => saveTemplates(templates), [templates]);
  useEffect(() => saveBlacklist(blacklist), [blacklist]);
  useEffect(() => saveCampaigns(campaigns), [campaigns]);
  useEffect(() => saveGatewayConfig(gatewayConfig), [gatewayConfig]);
  useEffect(() => saveAndroidSmsSeparator(androidSeparator), [androidSeparator]);
  useEffect(() => {
    saveUiScale(uiScale);
    applyUiScale(uiScale);
  }, [uiScale]);
  useEffect(() => saveBatchSize(batchSize), [batchSize]);

  const existingPhonesSet = useMemo(
    () => new Set(contacts.map((c) => c.normalizedPhone || c.phone)),
    [contacts]
  );

  const activeQueueCampaign = useMemo(
    () => campaigns.find((c) => c.id === activeQueueCampaignId) || null,
    [campaigns, activeQueueCampaignId]
  );

  const handleCreateList = (name: string): ContactList => {
    const newList: ContactList = {
      id: createId('list'),
      name,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setLists((prev) => [...prev, newList]);
    showToast(`لیست «${name}» ایجاد شد.`);
    return newList;
  };

  const handleRenameList = (listId: string, name: string) => {
    setLists((prev) =>
      prev.map((l) => (l.id === listId ? { ...l, name, updatedAt: Date.now() } : l))
    );
    showToast('نام لیست تغییر کرد.');
  };

  const handleDeleteList = (listId: string) => {
    if (lists.length <= 1) return;
    setLists((prev) => prev.filter((l) => l.id !== listId));
    setContacts((prev) =>
      prev.map((c) => ({ ...c, listIds: c.listIds.filter((id) => id !== listId) }))
    );
    setComposeListIds((prev) => prev.filter((id) => id !== listId));
    if (activeListId === listId) setActiveListId('all');
    showToast('لیست حذف شد.');
  };

  const handleImportCandidates = (
    candidates: ParsedContactCandidate[],
    targetListIds: string[],
    options: { skipInvalid: boolean; skipDuplicates: boolean }
  ) => {
    let added = 0;
    let updated = 0;
    let skipped = 0;
    const effectiveLists = targetListIds.length > 0 ? targetListIds : lists[0] ? [lists[0].id] : [];

    setContacts((prev) => {
      const next = [...prev];
      const indexByPhone = new Map<string, number>();
      next.forEach((c, idx) => indexByPhone.set(c.normalizedPhone || c.phone, idx));

      for (const candidate of candidates) {
        if (options.skipInvalid && !candidate.isValid) {
          skipped++;
          continue;
        }
        const key = candidate.normalizedPhone || candidate.phone;
        if (!key) {
          skipped++;
          continue;
        }

        const existingIdx = indexByPhone.get(key);
        if (existingIdx !== undefined) {
          const existing = next[existingIdx];
          if (options.skipDuplicates) {
            const mergedLists = Array.from(new Set([...existing.listIds, ...effectiveLists]));
            if (mergedLists.length !== existing.listIds.length) {
              next[existingIdx] = { ...existing, listIds: mergedLists };
              updated++;
            } else {
              skipped++;
            }
          } else {
            next[existingIdx] = {
              ...existing,
              name: candidate.name || existing.name,
              customField: candidate.customField || existing.customField,
              note: candidate.note || existing.note,
              listIds: Array.from(new Set([...existing.listIds, ...effectiveLists])),
            };
            updated++;
          }
          continue;
        }

        const newContact: Contact = {
          id: createId('cnt'),
          name: candidate.name,
          phone: candidate.phone,
          normalizedPhone: candidate.normalizedPhone,
          customField: candidate.customField,
          note: candidate.note,
          listIds: effectiveLists,
          createdAt: Date.now(),
          isValid: candidate.isValid,
          phoneType: candidate.phoneType,
          operator: candidate.operator,
        };
        indexByPhone.set(key, next.length);
        next.unshift(newContact);
        added++;
      }

      return next;
    });

    if (added > 0 || updated > 0) {
      showToast(`${added} مخاطب اضافه شد`);
    }
    return { added, updated, skipped };
  };

  const handleSaveAdHocToContacts = (rawText: string, listId: string): number => {
    const { candidates } = parseBulkText(rawText);
    return handleImportCandidates(candidates, [listId], { skipInvalid: true, skipDuplicates: true }).added;
  };

  const handleImportSampleData = () => {
    const sampleList = lists[0] || DEFAULT_LISTS[0];
    const samples: ParsedContactCandidate[] = [
      buildCandidate('09123456781', 'سارا محمدی', 'VIP25'),
      buildCandidate('09354567892', 'امیرحسین رضایی', 'SPRING15'),
      buildCandidate('09198765433', 'مریم کریمی', 'OFF20'),
      buildCandidate('09215554434', 'رضا احمدی', 'VIP25'),
      buildCandidate('09032221145', 'نگار کاظمی', 'WELCOME10'),
      buildCandidate('09127778896', 'کیوان مرادی', 'SPRING15'),
    ];
    handleImportCandidates(samples, [sampleList.id], { skipInvalid: true, skipDuplicates: true });
  };

  const handleUpdateContact = (updated: Contact) => {
    setContacts((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    showToast('ذخیره شد.');
  };

  const handleDeleteContacts = (ids: string[]) => {
    const idSet = new Set(ids);
    setContacts((prev) => prev.filter((c) => !idSet.has(c.id)));
    setComposeContactIds((prev) => prev.filter((id) => !idSet.has(id)));
    showToast(`${ids.length} مخاطب حذف شد.`);
  };

  const handleAssignContactsToList = (ids: string[], listId: string) => {
    const idSet = new Set(ids);
    setContacts((prev) =>
      prev.map((c) =>
        idSet.has(c.id) && !c.listIds.includes(listId)
          ? { ...c, listIds: [...c.listIds, listId] }
          : c
      )
    );
    showToast(`${ids.length} مخاطب منتقل شد.`);
  };

  const handleAddBlacklist = (phone: string, reason?: string) => {
    const norm = normalizePhoneNumber(phone) || phone;
    if (!norm || blacklist.some((b) => b.phone === norm)) return;
    const entry: BlacklistEntry = {
      id: createId('blk'),
      phone: norm,
      reason,
      createdAt: Date.now(),
    };
    setBlacklist((prev) => [entry, ...prev]);
    showToast('به لیست سیاه اضافه شد.');
  };

  const handleRemoveBlacklist = (id: string) => {
    setBlacklist((prev) => prev.filter((b) => b.id !== id));
  };

  const handleDeduplicateContacts = (): number => {
    let removedCount = 0;
    setContacts((prev) => {
      const map = new Map<string, Contact>();
      for (const c of prev) {
        const key = c.normalizedPhone || c.phone;
        const existing = map.get(key);
        if (!existing) {
          map.set(key, c);
        } else {
          removedCount++;
          map.set(key, {
            ...existing,
            name: existing.name || c.name,
            customField: existing.customField || c.customField,
            listIds: Array.from(new Set([...existing.listIds, ...c.listIds])),
          });
        }
      }
      return Array.from(map.values());
    });
    return removedCount;
  };

  const handleRemoveInvalidContacts = (): number => {
    const invalidCount = contacts.filter((c) => !c.isValid).length;
    if (invalidCount > 0) {
      setContacts((prev) => prev.filter((c) => c.isValid));
    }
    return invalidCount;
  };

  const handleExportBackupJson = (): string =>
    JSON.stringify({ exportedAt: new Date().toISOString(), lists, contacts, templates, blacklist, campaigns }, null, 2);

  const handleRestoreBackup = (jsonText: string): { ok: boolean; message: string } => {
    try {
      const data = JSON.parse(jsonText) as {
        lists?: ContactList[];
        contacts?: Contact[];
        templates?: SmsTemplate[];
        blacklist?: BlacklistEntry[];
        campaigns?: CampaignRecord[];
      };
      if (!Array.isArray(data.contacts) || !Array.isArray(data.lists)) {
        return { ok: false, message: 'فایل معتبر نیست.' };
      }
      setLists(data.lists.length > 0 ? data.lists : DEFAULT_LISTS);
      setContacts(data.contacts);
      if (Array.isArray(data.templates) && data.templates.length > 0) setTemplates(data.templates);
      if (Array.isArray(data.blacklist)) setBlacklist(data.blacklist);
      if (Array.isArray(data.campaigns)) setCampaigns(data.campaigns);
      return { ok: true, message: `${data.contacts.length} مخاطب بازیابی شد.` };
    } catch {
      return { ok: false, message: 'خطا در فایل JSON.' };
    }
  };

  const handleBackupFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await readFileAsText(file);
      const res = handleRestoreBackup(text);
      setBackupStatus(res.message);
      if (res.ok) showToast(res.message);
    } catch {
      setBackupStatus('خطا در خواندن فایل.');
    }
    e.target.value = '';
  };

  const handleSaveTemplate = (title: string, category: string, body: string) => {
    const tpl: SmsTemplate = { id: createId('tpl'), title, category, body, createdAt: Date.now() };
    setTemplates((prev) => [tpl, ...prev]);
    showToast('قالب ذخیره شد.');
  };

  const handleUpdateTemplate = (updated: SmsTemplate) => {
    setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    showToast('قالب بروزرسانی شد.');
  };

  const handleDeleteTemplate = (id: string) => {
    setTemplates((prev) => prev.filter((t) => t.id !== id));
    showToast('قالب حذف شد.');
  };

  const handleStartQueueCampaign = (campaign: CampaignRecord) => {
    setCampaigns((prev) => [campaign, ...prev]);
    setActiveQueueCampaignId(campaign.id);
  };

  const handleRecordCampaign = (campaign: CampaignRecord) => {
    setCampaigns((prev) => [campaign, ...prev]);
  };

  const handleUpdateQueueItemStatus = (
    campaignId: string,
    itemId: string,
    status: CampaignRecipientStatus
  ) => {
    setCampaigns((prev) =>
      prev.map((cmp) =>
        cmp.id !== campaignId
          ? cmp
          : {
              ...cmp,
              items: cmp.items.map((item) =>
                item.id === itemId ? { ...item, status, updatedAt: Date.now() } : item
              ),
            }
      )
    );
  };

  const navItems: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    { id: 'compose', label: 'ارسال', icon: <Send className="w-5 h-5" /> },
    { id: 'contacts', label: 'مخاطبان', icon: <Users className="w-5 h-5" /> },
    { id: 'templates', label: 'قالب‌ها', icon: <FileText className="w-5 h-5" /> },
    { id: 'history', label: 'تاریخچه', icon: <History className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-screen-safe flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Minimal Sticky Top Bar */}
      <header className="sticky top-0 z-30 h-12 md:h-15 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 pt-safe">
        <div className="max-w-7xl mx-auto h-full px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2 md:gap-8">
          <a
            href="#compose"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('compose');
            }}
            className="text-base md:text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0"
          >
            مسیجا
          </a>

          <nav className="hidden md:flex items-center gap-6" aria-label="ناوبری">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[40px] px-1 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1 shrink-0">
            <PWAInstallButton />

            <button
              type="button"
              onClick={() => {
                setHelpInitialTab('help');
                setHelpSheetOpen(true);
              }}
              aria-label="راهنما و تنظیمات"
              title="راهنما و تنظیمات"
              className="min-w-[36px] min-h-[38px] px-2 flex items-center justify-center gap-1 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden sm:inline">راهنما</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setBackupStatus('');
                setBackupCopied(false);
                setBackupSheetOpen(true);
              }}
              aria-label="پشتیبان آفلاین"
              title="پشتیبان‌گیری و بازیابی آفلاین"
              className="min-w-[36px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <HardDrive className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label="تغییر پوسته"
              className="min-w-[36px] min-h-[38px] hidden sm:flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setSharedBulkText('');
                setAddSheetDefaultListId(activeListId);
                setAddSheetOpen(true);
              }}
              className="min-h-[38px] px-2.5 sm:px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>شماره</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-4 pb-20 md:pb-8">
        {activeTab === 'compose' && (
          <ComposeView
            contacts={contacts}
            lists={lists}
            blacklist={blacklist}
            templates={templates}
            gatewayConfig={gatewayConfig}
            platform={platform}
            onPlatformChange={setPlatform}
            androidSeparator={androidSeparator}
            batchSize={batchSize}
            onBatchSizeChange={setBatchSize}
            selectedListIds={composeListIds}
            onSelectedListIdsChange={setComposeListIds}
            selectedContactIds={composeContactIds}
            onSelectedContactIdsChange={setComposeContactIds}
            messageText={messageText}
            onMessageTextChange={setMessageText}
            onOpenAddContacts={() => {
              setSharedBulkText('');
              setAddSheetDefaultListId(composeListIds[0] || 'all');
              setAddSheetOpen(true);
            }}
            onSaveTemplate={handleSaveTemplate}
            onStartQueueCampaign={handleStartQueueCampaign}
            onRecordCampaign={handleRecordCampaign}
            onSaveAdHocToContacts={handleSaveAdHocToContacts}
          />
        )}

        {activeTab === 'contacts' && (
          <ContactsView
            contacts={contacts}
            lists={lists}
            blacklist={blacklist}
            activeListId={activeListId}
            onSelectList={setActiveListId}
            onOpenAddSheet={(listId) => {
              setSharedBulkText('');
              setAddSheetDefaultListId(listId || activeListId);
              setAddSheetOpen(true);
            }}
            onCreateList={handleCreateList}
            onRenameList={handleRenameList}
            onDeleteList={handleDeleteList}
            onUpdateContact={handleUpdateContact}
            onDeleteContacts={handleDeleteContacts}
            onAssignContactsToList={handleAssignContactsToList}
            onAddBlacklist={handleAddBlacklist}
            onRemoveBlacklist={handleRemoveBlacklist}
            onRemoveInvalidContacts={handleRemoveInvalidContacts}
            onDeduplicateContacts={handleDeduplicateContacts}
            onSendToContacts={(ids) => {
              setComposeContactIds(ids);
              setComposeListIds([]);
              setActiveTab('compose');
            }}
            onSendToList={(listId) => {
              setComposeListIds([listId]);
              setComposeContactIds([]);
              setActiveTab('compose');
            }}
            onImportSampleData={handleImportSampleData}
            onRestoreBackup={handleRestoreBackup}
            onExportBackupJson={handleExportBackupJson}
          />
        )}

        {activeTab === 'templates' && (
          <TemplatesView
            templates={templates}
            onUseTemplate={(body) => {
              setMessageText(body);
              setActiveTab('compose');
            }}
            onAddTemplate={handleSaveTemplate}
            onUpdateTemplate={handleUpdateTemplate}
            onDeleteTemplate={handleDeleteTemplate}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            campaigns={campaigns}
            gatewayConfig={gatewayConfig}
            onSaveGatewayConfig={(cfg) => {
              setGatewayConfig(cfg);
              showToast('تنظیمات ذخیره شد.');
            }}
            onResumeQueue={(cmp) => setActiveQueueCampaignId(cmp.id)}
            onReloadToComposer={(cmp) => {
              setMessageText(cmp.messageTemplate);
              const contactIds = cmp.items
                .map((i) => i.contactId)
                .filter((id): id is string => Boolean(id));
              if (contactIds.length > 0) {
                setComposeContactIds(contactIds);
                setComposeListIds([]);
              }
              setActiveTab('compose');
            }}
            onDeleteCampaign={(id) => {
              setCampaigns((prev) => prev.filter((c) => c.id !== id));
              showToast('گزارش حذف شد.');
            }}
            onClearHistory={() => {
              setCampaigns([]);
              showToast('تاریخچه پاک شد.');
            }}
            onOpenSettings={() => {
              setHelpInitialTab('settings');
              setHelpSheetOpen(true);
            }}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="منوی موبایل"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-14">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setActiveTab(item.id);
                }}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.icon}
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Minimal Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-16 md:bottom-4 right-4 z-50 px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold shadow-md">
          حالت آفلاین
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}

      {/* 100% Local Offline Backup & Transfer Sheet */}
      <BottomSheet
        open={backupSheetOpen}
        onClose={() => setBackupSheetOpen(false)}
        title="پشتیبان‌گیری و انتقال آفلاین"
        subtitle="ذخیره ۱۰۰٪ محلی روی دستگاه بدون نیاز به حساب ابری یا سرور"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs tabular-nums">
            <span className="text-slate-600 dark:text-slate-300 font-semibold">
              داده‌های ذخیره‌شده روی این گوشی:
            </span>
            <span className="font-bold text-slate-900 dark:text-slate-100">
              {contacts.length} مخاطب · {lists.length} لیست · {templates.length} قالب
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                triggerFileDownload('masija-backup.json', handleExportBackupJson(), 'application/json');
                setBackupStatus('فایل پشتیبان ذخیره شد.');
              }}
              className="min-h-[46px] px-3 rounded-xl bg-blue-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span>دانلود فایل JSON</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                const ok = await copyTextSafe(handleExportBackupJson());
                if (ok) {
                  triggerHaptic(10);
                  setBackupCopied(true);
                  setBackupStatus('متن پشتیبان کپی شد.');
                  setTimeout(() => setBackupCopied(false), 2000);
                }
              }}
              className="min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              {backupCopied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              <span>{backupCopied ? 'کپی شد' : 'کپی متن پشتیبان'}</span>
            </button>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <button
              type="button"
              onClick={() => backupFileRef.current?.click()}
              className="w-full min-h-[44px] px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Upload className="w-4 h-4 text-blue-600" />
              <span>بازیابی از فایل پشتیبان (JSON)</span>
            </button>
            <input
              ref={backupFileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleBackupFileSelected}
              className="hidden"
            />

            <textarea
              rows={3}
              dir="ltr"
              value={backupPasteText}
              onChange={(e) => setBackupPasteText(e.target.value)}
              placeholder='یا متن JSON پشتیبان را اینجا Paste کنید...'
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num text-left"
            />
            {backupPasteText.trim() && (
              <button
                type="button"
                onClick={() => {
                  const res = handleRestoreBackup(backupPasteText);
                  setBackupStatus(res.message);
                  if (res.ok) {
                    setBackupPasteText('');
                    showToast(res.message);
                  }
                }}
                className="w-full min-h-[42px] rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
              >
                بازیابی از متن چسبانده‌شده
              </button>
            )}
          </div>

          {backupStatus && (
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 text-center">
              {backupStatus}
            </p>
          )}
        </div>
      </BottomSheet>

      <AddContactsSheet
        open={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
        lists={lists}
        defaultListId={addSheetDefaultListId}
        initialBulkText={sharedBulkText}
        existingPhones={existingPhonesSet}
        onCreateList={handleCreateList}
        onImportCandidates={handleImportCandidates}
      />

      <SendingQueueSheet
        campaign={activeQueueCampaign}
        platform={platform}
        onPlatformChange={setPlatform}
        androidSeparator={androidSeparator}
        batchSize={batchSize}
        onClose={() => setActiveQueueCampaignId(null)}
        onUpdateItemStatus={handleUpdateQueueItemStatus}
      />

      <HelpAndSettingsSheet
        open={helpSheetOpen}
        initialTab={helpInitialTab}
        onClose={() => setHelpSheetOpen(false)}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        uiScale={uiScale}
        onChangeUiScale={setUiScale}
        batchSize={batchSize}
        onChangeBatchSize={setBatchSize}
        androidSeparator={androidSeparator}
        onChangeAndroidSeparator={setAndroidSeparator}
        onOpenBackup={() => setBackupSheetOpen(true)}
        onOpenGatewaySettings={() => setActiveTab('history')}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
