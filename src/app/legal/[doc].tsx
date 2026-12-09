import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect } from 'react';

import { isLegalDoc } from '@/config/legal';
import { LegalDocSheet } from '@/features/legal/legal-doc-sheet';

/** /legal/terms, /legal/privacy, ...: any other name closes. */
export default function LegalDocRoute() {
  const { doc } = useLocalSearchParams<{ doc?: string }>();
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), []);
  const known = isLegalDoc(doc);
  useEffect(() => {
    if (!known) close();
  }, [known, close]);
  return known ? <LegalDocSheet doc={doc} close={close} /> : null;
}
