import { create } from 'zustand';

/**
 * Hands an instrument chosen in the 종목 찾기 sheet back to the form that opened it. The form
 * starts a request and opens /instrument?pick=<request>; the sheet completes that request,
 * and only the form holding the same request applies it. Runtime only, never persisted.
 */
export const useInstrumentPick = create<{ result: { request: string; symbol: string } | null }>(() => ({ result: null }));

let seq = 0;
export const beginPick = (): string => `pick-${Date.now()}-${++seq}`;
export const completePick = (request: string, symbol: string) => useInstrumentPick.setState({ result: { request, symbol } });
export const clearPick = () => useInstrumentPick.setState({ result: null });
