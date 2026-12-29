// The styles of every lazy screen (lazyScreens.ts), shipped in the first CSS file (scripts/eagerCss.ts).
//
// Why: Safari does not apply a stylesheet that has loaded while another one is still on its way, and
// the warm-up fetches many screens at once, so a screen could be drawn without its styles for up to a
// second. And a stylesheet that failed once is never asked for again: the screen stayed unstyled until
// a reload. With the styles already here, opening a screen waits for its JavaScript only.
//
// main.tsx imports this after styles/base.css and styles/transitions.css: a lazy screen's styles always
// came after those and override them (.num). The Workout and Intake screens keep their older place (App.tsx).
// A shared style these screens compose (DataField's number) lands here too, after base.css: the look it
// already had once the warm-up was done.
import 'virtual:eager-css/screens/run/RunScreen';
import 'virtual:eager-css/screens/quick/QuickScreen';
import 'virtual:eager-css/screens/SettingsScreen';
import 'virtual:eager-css/screens/HistoryScreen';
// A lazy part of History, but on screen from its first frame.
import 'virtual:eager-css/screens/history/HistoryCalendar';
import 'virtual:eager-css/screens/history/HistoryDetail';
import 'virtual:eager-css/screens/history/lift/ExerciseHistory';
import 'virtual:eager-css/screens/history/RunDetail';
import 'virtual:eager-css/screens/history/RunRecords';
import 'virtual:eager-css/screens/settings/BadgesScreen';
import 'virtual:eager-css/screens/settings/GymsScreen';
import 'virtual:eager-css/screens/settings/GymDetail';
import 'virtual:eager-css/screens/settings/GymEquipment';
import 'virtual:eager-css/screens/settings/EquipmentWeights';
import 'virtual:eager-css/screens/settings/ImportReview';
import 'virtual:eager-css/screens/workout/finish/FinishScreen';
import 'virtual:eager-css/screens/review/ReviewScreen';
import 'virtual:eager-css/screens/review/CandidateReviewScreen';
