import type { ISODate } from '@/domain/types';

/** Shared by the native picker (date-field.tsx) and the web date input (date-field.web.tsx). */
export type DateFieldProps = {
  label: string;
  value: ISODate;
  onChange: (date: ISODate) => void;
  /** Today, for the 오늘/어제 shortcuts. */
  today: ISODate;
  /** Latest selectable date: today for ledger entries, so nothing is recorded in the future. */
  max?: ISODate;
  min?: ISODate;
  description?: string;
  /** Shown under the field and announced when it appears. */
  error?: string | null;
};
