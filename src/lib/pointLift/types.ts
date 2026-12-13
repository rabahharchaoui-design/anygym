// Point & Lift recognition types (docs/point-and-lift.md, Recognition). One interface for the screens,
// so an on device model can replace the server later without touching them.

/** One guess: a machine id from data/machines.json and a score in 0..1 (not a calibrated probability). */
export type Guess = { id: string; confidence: number };

/** Where the top guess sits in the uploaded crop, as fractions of the crop (0..1). */
export type Box = { x: number; y: number; w: number; h: number };

/**
 * What recognize() answers. `ok` carries up to 3 guesses, best first (possibly none: "Not sure what
 * this is"), and a box for the top guess when the model gave a valid one (no box: the brackets lock
 * onto the viewfinder). Every other status shows one plain line plus Pick from list.
 */
export type Recognition = { status: 'ok'; guesses: Guess[]; box?: Box } | { status: 'offline' | 'timeout' | 'limited' | 'error' };

/** The prepared frame: the cropped, downscaled JPEG (frame.ts), held in memory only. */
export type Frame = Blob;
