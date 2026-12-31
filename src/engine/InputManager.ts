import { eventBus } from '../state/EventBus';
import { gameStore } from '../state/GameStore';
import { audioEngine } from './AudioEngine';

/**
 * Unified Desktop Keyboard + Multi-Touch Input Manager.
 * Multi-touch virtual joystick writes directly to joyX/joyY with its own pointerId,
 * completely independent of Dodge, Interact, Attack, and Skill buttons so mobile/tablet
 * players can move + dodge or move + cast skills simultaneously.
 */
class InputManager {
  private keys = new Set<string>();
  public joyX = 0;
  public joyY = 0;
  public isTouchDevice = false;

  private initialized = false;

  public init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    this.isTouchDevice =
      'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 1024;

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pointerdown', this.onPointerDown, { passive: true });
  }

  private onPointerDown = (e: PointerEvent): void => {
    audioEngine.unlock();
    // Desktop mouse left-click directly on Phaser canvas triggers Basic Sword Attack
    // (Skip touch pointers so mobile players use the dedicated ATK button without stray taps fighting the joystick!)
    if (e.pointerType === 'touch' || e.button !== 0 || gameStore.activeModal || !gameStore.save.seenIntro) return;
    const target = e.target as HTMLElement | null;
    if (target && target.tagName === 'CANVAS') {
      eventBus.emit('player:attack');
    }
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.joyX = 0;
    this.joyY = 0;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    audioEngine.unlock();
    const code = e.code;

    // Allow Escape to close active modals
    if (code === 'Escape' && gameStore.activeModal) {
      gameStore.openModal(null);
      return;
    }

    // Block gameplay keys while a modal or intro is open
    if (gameStore.activeModal || !gameStore.save.seenIntro) return;

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    const wasDown = this.keys.has(code);
    this.keys.add(code);

    if (!wasDown) {
      if (code === 'Space') eventBus.emit('player:dodge');
      else if (code === 'KeyE') eventBus.emit('player:interact');
      else if (code === 'KeyQ') eventBus.emit('player:usePotion', 0);
      else if (code === 'KeyR') eventBus.emit('player:usePotion', 1);
      else if (code === 'Digit1') eventBus.emit('player:skill', 0);
      else if (code === 'Digit2') eventBus.emit('player:skill', 1);
      else if (code === 'Digit3') eventBus.emit('player:skill', 2);
      else if (code === 'Digit4') eventBus.emit('player:skill', 3);
      else if (code === 'KeyJ' || code === 'Enter') eventBus.emit('player:attack');
      else if (code === 'KeyI' || code === 'Tab') {
        e.preventDefault();
        gameStore.openModal('satchel');
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public setJoystick(x: number, y: number): void {
    this.joyX = Math.max(-1, Math.min(1, x));
    this.joyY = Math.max(-1, Math.min(1, y));
  }

  public getMoveVector(): { x: number; y: number } {
    if (gameStore.activeModal || !gameStore.save.seenIntro) {
      return { x: 0, y: 0 };
    }
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;

    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      return { x: kx / len, y: ky / len };
    }

    const jLen = Math.hypot(this.joyX, this.joyY);
    if (jLen > 0.14) {
      // Crisp ARPG mobile joystick response curve:
      // Smoothly hits 82%->100% full speed by just 36% tilt so gentle thumb pushes NEVER feel sluggish!
      const speedMag = Math.min(1, 0.82 + ((jLen - 0.14) / 0.22) * 0.18);
      return { x: (this.joyX / jLen) * speedMag, y: (this.joyY / jLen) * speedMag };
    }

    return { x: 0, y: 0 };
  }
}

export const inputManager = new InputManager();
