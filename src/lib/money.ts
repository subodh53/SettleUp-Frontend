/**
 * Formats integer cents as viewer-locale currency text, e.g. de-DE EUR
 * "1.234,56 €" or en-US EUR "€1,234.56".
 */
export function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
  }).format(cents / 100);
}

/**
 * Formats integer cents as a viewer-locale plain number with exactly 2
 * fraction digits and no currency symbol (for pre-filling amount inputs).
 * The output round-trips through parseAmountToCents for cents >= 0.
 */
export function formatAmountForInput(cents: number): string {
  return new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

function isThousandsGrouped(value: string, separator: string): boolean {
  if (!value) {
    return false;
  }
  const escaped = separator === '.' ? '\\.' : separator;
  return new RegExp(`^\\d{1,3}(${escaped}\\d{3})+$`).test(value);
}

/**
 * Converts digit strings to cents using integer (BigInt) string math only —
 * never float multiplication, so there is no float drift.
 * `fractionDigits` must be '' (whole units), or 1-2 digits (right-padded
 * to 2). Returns null if the result exceeds Number.MAX_SAFE_INTEGER.
 */
function digitsToCents(
  integerDigits: string,
  fractionDigits: string,
): number | null {
  if (!/^\d+$/.test(integerDigits)) {
    return null;
  }
  if (fractionDigits !== '' && !/^\d{1,2}$/.test(fractionDigits)) {
    return null;
  }
  const fraction = (fractionDigits + '00').slice(0, 2);
  const cents = BigInt(integerDigits) * 100n + BigInt(fraction || '0');
  if (cents > BigInt(Number.MAX_SAFE_INTEGER)) {
    return null;
  }
  return Number(cents);
}

/**
 * Parses a user-typed amount into integer cents, or null when invalid.
 *
 * Accepted forms (after trimming; internal spaces / non-breaking spaces are
 * treated as thousands separators so fr-FR style "1 234,56" also parses):
 * - Both separators present: the LAST one is the decimal separator, the
 *   other is a thousands separator regardless of grouping strictness.
 *   '1.234,56' -> 123456, '1,234.56' -> 123456. Fraction must be 1-2 digits.
 * - Only ',' or only '.':
 *   - Valid thousands grouping ('1.234', '1,234,567', '1.234.567') is a
 *     whole-unit integer: '1.234' -> 123400.
 *   - A single separator followed by 1-2 digits is decimal:
 *     '1234.56' -> 123456, '12,5' -> 1250.
 *   - Multiple separators whose last group has 1-2 digits and whose integer
 *     part is valid thousands grouping is decimal with thousands separators:
 *     '1.234.56' -> 123456.
 *   - Anything else (e.g. '1234.567' — 3 fraction digits but invalid
 *     thousands grouping, '1.2345', trailing separator) -> null.
 * - No separator: bare integer, '1234' -> 123400.
 * - An optional leading '+' is allowed. Empty/whitespace-only input, a
 *   leading '-', any non-digit characters (including currency symbols),
 *   a missing integer part (',56'), and excess precision (>2 fraction
 *   digits that are not a thousands group) all return null. No rounding.
 */
export function parseAmountToCents(input: string): number | null {
  if (typeof input !== 'string') {
    return null;
  }
  let s = input.trim().replace(/[\s\u00A0\u202F\u2009]/g, '');
  if (s.startsWith('+')) {
    s = s.slice(1);
  }
  if (!s || s.startsWith('-') || !/^[\d.,]+$/.test(s)) {
    return null;
  }

  const hasComma = s.includes(',');
  const hasDot = s.includes('.');

  // Both separators: last-seen one is decimal, the other is thousands.
  if (hasComma && hasDot) {
    const decimalSep = s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.';
    const thousandsSep = decimalSep === ',' ? '.' : ',';
    const splitAt = s.lastIndexOf(decimalSep);
    const integerPart = s.slice(0, splitAt).split(thousandsSep).join('');
    const fractionPart = s.slice(splitAt + 1);
    if (integerPart.includes(decimalSep)) {
      return null;
    }
    return digitsToCents(integerPart, fractionPart);
  }

  // Single separator type.
  const sep = hasComma ? ',' : hasDot ? '.' : null;
  if (sep === null) {
    return digitsToCents(s, '');
  }

  // Whole-unit thousands grouping, e.g. '1.234' or '1,234,567'.
  if (isThousandsGrouped(s, sep)) {
    return digitsToCents(s.split(sep).join(''), '');
  }

  const parts = s.split(sep);
  const fractionPart = parts[parts.length - 1] ?? '';
  const integerPart = parts.slice(0, -1).join(sep);

  // Decimal separator: 1-2 fraction digits. With multiple separators the
  // integer part must itself be valid thousands grouping (e.g. '1.234.56').
  if (/^\d{1,2}$/.test(fractionPart)) {
    if (parts.length === 2) {
      return digitsToCents(integerPart, fractionPart);
    }
    if (isThousandsGrouped(integerPart, sep)) {
      return digitsToCents(integerPart.split(sep).join(''), fractionPart);
    }
  }
  return null;
}
