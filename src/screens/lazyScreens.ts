// PLAN PB1: the screens kept out of the first download (Today, the tab bar and a workout start stay
// in it). Each is one chunk, precached by the service worker like the rest of the app; the tab
// roots are fetched quietly once the first screen has settled (preloadTabs), so a tap rarely waits.
import { lazyScreen } from '../components/LazyScreen';

// The You tab (M14) and the screens only it opens.
const settings = lazyScreen(() => import('./SettingsScreen').then((m) => m.SettingsScreen));
export const SettingsScreen = settings.Screen;
export const BadgesScreen = lazyScreen(() => import('./settings/BadgesScreen').then((m) => m.BadgesScreen)).Screen;
export const ImportReview = lazyScreen(() => import('./settings/ImportReview').then((m) => m.ImportReview)).Screen;
export const GymsScreen = lazyScreen(() => import('./settings/GymsScreen').then((m) => m.GymsScreen)).Screen;
export const GymDetail = lazyScreen(() => import('./settings/GymDetail').then((m) => m.GymDetail)).Screen;
export const GymEquipment = lazyScreen(() => import('./settings/GymEquipment').then((m) => m.GymEquipment)).Screen;
export const EquipmentWeights = lazyScreen(() => import('./settings/EquipmentWeights').then((m) => m.EquipmentWeights)).Screen;
// The owner's move review (#/review), reached from a link only.
export const ReviewScreen = lazyScreen(() => import('./review/ReviewScreen').then((m) => m.ReviewScreen)).Screen;
export const CandidateReviewScreen = lazyScreen(() => import('./review/CandidateReviewScreen').then((m) => m.CandidateReviewScreen)).Screen;

// PLAN 7.3: the developer pages (#/dev/...?dev), never part of the first download.
export const PlatesDevScreen = lazyScreen(() => import('./dev/PlatesDevScreen').then((m) => m.PlatesDevScreen)).Screen;
export const LoadsDevScreen = lazyScreen(() => import('./dev/LoadsDevScreen').then((m) => m.LoadsDevScreen)).Screen;
export const InfoDevScreen = lazyScreen(() => import('./dev/InfoDevScreen').then((m) => m.InfoDevScreen)).Screen;
export const UiDevScreen = lazyScreen(() => import('./dev/UiDevScreen').then((m) => m.UiDevScreen)).Screen;

// The History tab and a workout in it (PLAN 7.1 made them big: the calendar, records, lift links).
const history = lazyScreen(() => import('./HistoryScreen').then((m) => m.HistoryScreen));
export const HistoryScreen = history.Screen;
export const HistoryDetail = lazyScreen(() => import('./history/HistoryDetail').then((m) => m.HistoryDetail)).Screen;

// The Run tab (PLAN 4.2), a run's detail and the records (they bring the map and the share card).
// PLAN R1: through lazyScreen too, so a file that cannot load shows the load error in place of
// that screen, never the app wide "Something went wrong".
const run = lazyScreen(() => import('./run/RunScreen').then((m) => m.RunScreen));
export const RunScreen = run.Screen;
export const RunDetail = lazyScreen(() => import('./history/RunDetail').then((m) => m.RunDetail)).Screen;
// PLAN 7.1: one exercise's History, Charts and Records (from exercise info and a History workout).
export const ExerciseHistory = lazyScreen(() => import('./history/lift/ExerciseHistory').then((m) => m.ExerciseHistory), { title: 'History and records', back: { to: '/history', label: 'Back to History' } }).Screen;
export const RunRecords = lazyScreen(() => import('./history/RunRecords').then((m) => m.RunRecords)).Screen;

// PLAN 7.3: the first run questions (#/welcome), opened once by a new person.
export const IntakeScreen = lazyScreen(() => import('./intake/IntakeScreen').then((m) => m.IntakeScreen)).Screen;

// PLAN 7.3: the workout logger, its own download, fetched with the tab roots once Today has
// settled (preloadTabs), so Start draws it in the same tap.
// If its file cannot load, the error keeps a way back to Today, and Try again reloads (the
// workout is saved; lazyScreen's reloadsUnderWorkout).
const workout = lazyScreen(() => import('./workout/WorkoutScreen').then((m) => m.WorkoutScreen), { title: 'Workout', back: { to: '/', label: 'Back to Today' } }, { reloadsUnderWorkout: true });
export const WorkoutScreen = workout.Screen;

// PLAN M18b: the finish celebration, its own chunk (under 30 KB); the workout fetches it ahead.
const finish = lazyScreen(() => import('./workout/finish/FinishScreen').then((m) => m.FinishScreen));
export const FinishScreen = finish.Screen;
/** The finish screen's file, fetched while a workout is open so Finish never waits for it. */
export const preloadFinish = finish.preload;

// PLAN PB2: Quick workout (the choose screen, the curate deck and the swipe builder), opened from
// Today. Fetched with the tab roots once the app has settled, so a tap on Today draws it at once.
const quick = lazyScreen(() => import('./quick/QuickScreen').then((m) => m.QuickScreen), { title: 'Quick workout', back: { to: '/', label: 'Back to Today' } });
export const QuickScreen = quick.Screen;

/** The Run tab's file, fetched right after the app starts so it is there before the tab is tapped. */
export const preloadRun = run.preload;

/** The workout logger's, the tab roots' and Quick's files, fetched after the app has started (a failure is tried again when the tab opens). */
export function preloadTabs(): void {
  void workout.preload();
  void quick.preload();
  void settings.preload();
  void history.preload();
}
