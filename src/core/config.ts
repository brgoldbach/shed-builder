import { z } from 'zod';
import { version } from '../../package.json';
import { DECK_BOARDS, DEFAULT_PRICES, FRAMING_SIZES, LOFT_JOISTS, LUMBER_SIZES, PRECUT_STUDS, SHEET_KEYS, SPECIES_KEYS, TWO_BY } from './catalog';
import { formatLength } from './units';

// All lengths are inches.

/** The app's release version (semver). Each saved file records it. */
export const APP_VERSION = version;

export const SPACINGS = [12, 16, 19.2, 24] as const;
export const STUD_HEIGHTS = [...PRECUT_STUDS, 'custom'] as const;
export const FOUNDATION_TYPES = ['skid', 'pier', 'slab'] as const;
export const SKID_SIZES = ['4x4', '4x6', '6x6'] as const;
export const PIER_DIAMETERS = [8, 10, 12] as const;
export const POST_SIZES = ['none', '4x4', '6x6'] as const;
export const WALL_STUDS = ['2x4', '2x6'] as const;
export const CORNERS = ['four-stud', 'three-stud', 'california', 'two-stud'] as const;
export const THROUGH = ['ends', 'eaves'] as const;
export const WALLS = ['front', 'back', 'left', 'right'] as const;
export const FRONTS = ['eave', 'gable'] as const;
export const OPENING_KINDS = ['door', 'window', 'overhead', 'custom'] as const;
export const HEADER_STYLES = ['single', 'double', 'triple', 'flat'] as const;
export const ALONG = ['percent', 'left', 'right'] as const;
export const ROOF_STYLES = ['gable', 'gambrel', 'lean-to'] as const;
export const LOFT_SUPPORTS = ['plates', 'hung'] as const;
export const LOFT_OPEN_ENDS = ['none', 'left', 'right'] as const;
export const MUD_SILLS = ['none', 'match', ...TWO_BY] as const;
// plumb-level: plumb only as deep as the fascia hangs, then level back to the rafter's bottom edge.
export const TAIL_CUTS = ['plumb', 'square', 'plumb-level'] as const;
export const SHEATHING = ['none', ...SHEET_KEYS] as const;
export const FASCIA = ['none', ...TWO_BY] as const;
// A plumb fascia's top at a low eave: set down under the roof plane, ripped to the pitch, or level
// with the rafter tops.
export const FASCIA_TOPS = ['set-down', 'beveled', 'flush'] as const;
// psf. 20 is the roof live load with no snow; the rest are design roof snow loads.
export const ROOF_LOADS = [20, 30, 40, 50, 60, 70] as const;
export const ROOF_DEAD_LOADS = [10, 15, 20] as const;
export const LOFT_USES = ['storage', 'sleeping'] as const;
export const LEAN_TO_POSTS = ['4x4', '6x6'] as const;
export const LEAN_TO_FLOORS = ['none', 'slab', 'deck'] as const;
export const DECK_SUPPORTS = ['piers', 'shed'] as const;
export const DECK_JOINS = ['continue', 'separate'] as const;
export const RAMP_MATERIALS = ['wood', 'concrete'] as const;
export const RAMP_KINDS = ['ramp', 'stairs'] as const;
export const MIN_RAMP_WIDTH = 12;
// floor: from the shed floor at the wall. lean-to: from the outer edge of the lean-to's deck or slab.
export const RAMP_STARTS = ['floor', 'lean-to'] as const;
export const UTILITY_KINDS = ['water', 'drain', 'power', 'low-voltage'] as const;
// The pipe or conduit that comes up, outside size, by kind.
export const UTILITY_SIZES: Record<(typeof UTILITY_KINDS)[number], number> = { water: 1, drain: 2, power: 1, 'low-voltage': 1 };
export const LEAN_TO_ROOFING = ['sheathing', 'metal'] as const;
export const ATTACHMENTS = ['soffit', 'extension'] as const;
export const PURLINS = ['1x4', '2x4'] as const;
// Main roof: shingles on sheathing, metal on purlins over open rafters, or metal on purlins over
// sheathing.
export const ROOFING = ['shingles', 'metal', 'metal-over-sheathing'] as const;
export const SIDINGS = ['none', 'lap', 't1-11', 'board-batten'] as const;
export const OPPOSITE = { front: 'back', back: 'front', left: 'right', right: 'left' } as const;

