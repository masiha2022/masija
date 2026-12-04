export type DevicePlatform = 'android' | 'ios';

export type AndroidSmsSeparator = ',' | ';';

export type ActiveTab = 'compose' | 'contacts' | 'templates' | 'history';

export interface Contact {
  id: string;
  name: string;
  phone: string;
  normalizedPhone: string;
  customField?: string;
  note?: string;
  listIds: string[];
  createdAt: number;
  isValid: boolean;
  phoneType: 'mobile' | 'landline' | 'international' | 'invalid';
  operator: string;
}

export interface ContactList {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  updatedAt: number;
}

export interface SmsTemplate {
  id: string;
  title: string;
  category: string;
  body: string;
  createdAt: number;
  isBuiltIn?: boolean;
}

export interface BlacklistEntry {
  id: string;
  phone: string;
  reason?: string;
  createdAt: number;
}

export type CampaignRecipientStatus = 'pending' | 'sent' | 'skipped' | 'failed';

export interface CampaignItem {
  id: string;
  contactId?: string;
  name: string;
  phone: string;
  customField?: string;
  renderedBody: string;
  status: CampaignRecipientStatus;
  updatedAt?: number;
}

export interface CampaignRecord {
  id: string;
  title: string;
  messageTemplate: string;
  listNames: string[];
  mode: 'native-batch' | 'native-queue' | 'gateway' | 'share';
  createdAt: number;
  totalCount?: number;
  sentCount?: number;
  items: CampaignItem[];
}

export interface GatewayConfig {
  presetId?: string;
  enabled: boolean;
  endpointUrl: string;
  method: 'POST' | 'GET';
  authHeaderName: string;
  authHeaderValue: string;
  phoneField: string;
  messageField: string;
  extraJson: string;
}

export interface ParsedContactCandidate {
  name: string;
  phone: string;
  normalizedPhone: string;
  customField?: string;
  note?: string;
  isValid: boolean;
  phoneType: 'mobile' | 'landline' | 'international' | 'invalid';
  operator: string;
}
