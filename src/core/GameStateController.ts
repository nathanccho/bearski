export const GameState = {
  LOADING: 'LOADING',
  PLAYING: 'PLAYING',
  CRASHED: 'CRASHED',
} as const;

export type GameState = (typeof GameState)[keyof typeof GameState];

export type StateChangeCallback = (from: GameState, to: GameState) => void;

export class GameStateController {
  private currentState: GameState = GameState.LOADING;
  private listeners: StateChangeCallback[] = [];
  private crashScreen: HTMLElement | null;

  constructor() {
    this.crashScreen = document.getElementById('crash-screen');
  }

  public getState(): GameState {
    return this.currentState;
  }

  public setState(newState: GameState): void {
    if (newState === this.currentState) return;

    const oldState = this.currentState;
    this.currentState = newState;

    this.updateUI();
    this.listeners.forEach((cb) => cb(oldState, newState));
  }

  private updateUI(): void {
    if (this.crashScreen) {
      this.crashScreen.style.display =
        this.currentState === GameState.CRASHED ? 'flex' : 'none';
    }
  }

  public onStateChange(callback: StateChangeCallback): void {
    this.listeners.push(callback);
  }

  public isPlaying(): boolean {
    return this.currentState === GameState.PLAYING;
  }

  public isCrashed(): boolean {
    return this.currentState === GameState.CRASHED;
  }

  public isLoading(): boolean {
    return this.currentState === GameState.LOADING;
  }
}
