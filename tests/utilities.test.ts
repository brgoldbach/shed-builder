import { describe, expect, it } from 'vitest';
import { shedSchema } from '../src/core/config';
import { buildModel } from '../src/core/model';
import { naming } from '../src/core/naming';
import { shapesOf } from '../src/drawings/drawing';
import { buildDrawings } from '../src/drawings/sheets';
import { DESIGNS } from './designs';

// 8 x 10 ft, 2x4 walls at 16 in o.c. The end walls run through, so the front wall's plate runs
// from 3-1/2 to 116-1/2 in.
const base = { schemaVersion: 1, width: 96, length: 120 };
const modelOf = (utilities: object[], overrides: object = {}) => buildModel(shedSchema.parse({ ...base, utilities, ...overrides }));
const messages = (utilities: object[], overrides: object = {}) => modelOf(utilities, overrides).warnings.map(({ message }) => message);

describe('utilities', () => {
  it('comes up in the wall cavity by default: inside the rim joist on a framed floor, centered on a slab', () => {
    const { utilities, solids } = modelOf([
      { kind: 'water', wall: 'front', along: 'left', at: 24 },
      { kind: 'drain', wall: 'back', along: 'left', at: 24, exit: 'left' },
    ]);
    // 1-1/2 rim + (3-1/2 - 1-1/2) / 2 = 2-1/2 in. The back wall's left corner, viewed from outside, is at x = 120.
    expect(utilities.map(({ label, center, inWall, size }) => [label, center, inWall, size])).toEqual([
      ['W1', [24, 2.5], true, 1],
      ['D1', [96, 93.5], true, 2],
    ]);
    expect(utilities.map(({ exit }) => exit)).toEqual([
      { wall: 'front', at: [24, 0] },
      { wall: 'left', at: [0, 93.5] },
    ]);
    const onSlab = modelOf([{ kind: 'water', wall: 'front', along: 'left', at: 24 }], { foundation: { type: 'slab' } });
    expect(onSlab.utilities[0].center).toEqual([24, 1.75]);
    // The stub-up stands 12 in over the floor, from the level run 12 in under grade, the skids'
    // bottom at -11-23/32. The run leaves 6 in past the front face.
    const [stub, run] = solids.filter(({ layer }) => layer === 'utilities');
    expect(stub).toMatchObject({ label: 'Water in, 1"', material: 'water', shape: { kind: 'cylinder', radius: 0.5 } });
    expect(stub.shape.kind === 'cylinder' && [stub.shape.base[2], stub.shape.base[2] + stub.shape.height]).toEqual([-24.21875, 12]);
    // A round pipe from the stub-up's center, 2-1/2 in to the face and 6 in past it.
    expect(run.shape).toEqual({ kind: 'cylinder', radius: 0.5, base: [24, 2.5, -23.71875], axis: [0, -1, 0], height: 8.5 });
  });

  it('shows its level run as a circle on the face it leaves through, and as a strip from above', () => {
    const config = shedSchema.parse({ ...base, utilities: [{ kind: 'power', wall: 'front', along: 'left', at: 24 }] });
    const run = buildModel(config).solids.filter(({ id }) => id === 'UT-P1-run');
    const facing = shapesOf({ origin: [0, 0, 0], right: [1, 0, 0], up: [0, 0, 1], forward: [0, 1, 0] }, [], run, new Map());
    expect(facing[0].outline).toEqual({ kind: 'circle', center: [24, -23.71875], radius: 0.5 });
    const above = shapesOf({ origin: [0, 0, 0], right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1] }, [], run, new Map());
    expect(above[0].outline.kind).toBe('polygon');
  });

  it('goes straight down to its depth with no level run', () => {
    const { solids } = modelOf([{ kind: 'drain', wall: 'front', along: 'left', at: 24, exit: 'down', depth: 30 }], { foundation: { type: 'slab' } });
    const parts = solids.filter(({ layer }) => layer === 'utilities');
    expect(parts.map(({ shape }) => shape.kind)).toEqual(['cylinder']);
    expect(parts[0].shape.kind === 'cylinder' && parts[0].shape.base[2]).toBe(-30);
  });

  it('comes up in the floor at its distance in from the wall', () => {
    const [utility] = modelOf([{ kind: 'power', wall: 'left', along: 'percent', at: 50, inset: 30 }]).utilities;
    expect([utility.center, utility.inWall]).toEqual([[30, 48], false]);
  });

  it('warns when it comes up through a stud, or in a doorway', () => {
    const slab = { foundation: { type: 'slab' } };
    expect(messages([{ kind: 'power', wall: 'front', along: 'left', at: 32 }], slab)).toEqual(['It comes up through stud. Move it.']);
    const door = { ...slab, openingTypes: [{ name: 'door', kind: 'door', width: 36, height: 80 }], openings: [{ type: 'door', wall: 'front', along: 'left', at: [40] }] };
    expect(messages([{ kind: 'power', wall: 'front', along: 'left', at: 56 }], door)).toContainEqual('It comes up in the door doorway, where the plate is cut out. Move it.');
  });

  it('warns within 1 in of an anchor bolt on a slab', () => {
    // Bolts at 15-1/2, 60, and 104-1/2 along the front sill. 59 is in the stud bay, 1 in from the bolt.
    const slab = { foundation: { type: 'slab' } };
    expect(messages([{ kind: 'water', wall: 'front', along: 'left', at: 59 }], slab)).toEqual(['It comes up within 1" of an anchor bolt. Move it.']);
    expect(messages([{ kind: 'water', wall: 'front', along: 'left', at: 56 }], slab)).toEqual([]);
  });

  it('warns when it comes up through the floor framing, outside the building, or on another utility', () => {
    expect(messages([{ kind: 'drain', wall: 'front', along: 'left', at: 16, inset: 30 }])).toEqual(['It comes up through floor joist. Move it.']);
    // An eave wall stands over an outer skid: a line into its cavity goes through the skid.
    expect(messages([{ kind: 'power', wall: 'front', along: 'left', at: 24 }])).toEqual(['It comes up through skid. Move it.']);
    expect(messages([{ kind: 'drain', wall: 'front', along: 'left', at: 24, inset: 200 }])).toEqual(['It comes up outside the building. Move it inside.']);
    // A shallow run from the floor out the front face crosses the outer skid, grade to 5-1/2 in up.
    expect(messages([{ kind: 'drain', wall: 'front', along: 'left', at: 24, inset: 30, depth: 0 }])).toEqual([
      'Its level run passes through skid. Set it deeper, or route it another way.',
    ]);
    const twice = { kind: 'water', wall: 'front', along: 'left', at: 24 };
    expect(messages([twice, twice], { foundation: { type: 'slab' } })).toEqual(['It overlaps utility W1. Move one of them.']);
  });
});

