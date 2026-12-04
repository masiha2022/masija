import { AndroidSmsSeparator, CampaignRecord, Contact, DevicePlatform } from '../types';

const GSM7_BASIC = new Set(
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ\x1BÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà"
);
const GSM7_EXTENDED = new Set('^{}\\[~]|€');

export interface SmsAnalysis {
  encoding: 'GSM-7' | 'UCS-2';
  length: number;
  segments: number;
  limitPerSegment: number;
  remainingInSegment: number;
}

export function analyzeSmsText(text: string): SmsAnalysis {
  if (!text) {
    return {
      encoding: 'UCS-2',
      length: 0,
      segments: 0,
      limitPerSegment: 70,
      remainingInSegment: 70,
    };
  }

  let isGsm7 = true;
  let gsmSeptets = 0;

  for (const ch of text) {
    if (GSM7_BASIC.has(ch)) {
      gsmSeptets += 1;
    } else if (GSM7_EXTENDED.has(ch)) {
      gsmSeptets += 2;
    } else {
      isGsm7 = false;
      break;
    }
  }

  if (isGsm7) {
    const length = gsmSeptets;
    if (length <= 160) {
      return {
        encoding: 'GSM-7',
        length,
        segments: 1,
        limitPerSegment: 160,
        remainingInSegment: 160 - length,
      };
    }
    const segments = Math.ceil(length / 153);
    return {
      encoding: 'GSM-7',
      length,
      segments,
      limitPerSegment: 153,
      remainingInSegment: segments * 153 - length,
    };
  }

  const length = text.length;
  if (length <= 70) {
    return {
      encoding: 'UCS-2',
      length,
      segments: 1,
      limitPerSegment: 70,
      remainingInSegment: 70 - length,
    };
  }
  const segments = Math.ceil(length / 67);
  return {
    encoding: 'UCS-2',
    length,
    segments,
    limitPerSegment: 67,
    remainingInSegment: segments * 67 - length,
  };
}

export function resolveSpintax(text: string, seedIndex = 0): string {
  let groupCounter = 0;
  return text.replace(/\{([^{}]*\|[^{}]*)\}/g, (_match, inner: string) => {
    const options = inner.split('|').map((o) => o.trim()).filter(Boolean);
    if (options.length === 0) return '';
    const pickIdx = Math.abs(seedIndex + groupCounter++) % options.length;
    return options[pickIdx];
  });
}

export function renderPersonalizedMessage(
  template: string,
  contact: Pick<Contact, 'name' | 'phone' | 'customField'>,
  seedIndex = 0
): string {
  const fullName = contact.name?.trim() || 'دوست گرامی';
  const firstName = fullName.split(/\s+/)[0] || fullName;
  const customVal = contact.customField?.trim() || '';

  const withTokens = template
    .replace(/\{نام_کوچک\}|\{first_name\}/gi, firstName)
    .replace(/\{نام\}|\{name\}/gi, fullName)
    .replace(/\{شماره\}|\{phone\}/gi, contact.phone)
    .replace(/\{کد\}|\{مقدار\}|\{custom\}/gi, customVal);

  return resolveSpintax(withTokens, seedIndex);
}

export function hasPersonalizationTokens(template: string): boolean {
  return (
    /\{(نام_کوچک|نام|شماره|کد|مقدار|first_name|name|phone|custom)\}/i.test(template) ||
    /\{[^{}]*\|[^{}]*\}/.test(template)
  );
}

export function detectMobilePlatform(): DevicePlatform {
  if (typeof navigator === 'undefined') return 'android';
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/i.test(ua)) return 'ios';
  return 'android';
}

export function buildNativeSmsUri(
  phones: string[],
  body: string,
  platform: DevicePlatform,
  androidSeparator: AndroidSmsSeparator = ','
): string {
  const cleanPhones = phones.map((p) => p.trim()).filter(Boolean);
  const encodedBody = encodeURIComponent(body);
  if (cleanPhones.length === 0) return '#';

  if (platform === 'ios') {
    if (cleanPhones.length === 1) {
      return `sms:${cleanPhones[0]}&body=${encodedBody}`;
    }
    return `sms:/open?addresses=${cleanPhones.join(',')}&body=${encodedBody}`;
  }

  return `sms:${cleanPhones.join(androidSeparator)}?body=${encodedBody}`;
}

export function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error || new Error('File read error'));
    reader.readAsText(file, 'utf-8');
  });
}

export async function copyTextSafe(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to execCommand below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function formatJalaliDateTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleString();
  }
}

export function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(val: string): string {
  const safe = val.replace(/"/g, '""');
  return `"${safe}"`;
}

export function exportContactsCsv(contacts: Contact[], filename = 'contacts.csv') {
  const header = ['نام', 'شماره موبایل', 'اپراتور', 'کد/مقدار سفارشی', 'یادداشت'].map(escapeCsvCell).join(',');
  const rows = contacts.map((c) =>
    [c.name || '', c.phone, c.operator, c.customField || '', c.note || '']
      .map(escapeCsvCell)
      .join(',')
  );
  const csv = '\uFEFF' + [header, ...rows].join('\r\n');
  triggerFileDownload(filename, csv, 'text/csv;charset=utf-8;');
}

export function exportContactsTxt(contacts: Contact[], filename = 'numbers.txt') {
  const content = contacts.map((c) => c.phone).join('\n');
  triggerFileDownload(filename, content, 'text/plain;charset=utf-8;');
}

export function exportContactsVcf(contacts: Contact[], filename = 'contacts.vcf') {
  const cards = contacts.map((c) => {
    const fn = c.name?.trim() || c.phone;
    return [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${fn}`,
      `TEL;TYPE=CELL:${c.phone}`,
      c.note ? `NOTE:${c.note}` : '',
      'END:VCARD',
    ]
      .filter(Boolean)
      .join('\r\n');
  });
  triggerFileDownload(filename, cards.join('\r\n'), 'text/vcard;charset=utf-8;');
}

export function exportCampaignCsv(campaign: CampaignRecord) {
  const statusMap: Record<string, string> = {
    sent: 'ارسال شده',
    pending: 'در انتظار',
    skipped: 'رد شده',
    failed: 'ناموفق',
  };
  const header = ['نام', 'شماره', 'وضعیت', 'متن پیامک'].map(escapeCsvCell).join(',');
  const rows = campaign.items.map((item) =>
    [item.name || '', item.phone, statusMap[item.status] || item.status, item.renderedBody]
      .map(escapeCsvCell)
      .join(',')
  );
  const csv = '\uFEFF' + [header, ...rows].join('\r\n');
  triggerFileDownload(`campaign-${campaign.id.slice(0, 6)}.csv`, csv, 'text/csv;charset=utf-8;');
}
