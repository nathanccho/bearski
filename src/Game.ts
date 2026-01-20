import * as THREE from 'three';
import { SceneManager } from './core/SceneManager';
import { PhysicsWorld } from './core/PhysicsWorld';
import { GameLoop } from './core/GameLoop';
import { InputHandler } from './core/InputHandler';
import { GameStateController, GameState } from './core/GameStateController';
import { TerrainChunkManager } from './terrain/TerrainChunkManager';
import { Player } from './entities/Player';
import { PlayerController } from './entities/PlayerController';
import { SkiTrail } from './entities/SkiTrail';
import { FollowCamera } from './camera/FollowCamera';
import { createDebugUI, defaultParams, type DebugParams } from './utils/DebugUI';

export class Game {
  private sceneManager: SceneManager;
  private physicsWorld: PhysicsWorld;
  private gameLoop: GameLoop;
  private inputHandler: InputHandler;
  private stateController: GameStateController;
  private terrain!: TerrainChunkManager;
  private player!: Player;
  private playerController!: PlayerController;
  private skiTrail!: SkiTrail;
  private followCamera!: FollowCamera;
  private params: DebugParams;

  private startPosition = new THREE.Vector3(0, 10, 0);

  constructor() {
    this.sceneManager = new SceneManager();
    this.physicsWorld = new PhysicsWorld();
    this.gameLoop = new GameLoop(1 / 60, 5);
    this.inputHandler = new InputHandler();
    this.stateController = new GameStateController();
    this.params = { ...defaultParams };

    createDebugUI(this.params);
  }

  public async init(): Promise<void> {
    await this.physicsWorld.init();

    this.terrain = new TerrainChunkManager(
      this.physicsWorld,
      this.sceneManager.scene
    );

    this.terrain.update(this.startPosition.z);

    const terrainHeight = this.terrain.getHeightAt(this.startPosition.x, this.startPosition.z);
    this.startPosition.y = terrainHeight + 2;

    this.player = new Player(
      this.physicsWorld,
      this.sceneManager.scene,
      this.startPosition
    );

    this.playerController = new PlayerController(
      this.player,
      this.terrain,
      this.params
    );

    this.skiTrail = new SkiTrail(this.sceneManager.scene, 1000);

    this.followCamera = new FollowCamera(
      this.sceneManager.camera,
      this.params
    );

    const initialCamPos = this.startPosition.clone().add(new THREE.Vector3(0, 6, -12));
    this.followCamera.setPosition(initialCamPos, this.startPosition);

    this.gameLoop.onUpdate(this.update.bind(this));
    this.gameLoop.onRender(this.render.bind(this));

    this.stateController.setState(GameState.PLAYING);

    this.gameLoop.start();
  }

  private update(dt: number): void {
    const input = this.inputHandler.getState();

    if (input.reset) {
      this.inputHandler.consumeReset();
      this.reset();
      return;
    }

    if (this.stateController.isPlaying()) {
      const crashed = this.playerController.update(dt, input);

      if (crashed) {
        this.stateController.setState(GameState.CRASHED);
      }

      if (input.jump) {
        this.inputHandler.consumeJump();
      }

      const playerPos = this.playerController.getPosition();
      this.terrain.update(playerPos.z, playerPos.x);

      // Update ski trail
      this.skiTrail.update(
        playerPos,
        this.player.mesh.quaternion,
        this.playerController.isOnGround(),
        (x: number, z: number) => this.terrain.getHeightAt(x, z),
        input.steerValue
      );

      this.followCamera.update(
        dt,
        playerPos,
        this.playerController.getForward(),
        this.playerController.getVelocity()
      );

      this.sceneManager.updateSkyPosition(playerPos);
    } else if (this.stateController.isCrashed()) {
      const playerPos = this.playerController.getPosition();
      this.followCamera.update(
        dt,
        playerPos,
        this.playerController.getForward(),
        new THREE.Vector3()
      );
      this.sceneManager.updateSkyPosition(playerPos);
    }

    this.physicsWorld.step(dt);
  }

  private render(_alpha: number): void {
    this.sceneManager.render();
  }

  private reset(): void {
    const newSeed = Math.random();
    this.terrain.reset(newSeed);

    this.terrain.update(this.startPosition.z);

    const terrainHeight = this.terrain.getHeightAt(this.startPosition.x, this.startPosition.z);
    const resetPosition = new THREE.Vector3(0, terrainHeight + 2, 0);

    this.playerController.reset(resetPosition);
    this.skiTrail.reset();

    const initialCamPos = resetPosition.clone().add(new THREE.Vector3(0, 6, -12));
    this.followCamera.setPosition(initialCamPos, resetPosition);

    this.stateController.setState(GameState.PLAYING);
  }

  public dispose(): void {
    this.gameLoop.stop();
    this.terrain.dispose();
    this.skiTrail.dispose();
    this.sceneManager.dispose();
    this.physicsWorld.dispose();
    this.inputHandler.dispose();
  }
}
