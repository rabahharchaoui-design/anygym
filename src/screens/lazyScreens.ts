// PLAN PB1: the screens kept out of the first download (Today, the tab bar and a workout start stay
// in it). Each is one chunk, precached by the service worker like the rest of the app; the tab
// roots are fetched quietly once the first screen has settled (preloadTabs), so a tap rarely waits.
import { lazyPart, lazyScreen } from '../components/LazyScreen';
import { idleQueue } from '../ui/idleQueue';
import { transitionRunning } from '../ui/nav';

// The You tab (M14) and the screens only it opens.
const settings = lazyScreen(() => import('./SettingsScreen').then((m) => m.SettingsScreen));
export const SettingsScreen = settings.Screen;
// PLAN PERF1 (D): the pushed screens carry their bar, drawn over a placeholder in the slide's first
// frame should a file still be on its way (and on a load error), and are fetched ahead (preloadDetails).
const toYou = { to: '/settings', label: 'Back to You' };
const toHistory = { to: '/history', label: 'Back to History' };
const badges = lazyScreen(() => import('./settings/BadgesScreen').then((m) => m.BadgesScreen), { title: 'Badges', back: toYou });
export const BadgesScreen = badges.Screen;
export const ImportReview = lazyScreen(() => import('./settings/ImportReview').then((m) => m.ImportReview)).Screen;
const gyms = lazyScreen(() => import('./settings/GymsScreen').then((m) => m.GymsScreen), { title: 'Gyms', back: toYou });
export const GymsScreen = gyms.Screen;
const gymDetail = lazyScreen(() => import('./settings/GymDetail').then((m) => m.GymDetail), { title: '', back: { to: '/settings/gyms', label: 'Back to Gyms' } });
export const GymDetail = gymDetail.Screen;
export const GymEquipment = lazyScreen(() => import('./settings/GymEquipment').then((m) => m.GymEquipment)).Screen;
const weights = lazyScreen(() => import('./settings/EquipmentWeights').then((m) => m.EquipmentWeights));
export const EquipmentWeights = weights.Screen;
// The owner's move review (#/review), reached from a link only.
export const ReviewScreen = lazyScreen(() => import('./review/ReviewScreen').then((m) => m.ReviewScreen)).Screen;
export const CandidateReviewScreen = lazyScreen(() => import('./review/CandidateReviewScreen').then((m) => m.CandidateReviewScreen)).Screen;

// PLAN 7.3: the developer pages (#/dev/...?dev), never part of the first download.
export const PlatesDevScreen = lazyScreen(() => import('./dev/PlatesDevScreen').then((m) => m.PlatesDevScreen)).Screen;
export const LoadsDevScreen = lazyScreen(() => import('./dev/LoadsDevScreen').then((m) => m.LoadsDevScreen)).Screen;
export const InfoDevScreen = lazyScreen(() => import('./dev/InfoDevScreen').then((m) => m.InfoDevScreen)).Screen;
export const UiDevScreen = lazyScreen(() => import('./dev/UiDevScreen').then((m) => m.UiDevScreen)).Screen;
// The viewport numbers, opened by 7 taps on Today's title: in every build.
export const ViewportDevScreen = lazyScreen(() => import('./dev/ViewportDevScreen').then((m) => m.ViewportDevScreen), { title: 'Viewport', back: { to: '/', label: 'Back to Today' } }).Screen;

// The History tab and a workout in it (PLAN 7.1 made them big: the calendar, records, lift links).
const history = lazyScreen(() => import('./HistoryScreen').then((m) => m.HistoryScreen));
export const HistoryScreen = history.Screen;
const historyDetail = lazyScreen(() => import('./history/HistoryDetail').then((m) => m.HistoryDetail), { title: '', back: toHistory });
export const HistoryDetail = historyDetail.Screen;