const len = (min: number, max: number) =>
  z.number().min(min, `Min ${formatLength(min)}`).max(max, `Max ${formatLength(max)}`);
const count = (min: number, max: number) =>
  z.number().int('Whole number').min(min, `Min ${min}`).max(max, `Max ${max}`);
const spacing = z.literal(SPACINGS);
const twoBy = z.enum(TWO_BY);
const auto = z.literal('auto');

const foundation = z.strictObject({
  type: z.enum(FOUNDATION_TYPES).default('skid'),
  skid: z
    .strictObject({
      size: z.enum(SKID_SIZES).default('4x6'),
      count: count(2, 6).default(3),
    })
    .prefault({}),
  pier: z
    .strictObject({
      diameter: z.literal(PIER_DIAMETERS).default(10),
      depth: len(0, 72).default(36), // below grade
      aboveGrade: len(0, 48).default(8),
      post: z.enum(POST_SIZES).default('none'),
      postLength: len(6, 96).default(12),
      girder: z.enum(FRAMING_SIZES).default('2x8'),
      girderPlies: count(1, 3).default(2),
      girderCount: count(2, 6).default(2),
      maxSpacing: len(24, 144).default(72), // between piers along a girder
    })
    .prefault({}),
  slab: z
    .strictObject({
      thickness: len(3.5, 8).default(4),
      thickenedEdge: z.boolean().default(true),
      edgeWidth: len(6, 36).default(12),
      edgeDepth: len(6, 36).default(12), // slab top to edge bottom
      anchorSpacing: len(12, 120).default(72),
      anchorEndDistance: len(2, 24).default(12),
    })
    .prefault({}),
});

const floor = z.strictObject({
  joist: twoBy.default('2x6'),
  oc: spacing.default(16),
  treated: z.boolean().default(true),
  blocking: z.boolean().default(false),
  subfloor: z.enum(SHEET_KEYS).default('tg-23/32'),
});

const walls = z.strictObject({
  stud: z.enum(WALL_STUDS).default('2x4'),
  oc: spacing.default(16),
  capPlate: z.boolean().default(true),
  mudSill: z.enum(MUD_SILLS).default('match'), // on a slab: PT mud sill under the bottom plate. match: the stud size.
  corner: z.enum(CORNERS).default('four-stud'),
  through: z.enum(THROUGH).default('ends'), // walls that run to the corners on a gable roof; a lean-to's eave walls always do
  header: twoBy.default('2x8'),
  doubleJackOver: len(24, 240).default(72), // RO width above which auto jacks become 2 per side
  sillPlies: count(1, 2).default(1),
  sheathing: z.enum(SHEATHING).default('osb-7/16'),
});

// A reusable opening: kind, rough opening (RO), and header details. Placement rows refer to it by name.
const openingType = z.strictObject({
  name: z.string().trim().min(1, 'Required'),
  kind: z.enum(OPENING_KINDS),
  width: len(6, 240),
  height: len(6, 192),
  header: z.enum(FRAMING_SIZES).optional(), // absent: walls.header. A flat header is the wall stud.
  girder: z.enum(HEADER_STYLES).default('double'),
  plateBelow: z.boolean().default(false),
  plateAbove: z.boolean().default(false),
  jacks: z.union([auto, count(1, 3)]).default('auto'),
  headroom: len(0, 48).default(12), // overhead doors: clear height needed above the RO for the track
});

// An opening type on one wall, at one or more positions.
const opening = z
  .strictObject({
    enabled: z.boolean().default(true),
    type: z.string(),
    wall: z.enum(WALLS),
    sill: len(0, 240).default(0), // floor to RO bottom. On an end wall, at or above the wall top: in the gable.
    // percent: RO center at a percent of the wall length. left, right: the wall's outside corner,
    // viewed from outside, to the near RO edge.
    along: z.enum(ALONG).default('percent'),
    at: z.array(z.number().min(0, 'Min 0')).min(1, 'Give at least one position'),
  })
  .refine((row) => row.along !== 'percent' || row.at.every((value) => value <= 100), {
    message: 'Max 100%',
    path: ['at'],
  });

