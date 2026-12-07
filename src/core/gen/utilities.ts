import { LUMBER } from '../catalog';
import { UTILITY_SIZES, type ShedConfig, type Utility } from '../config';
import { corners, ROLES, type Member, type Point, type Solid, type Vec3, type Warning } from '../member';
import { roOffset } from '../placement';
import { formatInches } from '../units';
import { gradeOf } from './floor';
import { wallFrames, type RoughOpening, type Wall } from './walls';

const NEAR = 0.01;
const PLY = 1.5;
const STUB = 12; // a stub-up stands this far above the floor surface
const PAST = 6; // a level run shows this far past the face it leaves through
const BOLT_CLEAR = 1; // between a stub-up and an anchor bolt's 1/2 in shank
const PREFIX: Record<Utility['kind'], string> = { water: 'W', drain: 'D', power: 'P', 'low-voltage': 'LV' };
export const UTILITY_NAMES: Record<Utility['kind'], string> = { water: 'Water in', drain: 'Drain out', power: 'Power in', 'low-voltage': 'Low voltage in' };

/** A utility where it comes up, for the drawings. Plan points are model x, y. */
export interface UtilityFacts {
  label: string; // W1, D1, P1, LV1, numbered by kind in config order
  utility: Utility;
  size: number;
  center: Point;
  inWall: boolean; // in the wall cavity, through the bottom plate
  exit: { wall: Wall; at: Point } | null; // the face its level run leaves through, and where on it; null: straight down
}

const utilitySize = (utility: Utility) => utility.size ?? UTILITY_SIZES[utility.kind];

/** The plan label of `utilities[index]`: its kind's prefix, numbered within its kind in list order. */
export const utilityLabel = (utilities: readonly Utility[], index: number) =>
  `${PREFIX[utilities[index].kind]}${utilities.slice(0, index + 1).filter(({ kind }) => kind === utilities[index].kind).length}`;

/**
 * Each utility as a stub-up to a little above the floor, from `depth` below grade, where it turns and
 * runs level out through a foundation face or ends straight down. Warnings where it meets the
 * framing. `framing` is every member framed before it.
 */
