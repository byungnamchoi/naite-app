import { router } from 'expo-router';
import { Plus, Sprout } from 'lucide-react-native';
import type { ComponentRef } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { Text as RNText } from 'react-native';
import { AccessibilityInfo, findNodeHandle, Platform, StyleSheet, View } from 'react-native';

import { CAN } from '@/config/data-sources';
import type { NumberedStep } from '@/domain/onboarding';
import { GUIDE_STEPS, isNumberedStep, stepNumber } from '@/domain/onboarding';
import { LIMITS, parseNumberInput } from '@/domain/validate';
import { formatAmountInput } from '@/lib/format';
import { today } from '@/store/derived';
import { useLedger } from '@/store/ledger';
import { useGuide } from '@/store/onboarding';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/ui/card';
import { Field } from '@/ui/field';
import { Heading } from '@/ui/heading';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { radius, space } from '@/ui/tokens';
import { KEEP_WORDS } from '@/ui/typography';
import { useColors } from '@/ui/use-theme';

/** Moves focus (web) or the screen reader (native) to a step's heading when the step changes. */
function focusHeading(el: ComponentRef<typeof RNText> | null) {
  if (!el) return;
  if (Platform.OS === 'web') (el as unknown as HTMLElement).focus?.();
  else {
    const node = findNodeHandle(el);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  }
}

function CashStep({ onDone }: { onDone: () => void }) {
  const current = useLedger((s) => s.settings.openingCashKRW);
  const updateSettings = useLedger((s) => s.updateSettings);
  const [cash, setCash] = useState(() => (current > 0 ? formatAmountInput(String(current)) : ''));
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    const value = cash.trim() === '' ? 0 : parseNumberInput(cash, LIMITS.openingCashKRW);
    if (value === null) return setError(ko.settings.openingCashError);
    updateSettings({ openingCashKRW: value });
    onDone();
  };
  return (
    <>
      <Field
        label={ko.guide.cash.title}
        value={cash}
        onChangeText={(t) => (setCash(t), setError(null))}
        format="amount"
        suffix={ko.common.won}
        size="lg"
        placeholder="0"
        error={error}
        onSubmitEditing={save}
      />
      <Button label={ko.guide.cash.save} onPress={save} />
    </>
  );
}

/**
 * The first-run guide (src/domain/onboarding.ts): an intro, then 시작 현금, 첫 종목 and 첫 정기
 * 항목, each skippable, with sample data and 안내 닫기 always there. It sits on 홈 and blocks
 * nothing: the tabs and 기록 추가 work the whole time.
 */
export function GuideCard() {
  const colors = useColors();
  const step = useGuide((s) => s.step);
  const send = useGuide((s) => s.send);
  const instrumentCount = useLedger((s) => Object.keys(s.instruments).length);
  const planCount = useLedger((s) => s.plans.length);
  const loadSample = useLedger((s) => s.loadSample);
  const headingRef = useRef<ComponentRef<typeof RNText>>(null);
  const first = useRef(true);

  // Adding the first instrument or plan from its sheet finishes that step.
  useEffect(() => {
    if ((step === 'instrument' && instrumentCount > 0) || (step === 'plan' && planCount > 0)) send('next');
  }, [step, instrumentCount, planCount, send]);

  // A new step replaces the old one's controls: put focus on its heading, not on the page top.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    focusHeading(headingRef.current);
  }, [step]);

  const sample = () => {
    loadSample(today());
    send('sample');
  };

  const numbered = isNumberedStep(step);
  const copy: Record<NumberedStep, { title: string; body: string }> = {
    ...ko.guide,
    instrument: { ...ko.guide.instrument, body: ko.guide.instrument.body[CAN.fetchQuotes ? 'fetch' : 'manual'] },
  };

  return (
    <Card>
      <CardHeader>
        <View style={[styles.badge, { backgroundColor: colors.muted }]}>
          <Icon as={Sprout} size={20} />
        </View>
        <CardTitle>{ko.guide.title}</CardTitle>
        {numbered ? null : <CardDescription>{ko.guide.body}</CardDescription>}
      </CardHeader>
      <CardContent style={styles.content}>
        {numbered ? (
          <>
            <View style={styles.stepHead}>
              <Text size="xs" weight="medium" tone="muted-foreground">
                {ko.guide.step(stepNumber(step), GUIDE_STEPS.length)}
              </Text>
              <View style={styles.dots} aria-hidden>
                {GUIDE_STEPS.map((s, i) => (
                  <View key={s} style={[styles.dot, { backgroundColor: i < stepNumber(step) ? colors.foreground : colors.border }]} />
                ))}
              </View>
            </View>
            <Heading level={3} ref={headingRef} {...{ tabIndex: -1 }}>
              {copy[step].title}
            </Heading>
            <Text tone="muted-foreground" {...KEEP_WORDS}>
              {copy[step].body}
            </Text>
            {step === 'cash' ? <CashStep onDone={() => send('next')} /> : null}
            {step === 'instrument' ? (
              <Button label={ko.guide.instrument.action} icon={Plus} onPress={() => router.push('/instrument')} />
            ) : null}
            {step === 'plan' ? <Button label={ko.guide.plan.action} icon={Plus} onPress={() => router.push('/plan')} /> : null}
            <Button label={ko.guide.skip} variant="ghost" onPress={() => send('skip')} />
          </>
        ) : (
          <Button label={ko.guide.start} onPress={() => send('start')} />
        )}
      </CardContent>
      <CardFooter style={styles.footer}>
        <Button label={ko.guide.sample} variant="outline" onPress={sample} />
        <Text size="xs" tone="muted-foreground" {...KEEP_WORDS}>
          {ko.guide.sampleHint}
        </Text>
        <Button label={ko.guide.dismiss} variant="ghost" onPress={() => send('dismiss')} />
      </CardFooter>
    </Card>
  );
}

const styles = StyleSheet.create({
  badge: { width: 40, height: 40, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', marginBottom: space[2] },
  content: { gap: space[3] },
  stepHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2] },
  dots: { flexDirection: 'row', gap: space[1] },
  dot: { width: 24, height: 4, borderRadius: radius.sm },
  // CardFooter wraps a row; as a column it must not wrap, or Yoga lets the text run past the card on native.
  footer: { flexDirection: 'column', flexWrap: 'nowrap', alignItems: 'stretch', gap: space[2] },
});
