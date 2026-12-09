import { Alert, Platform } from 'react-native';

import { ko } from '@/strings/ko';

/** A native confirmation dialog (window.confirm on web). Resolves true on confirm. */
export function confirmAsync(message: string, confirmLabel: string = ko.common.confirm): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(message));
  return new Promise((resolve) =>
    Alert.alert(message, undefined, [
      { text: ko.common.cancel, style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}