export function frameUtilities(
  config: ShedConfig,
  framing: readonly Member[],
  solids: readonly Solid[],
  openings: readonly RoughOpening[],
): { solids: Solid[]; warnings: Warning[]; facts: UtilityFacts[] } {
  const { width, length, foundation } = config;
  const frames = wallFrames(width, length);
  const wallDepth = LUMBER[config.walls.stud].width;
  // On a framed floor the rim joist lies under the wall's outer 1-1/2 in: center in the rest.
  const rim = foundation.type === 'slab' ? 0 : PLY;
  const cavityCenter = rim + (wallDepth - rim) / 2;
  const grade = gradeOf(config, framing);
  const out: { solids: Solid[]; warnings: Warning[]; facts: UtilityFacts[] } = { solids: [], warnings: [], facts: [] };

  for (const [index, utility] of config.utilities.entries()) {
    const label = utilityLabel(config.utilities, index);
    const size = utilitySize(utility);
    const radius = size / 2;
    const frame = frames[utility.wall];
    const span = utility.wall === 'front' || utility.wall === 'back' ? length : width;
    const along = roOffset(utility.along, utility.at, span, 0);
    const inset = utility.inset === 'wall' ? cavityCenter : utility.inset;
    const center: Point = [frame.origin[0] + frame.u[0] * along + frame.v[0] * inset, frame.origin[1] + frame.u[1] * along + frame.v[1] * inset];
    const inWall = inset < wallDepth - NEAR;
    const exitWall = utility.exit === 'down' ? null : utility.exit === 'own' ? utility.wall : utility.exit;
    const faces: Record<Wall, Point> = { front: [center[0], 0], back: [center[0], width], left: [0, center[1]], right: [length, center[1]] };
    out.facts.push({ label, utility, size, center, inWall, exit: exitWall && { wall: exitWall, at: faces[exitWall] } });
    // The level run's center is `depth` below grade; the stub-up turns there, or ends there going down.
    const runZ = grade - utility.depth;
    const name = `${UTILITY_NAMES[utility.kind]}, ${formatInches(size)}`;
    const stubBottom = exitWall ? runZ - radius : runZ;
    out.solids.push({ id: `UT-${label}`, label: name, layer: 'utilities', material: utility.kind, shape: { kind: 'cylinder', base: [center[0], center[1], stubBottom], radius, height: STUB - stubBottom } });
    // The level run, a pipe from the stub-up's center out through the face, and its box for the checks.
    const outward: Record<Wall, Vec3> = { front: [0, -1, 0], back: [0, 1, 0], left: [-1, 0, 0], right: [1, 0, 0] };
    const reach: Record<Wall, number> = { front: center[1], back: width - center[1], left: center[0], right: length - center[0] };
    const run = exitWall && { base: [center[0], center[1], runZ] as Vec3, axis: outward[exitWall], height: reach[exitWall] + PAST };
    if (run) out.solids.push({ id: `UT-${label}-run`, label: `${name}, level run`, layer: 'utilities', material: utility.kind, shape: { kind: 'cylinder', radius, ...run } });
    const runBox =
      run &&
      ([0, 1, 2].map((axis) => {
        const ends = [run.base[axis], run.base[axis] + run.axis[axis] * run.height];
        return run.axis[axis] === 0 ? [run.base[axis] - radius, run.base[axis] + radius] : [Math.min(...ends), Math.max(...ends)];
      }) as [number, number][]);

    const warn = (message: string) => out.warnings.push({ source: `Utility ${label}`, message });
    if (center[0] < -NEAR || center[0] > length + NEAR || center[1] < -NEAR || center[1] > width + NEAR) {
      warn('It comes up outside the building. Move it inside.');
      continue;
    }
    // Members it would come up through: wall framing standing at the floor, or the floor framing.
    const hits = framing.filter((member) => {
      const points = corners(member);
      const zs = points.map((point) => point[2]);
      const standing = member.assembly === `wall.${utility.wall}` && member.axes.length[2] === 1 && Math.min(...zs) < STUB && Math.max(...zs) > NEAR;
      const under = (member.assembly === 'floor' || member.assembly === 'foundation') && Math.max(...zs) < NEAR;
      if (!standing && !under) return false;
      const [minX, maxX] = [Math.min(...points.map((point) => point[0])), Math.max(...points.map((point) => point[0]))];
      const [minY, maxY] = [Math.min(...points.map((point) => point[1])), Math.max(...points.map((point) => point[1]))];
      const dx = Math.max(minX - center[0], 0, center[0] - maxX);
      const dy = Math.max(minY - center[1], 0, center[1] - maxY);
      return Math.hypot(dx, dy) < radius - NEAR;
    });
    const roles = [...new Set(hits.map((member) => ROLES[member.role].toLowerCase()))];
    if (roles.length > 0) warn(`It comes up through ${roles.join(', ')}. Move it.`);
    // The level run through the floor framing or the foundation members, as boxes.
    if (runBox) {
      const crossed = framing.filter((member) => {
        if (member.assembly !== 'floor' && member.assembly !== 'foundation') return false;
        const points = corners(member);
        return runBox.every(([low, high], axis) => Math.min(...points.map((point) => point[axis])) < high - NEAR && Math.max(...points.map((point) => point[axis])) > low + NEAR);
      });
      const through = [...new Set(crossed.map((member) => ROLES[member.role].toLowerCase()))];
      if (through.length > 0) warn(`Its level run passes through ${through.join(', ')}. Set it deeper, or route it another way.`);
    }
    if (inWall) {
      const bolt = solids.find(
        ({ label: name, shape }) => name.startsWith('Anchor bolt') && shape.kind === 'cylinder' && Math.hypot(shape.base[0] - center[0], shape.base[1] - center[1]) < radius + shape.radius + BOLT_CLEAR,
      );
      if (bolt) warn(`It comes up within ${formatInches(BOLT_CLEAR)} of an anchor bolt. Move it.`);
      const doorway = openings.find(({ wall, bottom: sill, left, right }) => wall === utility.wall && sill < NEAR && along > left - radius && along < right + radius);
      if (doorway) warn(`It comes up in the ${doorway.name} doorway, where the plate is cut out. Move it.`);
    }
  }
  // Two that overlap.
  out.facts.forEach((first, index) => {
    for (const second of out.facts.slice(index + 1)) {
      if (Math.hypot(first.center[0] - second.center[0], first.center[1] - second.center[1]) < (first.size + second.size) / 2 - NEAR) {
        out.warnings.push({ source: `Utility ${second.label}`, message: `It overlaps utility ${first.label}. Move one of them.` });
      }
    }
  });
  return out;
}
