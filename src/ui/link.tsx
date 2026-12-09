import type { Href } from 'expo-router';
import { Link } from 'expo-router';
import { ChevronRight, ExternalLink } from 'lucide-react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from './icon';
import { Text } from './text';
import type { ColorToken, TextSize } from './tokens';
import { space, TOUCH } from './tokens';

const isExternal = (href: Href) => typeof href === 'string' && /^[a-z]+:/i.test(href);
/**
 * Web: an outside page opens in a new tab and gets no window.opener. With asChild, Link hands
 * target/rel to the child as plain props, which react-native-web drops; it reads `hrefAttrs`.
 * mailto: stays in place (the browser hands it to the mail app).
 */
const external = (href: Href) =>
  Platform.OS === 'web' && typeof href === 'string' && /^https?:/i.test(href)
    ? ({ hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' } } as object)
    : null;

/**
 * Navigation, not an action: an <a href> on web (a route path, an https page or mailto:),
 * a link on native. Underlined, so it reads as a link without color, and at least 44pt tall.
 */
export function TextLink({
  href,
  label,
  size = 'sm',
  tone = 'foreground',
  weight = 'medium',
  hint,
  style,
}: {
  href: Href;
  label: string;
  size?: TextSize;
  tone?: ColorToken;
  weight?: 'normal' | 'medium' | 'semibold';
  hint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Link href={href} asChild>
      {/* Link asChild spreads the child's style into its own: it must be one flat object, not an array or a ({ pressed }) function. */}
      <Pressable role="link" accessibilityHint={hint} style={StyleSheet.flatten([styles.inline, style])} {...external(href)}>
        <Text size={size} tone={tone} weight={weight} style={styles.underline}>
          {label}
        </Text>
      </Pressable>
    </Link>
  );
}

/** A full-width row that opens another screen: title, optional description, and a chevron (or an outward arrow). */
export function LinkRow({ href, title, description }: { href: Href; title: string; description?: string }) {
  return (
    <Link href={href} asChild>
      <Pressable role="link" style={styles.row} {...external(href)}>
        <View style={styles.text}>
          <Text weight="medium">{title}</Text>
          {description ? (
            <Text size="xs" tone="muted-foreground">
              {description}
            </Text>
          ) : null}
        </View>
        <Icon as={isExternal(href) ? ExternalLink : ChevronRight} size={18} tone="muted-foreground" />
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  // Text starts at the box's left edge, so a link lines up with the text around it.
  inline: { minHeight: TOUCH, minWidth: TOUCH, justifyContent: 'center' },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: TOUCH, paddingVertical: space[2] },
  text: { flex: 1, gap: space[0.5] },
  underline: { textDecorationLine: 'underline' },
});
