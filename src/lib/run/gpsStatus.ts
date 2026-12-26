// The GPS chip on the run start screen (PLAN 4.2, competitor gap 5): what the phone knows about
// its position, in plain words. It only informs: nothing here can stop a run from starting.
// Pure: the permission, the last fix and the clock come in.
import type { DistanceUnit } from '../intake/answers';
import { GAP_SEC, MAX_ACCURACY_M, METERS_PER_MILE } from '../gps';
import { FIX_LAG_MS } from './live';

export type GeoPermission = 'unknown' | 'prompt' | 'granted' | 'denied';
export type GeoFix = { lat: number; lng: number; accuracy: number; t: number };
export type GeoProblem = 'denied' | 'unavailable' | 'timeout';

export type GeoState = {
  /** The phone has a location API at all. */
  supported: boolean;
  permission: GeoPermission;
  /** The app is listening for positions right now. */
  watching: boolean;
  fix: GeoFix | null;
  problem: GeoProblem | null;
};

export const GEO_START: GeoState = { supported: true, permission: 'unknown', watching: false, fix: null, problem: null };

export type GpsStatus = 'none' | 'ask' | 'searching' | 'good' | 'weak' | 'denied' | 'no-signal';
export type GpsTone = 'ok' | 'warn' | 'off' | 'busy';

/** A fix older than this is no longer where you are: the chip goes back to searching (the gap rule of lib/gps). */
export const FIX_FRESH_MS = GAP_SEC * 1000;

export function gpsStatus(s: GeoState, now: number): GpsStatus {
  if (!s.supported) return 'none';
  if (s.permission === 'denied' || s.problem === 'denied') return 'denied';
  if (s.fix && now - s.fix.t <= FIX_FRESH_MS) return s.fix.accuracy <= MAX_ACCURACY_M ? 'good' : 'weak';
  if (!s.watching) return 'ask';
  if (s.problem) return 'no-signal';
  return 'searching';
}

/**
 * The "you are here" dot of the start map (PLAN R1 8): only while the fix is fresh (good or weak).
 * Searching, no signal, denied or a stale fix: no dot, the chip says why.
 */
export function hereDot(fix: GeoFix | null, status: GpsStatus): GeoFix | null {
  return fix && (status === 'good' || status === 'weak') ? fix : null;
}

/** What the live run knows (lib/run/live): its last trusted position and whether location was refused or failed. */
type LiveGps = { here: GeoFix | null; gps: 'denied' | 'unavailable' | null };

/** The live run's GPS status, read with the same rule as the start chip (gpsStatus): the run is always watching. */
export function liveGpsStatus(run: LiveGps, now: number): GpsStatus {
  return gpsStatus({ supported: true, permission: run.gps === 'denied' ? 'denied' : 'granted', watching: true, fix: run.here, problem: run.gps }, now);
}

/**
 * The live map's "you are here" (PLAN R3 2): the start map's rule (hereDot), so the dot, the centring
 * and "Back to where I am" go when GPS is lost or location is denied. The drawn route stays.
 */
export const liveHere = (run: LiveGps, now: number): GeoFix | null => hereDot(run.here, liveGpsStatus(run, now));

const FEET_PER_MILE = 5280;

/** "about 40 m" or "about 130 ft": rounded so it never reads as more exact than the phone is. */
export function accuracyWords(accuracyM: number, unit: DistanceUnit): string {
  if (unit === 'mi') {
    const ft = (accuracyM / METERS_PER_MILE) * FEET_PER_MILE;
    return `about ${Math.max(10, Math.round(ft / 10) * 10)} ft`;
  }
  return `about ${Math.max(5, Math.round(accuracyM / 5) * 5)} m`;
}

export type GpsWords = {
  /** The chip. */
  chip: string;
  tone: GpsTone;
  /** The sheet behind the chip: a title and one to three plain lines. */
  title: string;
  lines: string[];
};

export type Platform = 'ios' | 'android' | 'other';

/** How to turn location back on, by phone. The app cannot open these settings itself. */
export function turnOnSteps(platform: Platform): string[] {
  if (platform === 'ios') return ['Open the Settings app, then Privacy & Security, then Location Services.', 'Tap Safari Websites (or AnyGym) and pick While Using the App.', 'Come back here and tap Try again.'];
  if (platform === 'android') return ['Tap and hold the AnyGym icon, then App info, then Permissions.', 'Tap Location and pick Allow only while using the app.', 'Come back here and tap Try again.'];
  return ['Allow location for this site in your browser settings.', 'Come back here and tap Try again.'];
}

/** The same without "Come back here and tap Try again": for a finished run, where there is nothing to try. */
export const locationSteps = (platform: Platform): string[] => turnOnSteps(platform).slice(0, -1);

export function gpsWords(status: GpsStatus, fix: GeoFix | null, unit: DistanceUnit, platform: Platform): GpsWords {
  switch (status) {
    case 'good':
      return { chip: 'GPS ready', tone: 'ok', title: 'GPS ready', lines: [`Your phone knows where you are to within ${accuracyWords(fix?.accuracy ?? MAX_ACCURACY_M, unit)}.`] };
    case 'weak': {
      const within = accuracyWords(fix?.accuracy ?? MAX_ACCURACY_M, unit);
      return { chip: `GPS weak · ${within}`, tone: 'warn', title: 'GPS is weak', lines: [`Your phone only knows where you are to within ${within}.`, 'It gets better outside, away from tall buildings. You can start now and it will catch up.'] };
    }
    case 'searching':
      return { chip: 'Finding GPS', tone: 'busy', title: 'Finding GPS', lines: ['This takes a few seconds, longer indoors.', 'You can start now. You do not have to wait.'] };
    case 'no-signal':
      return { chip: 'No GPS signal', tone: 'warn', title: 'No GPS signal', lines: ['Your phone cannot find where you are right now.', 'Go outside or stand near a window. You can still start.'] };
    case 'denied':
      return { chip: 'Location is off', tone: 'off', title: 'Location is off for AnyGym', lines: turnOnSteps(platform) };
    case 'none':
      return { chip: 'No GPS here', tone: 'off', title: 'This phone has no GPS here', lines: ['This browser does not share a location, so the map cannot show where you are.'] };
    case 'ask':
      return { chip: 'Turn on GPS', tone: 'off', title: 'See where you are', lines: [LOCATION_REASON] };
  }
}

/** The one line reason shown before the phone asks for location. */
export const LOCATION_REASON = 'AnyGym uses your location to show you on the map and to measure your run. It never leaves your phone.';

/** Which phone this is, from the browser's own name for itself. */
export function platformOf(userAgent: string): Platform {
  if (/iPhone|iPad|iPod/.test(userAgent)) return 'ios';
  if (/Android/.test(userAgent)) return 'android';
  return 'other';
}

/**
 * Open bug (Grok run 1210-0801, fix-bugs-1211b): back on Run after time away, the phone's first answer
 * can replay the position from before, which would say "GPS ready" and put "You are here" where you
 * left. A position taken before this watch began (by its own timestamp, with the small lag a fix may
 * carry, FIX_LAG_MS) is not a fix for now. A position with no usable timestamp is taken as now.
 */
export function freshForWatch(timestamp: number | null | undefined, watchStartedAt: number): boolean {
  if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) return true;
  return timestamp >= watchStartedAt - FIX_LAG_MS;
}
