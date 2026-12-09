import { useWindowDimensions } from 'react-native';

/** iOS's first accessibility text size is about 1.6; the larger standard sizes stay in rows. */
const STACK_AT = 1.5;

/**
 * True at accessibility text sizes, where a row of text beside an amount or a control would
 * squeeze one of them into a narrow column. Callers then put the parts under each other.
 */
export function useStacked(): boolean {
  return useWindowDimensions().fontScale >= STACK_AT;
}
