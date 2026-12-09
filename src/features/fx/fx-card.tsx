import { CircleAlert, RefreshCw } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';

import { CAN } from '@/config/data-sources';
import { FX_CURRENCIES } from '@/domain/categories';
import { autoFxOn } from '@/domain/fx';
import { appSourceFacts } from '@/features/legal/env';
import { formatMonthDay } from '@/lib/format';
import { refreshFx, useFxStatus } from '@/store/fx';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Alert } from '@/ui/alert';
import { Button } from '@/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/ui/card';
import { List, ListItem } from '@/ui/list';
import { Skeleton } from '@/ui/skeleton';
import { Text } from '@/ui/text';
import { space } from '@/ui/tokens';
import { KEEP_WORDS } from '@/ui/typography';
import { useStacked } from '@/ui/use-stacked';
import { VisuallyHidden } from '@/ui/visually-hidden';

import { fxRows } from './fx-rows';

/** Native screen readers read a row as one phrase ("100엔에 820.14원"); the web reads its text in order. */
const NATIVE = Platform.OS !== 'web';

/**
 * 달러, 엔, 유로 in 원 with the day they refer to. While the rates load the first time, skeleton
 * rows hold their place; when a refresh fails, the last rates stay with their day and a plain
 * message. With 환율 자동으로 받기 off it shows the last rates it has, or nothing; a build that
 * fetches no rates never shows it.
 */
export function FxCard() {
  const fx = useLedger((s) => s.fx);
  const on = useLedger((s) => autoFxOn(s.settings, CAN.fetchFx));
  const status = useFxStatus((s) => s.status);
  const stacked = useStacked();
  useAnnounce(status.state);

  if (!CAN.fetchFx || (!on && !fx)) return null;
  const source = appSourceFacts().fx?.name ?? '';
  const loading = status.state === 'loading';
  const day = fx ? formatMonthDay(fx.date) : null;
  const refresh = on ? (
    <Button
      label={ko.fx.refresh}
      size="icon"
      variant="ghost"
      icon={RefreshCw}
      disabled={loading}
      onPress={() => void refreshFx({ force: true })}
    />
  ) : null;

  return (
    <Card>
      <CardHeader action={refresh}>
        <CardTitle>{ko.fx.title}</CardTitle>
        {day ? (
          <CardDescription>{ko.fx.description(day)}</CardDescription>
        ) : status.state === 'failed' ? null : (
          <Placeholder sample={ko.fx.description(ko.fx.daySample)} size="sm" />
        )}
      </CardHeader>
      <CardContent>
        {status.state === 'failed' && on ? (
          <Alert icon={CircleAlert} description={day ? ko.fx.failed(day) : ko.fx.failedNone} live="polite" />
        ) : null}
        {fx || status.state !== 'failed' ? (
          <List label={ko.fx.list}>
            {fxRows(fx).map((r, i) => (
              <ListItem key={r.code} divider={i < FX_CURRENCIES.length - 1} style={stacked ? styles.stacked : null}>
                <View style={styles.name} {...(NATIVE && r.spoken ? { accessible: true, 'aria-label': r.spoken } : null)}>
                  <Text weight="medium">{r.name}</Text>
                  <Text size="xs" tone="muted-foreground">
                    {r.unit}
                  </Text>
                </View>
                {r.value ? (
                  <Text size="base" weight="semibold" tabular aria-hidden={NATIVE}>
                    {r.value}
                  </Text>
                ) : (
                  <Placeholder sample={ko.fx.valueSample} size="base" />
                )}
              </ListItem>
            ))}
          </List>
        ) : null}
        {loading ? <VisuallyHidden live>{ko.fx.loading}</VisuallyHidden> : null}
        {fx || status.state !== 'failed' ? (
          <Text size="xs" tone="muted-foreground" {...KEEP_WORDS}>
            {on ? ko.fx.note(source) : ko.fx.off}
          </Text>
        ) : null}
      </CardContent>
    </Card>
  );
}

/** The space a value will take, at any text size, under a skeleton bar: the rates land without moving anything. */
function Placeholder({ sample, size }: { sample: string; size: 'sm' | 'base' }) {
  return (
    <View aria-hidden style={styles.placeholder}>
      <Text size={size} tabular style={styles.invisible}>
        {sample}
      </Text>
      <View style={[StyleSheet.absoluteFill, styles.bar]}>
        <Skeleton height="100%" />
      </View>
    </View>
  );
}

/** VoiceOver and TalkBack hear when a refresh starts and how it ended; the web has live regions for it. */
function useAnnounce(state: string) {
  const was = useRef(state);
  useEffect(() => {
    const before = was.current;
    was.current = state;
    if (!NATIVE || before === state) return;
    if (state === 'loading') AccessibilityInfo.announceForAccessibility(ko.fx.loading);
    else if (before === 'loading' && state === 'idle') AccessibilityInfo.announceForAccessibility(ko.fx.loaded);
  }, [state]);
}

const styles = StyleSheet.create({
  name: { flex: 1, gap: space[0.5] },
  placeholder: { alignSelf: 'flex-start' },
  invisible: { opacity: 0 },
  bar: { paddingVertical: space[0.5] },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: space[1] },
});
