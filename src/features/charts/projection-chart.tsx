import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import type { ProjectionRow, Scenario } from '@/domain/projection';
import { SCENARIO_SPREAD_PCT } from '@/domain/projection';
import { formatWonKorean, formatWonShort } from '@/lib/format';
import { ko } from '@/strings/ko';
import { space } from '@/ui/tokens';
import { useColors, useSeriesColors } from '@/ui/use-theme';

import { ChartLegend } from './chart-legend';
import { linePath, niceMax, stackLabels, withAlpha } from './geometry';

const HEIGHT = 220;
const AXIS_W = 44;
const END_LABEL_W = 46;
const BOTTOM = 22;
const TOP = 10;
const END_LABEL_GAP = 13;

type Props = {
  scenarios: Record<Scenario, ProjectionRow[]>;
  selectedYear: number;
  onSelectYear: (year: number) => void;
  hidden: boolean;
};

/** Base scenario as a line inside the low–high band, principal dashed. Tap picks the nearest year. */
export function ProjectionChart({ scenarios, selectedYear, onSelectYear, hidden }: Props) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const base = scenarios.base;
  const n = base.length;
  const last = n - 1;
  const plotW = Math.max(width - AXIS_W - END_LABEL_W, 1);
  const plotH = HEIGHT - BOTTOM - TOP;
  const peak = Math.max(0, ...scenarios.high.map((r) => r.totalKRW), ...base.map((r) => r.principalKRW));
  const max = niceMax(Math.max(1, peak));
  const x = (i: number) => AXIS_W + (n <= 1 ? 0 : (i / last) * plotW);
  const y = (v: number) => TOP + plotH - (Math.max(v, 0) / max) * plotH;
  const pts = (rows: ProjectionRow[], key: 'totalKRW' | 'principalKRW') => rows.map((r, i) => ({ x: x(i), y: y(r[key]) }));

  const line = useSeriesColors().projection;
  const band = `${linePath(pts(scenarios.high, 'totalKRW'))} ${linePath(pts(scenarios.low, 'totalKRW').reverse()).replace(/^M/, 'L')} Z`;
  const sel = Math.max(
    0,
    base.findIndex((r) => r.year === selectedYear),
  );
  const tickEvery = Math.max(1, Math.ceil(n / 5));

  // End labels, nudged apart and kept above the year axis. With nothing to project (no cash, no
  // plan) the three end at the same value and there is no range to name, so none is drawn.
  const order = ['high', 'base', 'low'] as const;
  const flat = scenarios.high[last].totalKRW - scenarios.low[last].totalKRW < 1;
  const endYs = stackLabels(
    order.map((s) => y(scenarios[s][last].totalKRW)),
    END_LABEL_GAP,
    TOP + 6,
    TOP + plotH - 10,
  );
  const ends = flat ? [] : order.map((s, i) => ({ s, y: endYs[i] }));

  const summary = hidden
    ? ko.future.chart
    : ko.future.chartSummary(
        base[last].year,
        formatWonKorean(scenarios.low[last].totalKRW),
        formatWonKorean(base[last].totalKRW),
        formatWonKorean(scenarios.high[last].totalKRW),
      );

  return (
    <View style={styles.wrap}>
      <ChartLegend
        items={[
          { label: ko.future.legendBase, color: line },
          { label: ko.future.legendRange(SCENARIO_SPREAD_PCT), color: withAlpha(line, 0.25) },
          { label: ko.future.principal, color: colors['muted-foreground'], dashed: true },
        ]}
      />
      <Pressable
        role="img"
        aria-label={summary}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onPress={(e) => {
          const i = Math.round(((e.nativeEvent.locationX - AXIS_W) / plotW) * last);
          onSelectYear(base[Math.min(last, Math.max(0, i))].year);
        }}
        {...{ tabIndex: -1 }}>
        {width > 0 ? (
          <Svg width={width} height={HEIGHT} aria-hidden>
            {[0, 0.5, 1].map((t) => (
              <Line key={t} x1={AXIS_W} x2={AXIS_W + plotW} y1={y(max * t)} y2={y(max * t)} stroke={colors.border} strokeWidth={1} />
            ))}
            {!hidden &&
              peak > 0 &&
              [0.5, 1].map((t) => (
                <SvgText key={t} x={AXIS_W - 6} y={y(max * t) + 4} fontSize={10} fill={colors['muted-foreground']} textAnchor="end">
                  {formatWonShort(max * t)}
                </SvgText>
              ))}
            <Path d={band} fill={withAlpha(line, 0.15)} />
            <Path
              d={linePath(pts(base, 'principalKRW'))}
              stroke={colors['muted-foreground']}
              strokeWidth={1.5}
              strokeDasharray="4 4"
              fill="none"
            />
            <Path d={linePath(pts(base, 'totalKRW'))} stroke={line} strokeWidth={2} fill="none" strokeLinejoin="round" />
            <Line x1={x(sel)} x2={x(sel)} y1={TOP} y2={TOP + plotH} stroke={colors.ring} strokeWidth={1} strokeDasharray="2 3" />
            <Circle cx={x(sel)} cy={y(base[sel].totalKRW)} r={5} fill={line} stroke={colors.card} strokeWidth={2} />
            {ends.map((e) => (
              <SvgText
                key={e.s}
                x={AXIS_W + plotW + 6}
                y={e.y + 4}
                fontSize={10}
                fill={colors['muted-foreground']}
                fontWeight={e.s === 'base' ? '600' : '400'}>
                {ko.scenario[e.s]}
              </SvgText>
            ))}
            {base.map((r, i) =>
              i % tickEvery === 0 || i === last ? (
                <SvgText
                  key={r.year}
                  x={x(i)}
                  y={HEIGHT - 6}
                  fontSize={10}
                  fill={i === sel ? colors.foreground : colors['muted-foreground']}
                  fontWeight={i === sel ? '600' : '400'}
                  textAnchor="middle">
                  {`'${String(r.year).slice(2)}`}
                </SvgText>
              ) : null,
            )}
          </Svg>
        ) : (
          <View style={{ height: HEIGHT }} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: space[3] } });
