import React, { useMemo, useRef, useState } from 'react';
import {
  Ban,
  CheckSquare,
  Download,
  Edit3,
  FolderPlus,
  MoreVertical,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import { BlacklistEntry, Contact, ContactList, ParsedContactCandidate } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { buildCandidate, normalizePhoneNumber } from '../utils/phone';
import {
  exportContactsCsv,
  exportContactsTxt,
  exportContactsVcf,
  readFileAsText,
  triggerFileDownload,
} from '../utils/sms';
import { BottomSheet } from './BottomSheet';

interface SwipeRowProps {
  contact: Contact;
  selectionMode: boolean;
  isSelected: boolean;
  isBlacklisted: boolean;
  onToggleSelect: () => void;
  onQuickSend: () => void;
  onEdit: () => void;
  onBlock: () => void;
  onDelete: () => void;
}

const SwipeableContactRow: React.FC<SwipeRowProps> = ({
  contact,
  selectionMode,
  isSelected,
  isBlacklisted,
  onToggleSelect,
  onQuickSend,
  onEdit,
  onBlock,
  onDelete,
}) => {
  const [swiped, setSwiped] = useState(false);
  const startRef = useRef<{ x: number; y: number } | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
    if (selectionMode) return;
    startRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (selectionMode || !startRef.current) return;
    const dx = e.changedTouches[0].clientX - startRef.current.x;
    const dy = e.changedTouches[0].clientY - startRef.current.y;
    startRef.current = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      triggerHaptic(10);
      setSwiped(dx < 0);
    }
  };

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onClick={() => {
        if (selectionMode) onToggleSelect();
        else if (swiped) setSwiped(false);
      }}
      className={`relative flex items-center justify-between gap-3 px-4 py-3 min-h-[60px] transition-colors ${
        selectionMode ? 'cursor-pointer' : ''
      } ${isSelected ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {selectionMode ? (
          <input
            type="checkbox"
            checked={isSelected}
            onChange={onToggleSelect}
            onClick={(e) => e.stopPropagation()}
            className="w-5 h-5 accent-blue-600 rounded shrink-0"
          />
        ) : (
          <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center text-xs font-bold shrink-0">
            {(contact.name || '#').slice(0, 1)}
          </div>
        )}

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {contact.name || 'بدون نام'}
            </span>
            {isBlacklisted && (
              <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                لیست سیاه
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            <span dir="ltr" className="font-mono-num text-slate-700 dark:text-slate-300">
              {contact.phone}
            </span>
            <span aria-hidden="true">·</span>
            <span className={contact.isValid ? '' : 'text-rose-600 dark:text-rose-400'}>
              {contact.operator}
            </span>
            {contact.customField && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-[90px]">{contact.customField}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {!selectionMode && (
        <div className="flex items-center gap-0.5 shrink-0">
          {swiped ? (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onBlock();
                  setSwiped(false);
                }}
                aria-label="لیست سیاه"
                className="min-h-[40px] px-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-xs font-semibold"
              >
                مسدود
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                  setSwiped(false);
                }}
                aria-label="حذف"
                className="min-h-[40px] px-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-semibold"
              >
                حذف
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onQuickSend}
                aria-label="ارسال"
                className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
              >
                <Send className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onEdit}
                aria-label="ویرایش"
                className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Edit3 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

interface ContactsViewProps {
  contacts: Contact[];
  lists: ContactList[];
  blacklist: BlacklistEntry[];
  activeListId: string;
  onSelectList: (listId: string) => void;
  onOpenAddSheet: (listId?: string) => void;
  onCreateList: (name: string) => ContactList;
  onRenameList: (listId: string, name: string) => void;
  onDeleteList: (listId: string) => void;
  onUpdateContact: (contact: Contact) => void;
  onDeleteContacts: (contactIds: string[]) => void;
  onAssignContactsToList: (contactIds: string[], listId: string) => void;
  onAddBlacklist: (phone: string, reason?: string) => void;
  onRemoveBlacklist: (id: string) => void;
  onRemoveInvalidContacts: () => number;
  onDeduplicateContacts: () => number;
  onSendToContacts: (contactIds: string[]) => void;
  onSendToList: (listId: string) => void;
  onImportSampleData: () => void;
  onRestoreBackup: (jsonText: string) => { ok: boolean; message: string };
  onExportBackupJson: () => string;
}

export const ContactsView: React.FC<ContactsViewProps> = ({
  contacts,
  lists,
  blacklist,
  activeListId,
  onSelectList,
  onOpenAddSheet,
  onCreateList,
  onRenameList,
  onDeleteList,
  onUpdateContact,
  onDeleteContacts,
  onAssignContactsToList,
  onAddBlacklist,
  onRemoveBlacklist,
  onRemoveInvalidContacts,
  onDeduplicateContacts,
  onSendToContacts,
  onSendToList,
  onImportSampleData,
  onRestoreBackup,
  onExportBackupJson,
}) => {
  const [search, setSearch] = useState('');
  const [validityFilter, setValidityFilter] = useState<'all' | 'valid' | 'invalid'>('all');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [listSheetOpen, setListSheetOpen] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [editingList, setEditingList] = useState<ContactList | null>(null);
  const [renameListInput, setRenameListInput] = useState('');

  const [toolsSheetOpen, setToolsSheetOpen] = useState(false);
  const [blacklistSheetOpen, setBlacklistSheetOpen] = useState(false);
  const [newBlockPhone, setNewBlockPhone] = useState('');
  const [assignSheetOpen, setAssignSheetOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    customField: '',
    note: '',
    listIds: [] as string[],
  });
  const [statusNotice, setStatusNotice] = useState('');
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const blacklistSet = useMemo(
    () => new Set(blacklist.map((b) => normalizePhoneNumber(b.phone) || b.phone)),
    [blacklist]
  );

  const listCounts = useMemo(() => {
    const map: Record<string, number> = { all: contacts.length };
    for (const l of lists) map[l.id] = 0;
    for (const c of contacts) {
      for (const lid of c.listIds) {
        if (map[lid] !== undefined) map[lid]++;
      }
    }
    return map;
  }, [contacts, lists]);

  const activeList = useMemo(
    () => lists.find((l) => l.id === activeListId) || null,
    [lists, activeListId]
  );

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (activeListId !== 'all' && !c.listIds.includes(activeListId)) return false;
      if (validityFilter === 'valid' && !c.isValid) return false;
      if (validityFilter === 'invalid' && c.isValid) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.normalizedPhone.includes(q) ||
        (c.customField || '').toLowerCase().includes(q)
      );
    });
  }, [contacts, activeListId, validityFilter, search]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const selectAllVisible = () => {
    if (selectedIds.length === filteredContacts.length && filteredContacts.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredContacts.map((c) => c.id));
    }
  };

  const openEditContact = (c: Contact) => {
    setEditingContact(c);
    setEditForm({
      name: c.name,
      phone: c.phone,
      customField: c.customField || '',
      note: c.note || '',
      listIds: c.listIds,
    });
  };

  const saveEditContact = () => {
    if (!editingContact) return;
    const candidate: ParsedContactCandidate = buildCandidate(
      editForm.phone,
      editForm.name,
      editForm.customField,
      editForm.note
    );
    onUpdateContact({
      ...editingContact,
      name: candidate.name,
      phone: candidate.phone,
      normalizedPhone: candidate.normalizedPhone,
      customField: candidate.customField,
      note: candidate.note,
      isValid: candidate.isValid,
      phoneType: candidate.phoneType,
      operator: candidate.operator,
      listIds: editForm.listIds,
    });
    setEditingContact(null);
  };

  const handleCreateListSubmit = () => {
    const trimmed = newListName.trim();
    if (!trimmed) return;
    const created = onCreateList(trimmed);
    setNewListName('');
    setListSheetOpen(false);
    onSelectList(created.id);
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = onRestoreBackup(await readFileAsText(file));
      setStatusNotice(res.message);
    } catch {
      setStatusNotice('خطا در خواندن فایل.');
    }
    e.target.value = '';
  };

  const exportFileNameBase = activeList ? activeList.name : 'all-contacts';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Lists Sidebar */}
      <aside className="lg:col-span-4 space-y-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold">لیست‌ها</h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setBlacklistSheetOpen(true)}
                className="min-h-[36px] px-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 tabular-nums"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>سیاه ({blacklist.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setListSheetOpen(true)}
                className="min-h-[36px] px-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center gap-1"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>جدید</span>
              </button>
            </div>
          </div>

          <div className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
            <button
              type="button"
              onClick={() => onSelectList('all')}
              className={`min-h-[42px] px-3 rounded-xl flex items-center justify-between gap-3 text-xs font-semibold shrink-0 lg:w-full ${
                activeListId === 'all'
                  ? 'bg-slate-900 dark:bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span>همه</span>
              <span className="tabular-nums opacity-80">{listCounts.all}</span>
            </button>

            {lists.map((list) => {
              const active = activeListId === list.id;
              return (
                <div key={list.id} className="flex items-center gap-1 shrink-0 lg:w-full">
                  <button
                    type="button"
                    onClick={() => onSelectList(list.id)}
                    className={`flex-1 min-h-[42px] px-3 rounded-xl flex items-center justify-between gap-3 text-xs font-semibold ${
                      active
                        ? 'bg-slate-900 dark:bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="truncate max-w-[130px] lg:max-w-none">{list.name}</span>
                    <span className="tabular-nums opacity-80">{listCounts[list.id] || 0}</span>
                  </button>
                  {active && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingList(list);
                        setRenameListInput(list.name);
                      }}
                      aria-label="تنظیمات لیست"
                      className="min-w-[38px] min-h-[42px] hidden lg:flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
            {activeList && (
              <button
                type="button"
                onClick={() => onSendToList(activeList.id)}
                disabled={(listCounts[activeList.id] || 0) === 0}
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>ارسال</span>
              </button>
            )}
            {activeList && (
              <button
                type="button"
                onClick={() => {
                  setEditingList(activeList);
                  setRenameListInput(activeList.name);
                }}
                className="lg:hidden min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                نام لیست
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setStatusNotice('');
                setToolsSheetOpen(true);
              }}
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1"
            >
              <MoreVertical className="w-4 h-4" />
              <span>ابزارها</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Contact Directory */}
      <section className="lg:col-span-8">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="جستجو..."
                  className="w-full min-h-[42px] pr-10 pl-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <button
                type="button"
                onClick={() => onOpenAddSheet(activeListId)}
                className="min-h-[42px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>افزودن</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(
                  [
                    { id: 'all', label: 'همه' },
                    { id: 'valid', label: 'معتبر' },
                    { id: 'invalid', label: 'نامعتبر' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setValidityFilter(tab.id)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold ${
                      validityFilter === tab.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectionMode((v) => !v);
                  setSelectedIds([]);
                }}
                className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                  selectionMode
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>{selectionMode ? 'لغو' : 'انتخاب'}</span>
              </button>
            </div>

            {selectionMode && (
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={selectAllVisible}
                  className="min-h-[36px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  {selectedIds.length === filteredContacts.length && filteredContacts.length > 0
                    ? 'لغو همه'
                    : `انتخاب همه (${filteredContacts.length})`}
                </button>
                {selectedIds.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSendToContacts(selectedIds)}
                      className="min-h-[36px] px-3 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                    >
                      ارسال ({selectedIds.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssignSheetOpen(true)}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                    >
                      به لیست
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteContacts(selectedIds);
                        setSelectedIds([]);
                        setSelectionMode(false);
                      }}
                      className="min-h-[36px] px-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-semibold"
                    >
                      حذف
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {filteredContacts.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <Users className="w-8 h-8 mx-auto text-slate-400" />
              <p className="text-sm font-semibold">مخاطبی ثبت نشده است</p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenAddSheet(activeListId)}
                  className="min-h-[42px] px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold"
                >
                  افزودن شماره
                </button>
                {contacts.length === 0 && (
                  <button
                    type="button"
                    onClick={onImportSampleData}
                    className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    لیست نمونه
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredContacts.map((contact) => (
                <SwipeableContactRow
                  key={contact.id}
                  contact={contact}
                  selectionMode={selectionMode}
                  isSelected={selectedIds.includes(contact.id)}
                  isBlacklisted={blacklistSet.has(contact.normalizedPhone || contact.phone)}
                  onToggleSelect={() => toggleSelect(contact.id)}
                  onQuickSend={() => {
                    triggerHaptic(10);
                    onSendToContacts([contact.id]);
                  }}
                  onEdit={() => openEditContact(contact)}
                  onBlock={() => onAddBlacklist(contact.normalizedPhone || contact.phone, contact.name)}
                  onDelete={() => onDeleteContacts([contact.id])}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Create List */}
      <BottomSheet
        open={listSheetOpen}
        onClose={() => setListSheetOpen(false)}
        title="لیست جدید"
        footer={
          <button
            type="button"
            onClick={handleCreateListSubmit}
            disabled={!newListName.trim()}
            className="w-full min-h-[44px] rounded-xl bg-blue-600 disabled:opacity-40 text-white text-sm font-semibold"
          >
            ایجاد
          </button>
        }
      >
        <input
          type="text"
          autoFocus
          value={newListName}
          onChange={(e) => setNewListName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleCreateListSubmit()}
          placeholder="نام لیست..."
          className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
        />
      </BottomSheet>

      {/* Edit List */}
      <BottomSheet
        open={!!editingList}
        onClose={() => setEditingList(null)}
        title="مدیریت لیست"
        footer={
          <div className="flex items-center gap-2">
            {lists.length > 1 && editingList && (
              <button
                type="button"
                onClick={() => {
                  onDeleteList(editingList.id);
                  setEditingList(null);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-semibold"
              >
                حذف
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (editingList && renameListInput.trim()) {
                  onRenameList(editingList.id, renameListInput.trim());
                  setEditingList(null);
                }
              }}
              className="flex-1 min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold"
            >
              ذخیره
            </button>
          </div>
        }
      >
        <input
          type="text"
          value={renameListInput}
          onChange={(e) => setRenameListInput(e.target.value)}
          className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
        />
      </BottomSheet>

      {/* Edit Contact */}
      <BottomSheet
        open={!!editingContact}
        onClose={() => setEditingContact(null)}
        title="ویرایش مخاطب"
        footer={
          <div className="flex items-center gap-2">
            {editingContact && (
              <button
                type="button"
                onClick={() => {
                  onDeleteContacts([editingContact.id]);
                  setEditingContact(null);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-semibold"
              >
                حذف
              </button>
            )}
            <button
              type="button"
              onClick={saveEditContact}
              className="flex-1 min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold"
            >
              ذخیره
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <input
            type="tel"
            dir="ltr"
            value={editForm.phone}
            onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-left"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={editForm.name}
              onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="نام"
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <input
              type="text"
              value={editForm.customField}
              onChange={(e) => setEditForm((f) => ({ ...f, customField: e.target.value }))}
              placeholder="کد / مقدار"
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {lists.map((l) => {
              const checked = editForm.listIds.includes(l.id);
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() =>
                    setEditForm((f) => ({
                      ...f,
                      listIds: checked
                        ? f.listIds.filter((id) => id !== l.id)
                        : [...f.listIds, l.id],
                    }))
                  }
                  className={`min-h-[36px] px-3 rounded-xl border text-xs font-medium ${
                    checked
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  {checked ? '✓ ' : ''}
                  {l.name}
                </button>
              );
            })}
          </div>
        </div>
      </BottomSheet>

      {/* Assign Selected */}
      <BottomSheet
        open={assignSheetOpen}
        onClose={() => setAssignSheetOpen(false)}
        title="انتقال به لیست"
      >
        <div className="space-y-2">
          {lists.map((list) => (
            <button
              key={list.id}
              type="button"
              onClick={() => {
                onAssignContactsToList(selectedIds, list.id);
                setAssignSheetOpen(false);
                setSelectionMode(false);
                setSelectedIds([]);
              }}
              className="w-full min-h-[46px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-sm font-medium"
            >
              <span>{list.name}</span>
              <span className="text-xs text-slate-500 tabular-nums">{listCounts[list.id] || 0}</span>
            </button>
          ))}
        </div>
      </BottomSheet>

      {/* Blacklist Sheet */}
      <BottomSheet
        open={blacklistSheetOpen}
        onClose={() => setBlacklistSheetOpen(false)}
        title="لیست سیاه"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <input
              type="tel"
              dir="ltr"
              value={newBlockPhone}
              onChange={(e) => setNewBlockPhone(e.target.value)}
              placeholder="0912..."
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-left"
            />
            <button
              type="button"
              onClick={() => {
                const norm = normalizePhoneNumber(newBlockPhone);
                if (norm) {
                  onAddBlacklist(norm);
                  setNewBlockPhone('');
                }
              }}
              className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold"
            >
              افزودن
            </button>
          </div>

          {blacklist.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-4">شماره‌ای در لیست سیاه نیست</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
              {blacklist.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                  <div>
                    <span dir="ltr" className="font-mono-num font-semibold">{entry.phone}</span>
                    {entry.reason && <span className="text-slate-500 mr-2">{entry.reason}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveBlacklist(entry.id)}
                    className="min-h-[34px] px-2.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 font-semibold"
                  >
                    حذف
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </BottomSheet>

      {/* Tools Sheet */}
      <BottomSheet
        open={toolsSheetOpen}
        onClose={() => setToolsSheetOpen(false)}
        title="خروجی و پاکسازی"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={filteredContacts.length === 0}
              onClick={() => exportContactsCsv(filteredContacts, `${exportFileNameBase}.csv`)}
              className="min-h-[46px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-xs font-semibold flex items-center justify-center gap-1"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              disabled={filteredContacts.length === 0}
              onClick={() => exportContactsTxt(filteredContacts, `${exportFileNameBase}.txt`)}
              className="min-h-[46px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-xs font-semibold flex items-center justify-center gap-1"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span>TXT</span>
            </button>
            <button
              type="button"
              disabled={filteredContacts.length === 0}
              onClick={() => exportContactsVcf(filteredContacts, `${exportFileNameBase}.vcf`)}
              className="min-h-[46px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-xs font-semibold flex items-center justify-center gap-1"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span>VCF</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                const n = onDeduplicateContacts();
                setStatusNotice(n > 0 ? `${n} تکراری حذف شد.` : 'تکراری وجود ندارد.');
              }}
              className="min-h-[46px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-4 h-4 text-blue-600" />
              <span>حذف تکراری‌ها</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const n = onRemoveInvalidContacts();
                setStatusNotice(n > 0 ? `${n} نامعتبر حذف شد.` : 'همه معتبر هستند.');
              }}
              className="min-h-[46px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <UserCheck className="w-4 h-4 text-rose-600" />
              <span>حذف نامعتبرها</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                triggerFileDownload('masija-backup.json', onExportBackupJson(), 'application/json');
                setStatusNotice('فایل پشتیبان دانلود شد.');
              }}
              className="min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>بکاپ JSON</span>
            </button>
            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>بازیابی JSON</span>
            </button>
            <input
              ref={restoreInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleRestoreFile}
              className="hidden"
            />
          </div>

          {statusNotice && <p className="text-xs text-blue-600 dark:text-blue-400">{statusNotice}</p>}
        </div>
      </BottomSheet>
    </div>
  );
};
