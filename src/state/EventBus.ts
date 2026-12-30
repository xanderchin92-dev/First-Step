import { DungeonId, ModalType, ToastMessage } from '../data/types';

type Listener<T> = (payload: T) => void;

export interface GameEvents {
  'hud:update': void;
  'state:changed': void;
  'modal:open': ModalType;
  'toast:show': Omit<ToastMessage, 'id'>;
  'scene:enterDungeon': { dungeonId: DungeonId };
  'scene:returnVillage': void;
  'player:usePotion': number; // slot 0 = Q, slot 1 = R
  'player:interact': void;
  'player:dodge': void;
  'player:skill': number; // slot 0..3
  'player:attack': void;
  'combat:healVfx': { amount: number };
  'combat:spawnTestDummy': void;
  'audio:play': string;
}

class TypedEventBus {
  private listeners = new Map<keyof GameEvents, Set<Listener<unknown>>>();

  on<K extends keyof GameEvents>(event: K, fn: Listener<GameEvents[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn as Listener<unknown>);
    return () => {
      set?.delete(fn as Listener<unknown>);
    };
  }

  emit<K extends keyof GameEvents>(
    event: K,
    ...args: GameEvents[K] extends void ? [] : [GameEvents[K]]
  ): void {
    const set = this.listeners.get(event);
    if (!set) return;
    const payload = args[0];
    set.forEach((fn) => fn(payload));
  }
}

const globalBusHolder = globalThis as unknown as { __mossveilEventBus?: TypedEventBus };
export const eventBus = globalBusHolder.__mossveilEventBus ?? (globalBusHolder.__mossveilEventBus = new TypedEventBus());
