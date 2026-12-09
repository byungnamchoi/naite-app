// The PDF report as one self-contained HTML document: semantic markup (headings, tables with
// th and scope, lang="ko"), print CSS, no scripts and no remote resources. Every piece of user
// text goes through `esc`. expo-print renders it on iOS and Android; the browser prints it on web.

import { CAN } from '@/config/data-sources';
import { toBase64, utf8Encode } from '@/domain/bytes';
import { categoryTotals, cashBalance, monthlyCashflow, netWorth } from '@/domain/cashflow';
import { entriesBetween } from '@/domain/csv';
import { daysInMonth, isoDate, monthKey, toISODate } from '@/domain/dates';
import { usdKrw } from '@/domain/fx';
import { sha256 } from '@/domain/pbkdf2';
import { holdings, tradeAmountKRW, valuation } from '@/domain/portfolio';
import type { Position } from '@/domain/portfolio';
import { taxonomy } from '@/domain/taxonomy';
import type { CategoryId, Entry, ISODate, LedgerData, MonthKey } from '@/domain/types';
import { formatDate, formatPct, formatPrice, formatQuantity, formatQuoteWhen, formatWon, formatYmd } from '@/lib/format';
import { ko } from '@/strings/ko';

export type ReportSpan = { kind: 'month'; year: number; month: number } | { kind: 'year'; year: number };
export type ReportData = Pick<LedgerData, 'entries' | 'instruments' | 'quotes' | 'fx' | 'settings' | 'categories' | 'tags'>;

export function reportRange(span: ReportSpan): { from: ISODate; to: ISODate; label: string; key: string } {
  if (span.kind === 'year')
    return { from: isoDate(span.year, 1, 1), to: isoDate(span.year, 12, 31), label: ko.report.year(span.year), key: String(span.year) };
  const m: MonthKey = monthKey(span.year, span.month);
  return {
    from: isoDate(span.year, span.month, 1),
    to: isoDate(span.year, span.month, daysInMonth(span.year, span.month)),
    label: ko.report.month(span.year, span.month),
    key: m,
  };
}

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** The numbers the report shows, from the domain's own functions. */
export function reportModel(data: ReportData, span: ReportSpan) {
  const range = reportRange(span);
  const entries = entriesBetween(data.entries, range.from, range.to);
  const flows = [...monthlyCashflow(entries).values()];
  const sum = (f: (x: (typeof flows)[number]) => number) => flows.reduce((a, x) => a + f(x), 0);
  const incomeBy = new Map<CategoryId, number>();
  for (const f of flows)
    for (const [id, v] of Object.entries(f.income)) incomeBy.set(id as CategoryId, (incomeBy.get(id as CategoryId) ?? 0) + (v ?? 0));
  const expenseBy = categoryTotals(entries.filter((e) => e.kind === 'expense'));
  const fx = usdKrw(data, CAN.fetchFx);
  const v = valuation(holdings(data.entries), data.quotes, fx?.rate ?? null);
  const cash = cashBalance(data.settings.openingCashKRW, data.entries);
  return {
    range,
    entries,
    totals: {
      income: sum((f) => f.incomeTotal),
      expense: sum((f) => f.expense),
      invested: sum((f) => f.invested),
      leftover: sum((f) => f.leftover),
    },
    incomeBy: [...incomeBy].sort((a, b) => b[1] - a[1]),
    expenseBy: [...expenseBy].sort((a, b) => b[1] - a[1]),
    valuation: v,
    cash,
    netWorth: netWorth(cash, v.valueKRW),
  };
}

const num = (s: string) => `<td class="num">${esc(s)}</td>`;

function pnlWords(amount: number, pct: number): string {
  const word = Math.round(amount) > 0 ? ko.money.gain : Math.round(amount) < 0 ? ko.money.loss : ko.money.noChange;
  return `${word} ${formatWon(amount, { sign: true })} (${formatPct(pct)})`;
}

