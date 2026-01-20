export interface TerrainConfig {
  chunkSize: number;
  resolution: number;
  baseSlope: number;
  noiseScale: number;
  noiseAmplitude: number;
  octaves: number;
  persistence: number;
  lacunarity: number;
  chunksAhead: number;
  chunksBehind: number;
}

export const defaultTerrainConfig: TerrainConfig = {
  chunkSize: 50,
  resolution: 64,
  baseSlope: 0.5,
  noiseScale: 0.015,
  noiseAmplitude: 3,
  octaves: 3,
  persistence: 0.4,
  lacunarity: 2.0,
  chunksAhead: 8,
  chunksBehind: 2,
};
