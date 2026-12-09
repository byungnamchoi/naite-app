import { CircleAlert, CircleCheck } from 'lucide-react-native';

import { Alert } from '@/ui/alert';

/** The outcome of the last action in a section: said aloud, and marked by icon and words, not color alone. */
export type Status = { tone: 'done' | 'error'; text: string };

export function StatusLine({ status }: { status: Status | null }) {
  if (!status) return null;
  return status.tone === 'error' ? (
    <Alert variant="destructive" icon={CircleAlert} description={status.text} live="assertive" />
  ) : (
    <Alert icon={CircleCheck} description={status.text} live="polite" />
  );
}
