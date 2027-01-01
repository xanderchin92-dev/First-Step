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
        label: 'Barrier I — Outer Cloister (Lv. 1–5)',
        monsters: ['stone_gargoyle', 'crypt_wraith', 'ruin_spider'],
        eliteId: 'ruin_golem',
      },
      {
        phaseIndex: 1,
        label: 'Barrier II — Runic Vaults (Lv. 4–8)',
        monsters: ['stone_gargoyle', 'crypt_wraith', 'ruin_spider'],
        eliteId: 'ruin_warden',
      },
      {
        phaseIndex: 2,
        label: 'Barrier III — Emperor Sanctum (Lv. 7–10)',
        monsters: ['stone_gargoyle', 'crypt_wraith', 'ruin_spider'],
        eliteId: 'gargoyle_emperor',
      },
    ],
    cardImage: '/assets/illustrations/card_ruins.png',
    themeTint: '#48c78e',
  },
  {
    id: 'misty_deepwood',
    name: 'Misty Emerald Deepwood',
    subtitle: '3 Barriers · Intricate Twilight Labyrinth',
    recommendedLevel: 11,
    description:
      'An overgrown, labyrinthine woodland laced with twisting root tunnels, false passages, and fierce emerald predators. Break 3 ancient barriers to challenge the Root Behemoth and Elder Bramble Stag.',
    requiresRuinsClear: true,
    phases: [
      {
        phaseIndex: 0,
        label: 'Barrier I — Whispering Rootlands (Lv. 11–15)',
        monsters: ['thorn_beetle', 'spore_shroom', 'bramble_hound'],
        eliteId: 'root_behemoth',
      },
      {
        phaseIndex: 1,
        label: 'Barrier II — Twilight Spore Hollow (Lv. 14–18)',
        monsters: ['thorn_beetle', 'spore_shroom', 'bramble_hound'],
        eliteId: 'sylvan_matriarch',
      },
      {
        phaseIndex: 2,
        label: 'Barrier III — Elder Stag Sanctum (Lv. 17–20)',
        monsters: ['thorn_beetle', 'spore_shroom', 'bramble_hound'],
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
