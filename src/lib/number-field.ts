import { formatNumber } from './format';

/**
 * What a stepper holds: a whole number (기간), a percent with one decimal (연 수익률),
 * a won amount (매달 투자), or a calendar year (연도).
 */
export type NumberKind = 'integer' | 'percent' | 'won' | 'year';

export type NumberField = {
  kind: NumberKind;
  min: number;
  max: number;
  /** One press of − or +, or ArrowUp/ArrowDown. */
  step: number;
  /** PageUp/PageDown. */
  bigStep: number;
};

/**
 * The result of reading typed text. `value` is what to keep: the typed number, the nearest
 * bound when it was out of range, or the previous value when there was nothing to read.
 */
export type Commit =
  | { kind: 'ok'; value: number }
  | { kind: 'clamped'; value: number }
  | { kind: 'empty'; value: number }
  | { kind: 'invalid'; value: number };

const DECIMALS: Record<NumberKind, number> = { integer: 0, percent: 1, won: 0, year: 0 };
// Units a person may type along with the number; they are shown outside the field.
const UNIT: Record<NumberKind, RegExp> = { integer: /년$/, percent: /%$/, won: /원$/, year: /년말?$/ };
const MULTIPLIER: Record<string, number> = { 만: 1e4, 억: 1e8 };

// -0 + 0 is 0, so a rounded "-0.04" never shows as "-0".
const round = (n: number, decimals: number) => Math.round(n * 10 ** decimals) / 10 ** decimals + 0;

export function clampTo(n: number, field: NumberField): number {
  return Math.min(field.max, Math.max(field.min, n));
}

/** The editable text for a value, without its unit: "7.5", "500,000", "2036". */
export function editText(value: number, field: NumberField): string {
  if (field.kind === 'won') return formatNumber(value);
  if (field.kind === 'percent') return String(round(value, 1));
  return String(value);
}

/**
 * Reads what was typed. Commas, spaces and the field's unit are ignored; full-width digits
 * and the − sign are read as ASCII; won also takes 만/억 ("50만"). A percent keeps one decimal.
 */
export function parseNumberText(text: string, field: NumberField, previous: number): Commit {
  const t = text.normalize('NFKC').replace(/[\s,]/g, '').replace(/[−–]/g, '-').replace(UNIT[field.kind], '');
  if (t === '') return { kind: 'empty', value: previous };
  let n: number | null = null;
  if (field.kind === 'won') {
    const m = /^(-?\d+(?:\.\d+)?)(만|억)?$/.exec(t);
    if (m) n = Math.round(Number(m[1]) * (m[2] ? MULTIPLIER[m[2]] : 1));
  } else if (field.kind === 'percent') {
    if (/^-?(\d+(\.\d*)?|\.\d+)$/.test(t)) n = round(Number(t), DECIMALS.percent);
  } else if (/^-?\d+$/.test(t)) {
    n = Number(t);
  }
  if (n === null || !Number.isFinite(n)) return { kind: 'invalid', value: previous };
  const kept = clampTo(n, field);
  return kept === n ? { kind: 'ok', value: n } : { kind: 'clamped', value: kept };
}

/** One step up or down from `value`, kept within the bounds. */
export function stepBy(value: number, field: NumberField, by: number): number {
  return clampTo(round(value + by, DECIMALS[field.kind]), field);
}

/** The spinbutton keys: arrows step, Page keys step further, Home and End go to the bounds. Null for any other key. */
export function keyTarget(key: string, value: number, field: NumberField): number | null {
  switch (key) {
    case 'ArrowUp':
      return stepBy(value, field, field.step);
    case 'ArrowDown':
      return stepBy(value, field, -field.step);
    case 'PageUp':
      return stepBy(value, field, field.bigStep);
    case 'PageDown':
      return stepBy(value, field, -field.bigStep);
    case 'Home':
      return field.min;
    case 'End':
      return field.max;
    default:
      return null;
  }
}

/**
 * Digits as zeros, as wide as the widest value the field usually shows, so the field keeps
 * one width while its value changes. Won stops at eight digits; longer amounts scroll.
 */
export function widestText(field: NumberField): string {
  const longest = [field.min, field.max]
    .map((v) => editText(v, field))
    .reduce((a, b) => (b.length > a.length ? b : a))
    .replace(/\d/g, '0');
  if (field.kind === 'won') return longest.length > 10 ? '00,000,000' : longest;
  return field.kind === 'percent' ? `${longest}.0` : longest;
}
