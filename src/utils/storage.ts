import {
  AndroidSmsSeparator,
  BlacklistEntry,
  CampaignRecord,
  Contact,
  ContactList,
  GatewayConfig,
  SmsTemplate,
} from '../types';

const STORAGE_KEYS = {
  CONTACTS: 'peik_sms_contacts_v1',
  LISTS: 'peik_sms_lists_v1',
  TEMPLATES: 'peik_sms_templates_v1',
  BLACKLIST: 'peik_sms_blacklist_v1',
  CAMPAIGNS: 'peik_sms_campaigns_v1',
  GATEWAY: 'peik_sms_gateway_v1',
  THEME: 'peik_sms_theme_v1',
  ANDROID_SEP: 'masija_android_sep_v1',
  UI_SCALE: 'masija_ui_scale_v1',
  BATCH_SIZE: 'masija_batch_size_v1',
};

export const DEFAULT_LISTS: ContactList[] = [
  {
    id: 'list-general',
    name: 'عمومی',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
];

export const BUILTIN_TEMPLATES: SmsTemplate[] = [
  {
    id: 'tpl-discount',
    title: 'جشنواره و کد تخفیف',
    category: 'فروش',
    body: '{سلام|درود} {نام} عزیز،\nکد تخفیف شما: {کد}\nمهلت استفاده تا پایان هفته. لغو11',
    createdAt: 1700000000000,
    isBuiltIn: true,
  },
  {
    id: 'tpl-appointment',
    title: 'یادآوری نوبت',
    category: 'خدماتی',
    body: '{نام} گرامی،\nنوبت شما ساعت {مقدار} ثبت شده است. در صورت نیاز به تغییر هماهنگ کنید.',
    createdAt: 1700000000001,
    isBuiltIn: true,
  },
  {
    id: 'tpl-order',
    title: 'ارسال سفارش',
    category: 'فروشگاه',
    body: '{سلام|با احترام} {نام}،\nسفارش شما با کد پیگیری {کد} ارسال شد. سپاس از خرید شما.',
    createdAt: 1700000000002,
    isBuiltIn: true,
  },
];

export const DEFAULT_GATEWAY_CONFIG: GatewayConfig = {
  presetId: 'custom',
  enabled: false,
  endpointUrl: '',
  method: 'POST',
  authHeaderName: 'Authorization',
  authHeaderValue: '',
  phoneField: 'receptor',
  messageField: 'message',
  extraJson: '{}',
};

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadContacts(): Contact[] {
  return safeParse<Contact[]>(localStorage.getItem(STORAGE_KEYS.CONTACTS), []);
}

export function saveContacts(contacts: Contact[]): void {
  localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(contacts));
}

export function loadLists(): ContactList[] {
  const loaded = safeParse<ContactList[]>(localStorage.getItem(STORAGE_KEYS.LISTS), []);
  return loaded.length > 0 ? loaded : DEFAULT_LISTS;
}

export function saveLists(lists: ContactList[]): void {
  localStorage.setItem(STORAGE_KEYS.LISTS, JSON.stringify(lists));
}

export function loadTemplates(): SmsTemplate[] {
  const custom = safeParse<SmsTemplate[]>(localStorage.getItem(STORAGE_KEYS.TEMPLATES), []);
  if (custom.length === 0) return BUILTIN_TEMPLATES;
  return custom;
}

export function saveTemplates(templates: SmsTemplate[]): void {
  localStorage.setItem(STORAGE_KEYS.TEMPLATES, JSON.stringify(templates));
}

export function loadBlacklist(): BlacklistEntry[] {
  return safeParse<BlacklistEntry[]>(localStorage.getItem(STORAGE_KEYS.BLACKLIST), []);
}

export function saveBlacklist(entries: BlacklistEntry[]): void {
  localStorage.setItem(STORAGE_KEYS.BLACKLIST, JSON.stringify(entries));
}

export function loadCampaigns(): CampaignRecord[] {
  return safeParse<CampaignRecord[]>(localStorage.getItem(STORAGE_KEYS.CAMPAIGNS), []);
}

export function saveCampaigns(campaigns: CampaignRecord[]): void {
  localStorage.setItem(STORAGE_KEYS.CAMPAIGNS, JSON.stringify(campaigns.slice(0, 100)));
}

export function loadGatewayConfig(): GatewayConfig {
  return {
    ...DEFAULT_GATEWAY_CONFIG,
    ...safeParse<Partial<GatewayConfig>>(localStorage.getItem(STORAGE_KEYS.GATEWAY), {}),
  };
}

export function saveGatewayConfig(config: GatewayConfig): void {
  localStorage.setItem(STORAGE_KEYS.GATEWAY, JSON.stringify(config));
}

export function loadTheme(): 'light' | 'dark' {
  const stored = localStorage.getItem(STORAGE_KEYS.THEME);
  if (stored === 'dark' || stored === 'light') return stored;
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  localStorage.setItem(STORAGE_KEYS.THEME, theme);
}

export function loadAndroidSmsSeparator(): AndroidSmsSeparator {
  const stored = localStorage.getItem(STORAGE_KEYS.ANDROID_SEP);
  return stored === ';' ? ';' : ',';
}

export function saveAndroidSmsSeparator(sep: AndroidSmsSeparator): void {
  localStorage.setItem(STORAGE_KEYS.ANDROID_SEP, sep);
}

export function clampUiScale(val: number): number {
  if (!Number.isFinite(val)) return 100;
  return Math.min(135, Math.max(85, Math.round(val)));
}

export function loadUiScale(): number {
  const raw = localStorage.getItem(STORAGE_KEYS.UI_SCALE);
  if (!raw) return 100;
  return clampUiScale(Number(raw));
}

export function saveUiScale(scale: number): void {
  localStorage.setItem(STORAGE_KEYS.UI_SCALE, String(clampUiScale(scale)));
}

export function applyUiScale(scale: number): void {
  if (typeof document === 'undefined') return;
  document.documentElement.style.fontSize = `${clampUiScale(scale)}%`;
}

export function clampBatchSize(val: number): number {
  if (!Number.isFinite(val)) return 10;
  return Math.min(50, Math.max(1, Math.round(val)));
}

export function loadBatchSize(): number {
  const raw = localStorage.getItem(STORAGE_KEYS.BATCH_SIZE);
  if (!raw) return 10;
  return clampBatchSize(Number(raw));
}

export function saveBatchSize(size: number): void {
  localStorage.setItem(STORAGE_KEYS.BATCH_SIZE, String(clampBatchSize(size)));
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
