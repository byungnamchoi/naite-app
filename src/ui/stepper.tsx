import { Minus, Plus } from 'lucide-react-native';
import type { ComponentRef } from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import type { AccessibilityActionEvent, TextInputKeyPressEvent } from 'react-native';
import { AccessibilityInfo, InputAccessoryView, Platform, StyleSheet, TextInput, View } from 'react-native';

import { MASK } from '@/lib/format';
import type { NumberField } from '@/lib/number-field';
import { editText, keyTarget, parseNumberText, stepBy, widestText } from '@/lib/number-field';
import { ko } from '@/strings/ko';

import { Button } from './button';
import { Text } from './text';
import { radius, space, text, TOUCH } from './tokens';
import { KEEP_WORDS } from './typography';
import { useStacked } from './use-stacked';
import { useColors } from './use-theme';
import { VisuallyHidden } from './visually-hidden';

const HOLD_DELAY = 450;
const HOLD_EVERY = 90;
// The value sits between two 44pt buttons in a fixed row; past 200% text it would wrap or clip.
const MAX_SCALE = 2;

type Props = {
  label: string;
  description?: string;
  value: number;
  field: NumberField;
  /** Shown after the number, outside the editable text: 원, %, 년, 년 말. */
  unit: string;
  /** The value in words, for screen readers (aria-valuetext) and the clamp message: "7%", "2036년 말". */
  format: (value: number) => string;
  /** Hidden amounts: the field shows ••••• and cannot be typed in; − and + still work. */
  masked?: boolean;
  /** Called with a new value on a step, a key, or when typing is committed; never per keystroke. */
  onChange: (value: number) => void;
};

/**
 * Label, then − value + as an input group, where the value is also a text field.
 * Typing is free while the field has focus; the value is read on blur or return by one
 * pure function per kind (lib/number-field), clamped to the bounds or restored, and a
 * polite message says which. Web: the field is role="spinbutton" with the value attributes
 * and the arrow, Page, Home and End keys. Native: the group is one adjustable element
 * (swipe up or down to step, double-tap to type). − and + repeat while held.
 */
