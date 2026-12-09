// The amount field's calculator: "12,000+3,500×2" → 19000. A tiny recursive-free
// parser over numbers and + − × ÷ with the usual precedence. No eval, no
// parentheses, no unary minus: amounts are positive by construction.

export type Operator = '+' | '−' | '×' | '÷';
export const OPERATORS: readonly Operator[] = ['+', '−', '×', '÷'];

/** Every glyph a keyboard may produce for an operator, to the one we show. */
const OPERATOR_GLYPHS: Record<string, Operator> = {
  '+': '+',
  '＋': '+',
  '-': '−',
  '−': '−',
  '－': '−',
  '*': '×',
  '×': '×',
  x: '×',
  X: '×',
  '/': '÷',
  '÷': '÷',
};

export type AmountError = 'empty' | 'invalid' | 'incomplete' | 'divideByZero' | 'negative';
export type AmountResult = { value: number; isExpression: boolean } | { error: AmountError };

type Token = { n: number } | { op: Operator };

function tokenize(text: string): Token[] | null {
  const s = text.replace(/[\s,원₩]/g, '');
  const tokens: Token[] = [];
  let i = 0;
  while (i < s.length) {
    const num = /^\d+(\.\d+)?/.exec(s.slice(i));
    if (num) {
      tokens.push({ n: Number(num[0]) });
      i += num[0].length;
      continue;
    }
    const op = OPERATOR_GLYPHS[s[i]];
    if (!op) return null;
    tokens.push({ op });
    i += 1;
  }
  return tokens;
}

/**
 * Evaluates what the user typed. `partial` is for the live preview while typing:
 * a trailing operator ("12,000+") is ignored instead of reported as incomplete.
 * The result is rounded to whole won.
 */
export function evaluateAmount(text: string, { partial = false } = {}): AmountResult {
  const tokens = tokenize(text);
  if (tokens === null) return { error: 'invalid' };
  if (partial && tokens.length > 0 && 'op' in tokens[tokens.length - 1]) tokens.pop();
  if (tokens.length === 0) return { error: 'empty' };
  // Must alternate number, operator, number, … and end on a number.
  for (let k = 0; k < tokens.length; k++) if ('n' in tokens[k] !== (k % 2 === 0)) return { error: 'invalid' };
  if (tokens.length % 2 === 0) return { error: 'incomplete' };

  // × and ÷ bind tighter: fold them into terms, then add the terms up.
  const terms: number[] = [(tokens[0] as { n: number }).n];
  const signs: (1 | -1)[] = [1];
  for (let k = 1; k < tokens.length; k += 2) {
    const op = (tokens[k] as { op: Operator }).op;
    const n = (tokens[k + 1] as { n: number }).n;
    if (op === '×') terms[terms.length - 1] *= n;
    else if (op === '÷') {
      if (n === 0) return { error: 'divideByZero' };
      terms[terms.length - 1] /= n;
    } else {
      terms.push(n);
      signs.push(op === '+' ? 1 : -1);
    }
  }
  const value = Math.round(terms.reduce((acc, t, k) => acc + signs[k] * t, 0));
  if (!Number.isFinite(value)) return { error: 'invalid' };
  if (value < 0) return { error: 'negative' };
  return { value, isExpression: tokens.length > 1 };
}

/**
 * Shows operators as + − × ÷ and regroups digits, keeping whatever is being typed. With
 * `group: false` (while the field has focus) digits and commas stay as typed.
 */
export function formatExpression(text: string, { group = true } = {}): string {
  let out = '';
  for (const ch of text.replace(group ? /[\s,원₩]/g : /[\s원₩]/g, '')) {
    const op = OPERATOR_GLYPHS[ch];
    if (op) out += op;
    else if (/[\d.]/.test(ch) || ch === ',') out += ch;
  }
  if (!group) return out;
  return out.replace(/\d+/g, (digits, offset: number, all: string) =>
    // Leave the fraction digits after a dot alone; drop leading zeros of whole parts.
    all[offset - 1] === '.' ? digits : digits.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ','),
  );
}
