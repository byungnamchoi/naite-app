import { MessageSquareText } from 'lucide-react-native';
import { useId, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';

import type { CardSms } from '@/domain/card-sms';
import { parseCardSms } from '@/domain/card-sms';
import { formatWon } from '@/lib/format';
import { today } from '@/store/derived';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { space } from '@/ui/tokens';

/**
 * 카드 문자로 채우기: the user pastes a payment message into a field (nothing reads the
 * clipboard), and a parsed payment fills the form. A cancellation is reported, not
 * recorded; text that does not parse leaves the form as it was. The message lives
 * only in this component's state and is cleared once read.
 */
export function SmsPaste({ onParsed }: { onParsed: (sms: CardSms) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [failed, setFailed] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const read = () => {
    const sms = parseCardSms(text, today());
    if (!sms) return setFailed(true);
    setText('');
    setOpen(false);
    const amount = formatWon(sms.amountKRW);
    const message = sms.status === 'cancelled' ? ko.entryForm.smsCancelled(amount) : ko.entryForm.smsFilled(amount, sms.merchant);
    if (sms.status === 'approved') onParsed(sms);
    setResult(message);
    if (Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(message);
  };

  return (
    <View>
      <Button
        label={ko.entryForm.sms}
        icon={MessageSquareText}
        variant="outline"
        expanded={open}
        controls={id}
        onPress={() => {
          setOpen((o) => !o);
          setResult(null);
        }}
      />
      <View nativeID={id}>
        {open ? (
          <View style={styles.panel}>
            <Field
              label={ko.entryForm.smsField}
              description={ko.entryForm.smsHint}
              value={text}
              onChangeText={(t) => (setText(t), setFailed(false))}
              error={failed ? ko.entryForm.smsFailed : null}
              multiline
              autoFocus
              autoCorrect={false}
            />
            <Button label={ko.entryForm.smsRead} onPress={read} disabled={text.trim() === ''} />
          </View>
        ) : null}
      </View>
      <View role="status" aria-live="polite">
        {result ? (
          <View style={styles.panel}>
            <Alert description={result} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ panel: { gap: space[2], marginTop: space[2] } });
