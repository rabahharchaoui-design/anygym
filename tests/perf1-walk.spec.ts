// PLAN PERF1 (A, G): the screen switching profile on iPhone 15 WebKit at full speed (the walk is
// tests/helpers/perf1Walk.ts). Only when PERF1_WALK=1: it is a profile, not a gate.
import { test } from './fixtures';
import { walkFor } from './helpers/perf1Walk';

test.describe.configure({ retries: 0, mode: 'serial' });
test.beforeEach(({}, info) => {
  test.skip(!process.env.PERF1_WALK, 'Profile only: PERF1_WALK=1');
  test.skip(info.project.name !== 'iPhone 15', 'Profiled on the iPhone 15 profile');
});

test('PERF1 walk, iPhone 15 WebKit, full speed', walkFor('webkit'));
