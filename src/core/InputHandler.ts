export interface InputState {
  left: boolean;
  right: boolean;
  forward: boolean;
  jump: boolean;
  reset: boolean;
  steerValue: number;
}

export class InputHandler {
  private keys: Set<string> = new Set();
  private keyDownHandler: (e: KeyboardEvent) => void;
  private keyUpHandler: (e: KeyboardEvent) => void;

  constructor() {
    this.keyDownHandler = this.onKeyDown.bind(this);
    this.keyUpHandler = this.onKeyUp.bind(this);

    window.addEventListener('keydown', this.keyDownHandler);
    window.addEventListener('keyup', this.keyUpHandler);
  }

  private onKeyDown(e: KeyboardEvent): void {
    this.keys.add(e.code);
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  public getState(): InputState {
    const left = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
    const right = this.keys.has('ArrowRight') || this.keys.has('KeyD');
    const forward = this.keys.has('ArrowUp') || this.keys.has('KeyW');

    let steerValue = 0;
    if (left) steerValue -= 1;
    if (right) steerValue += 1;

    return {
      left,
      right,
      forward,
      jump: this.keys.has('Space'),
      reset: this.keys.has('KeyR'),
      steerValue,
    };
  }

  public consumeReset(): void {
    this.keys.delete('KeyR');
  }

  public consumeJump(): void {
    this.keys.delete('Space');
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.keyDownHandler);
    window.removeEventListener('keyup', this.keyUpHandler);
  }
}
