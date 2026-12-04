import React, { useMemo, useState } from 'react';
import { Edit3, FileText, Plus, Search, Send, Trash2 } from 'lucide-react';
import { SmsTemplate } from '../types';
import { analyzeSmsText } from '../utils/sms';
import { BottomSheet } from './BottomSheet';

interface TemplatesViewProps {
  templates: SmsTemplate[];
  onUseTemplate: (body: string) => void;
  onAddTemplate: (title: string, category: string, body: string) => void;
  onUpdateTemplate: (template: SmsTemplate) => void;
  onDeleteTemplate: (id: string) => void;
}

export const TemplatesView: React.FC<TemplatesViewProps> = ({
  templates,
  onUseTemplate,
  onAddTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('همه');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<SmsTemplate | null>(null);
  const [form, setForm] = useState({ title: '', category: 'عمومی', body: '' });

  const categories = useMemo(() => {
    const set = new Set<string>(['همه']);
    for (const t of templates) if (t.category) set.add(t.category);
    return Array.from(set);
  }, [templates]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => {
      if (selectedCategory !== 'همه' && t.category !== selectedCategory) return false;
      if (!q) return true;
      return t.title.toLowerCase().includes(q) || t.body.toLowerCase().includes(q);
    });
  }, [templates, selectedCategory, search]);

  const openNew = () => {
    setEditing(null);
    setForm({ title: '', category: 'عمومی', body: '' });
    setSheetOpen(true);
  };

  const openEdit = (tpl: SmsTemplate) => {
    setEditing(tpl);
    setForm({ title: tpl.title, category: tpl.category, body: tpl.body });
    setSheetOpen(true);
  };

  const handleSave = () => {
    if (!form.title.trim() || !form.body.trim()) return;
    if (editing) {
      onUpdateTemplate({
        ...editing,
        title: form.title.trim(),
        category: form.category.trim() || 'عمومی',
        body: form.body,
      });
    } else {
      onAddTemplate(form.title.trim(), form.category.trim() || 'عمومی', form.body);
    }
    setSheetOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی قالب..."
              className="w-full min-h-[42px] pr-10 pl-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={openNew}
            className="min-h-[42px] px-3.5 rounded-xl bg-blue-600 text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>قالب جدید</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold shrink-0 ${
                selectedCategory === cat
                  ? 'bg-slate-900 dark:bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
          <FileText className="w-8 h-8 mx-auto text-slate-400" />
          <p className="text-sm font-semibold">قالبی یافت نشد</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filtered.map((tpl) => {
            const stats = analyzeSmsText(tpl.body);
            return (
              <article
                key={tpl.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold truncate">{tpl.title}</h3>
                      <p className="text-xs text-slate-400 tabular-nums">
                        {tpl.category} · {stats.segments} صفحه
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(tpl)}
                        aria-label="ویرایش"
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTemplate(tpl.id)}
                        aria-label="حذف"
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap bg-slate-50 dark:bg-slate-950/70 p-3 rounded-xl">
                    {tpl.body}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onUseTemplate(tpl.body)}
                  className="w-full min-h-[42px] rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>استفاده</span>
                </button>
              </article>
            );
          })}
        </div>
      )}

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? 'ویرایش قالب' : 'قالب جدید'}
        footer={
          <button
            type="button"
            disabled={!form.title.trim() || !form.body.trim()}
            onClick={handleSave}
            className="w-full min-h-[44px] rounded-xl bg-blue-600 disabled:opacity-40 text-white text-sm font-semibold"
          >
            ذخیره
          </button>
        }
      >
        <div className="space-y-3">
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="عنوان قالب"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <input
            type="text"
            value={form.category}
            onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            placeholder="دسته‌بندی"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <textarea
            rows={5}
            value={form.body}
            onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
            placeholder="متن پیامک..."
            className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm leading-relaxed"
          />
        </div>
      </BottomSheet>
    </div>
  );
};