const roof = z.strictObject({
  style: z.enum(ROOF_STYLES).default('gable'),
  pitch: z.number().min(1, 'Min 1/12').max(24, 'Max 24/12').default(6), // rise per 12 of run; a gambrel's upper slope
  // A gambrel's steep lower slope, and its run from the eave wall's outside face to the break.
  // auto: lower and upper rafters of equal length. Without a ridge board the upper rafters meet at
  // the peak, gusseted.
  gambrel: z
    .strictObject({
      lowerPitch: z.number().min(12, 'Min 12/12').max(36, 'Max 36/12').default(20),
      breakRun: z.union([auto, len(12, 240)]).default('auto'),
      ridgeBoard: z.boolean().default(true),
    })
    .prefault({}),
  rafter: twoBy.default('2x6'),
  oc: spacing.default(24),
  eaveOverhang: len(0, 36).default(12), // horizontal
  rakeOverhang: len(0, 24).default(8),
  tailCut: z.enum(TAIL_CUTS).default('plumb'),
  fascia: z.enum(FASCIA).default('2x6'),
  fasciaTop: z.enum(FASCIA_TOPS).default('set-down'), // lean-tos follow it too
  sheathing: z.enum(SHEATHING).default('osb-7/16'),
  roofing: z.enum(ROOFING).default('shingles'),
  gablePanel: z.boolean().default(false), // gable ends built as panels, on their own bottom plates
  purlin: z.enum(PURLINS).default('1x4'),
  purlinSpacing: len(12, 48).default(24), // along the slope, center to center
  rakeLadder: z
    .strictObject({
      size: twoBy.default('2x4'),
      spacing: spacing.default(24),
      ridgeExtends: z.boolean().default(true), // gable: the ridge board runs out to the fly rafters
      fasciaLookouts: z.boolean().default(false), // a lookout at each fascia end of the ladder
      onEndRafter: z.boolean().default(false), // the gable-end rafter is the ladder's inner rail
    })
    .prefault({}),
  ridge: twoBy.default('2x8'),
  highSide: z.enum(['front', 'back']).default('back'),
  rafterTies: z
    .strictObject({
      enabled: z.boolean().default(true),
      size: twoBy.default('2x4'),
      every: count(1, 4).default(1), // 1 = each rafter pair
      height: len(0, 120).default(0), // above the top plate
    })
    .prefault({}),
  collarTies: z
    .strictObject({
      enabled: z.boolean().default(true),
      size: twoBy.default('2x4'),
      every: count(1, 4).default(1),
      height: z.union([auto, len(12, 240)]).default('auto'),
    })
    .prefault({}),
  // The loft joists take the place of the rafter ties.
  loft: z
    .strictObject({
      enabled: z.boolean().default(false),
      joist: z.enum(LOFT_JOISTS).default('2x6'),
      oc: spacing.default(16),
      deck: z.enum(SHEET_KEYS).default('tg-23/32'),
      // plates: on the eave-wall plates. hung: in hangers between ledgers, tops flush with the walls.
      support: z.enum(LOFT_SUPPORTS).default('plates'),
      // No loft floor for `length` from one gable end.
      open: z
        .strictObject({
          end: z.enum(LOFT_OPEN_ENDS).default('none'),
          length: len(12, 480).default(48),
        })
        .prefault({}),
      // Openings in the loft floor. x: left gable end to the left edge. y: front wall to the front
      // edge. width along the length, depth front to back. All from the outside faces.
      hatches: z
        .array(
          z.strictObject({
            x: len(0, 480),
            y: len(0, 480),
            width: len(12, 240),
            depth: len(12, 240),
          }),
        )
        .default([]),
    })
    .prefault({}),
  kneeWalls: z
    .strictObject({
      enabled: z.boolean().default(false),
      height: len(12, 72).default(36), // base of the bottom plate to the top of the top plates
      stud: z.enum(WALL_STUDS).default('2x4'),
    })
    .prefault({}),
});

