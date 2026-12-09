// iOS and Android: files go out through the share sheet from a folder in the cache that holds
// nothing else, and are deleted as soon as the sheet closes. Whatever a crash left behind is
// deleted on the next start (clearLeftovers). Picked files are copied into the cache by the
// picker, read once and deleted.

import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import type { OutFile, Picked, ShareResult } from './types';
import { MIME } from './types';

export * from './types';

/**
 * iOS prints a web page shrunk to 0.8 (WebKit lays an A4 page out 744 CSS px wide), where a
 * browser prints 96 px per inch; this zoom makes millimetres in the report come out true.
 * Android's print view follows the browser's measure.
 */
export const PRINT_ZOOM = Platform.OS === 'ios' ? 0.9375 : 1;

const OUT_DIR = 'naite-out';
/** Where expo-document-picker and expo-print put their copies inside this app's cache. */
const LIBRARY_DIRS = ['DocumentPicker', 'Print'];

const outDir = () => new Directory(Paths.cache, OUT_DIR);

function remove(f: File | Directory) {
  try {
    if (f.exists) f.delete();
  } catch {
    // Best effort: clearLeftovers retries on the next start.
  }
}

export function clearLeftovers() {
  for (const name of [OUT_DIR, ...LIBRARY_DIRS]) remove(new Directory(Paths.cache, name));
}

async function shareFromCache(file: File, mimeType: string, uti: string, dialogTitle: string): Promise<ShareResult> {
  try {
    if (!(await Sharing.isAvailableAsync())) return 'failed';
    await Sharing.shareAsync(file.uri, { mimeType, UTI: uti, dialogTitle });
    return 'shared';
  } catch {
    return 'failed';
  } finally {
    remove(file);
  }
}

/** A path in the out folder with nothing at it yet. */
function outFile(name: string): File {
  const dir = outDir();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const file = new File(dir, name);
  remove(file);
  return file;
}

export async function shareText(out: OutFile): Promise<ShareResult> {
  let file: File;
  try {
    file = outFile(out.name);
    file.create();
    file.write(out.text);
  } catch {
    return 'failed';
  }
  return shareFromCache(file, out.mimeType, out.uti, out.name);
}

/** A4 portrait, in points. The report's own @page rule sets the margins. */
const A4 = { width: 595, height: 842 };

export async function sharePdf(html: string, name: string): Promise<ShareResult> {
  let file: File;
  try {
    const { uri } = await Print.printToFileAsync({ html, ...A4 });
    const printed = new File(uri);
    file = outFile(name);
    printed.move(file);
  } catch {
    return 'failed';
  }
  return shareFromCache(file, MIME.pdf.mimeType, MIME.pdf.uti, name);
}

export async function pickText(maxBytes: number): Promise<Picked> {
  const result = await DocumentPicker.getDocumentAsync({ type: MIME.json.mimeType, copyToCacheDirectory: true, multiple: false });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const file = new File(asset.uri);
  try {
    if ((asset.size ?? file.size) > maxBytes) return { name: asset.name, problem: 'too-large' };
    return { name: asset.name, text: await file.text() };
  } catch {
    return { name: asset.name, problem: 'unreadable' };
  } finally {
    remove(file);
  }
}
