import { router } from 'expo-router';
import { useCallback } from 'react';

import { ManageSheet } from '@/features/taxonomy/manage-sheet';

export default function ManageRoute() {
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), []);
  return <ManageSheet close={close} />;
}
