import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { GuideEvent, GuideStep } from '@/domain/onboarding';
import { guideTransition, parseGuideStep } from '@/domain/onboarding';
import { guideStorage } from '@/services/storage';

import { today } from './derived';
import { useLedger } from './ledger';

type GuideState = {
  step: GuideStep;
  hydrated: boolean;
  send: (event: GuideEvent) => void;
};

/**
 * Where the first-run guide is (src/domain/onboarding.ts). Persisted under its own key, apart
 * from the ledger, so its schema never changes and "모든 데이터 삭제" does not bring it back.
 */
export const useGuide = create<GuideState>()(
  persist(
    (set) => ({
      step: 'intro',
      hydrated: false,
      send: (event) => set((s) => ({ step: guideTransition(s.step, event) })),
    }),
    {
      name: 'naite-onboarding',
      version: 1,
      storage: createJSONStorage(() => guideStorage),
      partialize: (s) => ({ step: s.step }),
      merge: (persisted, current) => ({ ...current, step: parseGuideStep((persisted as { step?: unknown } | undefined)?.step) }),
      onRehydrateStorage: () => () => {
        useGuide.setState({ hydrated: true });
      },
    },
  ),
);

/** "샘플 데이터로 둘러보기": twelve months of examples replace the ledger, and the guide ends. */
export function startSample() {
  useLedger.getState().loadSample(today());
  useGuide.getState().send('sample');
}

/** Records exist: entries, plans or instruments. Opening cash alone is not a record. */
export const ledgerHasData = (s: { entries: readonly unknown[]; plans: readonly unknown[]; instruments: object }) =>
  s.entries.length > 0 || s.plans.length > 0 || Object.keys(s.instruments).length > 0;

// Records the guide did not create end it, once both stores have loaded. Only the intro reacts
// to 'hasData' (the domain says so), and it is sent only there, so this cannot loop.
function settle() {
  const ledger = useLedger.getState();
  const guide = useGuide.getState();
  if (ledger.hydrated && guide.hydrated && guide.step === 'intro' && ledgerHasData(ledger)) guide.send('hasData');
}
useLedger.subscribe(settle);
useGuide.subscribe(settle);
