export interface CurrencyOption {
  code: string;
  label: string;
}

/**
 * Mirrors the canonical backend currency whitelist exactly (2-decimal
 * currencies only). Label is '<CODE> — <English name>'.
 */
export const CURRENCIES: CurrencyOption[] = [
  { code: 'EUR', label: 'EUR — Euro' },
  { code: 'USD', label: 'USD — US Dollar' },
  { code: 'GBP', label: 'GBP — Pound Sterling' },
  { code: 'CHF', label: 'CHF — Swiss Franc' },
  { code: 'SEK', label: 'SEK — Swedish Krona' },
  { code: 'NOK', label: 'NOK — Norwegian Krone' },
  { code: 'DKK', label: 'DKK — Danish Krone' },
  { code: 'PLN', label: 'PLN — Polish Zloty' },
  { code: 'CZK', label: 'CZK — Czech Koruna' },
  { code: 'RON', label: 'RON — Romanian Leu' },
  { code: 'CAD', label: 'CAD — Canadian Dollar' },
  { code: 'AUD', label: 'AUD — Australian Dollar' },
  { code: 'NZD', label: 'NZD — New Zealand Dollar' },
  { code: 'INR', label: 'INR — Indian Rupee' },
  { code: 'BRL', label: 'BRL — Brazilian Real' },
  { code: 'MXN', label: 'MXN — Mexican Peso' },
  { code: 'ZAR', label: 'ZAR — South African Rand' },
  { code: 'AED', label: 'AED — United Arab Emirates Dirham' },
  { code: 'SGD', label: 'SGD — Singapore Dollar' },
  { code: 'HKD', label: 'HKD — Hong Kong Dollar' },
  { code: 'TRY', label: 'TRY — Turkish Lira' },
  { code: 'THB', label: 'THB — Thai Baht' },
  { code: 'MYR', label: 'MYR — Malaysian Ringgit' },
  { code: 'PHP', label: 'PHP — Philippine Peso' },
  { code: 'SAR', label: 'SAR — Saudi Riyal' },
];

const TIMEZONE_TO_CURRENCY: Record<string, string> = {
  'Europe/Berlin': 'EUR',
  'Europe/Paris': 'EUR',
  'Europe/Madrid': 'EUR',
  'Europe/Rome': 'EUR',
  'Europe/Amsterdam': 'EUR',
  'Europe/London': 'GBP',
  'Europe/Zurich': 'CHF',
  'Europe/Stockholm': 'SEK',
  'Europe/Oslo': 'NOK',
  'Europe/Copenhagen': 'DKK',
  'Europe/Warsaw': 'PLN',
  'Europe/Prague': 'CZK',
  'Europe/Bucharest': 'RON',
  'America/New_York': 'USD',
  'America/Chicago': 'USD',
  'America/Los_Angeles': 'USD',
  'America/Toronto': 'CAD',
  'America/Mexico_City': 'MXN',
  'America/Sao_Paulo': 'BRL',
  'Australia/Sydney': 'AUD',
  'Pacific/Auckland': 'NZD',
  'Asia/Kolkata': 'INR',
  // Older IANA name for the same zone; some browsers report this spelling.
  'Asia/Calcutta': 'INR',
  'Asia/Dubai': 'AED',
  'Asia/Singapore': 'SGD',
  'Asia/Hong_Kong': 'HKD',
  'Asia/Istanbul': 'TRY',
  'Africa/Johannesburg': 'ZAR',
};

/**
 * Suggests a currency code from an IANA timezone. When `tz` is omitted the
 * viewer's timezone (via Intl) is used; an empty/unknown zone falls back to
 * 'EUR'.
 */
export function suggestCurrencyFromTimezone(tz?: string): string {
  const zone =
    tz === undefined
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : tz.trim();
  if (!zone) {
    return 'EUR';
  }
  return TIMEZONE_TO_CURRENCY[zone] ?? 'EUR';
}
