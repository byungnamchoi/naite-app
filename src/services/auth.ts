import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

export type AuthResult = 'success' | 'failed' | 'unavailable';

/** True when the device has Face ID / Touch ID / fingerprint or at least a passcode. */
export async function deviceAuthAvailable(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
  } catch {
    return false;
  }
}

/** Biometrics with the device passcode as fallback. */
export async function authenticate(promptMessage: string, cancelLabel: string): Promise<AuthResult> {
  if (!(await deviceAuthAvailable())) return 'unavailable';
  try {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel, disableDeviceFallback: false });
    return r.success ? 'success' : 'failed';
  } catch {
    return 'failed';
  }
}
