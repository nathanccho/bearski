export type UpdateCallback = (dt: number) => void;
export type RenderCallback = (alpha: number) => void;

export class GameLoop {
  private fixedTimeStep: number;
  private maxSubSteps: number;
  private accumulator = 0;
  private lastTime = 0;
  private running = false;
  private animationFrameId: number | null = null;

  private updateCallbacks: UpdateCallback[] = [];
  private renderCallbacks: RenderCallback[] = [];

  constructor(fixedTimeStep = 1 / 60, maxSubSteps = 5) {
    this.fixedTimeStep = fixedTimeStep;
    this.maxSubSteps = maxSubSteps;
  }

  public onUpdate(callback: UpdateCallback): void {
    this.updateCallbacks.push(callback);
  }

  public onRender(callback: RenderCallback): void {
    this.renderCallbacks.push(callback);
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.tick();
  }

  public stop(): void {
    this.running = false;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  private tick = (): void => {
    if (!this.running) return;

    const currentTime = performance.now();
    let frameTime = (currentTime - this.lastTime) / 1000;
    this.lastTime = currentTime;

    if (frameTime > 0.25) {
      frameTime = 0.25;
    }

    this.accumulator += frameTime;

    let steps = 0;
    while (this.accumulator >= this.fixedTimeStep && steps < this.maxSubSteps) {
      for (const callback of this.updateCallbacks) {
        callback(this.fixedTimeStep);
      }
      this.accumulator -= this.fixedTimeStep;
      steps++;
    }

    const alpha = this.accumulator / this.fixedTimeStep;
    for (const callback of this.renderCallbacks) {
      callback(alpha);
    }

    this.animationFrameId = requestAnimationFrame(this.tick);
  };

  public getFixedTimeStep(): number {
    return this.fixedTimeStep;
  }
}
