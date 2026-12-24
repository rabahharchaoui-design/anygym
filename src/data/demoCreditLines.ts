// PLAN D1: the credits Settings, About shows for demo pictures not from free-exercise-db. The file
// is checked whole (complete entries, catalog ids) by scripts/demo-review.ts and the D1 tests, so
// the phone only words it (lib/demoCredits.ts).
import file from './demoCredits.json';
import { creditLines, type DemoCredit } from '../lib/demoCredits';

export const DEMO_CREDIT_LINES = creditLines(new Map(Object.entries(file.credits) as [string, DemoCredit][]));
