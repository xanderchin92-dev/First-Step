import { DungeonDefinition, DungeonId } from './types';

export const DUNGEONS: DungeonDefinition[] = [
  {
    id: 'mossveil_ruins',
    name: 'Mossveil Ruins',
    subtitle: '3 Phases · Ancient Flagstone Sanctum',
    recommendedLevel: 1,
    description:
      'Sun-dappled ancient flagstones overgrown with creeping moss. Break through 3 arcane barriers, explore narrow side corridors for hidden chests, and challenge corner-room elites.',
    phases: [
      {
        phaseIndex: 0,
        label: 'Phase I — Outer Cloister',
        monsters: ['moss_slime', 'bramble_imp'],
        eliteId: 'barkbound_sentinel',
      },
      {
        phaseIndex: 1,
        label: 'Phase II — Spore Vaults',
        monsters: ['spore_wisp', 'ruins_beetle'],
        eliteId: 'thornweaver_matriarch',
      },
      {
        phaseIndex: 2,
        label: 'Phase III — Warden Sanctum',
        monsters: ['hollow_moss_knight', 'emerald_wraith'],
        eliteId: 'overgrown_warden',
      },
    ],
    cardImage: '/assets/illustrations/card_ruins.png',
    themeTint: '#48c78e',
  },
  {
    id: 'misty_deepwood',
    name: 'Misty Emerald Deepwood',
    subtitle: '1 Barrier · Ancient Gnarled Canopy',
    recommendedLevel: 6,
    description:
      'A lush, mist-veiled woodland floor laced with gnarled ancient roots and glowing spores. Home to fierce forest beasts and the majestic Elder Bramble Stag.',
    requiresRuinsClear: true,
    phases: [
      {
        phaseIndex: 0,
        label: 'Deepwood Heart — Bramble Glade',
        monsters: ['root_stalker', 'canopy_hopper', 'mire_toadstool'],
        eliteId: 'elder_bramble_stag',
      },
    ],
    cardImage: '/assets/illustrations/card_deepwood.png',
    themeTint: '#7ae89a',
  },
];

export const DUNGEON_BY_ID: Record<DungeonId, DungeonDefinition> = Object.fromEntries(
  DUNGEONS.map((d) => [d.id, d])
) as Record<DungeonId, DungeonDefinition>;
