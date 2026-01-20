import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsWorld } from '../core/PhysicsWorld';
import type { TerrainConfig } from './TerrainConfig';

export interface TreeData {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
}

export class TerrainChunk {
  public mesh: THREE.Mesh;
  public collider: RAPIER.Collider;
  public chunkX: number;
  public chunkZ: number;
  public trees: TreeData[] = [];

  private rigidBody: RAPIER.RigidBody;
  private treeMeshes: THREE.Object3D[] = [];

  constructor(
    chunkX: number,
    chunkZ: number,
    heights: Float32Array,
    config: TerrainConfig,
    physicsWorld: PhysicsWorld,
    scene: THREE.Scene
  ) {
    this.chunkX = chunkX;
    this.chunkZ = chunkZ;

    const { resolution, chunkSize } = config;

    const geometry = new THREE.PlaneGeometry(
      chunkSize,
      chunkSize,
      resolution - 1,
      resolution - 1
    );
    geometry.rotateX(-Math.PI / 2);

    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      positions.setY(i, heights[i]);
    }
    geometry.computeVertexNormals();

    const colors = new Float32Array(positions.count * 3);
    const normals = geometry.attributes.normal;

    const chunkWorldZ = chunkZ * chunkSize;

    for (let i = 0; i < positions.count; i++) {
      const ny = normals.getY(i);
      const slopeFactor = 1 - ny;

      // Get world Z position for this vertex
      const localZ = positions.getZ(i);
      const vertexWorldZ = chunkWorldZ + chunkSize / 2 + localZ;

      // Create stripes every 20 units to indicate downhill direction
      const stripeInterval = 20;
      const stripeWidth = 2;
      const inStripe = (vertexWorldZ % stripeInterval) < stripeWidth;

      const baseColor = { r: 0.95, g: 0.97, b: 1.0 };
      const shadowColor = { r: 0.6, g: 0.7, b: 0.85 };
      const stripeColor = { r: 0.7, g: 0.85, b: 0.95 };

      const t = Math.min(slopeFactor * 2, 1);
      let r = baseColor.r * (1 - t) + shadowColor.r * t;
      let g = baseColor.g * (1 - t) + shadowColor.g * t;
      let b = baseColor.b * (1 - t) + shadowColor.b * t;

      // Apply stripe coloring
      if (inStripe) {
        r = r * 0.7 + stripeColor.r * 0.3;
        g = g * 0.7 + stripeColor.g * 0.3;
        b = b * 0.7 + stripeColor.b * 0.3;
      }

      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.9,
      metalness: 0.0,
    });

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;

    const wireframeGeo = new THREE.WireframeGeometry(geometry);
    const wireframeMat = new THREE.LineBasicMaterial({
      color: 0x8899bb,
      opacity: 0.15,
      transparent: true
    });
    const wireframe = new THREE.LineSegments(wireframeGeo, wireframeMat);
    this.mesh.add(wireframe);

    const worldX = chunkX * chunkSize + chunkSize / 2;
    const worldZCenter = chunkZ * chunkSize + chunkSize / 2;
    this.mesh.position.set(worldX, 0, worldZCenter);

    scene.add(this.mesh);

    // Add chevron arrows to indicate downhill direction
    this.addDirectionMarkers(heights, config, scene, worldX, worldZCenter);

    // Add trees
    this.addTrees(heights, config, scene, worldX, worldZCenter);

    const heightfieldHeights = this.transposeHeights(heights, resolution);

    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(worldX, 0, worldZCenter);
    this.rigidBody = physicsWorld.createRigidBody(bodyDesc);

    const colliderDesc = RAPIER.ColliderDesc.heightfield(
      resolution - 1,
      resolution - 1,
      heightfieldHeights,
      { x: chunkSize, y: 1.0, z: chunkSize }
    );
    colliderDesc.setFriction(0.3);

    this.collider = physicsWorld.createCollider(colliderDesc, this.rigidBody);
  }

  private addDirectionMarkers(
    heights: Float32Array,
    config: TerrainConfig,
    scene: THREE.Scene,
    worldX: number,
    worldZ: number
  ): void {
    const { resolution, chunkSize } = config;
    const markerSpacing = 40;
    const chevronSize = 3;

    // Create chevron geometry (arrow pointing in +Z direction / downhill)
    const chevronShape = new THREE.Shape();
    chevronShape.moveTo(0, chevronSize);
    chevronShape.lineTo(chevronSize / 2, 0);
    chevronShape.lineTo(chevronSize / 4, 0);
    chevronShape.lineTo(0, chevronSize * 0.6);
    chevronShape.lineTo(-chevronSize / 4, 0);
    chevronShape.lineTo(-chevronSize / 2, 0);
    chevronShape.closePath();

    const chevronGeo = new THREE.ShapeGeometry(chevronShape);
    chevronGeo.rotateX(-Math.PI / 2);

    const chevronMat = new THREE.MeshBasicMaterial({
      color: 0x4488cc,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    // Place chevrons at intervals
    const startZ = worldZ - chunkSize / 2;
    const endZ = worldZ + chunkSize / 2;

    for (let z = startZ; z < endZ; z += markerSpacing) {
      // Place a few chevrons across X
      for (let xOffset = -chunkSize / 4; xOffset <= chunkSize / 4; xOffset += chunkSize / 2) {
        const x = worldX + xOffset;

        // Get height at this position
        const localX = (x - worldX + chunkSize / 2) / chunkSize;
        const localZ = (z - worldZ + chunkSize / 2) / chunkSize;
        const ix = Math.floor(localX * (resolution - 1));
        const iz = Math.floor(localZ * (resolution - 1));
        const idx = Math.min(iz * resolution + ix, heights.length - 1);
        const height = heights[Math.max(0, idx)] + 0.2;

        const chevron = new THREE.Mesh(chevronGeo, chevronMat);
        chevron.position.set(x, height, z);
        this.mesh.parent?.add(chevron);
      }
    }
  }

  private addTrees(
    heights: Float32Array,
    config: TerrainConfig,
    scene: THREE.Scene,
    worldX: number,
    worldZ: number
  ): void {
    const { resolution, chunkSize } = config;
    const treeDensity = 0.005; // trees per square unit
    const numTrees = Math.floor(chunkSize * chunkSize * treeDensity);

    // Seeded random based on chunk position for consistency
    const seed = this.chunkX * 73856093 + this.chunkZ * 19349663;
    const random = (i: number) => {
      const x = Math.sin(seed + i * 12.9898) * 43758.5453;
      return x - Math.floor(x);
    };

    // Tree materials (shared)
    const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x4a3728, roughness: 0.9 });
    const leavesMaterial = new THREE.MeshStandardMaterial({ color: 0x1a472a, roughness: 0.8 });

    for (let i = 0; i < numTrees; i++) {
      // Random position within chunk
      const localX = (random(i * 2) - 0.5) * chunkSize;
      const localZ = (random(i * 2 + 1) - 0.5) * chunkSize;

      const treeWorldX = worldX + localX;
      const treeWorldZ = worldZ + localZ;

      // Skip trees too close to center path (give player a starting corridor)
      if (Math.abs(treeWorldX) < 8 && treeWorldZ < 100 && treeWorldZ > -50) continue;

      // Get terrain height at tree position
      const gridX = Math.floor((localX + chunkSize / 2) / chunkSize * (resolution - 1));
      const gridZ = Math.floor((localZ + chunkSize / 2) / chunkSize * (resolution - 1));
      const clampedX = Math.max(0, Math.min(resolution - 1, gridX));
      const clampedZ = Math.max(0, Math.min(resolution - 1, gridZ));
      const heightIndex = clampedZ * resolution + clampedX;
      const terrainHeight = heights[heightIndex] || 0;

      // Tree size variation
      const scale = 0.7 + random(i * 2 + 100) * 0.6;
      const trunkRadius = 0.3 * scale;
      const trunkHeight = 2 * scale;
      const leavesRadius = 1.5 * scale;
      const leavesHeight = 3 * scale;

      // Create tree group
      const treeGroup = new THREE.Group();

      // Trunk
      const trunkGeo = new THREE.CylinderGeometry(trunkRadius * 0.7, trunkRadius, trunkHeight, 8);
      const trunk = new THREE.Mesh(trunkGeo, trunkMaterial);
      trunk.position.y = trunkHeight / 2;
      trunk.castShadow = true;
      treeGroup.add(trunk);

      // Leaves (cone shape)
      const leavesGeo = new THREE.ConeGeometry(leavesRadius, leavesHeight, 8);
      const leaves = new THREE.Mesh(leavesGeo, leavesMaterial);
      leaves.position.y = trunkHeight + leavesHeight / 2 - 0.3;
      leaves.castShadow = true;
      treeGroup.add(leaves);

      // Position tree
      treeGroup.position.set(treeWorldX, terrainHeight, treeWorldZ);
      scene.add(treeGroup);
      this.treeMeshes.push(treeGroup);

      // Store tree data for collision detection
      this.trees.push({
        x: treeWorldX,
        y: terrainHeight,
        z: treeWorldZ,
        radius: trunkRadius + 0.3, // collision radius slightly larger than visual
        height: trunkHeight + leavesHeight // total tree height
      });
    }
  }

  private transposeHeights(heights: Float32Array, resolution: number): Float32Array {
    const transposed = new Float32Array(heights.length);
    for (let z = 0; z < resolution; z++) {
      for (let x = 0; x < resolution; x++) {
        transposed[x * resolution + z] = heights[z * resolution + x];
      }
    }
    return transposed;
  }

  public dispose(physicsWorld: PhysicsWorld, scene: THREE.Scene): void {
    scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    physicsWorld.removeRigidBody(this.rigidBody);

    // Remove tree meshes
    for (const tree of this.treeMeshes) {
      scene.remove(tree);
      tree.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
        }
      });
    }
    this.treeMeshes = [];
    this.trees = [];
  }
}
