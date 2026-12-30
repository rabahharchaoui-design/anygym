// What of the run map's source is still missing, and asking for exactly that again (mapRetry.ts says
// when). MapLibre's own ways do not: a style set again is unchanged and asks for nothing, and a source
// loaded again leaves a failed tile waiting for good. Only refreshTiles, given the tile, sends for it.
import type { Map as GlMap, VectorTileSource } from 'maplibre-gl';

type TileId = { x: number; y: number; z: number };
/** The tile of a MapLibre error or sourcedata event, when it is about one. */
export type EventTile = { tileID: { canonical: TileId } };

/**
 * MapLibre's own default, said here because both must agree: past the source's last zoom it splits
 * tiles, up to this many levels below the map's own last zoom. RunMapGl gives it to the map.
 */
export const OVERSCALE = 4;

const keyOf = (t: TileId) => `${t.z}/${t.x}/${t.y}`;

export function mapTiles(gl: GlMap, sourceId: string) {
  let listed = false;
  const failed = new Map<string, TileId>();
  const source = () => gl.getSource<VectorTileSource>(sourceId);

  /** The tiles the map shows now; a failed one it no longer shows is forgotten. */
  const shown = (): TileId[] => {
    const s = source();
    if (!s || !listed) return [];
    const ids = gl.coveringTiles({ tileSize: s.tileSize, minzoom: s.minzoom, maxzoom: Math.max(s.maxzoom, gl.getMaxZoom() - OVERSCALE) }).map((t) => t.canonical);
    const keys = new Set(ids.map(keyOf));
    for (const k of failed.keys()) if (!keys.has(k)) failed.delete(k);
    return ids;
  };
  return {
    /** The tile list arrived. */
    listArrived: () => {
      listed = true;
    },
    tileFailed: ({ tileID }: EventTile) => {
      const { x, y, z } = tileID.canonical;
      failed.set(keyOf(tileID.canonical), { x, y, z });
    },
    tileArrived: ({ tileID }: EventTile) => {
      failed.delete(keyOf(tileID.canonical));
    },
    /** No tile the map shows is known to have failed. */
    whole: (): boolean => {
      shown();
      return failed.size === 0;
    },
    /** Asks for the tile list while there is none, else for the failed tiles in view. False: nothing to ask for. */
    ask: (): boolean => {
      const s = source();
      if (!s) return false;
      if (!listed) {
        s.setUrl(s.serialize().url!);
        return true;
      }
      const inView = shown();
      const ids = failed.size ? [...failed.values()] : inView;
      if (ids.length) gl.refreshTiles(sourceId, ids.map(({ x, y, z }) => ({ x, y, z })));
      return ids.length > 0;
    },
  };
}
