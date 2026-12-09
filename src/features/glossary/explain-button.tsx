import { CircleHelp } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { ko } from '@/strings/ko';
import { Button } from '@/ui/button';
import { Dialog } from '@/ui/dialog';
import { space } from '@/ui/tokens';
import { Paragraph } from '@/ui/typography';

export type GlossaryTerm = keyof typeof ko.glossary;

/**
 * A "?" beside a number's label that opens what the number means (ko.glossary, the one
 * source). Named "<term> 설명" for screen readers; a press, never a hover, opens it.
 */
export function ExplainButton({ term }: { term: GlossaryTerm }) {
  const [open, setOpen] = useState(false);
  const entry = ko.glossary[term];
  return (
    <>
      <Button label={ko.explain.button(entry.term)} size="icon" variant="ghost" icon={CircleHelp} onPress={() => setOpen(true)} />
      <Dialog open={open} onClose={() => setOpen(false)} title={entry.term} closeLabel={ko.explain.close}>
        <ScrollView contentContainerStyle={{ gap: space[3] }}>
          {entry.body.map((p) => (
            <Paragraph key={p}>{p}</Paragraph>
          ))}
        </ScrollView>
      </Dialog>
    </>
  );
}