// An open lean-to on posts against one side of the shed. Lengths are horizontal.
const addition = z.strictObject({
  side: z.enum(WALLS), // model side
  mirror: z.boolean().default(false), // also on the opposite side, mirrored
  // soffit: own rafters from a ledger under the main roof. extension: rafters lapping the main
  // rafters at a downhill eave, in place of the main eave overhang; full length only.
  attach: z.enum(ATTACHMENTS).default('soffit'),
  depth: len(24, 240).default(96), // main wall outside face to the outside of the posts
  length: z.union([z.literal('full'), len(24, 480)]).default('full'), // along the main wall
  center: z.number().min(0, 'Min 0%').max(100, 'Max 100%').default(50), // percent along the wall from its left corner
  pitch: z.union([z.literal('main'), z.number().min(1, 'Min 1/12').max(12, 'Max 12/12')]).default(3), // main: the main roof's
  drop: len(0, 48).default(0), // ledger below the highest that clears the main roof
  rafter: twoBy.default('2x6'),
  oc: spacing.default(24),
  eaveOverhang: len(0, 36).default(12), // past the outside of the posts
  fascia: z.enum(FASCIA).default('2x6'),
  // sheathing: the main roof's sheathing. metal: panels on purlins laid flat across the rafters.
  roofing: z.enum(LEAN_TO_ROOFING).default('sheathing'),
  purlin: z.enum(PURLINS).default('1x4'),
  purlinSpacing: len(12, 48).default(24), // along the slope, center to center
  post: z.enum(LEAN_TO_POSTS).default('4x4'),
  maxSpacing: len(36, 192).default(96), // post center to post center
  beam: twoBy.default('2x8'),
  beamPlies: count(1, 3).default(2),
  floor: z.enum(LEAN_TO_FLOORS).default('none'),
  // A deck on joists from a ledger on the shed's floor framing to a beam on the piers, under the posts.
  deck: z
    .strictObject({
      joist: twoBy.default('2x8'),
      oc: spacing.default(16),
      boards: z.enum(DECK_BOARDS).default('5/4x6'),
      // Shed floor surface to the deck surface. On the shed's foundation the joists are notched at
      // their bearings when the deck would otherwise stand higher.
      drop: len(0, 24).default(0),
      // piers: a flush beam on piers, or on deck posts. shed: on the skids or pier girders the shed
      // stands on, continued under the deck; a slab shed has its lean-to slab instead.
      support: z.enum(DECK_SUPPORTS).default('piers'),
      // On a gable end with shed support: the shed's skids or girders run on out under the deck, or
      // the deck gets its own in line with them.
      join: z.enum(DECK_JOINS).default('continue'),
    })
    .prefault({}),
});
export type Addition = z.infer<typeof addition>;

// A ramp or stairs down from the shed floor or a lean-to floor: to the lean-to floor in its way, or
// to its foot. A ramp is wood boards on sloped stringers, or a concrete wedge. Stairs are wood.
const ramp = z
  .strictObject({
    kind: z.enum(RAMP_KINDS).default('ramp'),
    from: z.enum(RAMP_STARTS).default('floor'),
    // The opening the ramp follows: centered on its RO, `margin` wider on each side. An index into
    // `openings`, then into that row's `at`. Null: placed by `wall`, `along`, `at`, and `width`.
    opening: z.strictObject({ row: count(0, 999), index: count(0, 999) }).nullable().default(null),
    margin: len(0, 48).default(6),
    wall: z.enum(WALLS).default('front'),
    // As for an opening, to the ramp's center or near edge. A ramp may run past a corner.
    along: z.enum(ALONG).default('percent'),
    at: z.number().default(50),
    width: len(MIN_RAMP_WIDTH, 480).default(48),
    slope: z.number().min(1, 'Min 1').max(12, 'Max 12').default(4), // run per unit of rise
    belowGrade: len(0, 48).default(0), // grade to the ramp's foot, where lower ground starts
    // wood: 2x6 boards on stringers. concrete: a wedge poured over a base `thickness` deep.
    material: z.enum(RAMP_MATERIALS).default('wood'),
    stringer: twoBy.default('2x6'),
    oc: spacing.default(16),
    thickness: len(3.5, 12).default(4), // concrete under the foot
  })
  .refine((ramp) => ramp.along !== 'percent' || (ramp.at >= 0 && ramp.at <= 100), { message: '0% to 100%', path: ['at'] });
