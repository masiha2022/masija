import { ParsedContactCandidate } from '../types';

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function toEnglishDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
}

export function normalizePhoneNumber(raw: string): string {
  let cleaned = toEnglishDigits(raw).trim();
  // Keep leading + if present, remove all other non-digits
  const hasPlus = cleaned.startsWith('+');
  cleaned = cleaned.replace(/[^\d]/g, '');

  if (!cleaned) return '';

  if (hasPlus) {
    cleaned = '+' + cleaned;
  }

  // Convert 0098 or +98 or 989... to local 09...
  if (cleaned.startsWith('+98')) {
    const rest = cleaned.slice(3);
    if (rest.startsWith('9') && rest.length === 10) {
      return '0' + rest;
    }
    if (rest.startsWith('09') && rest.length === 11) {
      return rest;
    }
    return '0' + rest;
  }

  if (cleaned.startsWith('0098')) {
    const rest = cleaned.slice(4);
    if (rest.startsWith('9') && rest.length === 10) {
      return '0' + rest;
    }
    return '0' + rest;
  }

  if (cleaned.startsWith('98') && cleaned.length === 12 && cleaned[2] === '9') {
    return '0' + cleaned.slice(2);
  }

  // Missing leading 0 on 10-digit Iranian mobile: 9123456789 -> 09123456789
  if (cleaned.startsWith('9') && cleaned.length === 10) {
    return '0' + cleaned;
  }

  // International 00 prefix
  if (cleaned.startsWith('00') && cleaned.length > 8) {
    return '+' + cleaned.slice(2);
  }

  return cleaned;
}

export function detectOperatorAndType(normalized: string): {
  isValid: boolean;
  phoneType: 'mobile' | 'landline' | 'international' | 'invalid';
  operator: string;
} {
  if (!normalized) {
    return { isValid: false, phoneType: 'invalid', operator: 'نامعتبر' };
  }

  // Iranian mobile: 09XXXXXXXXX (11 digits)
  if (/^09\d{9}$/.test(normalized)) {
    const prefix4 = normalized.slice(0, 4);
    const prefix3 = normalized.slice(0, 3);

    // Hamrah-e Aval
    if (
      (prefix3 === '091') ||
      ['0990', '0991', '0992', '0993', '0994', '0996'].includes(prefix4)
    ) {
      return { isValid: true, phoneType: 'mobile', operator: 'همراه اول' };
    }

    // Irancell
    if (
      ['0900', '0901', '0902', '0903', '0904', '0905', '0930', '0933', '0935', '0936', '0937', '0938', '0939', '0941'].includes(prefix4)
    ) {
      return { isValid: true, phoneType: 'mobile', operator: 'ایرانسل' };
    }

    // Rightel
    if (['0920', '0921', '0922', '0923'].includes(prefix4)) {
      return { isValid: true, phoneType: 'mobile', operator: 'رایتل' };
    }

    // Shatel / Samantel / Aptel
    if (prefix4 === '0998') {
      return { isValid: true, phoneType: 'mobile', operator: 'شاتل موبایل' };
    }
    if (prefix4 === '0999') {
      return { isValid: true, phoneType: 'mobile', operator: 'اپراتور مجازی' };
    }

    return { isValid: true, phoneType: 'mobile', operator: 'موبایل ایران' };
  }

  // International phone: + followed by 8 to 15 digits
  if (/^\+[1-9]\d{7,14}$/.test(normalized)) {
    return { isValid: true, phoneType: 'international', operator: 'بین‌المللی' };
  }

  // Iranian landline: 0[1-8]XXXXXXXXX (11 digits)
  if (/^0[1-8]\d{9}$/.test(normalized)) {
    return { isValid: false, phoneType: 'landline', operator: 'تلفن ثابت' };
  }

  return { isValid: false, phoneType: 'invalid', operator: 'فرمت نامعتبر' };
}

export function buildCandidate(
  rawPhone: string,
  name = '',
  customField = '',
  note = ''
): ParsedContactCandidate {
  const normalizedPhone = normalizePhoneNumber(rawPhone);
  const { isValid, phoneType, operator } = detectOperatorAndType(normalizedPhone);
  return {
    name: name.trim(),
    phone: normalizedPhone || toEnglishDigits(rawPhone).trim(),
    normalizedPhone,
    customField: customField.trim() || undefined,
    note: note.trim() || undefined,
    isValid,
    phoneType,
    operator,
  };
}

