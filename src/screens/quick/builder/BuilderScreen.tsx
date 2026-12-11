import { useState } from 'react';
import { useBackStep } from '../../../ui/backStep';
import { QUICK_DEPS } from '../../../data/quick';
import { useQuickBuilder } from '../../../hooks/useQuickBuilder';
import type { QuickInput, QuickItem, QuickMinutes } from '../../../lib/quick';
import { builtConcept } from '../../../lib/quickBuilder';
import { BuilderDeck } from './BuilderDeck';
import { DurationStep } from './DurationStep';

// PLAN Q8: "Pick exercises myself" on Quick (SPEC 20.3 addendum): the minutes first, then the swipe
// builder's deck. Back from the deck goes to the minutes (what was added stays); Back from the minutes
// returns to the choose screen with nothing saved. Start hands the kept moves to the screen, which
// starts them the way a curated Quick workout starts.

type Props = {
  input: QuickInput | null;
  chip: QuickMinutes;
  reduced: boolean;
  error: string;
  onBack: () => void;
  onSearch: () => void;
  onStart: (concept: { id: 'focus'; variant: 'custom'; items: QuickItem[] }, minutes: QuickMinutes) => void;
};

export function BuilderScreen({ input, chip, reduced, error, onBack, onSearch, onStart }: Props) {
  const [minutes, setMinutes] = useState<QuickMinutes>(chip);
  const [step, setStep] = useState<'time' | 'deck'>('time');
  const b = useQuickBuilder(input, QUICK_DEPS, minutes);
  // PLAN Q4 (open bug, Dec 11): the edge swipe back goes one step, as Back does: the deck to the minutes (what was added stays), the minutes to the choose screen.
  useBackStep(step === 'deck' ? () => setStep('time') : onBack);
  if (step === 'time')
    return (
      <DurationStep
        chip={minutes}
        onBack={onBack}
        onPick={(m) => {
          setMinutes(m);
          setStep('deck');
        }}
      />
    );
  return <BuilderDeck b={b} budget={minutes} reduced={reduced} error={error} onBack={() => setStep('time')} onSearch={onSearch} onStart={() => b.view && onStart(builtConcept(b.view), minutes)} />;
}
