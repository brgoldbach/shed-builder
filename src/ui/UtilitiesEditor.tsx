import { useState } from 'react';
import { ALONG, UTILITY_KINDS, UTILITY_SIZES, newUtility, type ShedConfig, type Utility } from '../core/config';
import { UTILITY_NAMES, utilityLabel } from '../core/gen/utilities';
import { LUMBER } from '../core/catalog';
import { naming } from '../core/naming';
import { formatInches } from '../core/units';
import { Card, Group, LengthField, NumberField, SelectField, TextField, capitalize, setter, useListKeys, type SectionProps } from './fields';
import { EDITOR_HELP } from './help/editors';

const ALONG_LABELS: Record<Utility['along'], string> = { percent: 'Center, % along the wall', left: 'From the left corner', right: 'From the right corner' };
const PLACES = ['wall', 'floor'] as const;
const PLACE_LABELS: Record<(typeof PLACES)[number], string> = { wall: 'In the wall cavity', floor: 'In the floor' };

/** Water, drain, power, and low-voltage lines that come up through the foundation and the floor. */
export function UtilitiesEditor({ value, onChange }: SectionProps<ShedConfig>) {
  const setAll = (utilities: Utility[]) => onChange({ ...value, utilities });
  const [added, setAdded] = useState<number | null>(null);
  const keys = useListKeys(value.utilities.length);
  const add = (kind: Utility['kind']) => {
    setAll([...value.utilities, newUtility(kind)]);
    setAdded(value.utilities.length);
  };

  return (
    <>
      <p className="muted hint">
        Where each line comes up, for the foundation plan. The plumber and electrician size and route them.
      </p>
      {value.utilities.map((utility, index) => (
        <UtilityCard
          key={keys.keys[index]}
          index={index}
          open={index === added}
          value={utility}
          config={value}
          onChange={(next) => setAll(value.utilities.map((other, at) => (at === index ? next : other)))}
          onRemove={() => setAll(value.utilities.filter((_, at) => at !== index)) === null && keys.removed(index)}
        />
      ))}
      <div className="add-row">
        {UTILITY_KINDS.map((kind) => (
          <button key={kind} onClick={() => add(kind)}>
            + {UTILITY_NAMES[kind]}
          </button>
        ))}
      </div>
    </>
  );
}

interface CardProps extends SectionProps<Utility> {
  index: number;
  open: boolean;
  config: ShedConfig;
  onRemove: () => void;
}

function UtilityCard({ value, index, open, config, onChange, onRemove }: CardProps) {
  const set = setter(value, onChange);
  const names = naming(config);
  const size = value.size ?? UTILITY_SIZES[value.kind];
  const title = `${utilityLabel(config.utilities, index)}: ${UTILITY_NAMES[value.kind]}`;
  const place = value.inset === 'wall' ? 'wall' : 'floor';
  const wallDepth = LUMBER[config.walls.stud].width;
  const where = `${capitalize(names.side(value.wall))} wall, ${place === 'wall' ? 'in the cavity' : `${formatInches(value.inset as number)} in`}`;
  const exitLabel = (exit: Utility['exit']) =>
    exit === 'own' ? "Through its wall's face" : exit === 'down' ? 'Straight down' : `Through the ${names.side(exit)} face`;

  return (
    <Card
      title={title}
      brief={`${value.name ? `${value.name}, ` : ''}${formatInches(size)}, ${where}`}
      open={open}
      actions={
        <button className="remove" aria-label={`Remove ${title}`} onClick={onRemove}>
          ×
        </button>
      }
    >
      <SelectField label="Kind" value={value.kind} options={UTILITY_KINDS} describe={(kind) => UTILITY_NAMES[kind]} onChange={set('kind')} help={EDITOR_HELP['utilities.kind']} />
      <TextField label="Name" value={value.name} onChange={set('name')} help={EDITOR_HELP['utilities.name']} />
      <LengthField label="Pipe or conduit size" value={size} onChange={set('size')} help={EDITOR_HELP['utilities.size']} />
      <Group title="Place" brief={where}>
        <SelectField label="Wall" value={value.wall} options={names.sides} describe={(wall) => capitalize(names.side(wall))} onChange={set('wall')} help={EDITOR_HELP['utilities.wall']} />
        <SelectField label="Position from" value={value.along} options={ALONG} describe={(along) => ALONG_LABELS[along]} onChange={set('along')} help={EDITOR_HELP['utilities.along']} />
        {value.along === 'percent' ? (
          <NumberField label="Center (% of the wall)" value={value.at} onChange={set('at')} help={EDITOR_HELP['utilities.at:percent']} />
        ) : (
          <LengthField label="Corner to the center" value={value.at} onChange={set('at')} help={EDITOR_HELP['utilities.at:corner']} />
        )}
        <SelectField
          label="Comes up"
          value={place}
          options={PLACES}
          describe={(choice) => PLACE_LABELS[choice]}
          // The floor starts one wall depth in, clear of the wall.
          onChange={(choice) => onChange({ ...value, inset: choice === 'wall' ? 'wall' : wallDepth + 6 })}
          help={EDITOR_HELP['utilities.place']}
        />
        {place === 'floor' && <LengthField label="In from the wall's outside face" value={value.inset as number} onChange={set('inset')} help={EDITOR_HELP['utilities.inset']} />}
      </Group>
      <Group title="Route" brief={`${exitLabel(value.exit)}, ${formatInches(value.depth)} below grade`}>
        <SelectField
          label="Leaves the foundation"
          value={value.exit}
          options={['own', ...names.sides, 'down'] as const}
          describe={exitLabel}
          onChange={set('exit')}
          help={EDITOR_HELP['utilities.exit']}
        />
        <LengthField label={value.exit === 'down' ? 'Depth below grade' : 'Run depth below grade'} value={value.depth} onChange={set('depth')} help={EDITOR_HELP['utilities.depth']} />
      </Group>
    </Card>
  );
}
