import { router, usePreventRemove } from 'expo-router';
import { Copy, Trash2 } from 'lucide-react-native';
import { useState } from 'react';

import { useLedger } from '@/store/ledger';
import { showToast } from '@/store/toast';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { confirmAsync } from '@/ui/confirm';
import { Sheet, SHEET_ACTION } from '@/ui/sheet';

import { EntryForm } from './entry-form';
import type { EntryFormMode } from './use-entry-form';
import { useEntryForm } from './use-entry-form';

/**
 * The add/edit entry sheet. New: 저장 후 계속 and 저장. Editing: 삭제 (with 되돌리기 on the
 * screen underneath instead of a dialog), 복사, 저장. Closing a half-filled form asks first.
 */
export function EntrySheet({ mode, close }: { mode: EntryFormMode; close: () => void }) {
  const form = useEntryForm(mode);
  const deleteEntry = useLedger((s) => s.deleteEntry);
  const restoreEntry = useLedger((s) => s.restoreEntry);
  const editing = mode.type === 'edit';
  const [guard, setGuard] = useState(true);

  const disablePrevention = usePreventRemove(guard && form.dirty, ({ repeat }) => {
    void confirmAsync(ko.common.discardConfirm, ko.common.discard).then((ok) => {
      if (!ok) return;
      setGuard(false);
      repeat();
    });
  });
  const leave = () => {
    setGuard(false);
    disablePrevention();
    close();
  };

  const onDelete = () => {
    const removed = deleteEntry(form.id);
    if (!removed) return;
    leave();
    showToast(removed.entry.plan ? `${ko.ledger.deleted} ${ko.entryForm.planNote}` : ko.ledger.deleted, {
      label: ko.common.undo,
      run: () => restoreEntry(removed.entry, removed.index),
    });
  };

  return (
    <Sheet
      title={editing ? ko.entryForm.editTitle : ko.entryForm.newTitle}
      onClose={close}
      footer={
        editing ? (
          <>
            <Button label={ko.common.delete} variant="outline" icon={Trash2} onPress={onDelete} />
            <Button
              label={ko.entryForm.copy}
              hint={ko.entryForm.copyHint}
              variant="outline"
              icon={Copy}
              onPress={() => router.replace({ pathname: '/entry', params: { copy: form.id } })}
            />
            <Button label={ko.common.save} onPress={() => form.save() && leave()} style={SHEET_ACTION} />
          </>
        ) : (
          <>
            <Button label={ko.entryForm.saveAndNext} variant="outline" onPress={() => form.saveAndNext(ko.entryForm.savedNext)} />
            <Button label={ko.common.save} onPress={() => form.save() && leave()} style={SHEET_ACTION} />
          </>
        )
      }>
      <EntryForm form={form} mode={mode} />
    </Sheet>
  );
}
