/** The same stored value: two plain records, lists or numbers that save as the same JSON. */
export const sameJson = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
