import { Star } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { Favorite } from '@/domain/types';
import { useLedger } from '@/store/ledger';
import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { Label } from '@/ui/label';
import { space } from '@/ui/tokens';

/** Saved favorites as one row of chips at the top of a new form. One tap fills the form. Absent when there are none. */
export function FavoritesRow({ onApply }: { onApply: (f: Favorite) => void }) {
  const favorites = useLedger((s) => s.favorites);
  if (favorites.length === 0) return null;
  return (
    <View style={styles.block}>
      <Label>{ko.entryForm.favorites}</Label>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View role="group" aria-label={ko.entryForm.favorites} style={styles.row}>
          {favorites.map((f) => (
            <Button key={f.id} label={f.name} icon={Star} variant="outline" size="sm" onPress={() => onApply(f)} style={styles.chip} />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: space[2] },
  row: { flexDirection: 'row', gap: space[2] },
  chip: { borderRadius: 999 },
});
