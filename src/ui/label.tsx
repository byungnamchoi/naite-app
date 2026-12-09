import type { ReactNode } from 'react';
import type { Role } from 'react-native';

import { Text } from './text';

/** shadcn Label. A <label> on web; `nativeID` lets an input point at it with aria-labelledby. */
export function Label({ children, nativeID }: { children: ReactNode; nativeID?: string }) {
  return (
    // react-native-web renders role="label" as <label>; RN's Role type does not list it.
    <Text role={'label' as Role} nativeID={nativeID} weight="medium">
      {children}
    </Text>
  );
}
