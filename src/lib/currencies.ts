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
  'Europe/Brussels': 'EUR',
  'Europe/Vienna': 'EUR',
  'Europe/Lisbon': 'EUR',
  'Europe/Dublin': 'EUR',
  'Europe/Helsinki': 'EUR',
  'Europe/Athens': 'EUR',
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
  'America/Denver': 'USD',
  'America/Phoenix': 'USD',
  'America/Anchorage': 'USD',
  'Pacific/Honolulu': 'USD',
  'America/Los_Angeles': 'USD',
  'America/Toronto': 'CAD',
  'America/Vancouver': 'CAD',
  'America/Winnipeg': 'CAD',
  'America/Halifax': 'CAD',
  'America/Mexico_City': 'MXN',
  'America/Sao_Paulo': 'BRL',
  'Australia/Sydney': 'AUD',
  'Australia/Melbourne': 'AUD',
  'Australia/Brisbane': 'AUD',
  'Australia/Perth': 'AUD',
  'Australia/Adelaide': 'AUD',
  'Pacific/Auckland': 'NZD',
  'Asia/Kolkata': 'INR',
  // Older IANA name for the same zone; some browsers report this spelling.
  'Asia/Calcutta': 'INR',
  'Asia/Dubai': 'AED',
  'Asia/Singapore': 'SGD',
  'Asia/Hong_Kong': 'HKD',
  'Asia/Istanbul': 'TRY',
  'Asia/Bangkok': 'THB',
  'Asia/Kuala_Lumpur': 'MYR',
  'Asia/Manila': 'PHP',
  'Asia/Riyadh': 'SAR',
  'Africa/Johannesburg': 'ZAR',
};

// Region (from the viewer's locale, e.g. IN from en-IN) to currency, for
// supported currencies only. Euro-area regions all map to EUR.
const REGION_TO_CURRENCY: Record<string, string> = {
  AT: 'EUR', BE: 'EUR', CY: 'EUR', DE: 'EUR', EE: 'EUR', ES: 'EUR', FI: 'EUR',
  FR: 'EUR', GR: 'EUR', HR: 'EUR', IE: 'EUR', IT: 'EUR', LT: 'EUR', LU: 'EUR',
  LV: 'EUR', MT: 'EUR', NL: 'EUR', PT: 'EUR', SI: 'EUR', SK: 'EUR',
  US: 'USD', GB: 'GBP', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK',
  PL: 'PLN', CZ: 'CZK', RO: 'RON', CA: 'CAD', AU: 'AUD', NZ: 'NZD',
  IN: 'INR', BR: 'BRL', MX: 'MXN', ZA: 'ZAR', AE: 'AED', SG: 'SGD',
  HK: 'HKD', TR: 'TRY', TH: 'THB', MY: 'MYR', PH: 'PHP', SA: 'SAR',
};

const SUPPORTED_CODES = new Set(CURRENCIES.map((c) => c.code));

function supportedCurrency(code: string | undefined): string | null {
  return code && SUPPORTED_CODES.has(code) ? code : null;
}

/**
 * Suggests a currency from the viewer's locale: the currency the browser
 * reports for its locale when available, otherwise the currency mapped
 * from the locale's region (e.g. IN from en-IN). Returns null when the
 * locale carries no supported currency (e.g. ja-JP, since JPY is not
 * supported yet).
 */
export function suggestCurrencyFromLocale(): string | null {
  try {
    const reported = supportedCurrency(
      new Intl.NumberFormat().resolvedOptions().currency,
    );
    if (reported) {
      return reported;
    }
    const locale = new Intl.NumberFormat().resolvedOptions().locale;
    let region: string | undefined;
    try {
      region = new Intl.Locale(locale).region;
    } catch {
      region = /-([A-Za-z]{2})\b/.exec(locale)?.[1]?.toUpperCase();
    }
    return region ? supportedCurrency(REGION_TO_CURRENCY[region]) : null;
  } catch {
    return null;
  }
}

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

/**
 * Default currency suggestion for a new viewer: locale first (so en-IN /
 * Asia/Calcutta both suggest INR), then timezone, then 'EUR'. The result
 * is only ever a pre-selected, editable dropdown value.
 */
export function suggestCurrency(): string {
  return suggestCurrencyFromLocale() ?? suggestCurrencyFromTimezone();
}
