import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';

import type { MonthFlow } from '@/domain/cashflow';
import type { MonthKey } from '@/domain/types';
import { formatMonth, formatWonKorean, formatWonShort } from '@/lib/format';
import { ko } from '@/strings/ko';
import { Money } from '@/ui/money';
import { Text } from '@/ui/text';
import { radius, space } from '@/ui/tokens';
import { useColors, useSeriesColors } from '@/ui/use-theme';

import { ChartLegend } from './chart-legend';
import { barPath, niceMax } from './geometry';

const HEIGHT = 168;
const AXIS_W = 40;
const LABEL_H = 22;
/** Room above the top gridline for its label. */
const TOP = 10;
const GAP = 2;

export function cashflowSummary(flows: readonly MonthFlow[], hidden: boolean): string {
  if (hidden) return ko.home.flowSummary('');
  const months = flows
    .map(
      (f) =>
        `${formatMonth(f.month, { withYear: false })} ${ko.home.income} ${formatWonKorean(f.incomeTotal)}, ${ko.home.expense} ${formatWonKorean(f.expense)}, ${ko.home.invested} ${formatWonKorean(f.invested)}`,
    )
    .join('. ');
  return ko.home.flowSummary(months);
}

/**
 * Per month: income beside outflow (expense with net investing stacked on top).
 * The drawing is one image with a text summary; tapping a month shows its numbers.
 */
export function CashflowChart({ flows, hidden }: { flows: MonthFlow[]; hidden: boolean }) {
  const colors = useColors();
  const series = useSeriesColors();
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<MonthKey>(flows[flows.length - 1].month);

  const plotW = Math.max(width - AXIS_W, 1);
  const plotH = HEIGHT - LABEL_H - TOP;
  const baseY = TOP + plotH;
  const peak = Math.max(0, ...flows.map((f) => Math.max(f.incomeTotal, f.expense + Math.max(f.invested, 0))));
  const max = niceMax(Math.max(1, peak));
  const y = (v: number) => baseY - (v / max) * plotH;
  const groupW = plotW / flows.length;
  const barW = Math.min(14, groupW / 3.2);
  const current = flows.find((f) => f.month === selected) ?? flows[flows.length - 1];

  return (
    <View style={styles.wrap}>
      <ChartLegend
        items={[
          { label: ko.home.income, color: series.income },
          { label: ko.home.expense, color: series.expense },
          { label: ko.home.invested, color: series.invest },
        ]}
      />
      <Pressable
        role="img"
        aria-label={cashflowSummary(flows, hidden)}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onPress={(e) => {
          const i = Math.floor((e.nativeEvent.locationX - AXIS_W) / groupW);
          if (i >= 0 && i < flows.length) setSelected(flows[i].month);
        }}
        {...{ tabIndex: -1 }}>
        {width > 0 ? (
          <Svg width={width} height={HEIGHT} aria-hidden>
            {[0, 0.5, 1].map((t) => (
              <Line key={t} x1={AXIS_W} x2={width} y1={y(max * t)} y2={y(max * t)} stroke={colors.border} strokeWidth={1} />
            ))}
            {/* With nothing recorded yet the scale is a placeholder; label it and it reads "1, 1". */}
            {!hidden &&
              peak > 0 &&
              [0.5, 1].map((t) => (
                <SvgText key={t} x={AXIS_W - 6} y={y(max * t) + 4} fontSize={10} fill={colors['muted-foreground']} textAnchor="end">
                  {formatWonShort(max * t)}
                </SvgText>
              ))}
            {flows.map((f, i) => {
              const cx = AXIS_W + groupW * i + groupW / 2;
              const isSel = f.month === selected;
              const invested = Math.max(f.invested, 0);
              const expTop = y(f.expense);
              const stackGap = f.expense > 0 ? GAP : 0;
              const outX = cx + GAP / 2;
              return (
                <G key={f.month}>
                  {isSel ? <Path d={barPath(cx - groupW / 2 + 2, 0, groupW - 4, baseY, true)} fill={colors.muted} /> : null}
                  {f.incomeTotal > 0 ? (
                    <Path d={barPath(cx - barW - GAP / 2, y(f.incomeTotal), barW, baseY - y(f.incomeTotal), true)} fill={series.income} />
                  ) : null}
                  {f.expense > 0 ? <Path d={barPath(outX, expTop, barW, baseY - expTop, invested <= 0)} fill={series.expense} /> : null}
                  {invested > 0 ? (
                    <Path
                      d={barPath(outX, y(f.expense + invested), barW, Math.max(baseY - y(invested) - stackGap, 1), true)}
                      fill={series.invest}
                    />
                  ) : null}
                  <SvgText
                    x={cx}
                    y={HEIGHT - 6}
                    fontSize={11}
                    fill={isSel ? colors.foreground : colors['muted-foreground']}
                    textAnchor="middle"
                    fontWeight={isSel ? '600' : '400'}>
                    {formatMonth(f.month, { withYear: false })}
                  </SvgText>
                </G>
              );
            })}
          </Svg>
        ) : (
          <View style={{ height: HEIGHT }} />
        )}
      </Pressable>
      <View style={[styles.detail, { backgroundColor: colors.muted }]}>
        <Text size="xs" weight="medium" tone="muted-foreground">
          {formatMonth(current.month)}
        </Text>
        <View style={styles.figures}>
          <Figure label={ko.home.income} value={current.incomeTotal} />
          <Figure label={ko.home.expense} value={current.expense} />
          <Figure label={ko.home.invested} value={current.invested} />
          <Figure label={ko.home.leftover} value={current.leftover} />
        </View>
      </View>
    </View>
  );
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.figure}>
      <Text size="xs" tone="muted-foreground">
        {label}
      </Text>
      <Money value={value} weight="medium" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[3] },
  detail: { borderRadius: radius.lg, padding: space[3], gap: space[2] },
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space[2] },
  figure: { flexBasis: '50%', flexGrow: 1, gap: space[0.5] },
});
