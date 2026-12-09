// Web: files are downloaded by the browser, the report is printed from a hidden frame (the
// browser's own dialog saves it as PDF), and picked files are read in memory. Nothing is
// written anywhere by the app, so there is nothing to clear.

import * as DocumentPicker from 'expo-document-picker';

import type { OutFile, Picked, ShareResult } from './types';
import { MIME } from './types';

export * from './types';

export const PRINT_ZOOM = 1;

export function clearLeftovers() {}

export async function shareText(out: OutFile): Promise<ShareResult> {
  try {
    const url = URL.createObjectURL(new Blob([out.text], { type: `${out.mimeType};charset=utf-8` }));
    const a = document.createElement('a');
    a.href = url;
    a.download = out.name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Some browsers read the blob after click returns.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}

const FRAME = 'data-naite-print';

/** Opens the browser's print dialog for the report; "PDF로 저장" there makes the file. */
export async function sharePdf(html: string, name: string): Promise<ShareResult> {
  try {
    document.querySelectorAll(`iframe[${FRAME}]`).forEach((f) => f.remove());
    const frame = document.createElement('iframe');
    frame.setAttribute(FRAME, '');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.title = name;
    Object.assign(frame.style, { position: 'fixed', width: '0', height: '0', border: '0', right: '0', bottom: '0' });
    // The document title becomes the suggested file name.
    frame.srcdoc = html.replace(/<title>[^<]*<\/title>/, `<title>${name.replace(/\.pdf$/, '').replace(/[<&]/g, '')}</title>`);
    await new Promise<void>((resolve) => {
      frame.onload = () => resolve();
      document.body.appendChild(frame);
    });
    const win = frame.contentWindow;
    if (!win) return 'failed';
    win.addEventListener('afterprint', () => setTimeout(() => frame.remove(), 1000), { once: true });
    win.focus();
    win.print();
    return 'shared';
  } catch {
    return 'failed';
  }
}

export async function pickText(maxBytes: number): Promise<Picked> {
  const result = await DocumentPicker.getDocumentAsync({ type: `${MIME.json.mimeType},.json`, multiple: false });
  if (result.canceled) return null;
  const asset = result.assets[0];
  try {
    const file = asset.file;
    if (!file) return { name: asset.name, problem: 'unreadable' };
    if (file.size > maxBytes) return { name: asset.name, problem: 'too-large' };
    return { name: asset.name, text: await file.text() };
  } catch {
    return { name: asset.name, problem: 'unreadable' };
  }
}
