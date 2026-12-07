// PLAN YOU1: the name and the photo never leave the phone. Everything that sends or exports something
// (reports and crash notes, the run diagnostics export, the share images) is built without ever
// reading them: none of those modules imports the name, the photo or the profile.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..');
const OUTBOUND = [
  ...readdirSync(join(ROOT, 'lib/reporting')).filter((f) => f.endsWith('.ts')).map((f) => `lib/reporting/${f}`),
  'db/reports.ts',
  'db/runDiag.ts',
  'hooks/runDiag.ts',
  'hooks/runDiagLog.ts',
  'lib/shareFile.ts',
  'screens/workout/finish/shareCard.ts',
  'screens/workout/finish/useFinishShare.ts',
  'screens/run/posterCanvas.ts',
  'lib/run/poster.ts',
];
const PRIVATE = /profileName|profilePhoto|useYou|useProfilePhoto|getProfile|\.profile\b|profile\.name/;

describe('YOU1: nothing that leaves the phone reads the name or the photo', () => {
  it.each(OUTBOUND)('%s', (file) => {
    const src = readFileSync(join(ROOT, file), 'utf8');
    expect(src.match(PRIVATE)?.[0] ?? null).toBeNull();
  });
});
