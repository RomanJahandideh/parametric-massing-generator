import test from 'node:test';
import assert from 'node:assert/strict';
import { lib } from './load.mjs';

const rect = (w, d) => [{ x: 0, z: 0 }, { x: w, z: 0 }, { x: w, z: d }, { x: 0, z: d }];
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('rectangle with per-edge setbacks matches the hand-computed area', () => {
  // Edges in order: z=0 (2 m), x=w (3 m), z=d (4 m), x=0 (5 m) -> (20-3-5) x (30-2-4) = 12 x 24
  close(lib.shoelaceArea(lib.offsetPolygonInward(rect(20, 30), [2, 3, 4, 5])), 288);
});

test('triangle with a uniform setback matches the homothety formula', () => {
  // 30-40-50 right triangle: area 600, perimeter 120, inradius 10; uniform 2 m -> scale (10-2)/10
  const tri = [{ x: 0, z: 0 }, { x: 30, z: 0 }, { x: 0, z: 40 }];
  close(lib.shoelaceArea(lib.offsetPolygonInward(tri, [2, 2, 2])), 600 * 0.8 * 0.8);
});

test('an oversized setback collapses the parcel to no buildable footprint', () => {
  assert.equal(lib.offsetPolygonInward(rect(20, 30), [20, 20, 20, 20]).length, 0);
  const env = lib.computeEnvelope(rect(20, 30), [20, 20, 20, 20], 11.5, 3.5, 1);
  assert.equal(env.floors, 0);
  assert.equal(env.limitedBy, 'no buildable envelope');
});

test('vertex order (clockwise vs counter-clockwise) does not change the offset area', () => {
  const cw = rect(20, 30).slice().reverse();
  close(lib.shoelaceArea(lib.offsetPolygonInward(cw, [3, 3, 3, 3])), 14 * 24);
});

test('floors are capped by whichever constraint binds first', () => {
  // 20x30 lot, 3 m setbacks -> 14x24 = 336 m2 footprint, lot 600 m2.
  const byHeight = lib.computeEnvelope(rect(20, 30), [3, 3, 3, 3], 10, 3.5, 5); // 2 by height, 8 by FAR
  assert.equal(byHeight.floors, 2);
  assert.equal(byHeight.limitedBy, 'height limit');
  const byFar = lib.computeEnvelope(rect(20, 30), [3, 3, 3, 3], 30, 3.5, 1.2); // 8 by height, floor(720/336)=2 by FAR
  assert.equal(byFar.floors, 2);
  assert.equal(byFar.limitedBy, 'FAR limit');
  close(byFar.gfa, 672);
  close(byFar.farAchieved, 672 / 600);
});

test('R1-1 preset encodes the conditional FSR and ordered unit tiers', () => {
  const r = lib.VANCOUVER_R1_1;
  assert.equal(r.farBase, 0.7);
  assert.equal(r.farRentalBonus, 1.0);
  assert.deepEqual([r.setF, r.setS, r.setR, r.maxH], [4.9, 1.2, 10.7, 11.5]);
  assert.equal(Math.floor(r.maxH / r.floorH), 3, 'floor height chosen so the height limit allows exactly 3 storeys');
  const thresholds = r.tiers.map((t) => [t.minFrontage, t.minArea]);
  assert.deepEqual(thresholds, [[15.1, 557], [13.4, 464], [10.0, 306]], 'tiers ordered most to least demanding');
});

test('R1-1 envelope for a 10 x 37 m lot: rental bonus raises floors from 1 to 2', () => {
  const r = lib.VANCOUVER_R1_1;
  const setbacks = [r.setF, r.setS, r.setR, r.setS]; // front (z=0), side, rear, side
  const base = lib.computeEnvelope(rect(10, 37), setbacks, r.maxH, r.floorH, r.farBase);
  const bonus = lib.computeEnvelope(rect(10, 37), setbacks, r.maxH, r.floorH, r.farRentalBonus);
  close(base.footprintArea, 7.6 * 21.4);
  assert.equal(base.floors, 1);
  assert.equal(bonus.floors, 2);
});
