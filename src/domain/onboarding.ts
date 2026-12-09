// The first-run guide on 홈 as a transition table. Unlisted events leave the step unchanged.
//
// intro → cash → instrument → plan → done. Every step can be skipped, and the whole guide
// can be closed or replaced by sample data at any point. Once done it never comes back.
// Someone who already has records never sees it: 'hasData' ends the guide while it is still
// at the intro. During the steps the guide itself creates data, so 'hasData' is ignored there.

export type GuideStep = 'intro' | 'cash' | 'instrument' | 'plan' | 'done';
export type GuideEvent =
  | 'start' // 시작하기
  | 'next' // the step's own action finished (cash saved, first instrument or plan added)
  | 'skip' // 건너뛰기
  | 'dismiss' // 안내 닫기
  | 'sample' // 샘플 데이터로 둘러보기
  | 'hasData'; // records exist that the guide did not create

const LEAVE = { dismiss: 'done', sample: 'done' } as const satisfies Partial<Record<GuideEvent, GuideStep>>;

const TRANSITIONS: Record<GuideStep, Partial<Record<GuideEvent, GuideStep>>> = {
  intro: { start: 'cash', hasData: 'done', ...LEAVE },
  cash: { next: 'instrument', skip: 'instrument', ...LEAVE },
  instrument: { next: 'plan', skip: 'plan', ...LEAVE },
  plan: { next: 'done', skip: 'done', ...LEAVE },
  done: {},
};

export const guideTransition = (step: GuideStep, event: GuideEvent): GuideStep => TRANSITIONS[step][event] ?? step;

/** The numbered steps, in order ("1/3 단계"). */
export const GUIDE_STEPS = ['cash', 'instrument', 'plan'] as const satisfies readonly GuideStep[];
export type NumberedStep = (typeof GUIDE_STEPS)[number];

export const isNumberedStep = (step: GuideStep): step is NumberedStep => (GUIDE_STEPS as readonly GuideStep[]).includes(step);

/** 1-based position of a numbered step, or 0 for intro/done. */
export const stepNumber = (step: GuideStep): number => (GUIDE_STEPS as readonly GuideStep[]).indexOf(step) + 1;

/**
 * The step to show now, given whether records exist. Applies 'hasData' without waiting for
 * it to be saved, so an existing user never sees the guide even for one frame.
 */
export const visibleStep = (step: GuideStep, hasData: boolean): GuideStep => (hasData ? guideTransition(step, 'hasData') : step);

const STEPS: readonly GuideStep[] = ['intro', 'cash', 'instrument', 'plan', 'done'];

/** Reads a persisted step. Anything unknown starts at the intro, which 'hasData' ends for existing users. */
export const parseGuideStep = (raw: unknown): GuideStep => (STEPS.includes(raw as GuideStep) ? (raw as GuideStep) : 'intro');