export type Ramp = z.infer<typeof ramp>;

// A utility line that comes up through the foundation and the floor: where it comes up, not how the
// trades size or route it.
const utility = z
  .strictObject({
    kind: z.enum(UTILITY_KINDS),
    name: z.string().trim().default(''),
    size: len(0.5, 4).optional(), // absent: by kind, `UTILITY_SIZES`
    wall: z.enum(WALLS),
    // As for an opening, to the utility's center.
    along: z.enum(ALONG).default('percent'),
    at: z.number().min(0, 'Min 0'),
    // In from the wall's outside face to the center. wall: in the wall cavity.
    inset: z.union([z.literal('wall'), len(0, 480)]).default('wall'),
    // Where the line leaves the foundation. own: it turns and runs level out through the face of its
    // own wall; a wall: through that wall's face; down: straight down.
    exit: z.enum(['own', 'down', ...WALLS]).default('own'),
    depth: len(0, 72).default(12), // grade to the level run's center, or to the end of a straight-down line
  })
  .refine((utility) => utility.along !== 'percent' || utility.at <= 100, { message: 'Max 100%', path: ['at'] });
export type Utility = z.infer<typeof utility>;
/** A ramp with every default. */
export const newRamp = (): Ramp => ramp.parse({});
/** A utility of `kind` with every default, at the middle of the front wall. */
export const newUtility = (kind: Utility['kind']): Utility => utility.parse({ kind, wall: 'front', at: 50 });

/** `roof.fasciaTop` applies: a plumb fascia on the main roof (tails not square cut), or a lean-to fascia. */
export const usesFasciaTop = ({ roof, additions }: Pick<ShedConfig, 'roof' | 'additions'>) =>
  (roof.fascia !== 'none' && roof.tailCut !== 'square') || additions.some(({ fascia }) => fascia !== 'none');
/** A roof with two sides that meet at a ridge: gable or gambrel. */
export const ridged = (roof: { style: (typeof ROOF_STYLES)[number] }) => roof.style !== 'lean-to';
/** A ridged roof with a ridge board: a gable, or a gambrel that keeps one. */
export const hasRidgeBoard = (roof: { style: (typeof ROOF_STYLES)[number]; gambrel: { ridgeBoard: boolean } }) =>
  ridged(roof) && (roof.style !== 'gambrel' || roof.gambrel.ridgeBoard);
/** The pitch at the eaves, per 12: a gambrel's lower slope, else the roof pitch. */
export const eavePitch = (roof: { style: (typeof ROOF_STYLES)[number]; pitch: number; gambrel: { lowerPitch: number } }) =>
  roof.style === 'gambrel' ? roof.gambrel.lowerPitch : roof.pitch;

/**
 * The roof with `style`. A change to a gambrel takes the classic barn pitches, on a half circle with
 * the auto break: tan 67.5° × 12 = 29 and tan 22.5° × 12 = 5. The schema defaults stay, because
 * saved files leave out default values.
 */
export function withRoofStyle(roof: ShedConfig['roof'], style: ShedConfig['roof']['style']): ShedConfig['roof'] {
  if (style !== 'gambrel' || roof.style === 'gambrel') return { ...roof, style };
  return { ...roof, style, pitch: 5, gambrel: { ...roof.gambrel, lowerPitch: 29 } };
}

/** Model sides whose eave a lean-to roof extension takes over. */
export const extensionSides = (additions: readonly Addition[]): Set<Addition['side']> =>
  new Set(additions.filter(({ attach }) => attach === 'extension').flatMap(({ side, mirror }) => (mirror ? [side, OPPOSITE[side]] : [side])));
/** A lean-to with every default, on `side`. */
export const newAddition = (side: Addition['side']): Addition => addition.parse({ side });