describe('utilities on the drawings', () => {
  const design = DESIGNS.find(({ name }) => name === 'B and B shed')!;
  const model = buildModel(design);
  const drawings = buildDrawings(design, model, naming(design), new Map());
  const find = (id: string) => drawings.find((drawing) => drawing.id === id)!;

  it('draws each on the foundation plan with its label, run, position, and note', () => {
    const plan = find('foundation');
    const parts = plan.shapes.filter(({ kind }) => ['water', 'drain', 'power', 'low-voltage'].includes(kind));
    expect(parts.filter(({ outline }) => outline.kind === 'circle').map(({ kind }) => kind)).toEqual(['drain', 'water', 'power', 'low-voltage']);
    expect(plan.labels.map(({ text }) => text)).toEqual(['D1', 'W1', 'P1', 'LV1']);
    // Each stub-up, and its level run out through its own wall's face.
    expect(plan.shapes.filter(({ kind, outline }) => kind === 'drain' && outline.kind === 'polygon')).toHaveLength(1);
    expect(plan.notes).toContain(
      'D1: drain out (Sink drain), 2", comes up in the wall cavity, through the bottom plate; runs level out through the left face, 12" below grade.',
    );
    expect(plan.notes).toContain('Utility positions run to their centers. The plumber and electrician set pipe and wire sizes, slope, depth, and routing.');
  });

  it('dimensions the anchor bolts and the utilities along each side, inside the overall dimensions', () => {
    const plan = find('foundation');
    const running = plan.dims.filter((dim) => dim.kind === 'running');
    // Bolts on all four sides, and utilities on the two walls that have them.
    expect(running.map((dim) => dim.side).sort()).toEqual(['bottom', 'left', 'left', 'right', 'top', 'top']);
    const overall = plan.dims.filter((dim) => dim.kind === 'chain' && dim.feet);
    expect(overall.map((dim) => dim.kind === 'chain' && [dim.side, dim.tier])).toEqual([
      ['bottom', 2],
      ['right', 2],
    ]);
  });

  it('marks the ones in a wall cavity on that wall elevation', () => {
    const right = find('wall-right');
    expect(right.shapes.filter(({ kind }) => kind === 'power' || kind === 'low-voltage')).toHaveLength(2);
    expect(right.notes).toContain("P1, LV1 come up in this wall's cavity, through the bottom plate. Positions are on the foundation plan.");
  });
});
