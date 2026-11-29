// A printed value and its unit as two parts ("58,320 lb" -> "58,320" and "lb", "45 min" -> "45" and
// "min"), so a screen can draw the unit smaller (the finish stats, the run share card). Text only:
// it never reads or changes a number. The unit is the last word; a single word has none.

export function splitPrinted(printed: string): [string, string] {
  const at = printed.lastIndexOf(' ');
  return at > 0 ? [printed.slice(0, at), printed.slice(at + 1)] : [printed, ''];
}
