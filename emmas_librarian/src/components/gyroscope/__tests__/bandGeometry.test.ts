import { describe, expect, it } from 'vitest';
import { createBandGeometry, INNER_MATERIAL, RING_MATERIAL } from '../bandGeometry';

const SEGMENTS = 8;
const band = () => createBandGeometry(2, 0.1, 1, SEGMENTS);

/** The distinct [radius, height] pairs of the vertices: the band's cross section, its axis being Z. */
function crossSection(): string[] {
  const p = band().getAttribute('position');
  const points = new Set<string>();
  for (let i = 0; i < p.count; i++)
    points.add(`${Math.hypot(p.getX(i), p.getY(i)).toFixed(3)} ${p.getZ(i).toFixed(3)}`);
  return [...points].sort();
}

describe('createBandGeometry', () => {
  it('is a hollow wall of the given radius, thickness and height, with a thin rim inside each edge', () => {
    const heights = (r: string) =>
      crossSection()
        .filter((p) => p.startsWith(r))
        .map((p) => Math.abs(Number(p.split(' ')[1])))
        .sort();

    expect(heights('2.000')).toEqual([0.5, 0.5]);
    expect(heights('1.900')).toEqual([0.465, 0.465, 0.5, 0.5]);
    expect(crossSection()).toHaveLength(6);
  });

  it('paints only the middle of the inner face with the background material', () => {
    const groups = band().groups;

    expect(groups.map((g) => g.materialIndex)).toEqual([
      RING_MATERIAL,
      RING_MATERIAL,
      INNER_MATERIAL,
      RING_MATERIAL,
      RING_MATERIAL,
      RING_MATERIAL,
    ]);
    expect(groups.map((g) => g.count)).toEqual(Array(6).fill(SEGMENTS * 6));
    expect(band().index!.count).toBe(SEGMENTS * 6 * 6);
  });

  it('faces the outer wall outwards', () => {
    const g = band();
    g.computeVertexNormals();
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');

    // The first face is the outer wall: a normal that points away from the axis.
    expect(p.getX(0) * n.getX(0) + p.getY(0) * n.getY(0)).toBeGreaterThan(0);
  });
});