// Loads for the span checks, psf.
const loads = z.strictObject({
  roof: z.literal(ROOF_LOADS).default(20),
  roofDead: z.literal(ROOF_DEAD_LOADS).default(10),
  loft: z.enum(LOFT_USES).default('storage'),
});

const money = (fallback: number) => z.number().min(0, 'Min 0').max(10_000, 'Max 10000').default(fallback);
// A price for each key, each with its own default, so a file may give only some.
const priceTable = <K extends string>(defaults: Record<K, number>) =>
  z.strictObject(
    Object.fromEntries(Object.entries<number>(defaults).map(([key, value]) => [key, money(value)])) as Record<K, ReturnType<typeof money>>,
  );

const prices = z.strictObject({
  lumber: priceTable(DEFAULT_PRICES.lumber).prefault({}), // per linear foot, untreated
  treatedMarkup: z.number().min(0, 'Min 0').max(500, 'Max 500').default(DEFAULT_PRICES.treatedMarkup), // percent
  sheets: priceTable(DEFAULT_PRICES.sheets).prefault({}),
  concrete: priceTable(DEFAULT_PRICES.concrete).prefault({}),
  hardware: priceTable(DEFAULT_PRICES.hardware).prefault({}),
  roofing: priceTable(DEFAULT_PRICES.roofing).prefault({}),
});