export function parseBulkText(rawText: string): {
  candidates: ParsedContactCandidate[];
  duplicateInInput: number;
} {
  const text = toEnglishDigits(rawText);
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const candidates: ParsedContactCandidate[] = [];
  const seen = new Set<string>();
  let duplicateInInput = 0;

  // Phone regex: matches +98..., 0098..., 09..., 9XXXXXXXXX, or international +...
  const phonePattern = /(?:\+?\d[\d\s\-().]{7,16}\d)/g;

  for (const line of lines) {
    // Check if line has structured separator (comma, semicolon, tab)
    const delimiterMatch = line.split(/[,\t;|]+/).map((s) => s.trim());

    if (delimiterMatch.length >= 2) {
      // Find which segment contains a phone number
      let phoneSegIdx = -1;
      let extractedPhone = '';
      for (let i = 0; i < delimiterMatch.length; i++) {
        const norm = normalizePhoneNumber(delimiterMatch[i]);
        const check = detectOperatorAndType(norm);
        if (check.isValid || /^\d{8,15}$/.test(norm)) {
          phoneSegIdx = i;
          extractedPhone = delimiterMatch[i];
          break;
        }
      }

      if (phoneSegIdx !== -1) {
        const otherSegs = delimiterMatch.filter((_, idx) => idx !== phoneSegIdx && _ !== '');
        const name = otherSegs[0] || '';
        const customField = otherSegs[1] || '';
        const note = otherSegs[2] || '';
        const candidate = buildCandidate(extractedPhone, name, customField, note);
        if (candidate.normalizedPhone) {
          if (seen.has(candidate.normalizedPhone)) {
            duplicateInInput++;
          } else {
            seen.add(candidate.normalizedPhone);
            candidates.push(candidate);
          }
          continue;
        }
      }
    }

    // Fallback: extract all phone numbers from the line (e.g. "علی رضایی 09123456789" or unstructured list)
    const matches = line.match(phonePattern);
    if (matches && matches.length > 0) {
      if (matches.length === 1) {
        const rawMatch = matches[0];
        const remainingName = line
          .replace(rawMatch, '')
          .replace(/^[\s:\-–—•]+|[\s:\-–—•]+$/g, '')
          .trim();
        const candidate = buildCandidate(rawMatch, remainingName);
        if (candidate.normalizedPhone) {
          if (seen.has(candidate.normalizedPhone)) {
            duplicateInInput++;
          } else {
            seen.add(candidate.normalizedPhone);
            candidates.push(candidate);
          }
        }
      } else {
        for (const m of matches) {
          const candidate = buildCandidate(m);
          if (candidate.normalizedPhone) {
            if (seen.has(candidate.normalizedPhone)) {
              duplicateInInput++;
            } else {
              seen.add(candidate.normalizedPhone);
              candidates.push(candidate);
            }
          }
        }
      }
    } else if (line.length >= 4 && /\d/.test(line)) {
      // Single invalid token the user typed explicitly on a line
      const candidate = buildCandidate(line);
      if (candidate.phone && !seen.has(candidate.phone)) {
        seen.add(candidate.phone);
        candidates.push(candidate);
      }
    }
  }

  return { candidates, duplicateInInput };
}

function decodeQuotedPrintableUtf8(input: string): string {
  // Join soft line breaks (= at end of line)
  const unfolded = input.replace(/=\r?\n/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < unfolded.length; i++) {
    if (unfolded[i] === '=' && i + 2 < unfolded.length && /^[0-9A-Fa-f]{2}$/.test(unfolded.slice(i + 1, i + 3))) {
      bytes.push(parseInt(unfolded.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      const code = unfolded.charCodeAt(i);
      bytes.push(code);
    }
  }
  try {
    return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
  } catch {
    return input;
  }
}

export function parseVcfContent(vcfText: string): ParsedContactCandidate[] {
  // Unfold RFC 2425 / 6350 folded lines (CRLF + space/tab), preserving QP soft breaks
  const rawCards = vcfText.split(/BEGIN:VCARD/i).slice(1);
  const results: ParsedContactCandidate[] = [];
  const seen = new Set<string>();

  for (const card of rawCards) {
    // Handle QP continuation before standard line unfolding
    const lines = card.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);

    let fullName = '';
    const phones: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      if (/END:VCARD/i.test(line)) break;

      // Support Quoted-Printable multiline values ending with =
      while (line.endsWith('=') && i + 1 < lines.length) {
        i++;
        line = line.slice(0, -1) + lines[i];
      }

      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;

      const keyPart = line.slice(0, colonIdx).toUpperCase();
      let valPart = line.slice(colonIdx + 1).trim();

      if (keyPart.includes('ENCODING=QUOTED-PRINTABLE')) {
        valPart = decodeQuotedPrintableUtf8(valPart);
      }

      if (keyPart === 'FN' || keyPart.startsWith('FN;')) {
        fullName = valPart;
      } else if ((keyPart === 'N' || keyPart.startsWith('N;')) && !fullName) {
        const parts = valPart.split(';').map((p) => p.trim()).filter(Boolean);
        if (parts.length > 0) {
          fullName = parts.reverse().join(' ');
        }
      } else if (keyPart === 'TEL' || keyPart.startsWith('TEL;')) {
        if (valPart) phones.push(valPart);
      }
    }

    for (const phone of phones) {
      const candidate = buildCandidate(phone, fullName);
      if (candidate.normalizedPhone && !seen.has(candidate.normalizedPhone)) {
        seen.add(candidate.normalizedPhone);
        results.push(candidate);
      }
    }
  }

  return results;
}

export function parseCsvOrTxtContent(content: string): {
  candidates: ParsedContactCandidate[];
  duplicateInInput: number;
} {
  const cleanContent = content.replace(/^\uFEFF/, '');
  const lines = cleanContent.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return { candidates: [], duplicateInInput: 0 };

  // Check if first row looks like header
  const firstLower = lines[0].toLowerCase();
  const hasHeader =
    /(name|phone|mobile|tel|نام|شماره|تلفن|موبایل)/.test(firstLower) &&
    !/\d{7,}/.test(firstLower);

  const dataLines = hasHeader ? lines.slice(1) : lines;
  return parseBulkText(dataLines.join('\n'));
}

export function generatePhoneRange(
  prefix: string,
  startNumber: number,
  count: number
): ParsedContactCandidate[] {
  const safeCount = Math.min(Math.max(1, count), 500);
  const cleanPrefix = toEnglishDigits(prefix).replace(/[^\d+]/g, '');
  const results: ParsedContactCandidate[] = [];

  for (let i = 0; i < safeCount; i++) {
    const numStr = String(startNumber + i);
    const full = cleanPrefix + numStr;
    results.push(buildCandidate(full));
  }

  return results;
}
