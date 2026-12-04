import React, { useState } from 'react';
import { Download, Globe, History, Play, RotateCcw, Settings, Trash2 } from 'lucide-react';
import { CampaignRecord, GatewayConfig } from '../types';
import { GATEWAY_PRESETS } from '../utils/gatewayPresets';
import { exportCampaignCsv, formatJalaliDateTime } from '../utils/sms';
import { BottomSheet } from './BottomSheet';

interface HistoryViewProps {
  campaigns: CampaignRecord[];
  gatewayConfig: GatewayConfig;
  onSaveGatewayConfig: (config: GatewayConfig) => void;
  onResumeQueue: (campaign: CampaignRecord) => void;
  onReloadToComposer: (campaign: CampaignRecord) => void;
  onDeleteCampaign: (campaignId: string) => void;
  onClearHistory: () => void;
  onOpenSettings?: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  campaigns,
  gatewayConfig,
  onSaveGatewayConfig,
  onResumeQueue,
  onReloadToComposer,
  onDeleteCampaign,
  onClearHistory,
  onOpenSettings,
}) => {
  const [gatewaySheetOpen, setGatewaySheetOpen] = useState(false);
  const [gwForm, setGwForm] = useState<GatewayConfig>(gatewayConfig);

  const openGatewaySheet = () => {
    setGwForm(gatewayConfig);
    setGatewaySheetOpen(true);
  };

  const applyPreset = (presetId: string) => {
    const preset = GATEWAY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setGwForm((prev) => ({
      ...prev,
      presetId: preset.id,
      ...preset.config,
    }));
  };

  const activePreset = GATEWAY_PRESETS.find((p) => p.id === (gwForm.presetId || 'custom'));

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold">تاریخچه ارسال</h2>
          <span className="text-xs text-slate-400 tabular-nums">({campaigns.length})</span>
        </div>

        <div className="flex items-center gap-2">
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
            >
              <Settings className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              <span>تنظیمات و راهنما</span>
            </button>
          )}
          <button
            type="button"
            onClick={openGatewaySheet}
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
          >
            <Globe className="w-4 h-4 text-blue-600" />
            <span>درگاه پیامکی</span>
          </button>
          {campaigns.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="min-h-[40px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-semibold"
            >
              پاکسازی
            </button>
          )}
        </div>
      </div>

      {campaigns.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-2">
          <History className="w-8 h-8 mx-auto text-slate-400" />
          <p className="text-sm font-semibold">هنوز ارسالی ثبت نشده است</p>
        </div>
      ) : (
        <div className="space-y-3">
          {campaigns.map((cmp) => {
            const hasItems = cmp.items.length > 0;
            const sentCount = hasItems
              ? cmp.items.filter((i) => i.status === 'sent').length
              : cmp.sentCount ?? 0;
            const pendingCount = hasItems
              ? cmp.items.filter((i) => i.status === 'pending').length
              : 0;
            const total = hasItems ? cmp.items.length : cmp.totalCount ?? 0;

            return (
              <article
                key={cmp.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold truncate">{cmp.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {formatJalaliDateTime(cmp.createdAt)} · {sentCount}/{total} ارسال
                      {pendingCount > 0 && ` · ${pendingCount} در انتظار`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteCampaign(cmp.id)}
                    aria-label="حذف"
                    className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/70 p-3 rounded-xl line-clamp-2">
                  {cmp.messageTemplate}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  {pendingCount > 0 && (
                    <button
                      type="button"
                      onClick={() => onResumeQueue(cmp)}
                      className="min-h-[40px] px-3.5 rounded-xl bg-blue-600 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>ادامه ({pendingCount})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onReloadToComposer(cmp)}
                    className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>تکرار</span>
                  </button>
                  {hasItems && (
                    <button
                      type="button"
                      onClick={() => exportCampaignCsv(cmp)}
                      className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>CSV</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Gateway Config Sheet with Iranian SMS Panel Presets */}
      <BottomSheet
        open={gatewaySheetOpen}
        onClose={() => setGatewaySheetOpen(false)}
        title="تنظیمات درگاه پیامکی"
        footer={
          <button
            type="button"
            onClick={() => {
              onSaveGatewayConfig(gwForm);
              setGatewaySheetOpen(false);
            }}
            className="w-full min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold"
          >
            ذخیره
          </button>
        }
      >
        <div className="space-y-3.5">
          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
            <span className="flex items-center gap-2 text-xs font-bold">
              <Globe className="w-4 h-4 text-blue-600" />
              فعال‌سازی ارسال وب‌هوک
            </span>
            <input
              type="checkbox"
              checked={gwForm.enabled}
              onChange={(e) => setGwForm((g) => ({ ...g, enabled: e.target.checked }))}
              className="w-5 h-5 accent-blue-600 rounded"
            />
          </label>

          {/* Presets */}
          <div className="flex flex-wrap gap-1.5">
            {GATEWAY_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold ${
                  (gwForm.presetId || 'custom') === preset.id
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                {preset.name}
              </button>
            ))}
          </div>

          {activePreset && <p className="text-xs text-slate-500">{activePreset.tokenHint}</p>}

          <input
            type="url"
            dir="ltr"
            value={gwForm.endpointUrl}
            onChange={(e) => setGwForm((g) => ({ ...g, endpointUrl: e.target.value }))}
            placeholder="https://..."
            className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num text-left"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              dir="ltr"
              value={gwForm.authHeaderName}
              onChange={(e) => setGwForm((g) => ({ ...g, authHeaderName: e.target.value }))}
              placeholder="Header Name"
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num text-left"
            />
            <input
              type="password"
              dir="ltr"
              value={gwForm.authHeaderValue}
              onChange={(e) => setGwForm((g) => ({ ...g, authHeaderValue: e.target.value }))}
              placeholder="API Key / Token"
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num text-left"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              dir="ltr"
              value={gwForm.phoneField}
              onChange={(e) => setGwForm((g) => ({ ...g, phoneField: e.target.value }))}
              placeholder="phone field"
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num text-left"
            />
            <input
              type="text"
              dir="ltr"
              value={gwForm.messageField}
              onChange={(e) => setGwForm((g) => ({ ...g, messageField: e.target.value }))}
              placeholder="message field"
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num text-left"
            />
          </div>

          <textarea
            rows={2}
            dir="ltr"
            value={gwForm.extraJson}
            onChange={(e) => setGwForm((g) => ({ ...g, extraJson: e.target.value }))}
            placeholder='{"sender": "..."}'
            className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num text-left"
          />
        </div>
      </BottomSheet>
    </div>
  );
};