// The Run tab (PLAN 4.2), a run's detail and the records (they bring the map and the share card).
// PLAN R1: through lazyScreen too, so a file that cannot load shows the load error in place of
// that screen, never the app wide "Something went wrong".
const run = lazyScreen(() => import('./run/RunScreen').then((m) => m.RunScreen));
export const RunScreen = run.Screen;
const runDetail = lazyScreen(() => import('./history/RunDetail').then((m) => m.RunDetail), { title: '', back: toHistory });
export const RunDetail = runDetail.Screen;
// PLAN 7.1: one exercise's History, Charts and Records (from exercise info and a History workout).
const lift = lazyScreen(() => import('./history/lift/ExerciseHistory').then((m) => m.ExerciseHistory), { title: 'History and records', back: toHistory });
export const ExerciseHistory = lift.Screen;
const runRecords = lazyScreen(() => import('./history/RunRecords').then((m) => m.RunRecords), { title: 'Run records', back: toHistory });
export const RunRecords = runRecords.Screen;

// PLAN 7.3: the first run questions (#/welcome), opened once by a new person.
export const IntakeScreen = lazyScreen(() => import('./intake/IntakeScreen').then((m) => m.IntakeScreen)).Screen;

// PLAN 7.3: the workout logger, its own download, fetched with the tab roots once Today has
// settled (preloadTabs), so Start draws it in the same tap.
// If its file cannot load, the error keeps a way back to Today, and Try again reloads (the
// workout is saved; lazyScreen's reloadsUnderWorkout).
const workout = lazyScreen(() => import('./workout/WorkoutScreen').then((m) => m.WorkoutScreen), { title: 'Workout', back: { to: '/', label: 'Back to Today' }, bare: true }, { reloadsUnderWorkout: true });
export const WorkoutScreen = workout.Screen;
/** The still workout under an edge swipe back to it (left out if its file is not here). */
export const WorkoutUnder = lazyPart<{ path: string }>(() => import('./workout/WorkoutScreen').then((m) => m.WorkoutUnder), null);

// PLAN M18b: the finish celebration, its own chunk (under 30 KB); the workout fetches it ahead.
const finish = lazyScreen(() => import('./workout/finish/FinishScreen').then((m) => m.FinishScreen));
export const FinishScreen = finish.Screen;
/** The finish screen's file, fetched while a workout is open so Finish never waits for it. */
export const preloadFinish = finish.preload;

// PLAN PB2: Quick workout (the choose screen, the curate deck and the swipe builder), opened from
// Today. Fetched with the tab roots once the app has settled, so a tap on Today draws it at once.
const quick = lazyScreen(() => import('./quick/QuickScreen').then((m) => m.QuickScreen), { title: 'Quick workout', back: { to: '/', label: 'Back to Today' } });
export const QuickScreen = quick.Screen;



/**
 * PLAN PERF1 (D): the screens pushed from History and from You, fetched one at a time while the app is
 * idle (ui/idleQueue.ts: after the load event, never on the workout, the Run tab or mid slide), so the
 * first push draws its screen in the slide. `area`: that tab just showed, its screens go first.
 */
const HISTORY_DETAILS = [
  ['historyDetail', historyDetail.preload],
  ['lift', lift.preload],
  ['runDetail', runDetail.preload],
  ['runRecords', runRecords.preload],
] as const;
const YOU_DETAILS = [
  ['badges', badges.preload],
  ['gyms', gyms.preload],
  ['gymDetail', gymDetail.preload],
  ['weights', weights.preload],
] as const;
const busy = () => /^#\/(workout|run)(\/|$|\?)/.test(window.location.hash) || transitionRunning();
let details: ReturnType<typeof idleQueue> | null = null;
/**
 * The Run tab's, the workout logger's, the tab roots' and Quick's files, fetched together once the
 * app has started (App.tsx, 1.2 s), so the first tap or push draws its screen at once. Warm-ups
 * (integration fix, Dec 22): never started offline, and one that could not be fetched (or is asked
 * for offline) goes to the quiet queue below, tried again later, never logged by the app.
 */
const TABS = [
  ['run', run.preload],
  ['workout', workout.preload],
  ['quick', quick.preload],
  ['settings', settings.preload],
  ['history', history.preload],
] as const;
export function preloadTabs(): void {
  const queue = (details ??= idleQueue(busy));
  for (const tab of TABS) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) queue.add([tab], true);
    else void tab[1]().then((done) => done || queue.add([tab], true));
  }
}
export function preloadDetails(area?: 'history' | 'you'): void {
  details ??= idleQueue(busy);
  if (area === 'history') details.add(HISTORY_DETAILS, true);
  else if (area === 'you') details.add(YOU_DETAILS, true);
  else details.add([...HISTORY_DETAILS, ...YOU_DETAILS]);
}
