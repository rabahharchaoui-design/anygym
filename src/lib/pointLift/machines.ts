// The Point & Lift machine catalog (data/machines.json, docs/point-and-lift.md). Plain lookups, no
// I/O; the worker imports this same file so the model is only ever offered these ids. Loaded lazily
// by the Scan tab: no existing screen imports it (the main bundle stays the same).
import data from '../../../data/machines.json';

export type Machine = {
  id: string;
  name: string;
  /** What people and signs call it; matched case insensitively, unique across the catalog. */
  aliases: string[];
  /** The EquipmentId (src/db/types.ts) a scan adds to the gym. */
  equipment: string;
  /** Catalog exercise ids (data/catalog.json) this machine serves; empty for cardio for now. */
  exercises: string[];
};

export const MACHINES: readonly Machine[] = data.machines;

export const MACHINE_IDS: ReadonlySet<string> = new Set(MACHINES.map((m) => m.id));

const byId = new Map(MACHINES.map((m) => [m.id, m]));

const words = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const byWord = new Map<string, Machine>();
for (const m of MACHINES) for (const w of [m.name, ...m.aliases]) if (!byWord.has(words(w))) byWord.set(words(w), m);

export const machineById = (id: string): Machine | undefined => byId.get(id);

/** The machine a name or alias means ("Pec Fly", "  lat  pulldown "), or undefined. */
export const findMachine = (text: string): Machine | undefined => byWord.get(words(text));