const color = (fallback: string) => z.string().regex(/^#[0-9a-f]{6}$/i, 'Not a color, e.g. #a0b0c0').default(fallback);

// The look of the shed in 3D only: nothing here changes the framing, cut list, or BOM.
const finishes = z.strictObject({
  siding: z.enum(SIDINGS).default('lap'),
  sidingColor: color('#b8a58a'),
  trimColor: color('#f4f1ea'), // corner boards, casings, jambs, window frames
  roofColor: color('#4f5357'),
  doorColor: color('#7d3a2c'), // doors and garage doors
  panelLength: len(48, 480).default(120), // longest metal roofing panel
  metalOverhang: len(0, 12).default(2), // metal roofing past the eave
});

const catalog = z.strictObject({
  species: z.enum(SPECIES_KEYS).default('spf'), // No. 2 grade, for the span checks
  kerf: len(0, 0.25).default(0.125),
  maxLength: len(96, 480).default(192), // longest board to buy: longer runs splice on framing
  maxOnePiece: len(96, 480).default(240), // longest board for a longer piece that cannot splice: a rafter, tie, or joist
  stock: z.partialRecord(z.enum(LUMBER_SIZES), z.array(len(12, 480)).min(1)).default({}),
  prices: prices.prefault({}), // US dollars, before tax and delivery
});

export const shedSchema = z.strictObject({
  schemaVersion: z.literal(1), // goes up only when an older file needs an upgrade step to load
  name: z.string().trim().min(1, 'Required').default('Untitled shed'),
  width: len(48, 480).default(120), // front to back
  length: len(48, 480).default(144), // left to right
  // A precut stud length, which sets the wall height with the plates; or custom: `wallHeight`.
  studHeight: z.union([z.literal(PRECUT_STUDS), z.literal('custom')]).default(92.625),
  wallHeight: len(60, 200).default(97.125), // custom only: floor surface to the top of the top plates
  // The side the user calls the front. Only names change: the model's front stays an eave wall.
  front: z.enum(FRONTS).default('eave'),
  foundation: foundation.prefault({}),
  floor: floor.prefault({}),
  walls: walls.prefault({}),
  openingTypes: z.array(openingType).default([]),
  openings: z.array(opening).default([]),
  roof: roof.prefault({}),
  additions: z.array(addition).default([]),
  ramps: z.array(ramp).default([]),
  utilities: z.array(utility).default([]),
  finishes: finishes.prefault({}),
  loads: loads.prefault({}),
  catalog: catalog.prefault({}),
}).superRefine((config, context) => {
  const sides = config.additions.flatMap(({ side, mirror }) => (mirror ? [side, OPPOSITE[side]] : [side]));
  // A roof extension continues a roof that slopes down to its side: either eave of a gable roof,
  // the low eave of a lean-to roof.
  const lowSide = config.roof.highSide === 'back' ? 'front' : 'back';
  const downhill = (side: string) => (ridged(config.roof) ? side === 'front' || side === 'back' : side === lowSide);
  const { roof } = config;
  if (roof.style === 'gambrel' && roof.gambrel.lowerPitch <= roof.pitch) {
    context.addIssue({
      code: 'custom',
      message: `The lower pitch (${roof.gambrel.lowerPitch}/12) must be steeper than the upper pitch (${roof.pitch}/12)`,
      path: ['roof', 'gambrel', 'lowerPitch'],
    });
  }
  config.additions.forEach(({ side, mirror, attach, length }, index) => {
    const own = mirror ? [side, OPPOSITE[side]] : [side];
    if (own.some((taken) => sides.filter((other) => other === taken).length > 1)) {
      context.addIssue({ code: 'custom', message: 'One lean-to per side', path: ['additions', index, 'side'] });
    }
    if (attach !== 'extension') return;
    if (!own.every(downhill)) {
      context.addIssue({ code: 'custom', message: 'A roof extension needs an eave the roof slopes down to', path: ['additions', index, 'attach'] });
    }
    if (length !== 'full') {
      context.addIssue({ code: 'custom', message: 'A roof extension runs the full wall length', path: ['additions', index, 'length'] });
    }
  });
  const names = config.openingTypes.map((type) => type.name);
  names.forEach((name, index) => {
    if (names.indexOf(name) !== index) {
      context.addIssue({ code: 'custom', message: `Duplicate name "${name}"`, path: ['openingTypes', index, 'name'] });
    }
  });
  config.openings.forEach((row, index) => {
    if (!names.includes(row.type)) {
      context.addIssue({ code: 'custom', message: `No opening type "${row.type}"`, path: ['openings', index, 'type'] });
    }
  });
});

export type ShedConfig = z.infer<typeof shedSchema>;
export type Prices = ShedConfig['catalog']['prices'];
export type OpeningType = ShedConfig['openingTypes'][number];
export type Opening = ShedConfig['openings'][number];

export type ParseResult = { ok: true; config: ShedConfig } | { ok: false; errors: string[] };

// A file saved before stud heights existed keeps its wall height as a custom height.
const keepWallHeight = (raw: unknown) =>
  raw !== null && typeof raw === 'object' && 'wallHeight' in raw && !('studHeight' in raw) ? { ...raw, studHeight: 'custom' } : raw;

// 1.1.0 saved a loft gable-end setting, `gableEnds`. Every closed loft end is now platform framed.
function dropGableEnds(raw: unknown): unknown {
  const file = raw as { roof?: { loft?: Record<string, unknown> } } | null;
  const loft = file?.roof?.loft;
  if (typeof loft !== 'object' || loft === null || !('gableEnds' in loft)) return raw;
  const rest = { ...loft };
  Reflect.deleteProperty(rest, 'gableEnds');
  return { ...file, roof: { ...file!.roof, loft: rest } };
}

// The saving app's version is for people who read the file. The design does not keep it.
function withoutAppVersion(raw: unknown): unknown {
  if (raw === null || typeof raw !== 'object' || !('appVersion' in raw)) return raw;
  const copy = { ...raw };
  Reflect.deleteProperty(copy, 'appVersion');
  return copy;
}

export function parseConfig(raw: unknown): ParseResult {
  const result = shedSchema.safeParse(dropGableEnds(keepWallHeight(withoutAppVersion(raw))));
  if (result.success) return { ok: true, config: result.data };
  const errors = result.error.issues.map(
    (issue) => `${issue.path.join('.') || 'file'}: ${issue.message}`,
  );
  return { ok: false, errors };
}

export function parseConfigText(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['Not valid JSON'] };
  }
  return parseConfig(raw);
}

/** The design as file text, with the version of the app that saved it after the schema version. */
export function serializeConfig(config: ShedConfig): string {
  const { schemaVersion, ...design } = config;
  return `${JSON.stringify({ schemaVersion, appVersion: APP_VERSION, ...design }, null, 2)}\n`;
}
