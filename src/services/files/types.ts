/** What leaves the app as a file. `text` is written as UTF-8. */
export type OutFile = { name: string; text: string; mimeType: string; uti: string };

/** 'shared': the share sheet closed; 'downloaded': the browser saved it; 'failed': nothing left the app. */
export type ShareResult = 'shared' | 'downloaded' | 'failed';

/** A file the user picked: its text, or why it was not read. null when the user cancelled. */
export type Picked = { name: string; text: string } | { name: string; problem: 'too-large' | 'unreadable' } | null;

export const MIME = {
  json: { mimeType: 'application/json', uti: 'public.json' },
  csv: { mimeType: 'text/csv', uti: 'public.comma-separated-values-text' },
  pdf: { mimeType: 'application/pdf', uti: 'com.adobe.pdf' },
} as const;
