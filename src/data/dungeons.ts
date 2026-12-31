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
    subtitle: '3 Barriers · Intricate Twilight Labyrinth',
    recommendedLevel: 8,
    description:
      'An overgrown, labyrinthine woodland laced with twisting root tunnels, false passages, and fierce emerald predators twice as deadly as the Mossveil Ruins. Break 3 ancient barriers to reach the Elder Bramble Stag.',
    requiresRuinsClear: true,
    phases: [
      {
        phaseIndex: 0,
        label: 'Phase I — Whispering Rootlands',
        monsters: ['root_stalker', 'canopy_hopper', 'mire_toadstool'],
        eliteId: 'thornback_behemoth',
      },
      {
        phaseIndex: 1,
        label: 'Phase II — Twilight Spore Hollow',
        monsters: ['gloomroot_prowler', 'amber_spore_weaver', 'mire_toadstool'],
        eliteId: 'sylvan_matriarch',
      },
      {
        phaseIndex: 2,
        label: 'Phase III — Elder Stag Sanctum',
        monsters: ['ancient_bark_golem', 'twilight_wraith', 'gloomroot_prowler'],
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
