// Whether the run map says "Map offline" (SPEC 12.10, PLAN 4.4b 15). Pure. A style or WebGL failure
// (the tile list, the worker, the map itself) holds until the tile list was asked for again and a tile
// arrived after that; one failed tile only says so until a tile loads again.

/** `asked`: the tile list was asked for again since the failure that holds. */
export type MapHealth = { latched: boolean; tileFailed: boolean; asked: boolean };

export type MapHealthEvent =
  /** A failure; `tile`: one tile of the map's source, else the style, tile list, worker or WebGL. */
  | { type: 'error'; tile: boolean }
  /** A tile of the map's source arrived. */
  | { type: 'tile-ok' }
  /** The tile list is asked for again (mapRetry.ts). Only its answer says whether the map is back. */
  | { type: 'retry' };

export const HEALTHY: MapHealth = { latched: false, tileFailed: false, asked: false };

export function mapHealthStep(h: MapHealth, e: MapHealthEvent): MapHealth {
  switch (e.type) {
    case 'error':
      return e.tile ? { ...h, tileFailed: true } : { ...h, latched: true, asked: false };
    case 'tile-ok':
      if (h.latched && h.asked) return HEALTHY;
      return h.tileFailed ? { ...h, tileFailed: false } : h;
    case 'retry':
      return h.latched ? { ...h, asked: true } : h;
  }
}

export const mapOffline = (h: MapHealth): boolean => h.latched || h.tileFailed;
