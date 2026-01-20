import { createNoise2D, type NoiseFunction2D } from 'simplex-noise';
import type { TerrainConfig } from './TerrainConfig';

export class TerrainGenerator {
  private noise2D: NoiseFunction2D;
  private config: TerrainConfig;

  constructor(config: TerrainConfig, seed?: number) {
    this.config = config;
    this.noise2D = createNoise2D(seed !== undefined ? () => seed : undefined);
  }

  public generateHeightmap(
    chunkX: number,
    chunkZ: number
  ): { heights: Float32Array; minHeight: number; maxHeight: number } {
    const { resolution, chunkSize, baseSlope, noiseScale, noiseAmplitude, octaves, persistence, lacunarity } = this.config;

    const heights = new Float32Array(resolution * resolution);
    let minHeight = Infinity;
    let maxHeight = -Infinity;

    const worldOffsetX = chunkX * chunkSize;
    const worldOffsetZ = chunkZ * chunkSize;

    for (let z = 0; z < resolution; z++) {
      for (let x = 0; x < resolution; x++) {
        const worldX = worldOffsetX + (x / (resolution - 1)) * chunkSize;
        const worldZ = worldOffsetZ + (z / (resolution - 1)) * chunkSize;

        const slopeHeight = -worldZ * baseSlope;

        const noiseHeight = this.fbm(worldX * noiseScale, worldZ * noiseScale, octaves, persistence, lacunarity) * noiseAmplitude;

        const height = slopeHeight + noiseHeight;

        heights[z * resolution + x] = height;

        if (height < minHeight) minHeight = height;
        if (height > maxHeight) maxHeight = height;
      }
    }

    return { heights, minHeight, maxHeight };
  }

  private fbm(
    x: number,
    y: number,
    octaves: number,
    persistence: number,
    lacunarity: number
  ): number {
    let total = 0;
    let amplitude = 1;
    let frequency = 1;
    let maxValue = 0;

    for (let i = 0; i < octaves; i++) {
      total += this.noise2D(x * frequency, y * frequency) * amplitude;
      maxValue += amplitude;
      amplitude *= persistence;
      frequency *= lacunarity;
    }

    return total / maxValue;
  }

  public getHeightAt(worldX: number, worldZ: number): number {
    const { baseSlope, noiseScale, noiseAmplitude, octaves, persistence, lacunarity } = this.config;

    const slopeHeight = -worldZ * baseSlope;
    const noiseHeight = this.fbm(worldX * noiseScale, worldZ * noiseScale, octaves, persistence, lacunarity) * noiseAmplitude;

    return slopeHeight + noiseHeight;
  }

  public getNormalAt(worldX: number, worldZ: number, epsilon = 0.5): { x: number; y: number; z: number } {
    const hL = this.getHeightAt(worldX - epsilon, worldZ);
    const hR = this.getHeightAt(worldX + epsilon, worldZ);
    const hD = this.getHeightAt(worldX, worldZ - epsilon);
    const hU = this.getHeightAt(worldX, worldZ + epsilon);

    const dx = hR - hL;
    const dz = hU - hD;

    const nx = -dx;
    const ny = 2 * epsilon;
    const nz = -dz;

    const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
    return { x: nx / len, y: ny / len, z: nz / len };
  }

  public updateConfig(config: Partial<TerrainConfig>): void {
    Object.assign(this.config, config);
  }

  public reseed(seed?: number): void {
    this.noise2D = createNoise2D(seed !== undefined ? () => seed : undefined);
  }
}
