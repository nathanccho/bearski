import * as THREE from 'three';

export class SkiTrail {
  private scene: THREE.Scene;
  private maxPoints: number;
  private skiWidth: number = 0.1;
  private poleTrailWidth: number = 0.03;

  private leftTrailPoints: THREE.Vector3[] = [];
  private rightTrailPoints: THREE.Vector3[] = [];
  private leftPolePoints: THREE.Vector3[] = [];
  private rightPolePoints: THREE.Vector3[] = [];

  private leftTrailMesh: THREE.Mesh | null = null;
  private rightTrailMesh: THREE.Mesh | null = null;
  private leftPoleMesh: THREE.Mesh | null = null;
  private rightPoleMesh: THREE.Mesh | null = null;

  private leftGeometry: THREE.BufferGeometry;
  private rightGeometry: THREE.BufferGeometry;
  private leftPoleGeometry: THREE.BufferGeometry;
  private rightPoleGeometry: THREE.BufferGeometry;
  private material: THREE.MeshBasicMaterial;
  private poleMaterial: THREE.MeshBasicMaterial;

  private lastLeftPos: THREE.Vector3 = new THREE.Vector3();
  private lastRightPos: THREE.Vector3 = new THREE.Vector3();
  private lastLeftPolePos: THREE.Vector3 = new THREE.Vector3();
  private lastRightPolePos: THREE.Vector3 = new THREE.Vector3();
  private minDistance: number = 0.3;

