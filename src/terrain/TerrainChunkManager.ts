import * as THREE from 'three';
import type { PhysicsWorld } from '../core/PhysicsWorld';
import { TerrainChunk } from './TerrainChunk';
import { TerrainGenerator } from './TerrainGenerator';
import { defaultTerrainConfig, type TerrainConfig } from './TerrainConfig';

export class TerrainChunkManager {
  private chunks: Map<string, TerrainChunk> = new Map();
  private generator: TerrainGenerator;
  private config: TerrainConfig;
  private physicsWorld: PhysicsWorld;
  private scene: THREE.Scene;

  constructor(physicsWorld: PhysicsWorld, scene: THREE.Scene, config?: Partial<TerrainConfig>) {
    this.config = { ...defaultTerrainConfig, ...config };
    this.generator = new TerrainGenerator(this.config);
    this.physicsWorld = physicsWorld;
    this.scene = scene;
  }

  private getChunkKey(chunkX: number, chunkZ: number): string {
    return `${chunkX},${chunkZ}`;
  }

  public update(playerZ: number, playerX: number = 0): void {
    const { chunkSize, chunksAhead, chunksBehind } = this.config;

    const currentChunkZ = Math.floor(playerZ / chunkSize);
    const currentChunkX = Math.floor(playerX / chunkSize);

    const minChunkZ = currentChunkZ - chunksBehind;
    const maxChunkZ = currentChunkZ + chunksAhead;

    const chunkXRange = 3;
    const minChunkX = currentChunkX - chunkXRange;
    const maxChunkX = currentChunkX + chunkXRange;

    for (let z = minChunkZ; z <= maxChunkZ; z++) {
      for (let x = minChunkX; x <= maxChunkX; x++) {
        const key = this.getChunkKey(x, z);
        if (!this.chunks.has(key)) {
          this.createChunk(x, z);
        }
      }
    }

    const chunksToRemove: string[] = [];
    for (const [key, chunk] of this.chunks) {
      if (chunk.chunkZ < minChunkZ || chunk.chunkZ > maxChunkZ ||
          chunk.chunkX < minChunkX || chunk.chunkX > maxChunkX) {
        chunksToRemove.push(key);
      }
    }

    for (const key of chunksToRemove) {
      const chunk = this.chunks.get(key);
      if (chunk) {
        chunk.dispose(this.physicsWorld, this.scene);
        this.chunks.delete(key);
      }
    }
  }

  private createChunk(chunkX: number, chunkZ: number): void {
    const { heights } = this.generator.generateHeightmap(chunkX, chunkZ);
    const chunk = new TerrainChunk(
      chunkX,
      chunkZ,
      heights,
      this.config,
      this.physicsWorld,
      this.scene
    );
    this.chunks.set(this.getChunkKey(chunkX, chunkZ), chunk);
  }

  public getHeightAt(worldX: number, worldZ: number): number {
    return this.generator.getHeightAt(worldX, worldZ);
  }

  public getNormalAt(worldX: number, worldZ: number): { x: number; y: number; z: number } {
    return this.generator.getNormalAt(worldX, worldZ);
  }

  public checkTreeCollision(worldX: number, worldY: number, worldZ: number, playerRadius: number = 0.5): boolean {
    for (const chunk of this.chunks.values()) {
      for (const tree of chunk.trees) {
        // Check if player is above the tree
        if (worldY > tree.y + tree.height) {
          continue;
        }
        // Check if player is below ground level of tree
        if (worldY + 1.5 < tree.y) {
          continue;
        }
        const dx = worldX - tree.x;
        const dz = worldZ - tree.z;
        const distSq = dx * dx + dz * dz;
        const collisionDist = tree.radius + playerRadius;
        if (distSq < collisionDist * collisionDist) {
          return true;
        }
      }
    }
    return false;
  }

  public reset(seed?: number): void {
    for (const chunk of this.chunks.values()) {
      chunk.dispose(this.physicsWorld, this.scene);
    }
    this.chunks.clear();
    this.generator.reseed(seed);
  }

  public dispose(): void {
    for (const chunk of this.chunks.values()) {
      chunk.dispose(this.physicsWorld, this.scene);
    }
    this.chunks.clear();
  }
}
