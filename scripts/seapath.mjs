// Helper for writing route generators: finds sea paths that pass check-routes.
//   import { seaPath, repairLeg } from '../scripts/seapath.mjs';
//   seaPath([lon,lat], [lon,lat], { cell: 0.01, pad: 0.3 })  shortest sea path between two points
//   repairLeg(coords)  reroutes only the segments of a drawn leg that cross land
// Run from the repo root (it reads public/basemap, the land check-routes uses).
// Grid A* (8 neighbours) over cells whose centre is not on land, then greedy
// line-of-sight simplification with the same 500 m sampling as check-routes.
import { readdirSync, readFileSync } from 'node:fs';
import * as turf from '@turf/turf';
const B = 'public/basemap';
const polys = (fc) => fc.features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates));
const land = readdirSync(B).filter((f) => f.startsWith('land-') && f !== 'land-110m.geojson')
  .flatMap((f) => polys(JSON.parse(readFileSync(`${B}/${f}`, 'utf8'))).map((c) => ({ c, poly: turf.polygon(c), bbox: turf.bbox(turf.polygon(c)) })));
const near = (bb) => land.filter((p) => p.bbox[0] <= bb[2] && p.bbox[2] >= bb[0] && p.bbox[1] <= bb[3] && p.bbox[3] >= bb[1]);
const onLand = (ps, pt) => ps.some((p) => pt[0] >= p.bbox[0] && pt[0] <= p.bbox[2] && pt[1] >= p.bbox[1] && pt[1] <= p.bbox[3] && turf.booleanPointInPolygon(pt, p.poly));
export function clear(ps, a, b, skipKm = 0) {
  const km = turf.distance(a, b); const n = Math.max(1, Math.ceil(km / 0.5));
  for (let i = 0; i <= n; i++) {
    const pt = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
    if (skipKm && (turf.distance(pt, a) < skipKm || turf.distance(pt, b) < skipKm)) continue;
    if (onLand(ps, pt)) return false;
  }
  return true;
}
export function seaPath(A, B2, { cell = 0.01, pad = 0.3, harbourKm = 1.8, ends = null } = {}) {
  const bb = [Math.min(A[0], B2[0]) - pad * 2, Math.min(A[1], B2[1]) - pad, Math.max(A[0], B2[0]) + pad * 2, Math.max(A[1], B2[1]) + pad];
  const ps = near(bb); const cx = cell * 2; // lon cells twice as wide at high latitude
  const W = Math.ceil((bb[2] - bb[0]) / cx) + 1, H = Math.ceil((bb[3] - bb[1]) / cell) + 1;
  const at = (i, j) => [bb[0] + i * cx, bb[1] + j * cell];
  const sea = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) sea[j * W + i] = onLand(ps, at(i, j)) ? 0 : 1;
  const idx = (p) => [Math.round((p[0] - bb[0]) / cx), Math.round((p[1] - bb[1]) / cell)];
  // Endpoints may be harbours on land: open the cells within harbourKm.
  for (const p of [A, B2]) { if (ends && !ends.some((e) => turf.distance(e, p) < 0.05)) continue; const [pi, pj] = idx(p); const r = Math.ceil(harbourKm / 111 / cell) + 1;
    for (let j = pj - r; j <= pj + r; j++) for (let i = pi - r; i <= pi + r; i++) if (i >= 0 && j >= 0 && i < W && j < H && turf.distance(at(i, j), p) <= harbourKm) sea[j * W + i] = 1; }
  const [si, sj] = idx(A), [ti, tj] = idx(B2);
  const g = new Float64Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1);
  const lat = (j) => Math.cos(((bb[1] + j * cell) * Math.PI) / 180);
  const h = (i, j) => Math.hypot((i - ti) * cx * lat(j), (j - tj) * cell);
  const open = [[h(si, sj), si, sj]]; g[sj * W + si] = 0;
  while (open.length) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
    const [, i, j] = open.splice(bi, 1)[0];
    if (i === ti && j === tj) break;
    for (const [di, dj] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= W || b >= H || !sea[b * W + a]) continue;
      const ng = g[j * W + i] + Math.hypot(di * cx * lat(j), dj * cell);
      if (ng < g[b * W + a]) { g[b * W + a] = ng; from[b * W + a] = j * W + i; open.push([ng + h(a, b), a, b]); }
    }
  }
  if (from[tj * W + ti] < 0) throw new Error('no sea path');
  const path = []; for (let k = tj * W + ti; k >= 0; k = from[k]) path.unshift(at(k % W, Math.floor(k / W)));
  path[0] = A; path[path.length - 1] = B2;
  const out = [A]; let k = 0;
  while (k < path.length - 1) { let m = path.length - 1;
    while (m > k + 1 && (ends ? segBad(path[k], path[m], ends) : !clear(ps, path[k], path[m], (k === 0 || m === path.length - 1) ? harbourKm : 0))) m--;
    out.push(path[m]); k = m; }
  return out;
}

// The route check's own test: 500 m chunks along the segment, land within
// HARBOUR_KM of the leg's end waypoints allowed.
const HARBOUR_KM = 2;
export function segBad(a, b, ends) {
  const seg = turf.lineString([a, b]); const sb = turf.bbox(seg);
  const pts = turf.lineChunk(seg, 0.5, { units: 'kilometers' }).features.map((f) => f.geometry.coordinates[0]); pts.push(b);
  const ps = land.filter((p) => p.bbox[0] <= sb[2] && p.bbox[2] >= sb[0] && p.bbox[1] <= sb[3] && p.bbox[3] >= sb[1]);
  return pts.some((pt) => ps.some((p) => turf.booleanPointInPolygon(pt, p.poly)) && ends.every((e) => turf.distance(pt, e) > HARBOUR_KM));
}
/** Replace every segment of a leg that crosses land by a computed sea path; returns the new coordinates. */
export function repairLeg(coords, { cell = 0.005, pad = 0.2 } = {}) {
  const ends = [coords[0], coords.at(-1)];
  let cs = coords.map((c) => [+c[0].toFixed(4), +c[1].toFixed(4)]);
  for (let round = 0; round < 6; round++) {
    const out = [cs[0]]; let changed = false;
    for (let j = 0; j < cs.length - 1; j++) {
      const [a, b] = [cs[j], cs[j + 1]];
      if (!segBad(a, b, ends)) { out.push(b); continue; }
      changed = true;
      const span = Math.max(Math.abs(a[0] - b[0]) / 2, Math.abs(a[1] - b[1]));
      const c = span > 3 ? 0.04 : span > 1 ? 0.015 : cell;
      const p = seaPath(a, b, { cell: c, pad: span > 3 ? 1.0 : pad, harbourKm: 1.8, ends });
      // Densify the computed path so each piece is short and re-checked next round.
      out.push(...p.slice(1).map((q) => [+q[0].toFixed(4), +q[1].toFixed(4)]));
    }
    cs = out; if (!changed) return cs;
  }
  return cs;
}
