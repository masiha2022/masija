import { GatewayConfig } from '../types';

export interface GatewayPreset {
  id: string;
  name: string;
  config: Partial<GatewayConfig>;
  tokenHint: string;
}

export const GATEWAY_PRESETS: GatewayPreset[] = [
  {
    id: 'kavenegar',
    name: 'کاوه‌نگار',
    tokenHint: 'API Key را در آدرس جایگزین YOUR_API_KEY کنید',
    config: {
      endpointUrl: 'https://api.kavenegar.com/v1/YOUR_API_KEY/sms/send.json',
      method: 'GET',
      authHeaderName: '',
      authHeaderValue: '',
      phoneField: 'receptor',
      messageField: 'message',
      extraJson: '{"sender": "10004346"}',
    },
  },
  {
    id: 'melipayamak',
    name: 'ملی‌پیامک',
    tokenHint: 'کد کاربری/توکن را در تنظیمات جایگذاری کنید',
    config: {
      endpointUrl: 'https://rest.payamak-panel.com/api/SendSMS/SendSMS',
      method: 'POST',
      authHeaderName: 'Authorization',
      authHeaderValue: '',
      phoneField: 'to',
      messageField: 'text',
      extraJson: '{"username": "", "password": "", "from": ""}',
    },
  },
  {
    id: 'farazsms',
    name: 'فراز اس‌ام‌اس / مدیانا',
    tokenHint: 'کلید API را در هدر قرار دهید',
    config: {
      endpointUrl: 'https://api2.ippanel.com/api/v1/sms/send/webservice/single',
      method: 'POST',
      authHeaderName: 'apikey',
      authHeaderValue: '',
      phoneField: 'recipient',
      messageField: 'message',
      extraJson: '{"sender": "+983000505"}',
    },
  },
  {
    id: 'custom',
    name: 'درگاه سفارشی (Webhook)',
    tokenHint: 'تنظیمات دلخواه وب‌هوک',
    config: {
      endpointUrl: '',
      method: 'POST',
      authHeaderName: 'Authorization',
      authHeaderValue: '',
      phoneField: 'receptor',
      messageField: 'message',
      extraJson: '{}',
    },
  },
];