/** Signed as on the 기록 tab: money in is +, money out is −. */
function entryRow(e: Entry, data: ReportData, tax: ReturnType<typeof taxonomy>): string {
  const tags = tax.tagsOf(e.tagIds).map((t) => t.name);
  let kind: string;
  let what: string;
  let amount: number;
  if (e.kind === 'trade') {
    kind = ko.tradeSide[e.side];
    what = `${data.instruments[e.symbol]?.name ?? e.symbol} ${formatQuantity(e.quantity)} × ${formatPrice(e.price, e.currency)}`;
    amount = (e.side === 'buy' ? -1 : 1) * tradeAmountKRW(e);
  } else {
    kind = ko.entryKind[e.kind];
    what = tax.categoryName(e.categoryId);
    amount = e.kind === 'income' ? e.amountKRW : -e.amountKRW;
  }
  const whatCell = tags.length ? `${what} · ${tags.join(', ')}` : what;
  return `<tr><td class="nowrap">${esc(formatDate(e.date))}</td><td>${esc(kind)}</td><td>${esc(whatCell)}</td><td>${esc(e.memo ?? '')}</td>${num(formatWon(amount, { sign: true }))}</tr>`;
}

function byCategoryTable(caption: string, rows: [CategoryId, number][], total: number, tax: ReturnType<typeof taxonomy>): string {
  if (rows.length === 0) return `<p class="note">${esc(caption)}: ${esc(ko.report.none)}</p>`;
  const body = rows.map(([id, v]) => `<tr><th scope="row">${esc(tax.categoryName(id))}</th>${num(formatWon(v))}</tr>`).join('');
  return `<table><caption>${esc(caption)}</caption><thead><tr><th scope="col">${esc(ko.report.category)}</th><th scope="col" class="num">${esc(ko.report.amount)}</th></tr></thead><tbody>${body}</tbody><tfoot><tr><th scope="row">${esc(ko.report.total)}</th>${num(formatWon(total))}</tr></tfoot></table>`;
}

