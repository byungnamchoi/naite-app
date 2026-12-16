// The legal notices as static web pages: semantic HTML, one self-contained file each, no script,
// no remote resources. Light and dark follow the reader's system; print drops the navigation.
// Pure: strings in, a string out. All text passes through escapeHtml.

import type { LegalBlock, LegalDoc } from '@/strings/ko';

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Text or attribute value, safe to put between tags or inside double quotes. */
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);

/** The theme colors a page uses, from the app's tokens. */
export type Palette = { background: string; foreground: string; 'muted-foreground': string; border: string };

/** What every page shares: the site name, the navigation, the footer and the metadata. */
export type SiteChrome = {
  app: string;
  skip: string;
  navLabel: string;
  /** The index first, then each document. */
  nav: readonly { file: string; label: string }[];
  /** Footer lines, already in their final words. */
  footer: readonly string[];
  /** Extra <meta name content>, such as the data-source settings the text was made with. */
  meta: Readonly<Record<string, string>>;
  palettes: { light: Palette; dark: Palette };
};

const vars = (p: Palette) => `--bg:${p.background};--fg:${p.foreground};--muted:${p['muted-foreground']};--border:${p.border}`;

/** One small stylesheet, inline. Korean wraps between words (keep-all); long addresses still wrap. */
function css(c: SiteChrome) {
  return [
    `:root{color-scheme:light dark;${vars(c.palettes.light)}}`,
    `@media (prefers-color-scheme:dark){:root{${vars(c.palettes.dark)}}}`,
    '*{box-sizing:border-box}',
    'html{-webkit-text-size-adjust:100%;text-size-adjust:100%}',
    'body{margin:0;background:var(--bg);color:var(--fg);font:1rem/1.75 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif;word-break:keep-all;overflow-wrap:break-word}',
    '.wrap{max-width:42rem;margin:0 auto;padding:0 1.25rem}',
    'a{color:inherit;text-decoration:underline;text-underline-offset:.2em}',
    ':focus-visible{outline:2px solid var(--fg);outline-offset:2px;border-radius:2px}',
    '.skip{position:absolute;left:-100vw;top:.5rem;padding:.5rem 1rem;background:var(--bg);border:1px solid var(--fg)}',
    '.skip:focus{left:.5rem}',
    'header{border-bottom:1px solid var(--border)}',
    'header .wrap{padding-block:.75rem}',
    '.site{margin:0;font-weight:700;font-size:1.125rem}',
    '.site a{text-decoration:none;display:inline-block;padding:.5rem 0}',
    'nav ul{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;column-gap:1.25rem}',
    'nav a{display:inline-block;padding:.625rem 0}',
    'nav a[aria-current="page"]{font-weight:700;text-decoration-thickness:2px}',
    'main.wrap{padding-block:2rem 3rem}',
    'h1{font-size:1.75rem;line-height:1.35;margin:0 0 .25rem}',
    'h2{font-size:1.25rem;line-height:1.4;margin:2.5rem 0 .75rem}',
    'p{margin:.75rem 0}',
    '.muted{color:var(--muted)}',
    '.lead{margin-top:1.5rem}',
    'ul.text{padding-left:1.25rem;margin:.75rem 0}',
    'ul.text li+li{margin-top:.5rem}',
    'ul.docs{list-style:none;padding:0;margin:0}',
    'ul.docs li{padding:1rem 0;border-bottom:1px solid var(--border)}',
    'ul.docs a{font-weight:600;font-size:1.125rem}',
    'ul.docs p{margin:.25rem 0 0}',
    'footer{border-top:1px solid var(--border);color:var(--muted);font-size:.875rem}',
    'footer .wrap{padding-block:1.5rem 2.5rem}',
    'footer p{margin:.25rem 0}',
    `@media print{:root{color-scheme:light;${vars(c.palettes.light)}}nav,.skip{display:none}header{border:0}main.wrap{padding-block:1rem 0}body{font-size:11pt}h2{break-after:avoid}p,li{orphans:3;widows:3}}`,
  ].join('\n');
}

const block = (b: LegalBlock) =>
  typeof b === 'string' ? `<p>${escapeHtml(b)}</p>` : `<ul class="text">\n${b.map((li) => `<li>${escapeHtml(li)}</li>`).join('\n')}\n</ul>`;

/** A whole document around `body`: head, skip link, site header with navigation, main, footer. */
function page(c: SiteChrome, file: string, title: string, body: string): string {
  const meta = Object.entries(c.meta)
    .map(([name, content]) => `<meta name="${escapeHtml(name)}" content="${escapeHtml(content)}">`)
    .join('\n');
  const nav = c.nav
    .map((n) => `<li><a href="${escapeHtml(n.file)}"${n.file === file ? ' aria-current="page"' : ''}>${escapeHtml(n.label)}</a></li>`)
    .join('\n');
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
${meta}
<title>${escapeHtml(title)}</title>
<link rel="icon" type="image/png" href="favicon.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<style>
${css(c)}
</style>
</head>
<body>
<a class="skip" href="#main">${escapeHtml(c.skip)}</a>
<header>
<div class="wrap">
<p class="site"><a href="index.html">${escapeHtml(c.app)}</a></p>
<nav aria-label="${escapeHtml(c.navLabel)}">
<ul>
${nav}
</ul>
</nav>
</div>
</header>
<main id="main" class="wrap">
${body}
</main>
<footer>
<div class="wrap">
${c.footer.map((l) => `<p>${escapeHtml(l)}</p>`).join('\n')}
</div>
</footer>
</body>
</html>
`;
}

/** One notice: its title as h1, the effective date and summary, then an h2 section per part. */
export function renderDocPage(c: SiteChrome, file: string, pageTitle: string, doc: LegalDoc, effective: string): string {
  const sections = doc.sections
    .map(
      (s) =>
        `<section${s.id ? ` id="${escapeHtml(s.id)}"` : ''}>\n<h2>${escapeHtml(s.heading)}</h2>\n${s.body.map(block).join('\n')}\n</section>`,
    )
    .join('\n');
  const body = `<article>
<h1>${escapeHtml(doc.title)}</h1>
<p class="muted">${escapeHtml(effective)}</p>
<p class="lead">${escapeHtml(doc.summary)}</p>
${sections}
</article>`;
  return page(c, file, pageTitle, body);
}

export type IndexContent = {
  title: string;
  pageTitle: string;
  intro: string;
  docsHeading: string;
  docs: readonly { file: string; title: string; summary: string }[];
  contact: { heading: string; body: string; label: string; email: string };
};

/** The index: what the app is, the documents with their summaries, and the support contact. */
export function renderIndexPage(c: SiteChrome, file: string, x: IndexContent): string {
  const docs = x.docs
    .map((d) => `<li>\n<a href="${escapeHtml(d.file)}">${escapeHtml(d.title)}</a>\n<p class="muted">${escapeHtml(d.summary)}</p>\n</li>`)
    .join('\n');
  const email = escapeHtml(x.contact.email);
  const body = `<h1>${escapeHtml(x.title)}</h1>
<p class="lead">${escapeHtml(x.intro)}</p>
<section>
<h2>${escapeHtml(x.docsHeading)}</h2>
<ul class="docs">
${docs}
</ul>
</section>
<section>
<h2>${escapeHtml(x.contact.heading)}</h2>
<p>${escapeHtml(x.contact.body)}</p>
<p>${escapeHtml(x.contact.label)}: <a href="mailto:${email}">${email}</a></p>
</section>`;
  return page(c, file, x.pageTitle, body);
}
