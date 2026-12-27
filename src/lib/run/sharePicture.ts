// Which picture may leave the phone (SPEC 12.9, the privacy zone). Pure. The share card's picture is
// kept with the card it was painted from, and is only ever handed out for that same card. So the
// moment "Hide start and end" changes, the old picture is out of reach, whatever is still being made.

/** A finished try at a picture: the card it was painted from, and the file (null: it could not be made). */
export type MadePicture<Card extends object, F> = { from: Card; file: F | null };

export type SharePicture<F> = { state: 'making'; file: null } | { state: 'failed'; file: null } | { state: 'ready'; file: F };

/**
 * What can be shared for the card on screen now. The same card object, not one that looks the same: a
 * new switch position, unit or run always makes a new card (posterOf), and so waits for its own picture.
 */
export function pictureFor<Card extends object, F>(card: Card, made: MadePicture<Card, F> | null): SharePicture<F> {
  if (!made || made.from !== card) return { state: 'making', file: null };
  return made.file === null ? { state: 'failed', file: null } : { state: 'ready', file: made.file };
}

/** The words that go with it. Nothing when the picture is ready. */
export function pictureWords(state: SharePicture<unknown>['state']): string {
  return state === 'making' ? 'Making the picture' : state === 'failed' ? 'Picture not made. Nothing was shared.' : '';
}