  constructor(scene: THREE.Scene, maxPoints: number = 500) {
    this.scene = scene;
    this.maxPoints = maxPoints;

    this.material = new THREE.MeshBasicMaterial({
      color: 0x334455,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Grey material for pole trails
    this.poleMaterial = new THREE.MeshBasicMaterial({
      color: 0x666666,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Pre-allocate buffers for triangle strip (2 triangles per segment = 6 vertices)
    const maxVertices = maxPoints * 2;
    const positions = new Float32Array(maxVertices * 3);
    const indices: number[] = [];

    // Create indices for triangle strip pattern
    for (let i = 0; i < maxPoints - 1; i++) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }

    // Ski trails
    this.leftGeometry = new THREE.BufferGeometry();
    this.rightGeometry = new THREE.BufferGeometry();
    this.leftGeometry.setAttribute('position', new THREE.BufferAttribute(positions.slice(), 3));
    this.leftGeometry.setIndex(indices.slice());
    this.rightGeometry.setAttribute('position', new THREE.BufferAttribute(positions.slice(), 3));
    this.rightGeometry.setIndex(indices.slice());
    this.leftGeometry.setDrawRange(0, 0);
    this.rightGeometry.setDrawRange(0, 0);

    this.leftTrailMesh = new THREE.Mesh(this.leftGeometry, this.material);
    this.rightTrailMesh = new THREE.Mesh(this.rightGeometry, this.material);
    this.leftTrailMesh.frustumCulled = false;
    this.rightTrailMesh.frustumCulled = false;
    this.scene.add(this.leftTrailMesh);
    this.scene.add(this.rightTrailMesh);

    // Pole trails
    this.leftPoleGeometry = new THREE.BufferGeometry();
    this.rightPoleGeometry = new THREE.BufferGeometry();
    this.leftPoleGeometry.setAttribute('position', new THREE.BufferAttribute(positions.slice(), 3));
    this.leftPoleGeometry.setIndex(indices.slice());
    this.rightPoleGeometry.setAttribute('position', new THREE.BufferAttribute(positions.slice(), 3));
    this.rightPoleGeometry.setIndex(indices.slice());
    this.leftPoleGeometry.setDrawRange(0, 0);
    this.rightPoleGeometry.setDrawRange(0, 0);

    this.leftPoleMesh = new THREE.Mesh(this.leftPoleGeometry, this.poleMaterial);
    this.rightPoleMesh = new THREE.Mesh(this.rightPoleGeometry, this.poleMaterial);
    this.leftPoleMesh.frustumCulled = false;
    this.rightPoleMesh.frustumCulled = false;
    this.scene.add(this.leftPoleMesh);
    this.scene.add(this.rightPoleMesh);
  }

  public update(
    playerPosition: THREE.Vector3,
    playerRotation: THREE.Quaternion,
    isGrounded: boolean,
    terrainHeightFn: (x: number, z: number) => number,
    steerValue: number = 0
  ): void {
    if (!isGrounded) return;

    // Calculate ski positions relative to player
    const skiOffset = 0.12;

    const leftOffset = new THREE.Vector3(-skiOffset, 0, 0);
    const rightOffset = new THREE.Vector3(skiOffset, 0, 0);

    leftOffset.applyQuaternion(playerRotation);
    rightOffset.applyQuaternion(playerRotation);

    const leftSkiPos = playerPosition.clone().add(leftOffset);
    const rightSkiPos = playerPosition.clone().add(rightOffset);

    // Set Y to terrain height
    leftSkiPos.y = terrainHeightFn(leftSkiPos.x, leftSkiPos.z) + 0.05;
    rightSkiPos.y = terrainHeightFn(rightSkiPos.x, rightSkiPos.z) + 0.05;

    // Calculate pole tip positions (offset from player position)
    const leftPoleOffset = new THREE.Vector3(-0.4, -0.52, 0.28);
    const rightPoleOffset = new THREE.Vector3(0.4, -0.52, 0.28);

    leftPoleOffset.applyQuaternion(playerRotation);
    rightPoleOffset.applyQuaternion(playerRotation);

    const leftPolePos = playerPosition.clone().add(leftPoleOffset);
    const rightPolePos = playerPosition.clone().add(rightPoleOffset);

    // Set pole Y to terrain height
    leftPolePos.y = terrainHeightFn(leftPolePos.x, leftPolePos.z) + 0.02;
    rightPolePos.y = terrainHeightFn(rightPolePos.x, rightPolePos.z) + 0.02;

    // Only add points if we've moved enough
    const leftDist = leftSkiPos.distanceTo(this.lastLeftPos);
    const rightDist = rightSkiPos.distanceTo(this.lastRightPos);
    const leftPoleDist = leftPolePos.distanceTo(this.lastLeftPolePos);
    const rightPoleDist = rightPolePos.distanceTo(this.lastRightPolePos);

    if (leftDist > this.minDistance) {
      this.addPoint(this.leftTrailPoints, leftSkiPos.clone(), this.leftGeometry, this.skiWidth);
      this.lastLeftPos.copy(leftSkiPos);
    }

    if (rightDist > this.minDistance) {
      this.addPoint(this.rightTrailPoints, rightSkiPos.clone(), this.rightGeometry, this.skiWidth);
      this.lastRightPos.copy(rightSkiPos);
    }

    // Only the turning side pole leaves a trail
    // Negative steer = turning left = left pole drags
    // Positive steer = turning right = right pole drags
    const steerThreshold = 0.1;

    if (leftPoleDist > this.minDistance && steerValue < -steerThreshold) {
      this.addPoint(this.leftPolePoints, leftPolePos.clone(), this.leftPoleGeometry, this.poleTrailWidth);
      this.lastLeftPolePos.copy(leftPolePos);
    }

    if (rightPoleDist > this.minDistance && steerValue > steerThreshold) {
      this.addPoint(this.rightPolePoints, rightPolePos.clone(), this.rightPoleGeometry, this.poleTrailWidth);
      this.lastRightPolePos.copy(rightPolePos);
    }
  }

  private addPoint(
    points: THREE.Vector3[],
    point: THREE.Vector3,
    geometry: THREE.BufferGeometry,
    width: number
  ): void {
    points.push(point);

    // Remove old points if we exceed max
    if (points.length > this.maxPoints) {
      points.shift();
    }

    // Update geometry - create ribbon vertices
    const positions = geometry.attributes.position as THREE.BufferAttribute;
    const halfWidth = width / 2;

    for (let i = 0; i < points.length; i++) {
      const p = points[i];

      // Calculate direction for this segment
      let dir: THREE.Vector3;
      if (i < points.length - 1) {
        dir = points[i + 1].clone().sub(p).normalize();
      } else if (i > 0) {
        dir = p.clone().sub(points[i - 1]).normalize();
      } else {
        dir = new THREE.Vector3(0, 0, 1);
      }

      // Calculate perpendicular (right) vector
      const up = new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(dir, up).normalize();

      // Left and right edge of ribbon
      const leftEdge = p.clone().sub(right.clone().multiplyScalar(halfWidth));
      const rightEdge = p.clone().add(right.clone().multiplyScalar(halfWidth));

      // Set the two vertices for this point
      positions.setXYZ(i * 2, leftEdge.x, leftEdge.y, leftEdge.z);
      positions.setXYZ(i * 2 + 1, rightEdge.x, rightEdge.y, rightEdge.z);
    }

    positions.needsUpdate = true;

    // Update draw range (number of indices to draw)
    const numSegments = Math.max(0, points.length - 1);
    geometry.setDrawRange(0, numSegments * 6);
  }

  public reset(): void {
    this.leftTrailPoints = [];
    this.rightTrailPoints = [];
    this.leftPolePoints = [];
    this.rightPolePoints = [];

    this.leftGeometry.setDrawRange(0, 0);
    this.rightGeometry.setDrawRange(0, 0);
    this.leftPoleGeometry.setDrawRange(0, 0);
    this.rightPoleGeometry.setDrawRange(0, 0);

    this.lastLeftPos.set(0, 0, 0);
    this.lastRightPos.set(0, 0, 0);
    this.lastLeftPolePos.set(0, 0, 0);
    this.lastRightPolePos.set(0, 0, 0);
  }

  public dispose(): void {
    if (this.leftTrailMesh) this.scene.remove(this.leftTrailMesh);
    if (this.rightTrailMesh) this.scene.remove(this.rightTrailMesh);
    if (this.leftPoleMesh) this.scene.remove(this.leftPoleMesh);
    if (this.rightPoleMesh) this.scene.remove(this.rightPoleMesh);

    this.leftGeometry.dispose();
    this.rightGeometry.dispose();
    this.leftPoleGeometry.dispose();
    this.rightPoleGeometry.dispose();
    this.material.dispose();
    this.poleMaterial.dispose();
  }
}
