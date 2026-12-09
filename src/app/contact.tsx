import { router } from 'expo-router';
import { useCallback } from 'react';

import { ContactActions } from '@/features/legal/contact-actions';
import { ko } from '@/strings/ko';
import { Sheet } from '@/ui/sheet';

export default function ContactRoute() {
  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), []);
  return (
    <Sheet title={ko.contact.title} onClose={close}>
      <ContactActions />
    </Sheet>
  );
}
