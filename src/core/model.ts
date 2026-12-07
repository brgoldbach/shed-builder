import type { ShedConfig } from './config';
import { frameAdditions, type LeanTo } from './gen/additions';
import { continuedDecks } from './gen/deck';
import { frameFloor } from './gen/floor';
import { frameRamps, type RampFacts } from './gen/ramps';
import { frameRoof, type RoofPlane } from './gen/roof';
import { frameSheathing } from './gen/sheathing';
import { frameUtilities, type UtilityFacts } from './gen/utilities';
import { frameWalls, type RoughOpening } from './gen/walls';
import type { Member, Solid, Warning } from './member';

export interface Model {
  members: Member[];
  solids: Solid[];
  warnings: Warning[];
  openings: RoughOpening[];
  planes: RoofPlane[];
  rafterSpans: { member: string; span: number }[]; // the main roof's rafters
  leanTos: LeanTo[];
  ramps: RampFacts[]; // one for each ramp or stairs built
  utilities: UtilityFacts[]; // one for each utility, in config order
}

/** Every framing member and non-lumber part of the design, and the problems found while framing it. */
export function buildModel(config: ShedConfig): Model {
  const walls = frameWalls(config);
  const roof = frameRoof(config);
  const firstFloor = frameFloor(config);
  const additions = frameAdditions(config, roof, [...firstFloor.members, ...walls.members, ...roof.members]);
  // The shed's skids or girders run out under a continued deck only where the deck was built.
  const unbuilt = new Set(continuedDecks(config).flatMap(({ side }) => (additions.leanTos.some((leanTo) => leanTo.side === side && leanTo.deck) ? [] : [side])));
  const floor = unbuilt.size > 0 ? frameFloor(config, unbuilt) : firstFloor;
  const shed = [...floor.members, ...walls.members, ...roof.members];
  const ramps = frameRamps(config, shed, additions.leanTos);
  const members = [...shed, ...additions.members, ...ramps.members];
  const openings = [...walls.openings, ...roof.openings];
  const planes = [...roof.planes, ...additions.planes];
  const utilities = frameUtilities(config, [...floor.members, ...walls.members], [...floor.solids, ...walls.solids], walls.openings);
  return {
    members,
    solids: [
      ...floor.solids,
      ...walls.solids,
      ...roof.solids,
      ...additions.solids,
      ...ramps.solids,
      ...frameSheathing(config, members, openings, planes, roof.deck),
      ...utilities.solids,
    ],
    warnings: [...walls.warnings, ...roof.warnings, ...additions.warnings, ...ramps.warnings, ...utilities.warnings],
    openings,
    planes,
    rafterSpans: roof.rafterSpans,
    leanTos: additions.leanTos,
    ramps: ramps.facts,
    utilities: utilities.facts,
  };
}