function holdingsTable(positions: readonly Position[], data: ReportData): string {
  if (positions.length === 0) return `<p class="note">${esc(ko.report.noHoldings)}</p>`;
  const head = [ko.report.instrument, ko.report.quantity, ko.report.value, ko.report.pnl]
    .map((h, i) => `<th scope="col"${i ? ' class="num"' : ''}>${esc(h)}</th>`)
    .join('');
  const body = positions
    .map((p) => {
      const name = data.instruments[p.symbol]?.name ?? p.symbol;
      return `<tr><th scope="row">${esc(name)} <span class="sym">${esc(p.symbol)}</span></th>${num(formatQuantity(p.quantity))}${num(formatWon(p.valueKRW))}${num(pnlWords(p.unrealizedKRW, p.returnPct))}</tr>`;
    })
    .join('');
  return `<table class="holdings"><caption>${esc(ko.report.holdings)}</caption><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

/** "최근 시세 · 12/9 15:30 기준" for the newest price the report used. */
function quoteLine(data: ReportData): string {
  const latest = Object.values(data.quotes).reduce<(typeof data.quotes)[string] | null>(
    (a, q) => (a === null || q.asOf > a.asOf ? q : a),
    null,
  );
  return latest ? ko.report.quoteTime(ko.quoteSource[latest.source], formatQuoteWhen(latest)) : ko.report.noQuote;
}

export function reportHtml({
  data,
  span,
  now,
  copyright,
  zoom = 1,
}: {
  data: ReportData;
  span: ReportSpan;
  now: Date;
  copyright: string;
  /** How much to scale the page so A4 in millimetres fills one printed page (see PRINT_ZOOM). */
  zoom?: number;
}): string {
  const m = reportModel(data, span);
  const tax = taxonomy(data.categories, data.tags);
  const r = ko.report;
  const summary = [
    [r.income, m.totals.income],
    [r.expense, m.totals.expense],
    [r.invested, m.totals.invested],
    [r.leftover, m.totals.leftover],
  ] as const;
  const footer = [r.brand, copyright, ko.footer.notice, quoteLine(data)];

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src '${PAGINATE_HASH}'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(r.docTitle(m.range.label))}</title>
<style>${CSS}${zoom === 1 ? '' : `body { zoom: ${zoom}; }\n`}</style>
</head>
<body>
<div id="flow">
<header class="cover">
<p class="brand">${esc(r.brand)}</p>
<h1>${esc(r.title(m.range.label))}</h1>
<p>${esc(r.period(formatYmd(m.range.from), formatYmd(m.range.to)))}</p>
<p>${esc(r.generated(formatYmd(toISODate(now))))}</p>
</header>
<main>
<section aria-labelledby="flow-h">
<h2 id="flow-h">${esc(r.cashflow)}</h2>
<table class="summary"><caption>${esc(r.summary)}</caption><tbody>${summary.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th>${num(formatWon(v))}</tr>`).join('')}</tbody></table>
${byCategoryTable(r.incomeBy, m.incomeBy, m.totals.income, tax)}
${byCategoryTable(r.expenseBy, m.expenseBy, m.totals.expense, tax)}
</section>
<section aria-labelledby="holdings-h">
<h2 id="holdings-h">${esc(r.holdings)}</h2>
<p class="note">${esc(r.holdingsNote)} ${esc(quoteLine(data))}</p>
${holdingsTable(m.valuation.positions, data)}
</section>
<section aria-labelledby="networth-h">
<h2 id="networth-h">${esc(r.netWorth)}</h2>
<p class="note">${esc(r.netWorthNote)}</p>
<table class="summary"><caption>${esc(r.netWorth)}</caption><tbody><tr><th scope="row">${esc(r.cash)}</th>${num(formatWon(m.cash))}</tr><tr><th scope="row">${esc(r.investments)}</th>${num(formatWon(m.valuation.valueKRW))}</tr></tbody><tfoot><tr><th scope="row">${esc(r.netWorth)}</th>${num(formatWon(m.netWorth))}</tr></tfoot></table>
</section>
<section aria-labelledby="entries-h">
<h2 id="entries-h">${esc(r.entries)}</h2>
${
  m.entries.length === 0
    ? `<p class="note">${esc(r.noEntries)}</p>`
    : `<table class="entries"><caption>${esc(r.entries)} (${esc(ko.common.count(m.entries.length))})</caption><thead><tr><th scope="col">${esc(r.date)}</th><th scope="col">${esc(r.kind)}</th><th scope="col">${esc(r.what)}</th><th scope="col">${esc(r.memo)}</th><th scope="col" class="num">${esc(r.amount)}</th></tr></thead><tbody>${m.entries.map((e) => entryRow(e, data, tax)).join('')}</tbody></table>`
}
</section>
</main>
</div>
<footer id="page-footer" class="page"><p>${footer.map(esc).join(' · ')}</p></footer>
<script>${PAGINATE}</script>
</body>
</html>
`;
}

/**
 * Deals the report onto A4 sheets that each end in the footer, measuring as it fills them.
 * Print engines disagree on what repeats per page: the iOS one behind expo-print repeats
 * neither a table's footer, a fixed element nor a page-margin box, so the pages are made here.
 * Tables split between rows and carry their caption (marked as continued) and header onto the
 * next sheet; a heading or a heading with its note never ends a sheet; the cash-flow summary and
 * holdings stay whole unless they are longer than a sheet. Without scripts the report still
 * reads top to bottom with the footer at the end. The policy in the document admits this script
 * by its hash and nothing else, so text that slipped past escaping could never run.
 */
const PAGINATE = `(function () {
var flow = document.getElementById('flow'), foot = document.getElementById('page-footer');
if (!flow || !foot) return;
var list = function (c) { return Array.prototype.slice.call(c); };
var blocks = [];
list(flow.children).forEach(function (el) {
  if (el.tagName !== 'MAIN') return blocks.push(el);
  list(el.children).forEach(function (s) { blocks = blocks.concat(list(s.children)); });
});
var pages = document.createElement('main'), body;
document.body.insertBefore(pages, flow);
function sheet() {
  var s = document.createElement('div'), f = document.createElement('div');
  s.className = 'sheet';
  body = document.createElement('div');
  body.className = 'sheet-body';
  f.className = 'page';
  f.setAttribute('aria-hidden', 'true');
  f.innerHTML = foot.innerHTML;
  s.appendChild(body);
  s.appendChild(f);
  pages.appendChild(s);
}
function fits() { return body.scrollHeight <= body.clientHeight + 1; }
function next(carry) {
  var kids = list(body.children), n = kids.length, k = n;
  if (carry && n > 1 && kids[n - 1].tagName === 'H2') k = n - 1;
  else if (carry && n > 2 && kids[n - 1].className === 'note' && kids[n - 2].tagName === 'H2') k = n - 2;
  var moved = kids.slice(k).map(function (el) { return body.removeChild(el); });
  sheet();
  moved.forEach(function (el) { body.appendChild(el); });
}
function shell(t, more) {
  var s = t.cloneNode(false);
  if (t.caption) {
    var c = t.caption.cloneNode(true);
    if (more) c.appendChild(document.createTextNode(' ' + ${JSON.stringify(ko.report.continued)}));
    s.appendChild(c);
  }
  if (t.tHead) s.appendChild(t.tHead.cloneNode(true));
  s.appendChild(document.createElement('tbody'));
  return s;
}
function split(t) {
  var part = shell(t, false);
  body.appendChild(part);
  list(t.tBodies[0].rows).forEach(function (row) {
    var rows = part.tBodies[0];
    rows.appendChild(row);
    if (fits()) return;
    rows.removeChild(row);
    var empty = rows.rows.length === 0;
    if (empty) body.removeChild(part);
    next(empty);
    part = shell(t, !empty);
    body.appendChild(part);
    part.tBodies[0].appendChild(row);
  });
  if (!t.tFoot) return;
  part.appendChild(t.tFoot);
  if (fits() || part.tBodies[0].rows.length < 2) return;
  var last = part.tBodies[0].lastElementChild;
  part.removeChild(t.tFoot);
  part.tBodies[0].removeChild(last);
  next(false);
  part = shell(t, true);
  body.appendChild(part);
  part.tBodies[0].appendChild(last);
  part.appendChild(t.tFoot);
}
function place(b) {
  body.appendChild(b);
  if (fits()) return;
  body.removeChild(b);
  var table = b.tagName === 'TABLE' && b.tBodies.length > 0;
  if (table && !b.classList.contains('summary') && !b.classList.contains('holdings')) return split(b);
  if (body.children.length > 0) {
    next(true);
    body.appendChild(b);
    if (fits()) return;
    body.removeChild(b);
  }
  if (table) return split(b);
  body.appendChild(b);
}
sheet();
blocks.forEach(place);
var lastFoot = pages.lastElementChild.lastElementChild;
foot.removeAttribute('id');
lastFoot.parentNode.replaceChild(foot, lastFoot);
flow.parentNode.removeChild(flow);
document.documentElement.className = 'paged';
})();`;

const PAGINATE_HASH = `sha256-${toBase64(sha256(utf8Encode(PAGINATE)))}`;

// A sheet is one A4 page (a hair under, so rounding never spills onto a blank page) with the
// footer pinned to its bottom; the page itself has no margin, the sheet's padding is the margin.
const CSS = `
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html { color-scheme: light; -webkit-print-color-adjust: exact; print-color-adjust: exact; -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
body { margin: 0; color: #0a0a0a; background: #fff; font: 10pt/1.55 -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", system-ui, sans-serif; word-break: keep-all; overflow-wrap: anywhere; }
#flow, #page-footer { padding: 0 14mm; }
#flow { padding-top: 14mm; }
.sheet { width: 209mm; height: 296mm; padding: 16mm 14mm 9mm; display: flex; flex-direction: column; overflow: hidden; break-after: page; page-break-after: always; }
.sheet:last-child { break-after: auto; page-break-after: auto; }
.sheet-body { flex: 1 1 auto; min-height: 0; overflow: hidden; }
.cover { padding: 0 0 6mm; border-bottom: 2px solid #0a0a0a; margin-bottom: 2mm; }
.cover p { margin: 1mm 0; color: #404040; }
.cover .brand { font-weight: 700; color: #0a0a0a; letter-spacing: 0.02em; }
h1 { font-size: 20pt; line-height: 1.25; margin: 2mm 0 3mm; }
h2 { font-size: 13pt; margin: 0; padding: 5mm 0 2mm; }
table { width: 100%; border-collapse: collapse; margin: 0 0 5mm; font-variant-numeric: tabular-nums; }
caption { text-align: left; font-weight: 600; padding: 0 0 1.5mm; }
th, td { text-align: left; vertical-align: top; padding: 1.4mm 2mm; border-bottom: 0.5pt solid #d4d4d4; }
th { font-weight: 500; }
thead th { font-weight: 600; border-bottom: 1pt solid #0a0a0a; }
tfoot th, tfoot td { font-weight: 700; border-top: 1pt solid #0a0a0a; border-bottom: 0; }
tr { break-inside: avoid; page-break-inside: avoid; }
.num { text-align: right; white-space: nowrap; }
.nowrap { white-space: nowrap; }
.sym { color: #525252; font-size: 8.5pt; }
.summary { max-width: 120mm; }
.note { color: #404040; font-size: 9pt; margin: 0 0 3mm; }
.page { flex: none; color: #404040; font-size: 7.5pt; line-height: 1.4; border-top: 0.5pt solid #a3a3a3; padding-top: 2mm; margin-top: 3mm; }
.page p { margin: 0; }
@media screen {
  .paged body { background: #e5e5e5; padding: 1px 0; }
  .sheet { margin: 6mm auto; background: #fff; box-shadow: 0 1px 4px rgb(0 0 0 / 0.25); }
}
`;