export function Stepper({ label, description, value, field, unit, format, masked, onChange }: Props) {
  const colors = useColors();
  const stacked = useStacked();
  const id = useId();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [message, setMessage] = useState('');
  const [spoken, setSpoken] = useState('');
  // Handlers read these, so a press, a key and a blur that land in one moment agree on the value.
  const valueRef = useRef(value);
  const draftRef = useRef<string | null>(null);
  const hold = useRef<{ wait?: ReturnType<typeof setTimeout>; every?: ReturnType<typeof setInterval>; repeated: boolean }>({
    repeated: false,
  });
  useEffect(() => {
    valueRef.current = value;
  }, [value]);
  useEffect(() => () => stopHold(), []);

  const web = Platform.OS === 'web';
  const labelId = `${id}-label`;
  const messageId = `${id}-msg`;

  function say(next: string) {
    setMessage(next);
    if (next && !web) AccessibilityInfo.announceForAccessibility(next);
  }

  /** The value a step starts from: what is being typed, if it reads as a number. */
  function base(): number {
    const typed = draftRef.current;
    if (typed === null) return valueRef.current;
    const r = parseNumberText(typed, field, valueRef.current);
    return r.kind === 'ok' || r.kind === 'clamped' ? r.value : valueRef.current;
  }

  function apply(next: number) {
    draftRef.current = null;
    setDraft(null);
    valueRef.current = next;
    onChange(next);
  }

  function commit() {
    const typed = draftRef.current;
    if (typed === null) return;
    const r = parseNumberText(typed, field, valueRef.current);
    apply(r.value);
    setSpoken('');
    say(
      r.kind === 'clamped'
        ? ko.stepper.clamped(format(field.min), format(field.max))
        : r.kind === 'empty'
          ? ko.stepper.empty
          : r.kind === 'invalid'
            ? ko.stepper.invalid
            : '',
    );
  }

  function step(dir: 1 | -1): boolean {
    const from = base();
    const next = stepBy(from, field, dir * field.step);
    if (next !== from || draftRef.current !== null) apply(next);
    say('');
    setSpoken(format(next));
    return next !== (dir > 0 ? field.max : field.min);
  }

  function stopHold() {
    clearTimeout(hold.current.wait);
    clearInterval(hold.current.every);
  }

  function startHold(dir: 1 | -1) {
    stopHold();
    hold.current.repeated = false;
    hold.current.wait = setTimeout(() => {
      hold.current.repeated = true;
      if (!step(dir)) return;
      hold.current.every = setInterval(() => {
        if (!step(dir)) stopHold();
      }, HOLD_EVERY);
    }, HOLD_DELAY);
  }

  function pressed(dir: 1 | -1) {
    stopHold();
    // A hold already stepped; the release that ends it is not one more step.
    if (hold.current.repeated) hold.current.repeated = false;
    else step(dir);
  }

  function onKeyPress(e: TextInputKeyPressEvent) {
    const next = keyTarget(e.nativeEvent.key, base(), field);
    if (next === null) return;
    e.preventDefault();
    apply(next);
    say('');
    setSpoken('');
  }

  const shown = masked ? MASK : (draft ?? editText(value, field));
  const valueText = masked ? MASK : format(value);
  const atMin = value <= field.min;
  const atMax = value >= field.max;
  const decimal = field.kind === 'percent';
  const signed = field.min < 0;
  // Android's signed number pad has a minus key; iOS's pads have neither minus nor return,
  // so iOS gets a bar above the pad with ± (signed fields) and 완료.
  const keyboardType = signed && Platform.OS === 'android' ? 'numeric' : decimal ? 'decimal-pad' : 'number-pad';
  const accessoryId = Platform.OS === 'ios' ? `${id}-pad` : undefined;

  function flipSign() {
    const t = draftRef.current ?? editText(valueRef.current, field);
    const next = t.startsWith('-') ? t.slice(1) : `-${t}`;
    draftRef.current = next;
    setDraft(next);
  }

  const native = web
    ? null
    : {
        accessible: true,
        accessibilityRole: 'adjustable' as const,
        accessibilityLabel: label,
        accessibilityHint: description,
        accessibilityValue: { text: valueText },
        accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }],
        onAccessibilityAction: (e: AccessibilityActionEvent) => {
          const name = e.nativeEvent.actionName;
          if (name === 'increment') step(1);
          else if (name === 'decrement') step(-1);
          else if (!masked) inputRef.current?.focus();
        },
      };

  return (
    <View style={styles.wrap}>
      <View style={[styles.row, stacked && styles.stacked]}>
        <View style={styles.text}>
          <Text weight="medium" nativeID={labelId} {...KEEP_WORDS}>
            {label}
          </Text>
          {description ? (
            <Text size="xs" tone="muted-foreground" nativeID={`${id}-desc`} {...KEEP_WORDS}>
              {description}
            </Text>
          ) : null}
        </View>
        <View
          {...(web ? { role: 'group' as const, 'aria-labelledby': labelId } : native)}
          style={[
            styles.group,
            stacked && styles.groupStacked,
            { borderColor: focused ? colors.ring : colors.input },
            focused && [styles.ring, { outlineColor: colors.ring }],
          ]}>
          <Button
            label={ko.common.decrease(label)}
            size="icon"
            variant="ghost"
            icon={Minus}
            inert={atMin}
            onPressIn={() => startHold(-1)}
            onPressOut={stopHold}
            onPress={() => pressed(-1)}
          />
          <View style={[styles.center, stacked && styles.centerStacked]}>
            <View style={[styles.field, stacked && styles.grow]}>
              {/* Sets the field's width to the widest usual value, at the current text size. */}
              <Text
                size="base"
                weight="semibold"
                tabular
                numberOfLines={1}
                maxFontSizeMultiplier={MAX_SCALE}
                style={styles.sizer}
                aria-hidden>
                {widestText(field)}
              </Text>
              <TextInput
                ref={inputRef}
                value={shown}
                editable={!masked}
                onChangeText={(t) => {
                  draftRef.current = t;
                  setDraft(t);
                  setMessage('');
                }}
                onFocus={(e) => {
                  setFocused(true);
                  // Select all once the click has placed the caret, unless typing has already begun.
                  if (web) {
                    const node = e.target as unknown as HTMLInputElement;
                    setTimeout(() => {
                      if (draftRef.current === null && document.activeElement === node) node.select();
                    }, 0);
                  }
                }}
                onBlur={() => {
                  setFocused(false);
                  commit();
                }}
                onSubmitEditing={commit}
                onKeyPress={onKeyPress}
                selectTextOnFocus={!web}
                maxFontSizeMultiplier={MAX_SCALE}
                keyboardType={keyboardType}
                inputAccessoryViewID={accessoryId}
                // On native, inputMode would override keyboardType.
                inputMode={web ? (signed ? 'text' : decimal ? 'decimal' : 'numeric') : undefined}
                returnKeyType="done"
                enterKeyHint="done"
                autoComplete="off"
                autoCorrect={false}
                {...(web
                  ? {
                      role: 'spinbutton' as const,
                      'aria-labelledby': labelId,
                      'aria-describedby': [description && `${id}-desc`, message && messageId].filter(Boolean).join(' ') || undefined,
                      'aria-valuenow': masked ? undefined : value,
                      'aria-valuemin': field.min,
                      'aria-valuemax': field.max,
                      'aria-valuetext': valueText,
                    }
                  : { accessibilityLabel: label })}
                style={[StyleSheet.absoluteFill, styles.input, { fontSize: text.base.fontSize, color: colors.foreground }]}
              />
            </View>
            <Text size="sm" tone="muted-foreground" maxFontSizeMultiplier={MAX_SCALE} aria-hidden>
              {unit}
            </Text>
          </View>
          <Button
            label={ko.common.increase(label)}
            size="icon"
            variant="ghost"
            icon={Plus}
            inert={atMax}
            onPressIn={() => startHold(1)}
            onPressOut={stopHold}
            onPress={() => pressed(1)}
          />
        </View>
      </View>
      {/* Stays mounted so what appears in it is read out; empty, it takes no space. */}
      <Text nativeID={messageId} size="xs" tone="muted-foreground" aria-live="polite" style={[styles.message, !message && styles.empty]}>
        {message}
      </Text>
      <VisuallyHidden live>{spoken}</VisuallyHidden>
      {accessoryId ? (
        <InputAccessoryView nativeID={accessoryId}>
          <View style={[styles.pad, { backgroundColor: colors.muted, borderColor: colors.border }]}>
            {signed ? <Button label={ko.stepper.sign} size="sm" variant="ghost" glyph="±" onPress={flipSign} /> : null}
            <Button label={ko.common.done} size="sm" variant="ghost" onPress={() => inputRef.current?.blur()} style={styles.done} />
          </View>
        </InputAccessoryView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[1] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  stacked: { flexDirection: 'column', alignItems: 'stretch', gap: space[2] },
  text: { flex: 1, gap: space[0.5] },
  group: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md },
  groupStacked: { alignSelf: 'stretch' },
  ring: { outlineWidth: 2, outlineStyle: 'solid', outlineOffset: 2 },
  center: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[1], paddingHorizontal: space[1] },
  centerStacked: { flex: 1 },
  grow: { flex: 1 },
  field: { minHeight: TOUCH, justifyContent: 'center' },
  sizer: { opacity: 0, paddingHorizontal: space[1] },
  input: { paddingHorizontal: space[1], paddingVertical: 0, textAlign: 'right', fontWeight: '600', fontVariant: ['tabular-nums'] },
  message: { textAlign: 'right' },
  pad: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: space[2] },
  done: { marginLeft: 'auto' },
  empty: { height: 0 },
});
