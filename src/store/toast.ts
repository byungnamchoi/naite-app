import { create } from 'zustand';

/** One short message at a time, optionally with an action such as 되돌리기. Shown by ToastHost. */
export type Toast = { id: number; message: string; action?: { label: string; run: () => void } };

export const useToast = create<{ toast: Toast | null }>(() => ({ toast: null }));

let seq = 0;

export function showToast(message: string, action?: Toast['action']) {
  useToast.setState({ toast: { id: ++seq, message, action } });
}

let announced = 0;

/** True once per toast, so the host that reads it aloud is the only one, however many are mounted. */
export function claimAnnouncement(id: number): boolean {
  if (announced >= id) return false;
  announced = id;
  return true;
}

export function dismissToast(id: number) {
  if (useToast.getState().toast?.id === id) useToast.setState({ toast: null });
}
