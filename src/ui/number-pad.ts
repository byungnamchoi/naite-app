// Whether a number field's on-screen keyboard has its own return key (다음/완료). Pure, tested.

/** The first iOS whose number and decimal pads show the field's return key above the keys. */
export const NUMBER_PAD_RETURN_IOS_MAJOR = 26;

/**
 * True when the number pad and decimal pad offer the field's return key, so a form that moves
 * through number fields needs no 다음 button of its own: iOS 26 and later, and Android, whose
 * numeric keyboards keep the action key. Older iOS pads have no return key at all, and on web the
 * keyboard is the browser's, so there the form keeps its own control.
 */
export function numberPadHasReturnKey(os: string, version: string | number): boolean {
  if (os === 'android') return true;
  const major = typeof version === 'number' ? version : Number.parseInt(version, 10);
  return os === 'ios' && major >= NUMBER_PAD_RETURN_IOS_MAJOR;
}
