import GUI from 'lil-gui';

export interface DebugParams {
  gravity: number;
  maxSpeed: number;
  carveForceMultiplier: number;
  turnRadiusAtMinSpeed: number;
  turnRadiusAtMaxSpeed: number;
  airControlMultiplier: number;
  jumpForce: number;
  maxTiltAngle: number;
  cameraDistance: number;
  cameraHeight: number;
  cameraLookAhead: number;
  cameraSmoothness: number;
  showColliders: boolean;
}

export const defaultParams: DebugParams = {
  gravity: 15.0,
  maxSpeed: 40.0,
  carveForceMultiplier: 25.0,
  turnRadiusAtMinSpeed: 3.0,
  turnRadiusAtMaxSpeed: 15.0,
  airControlMultiplier: 0.2,
  jumpForce: 8.0,
  maxTiltAngle: Math.PI / 3,
  cameraDistance: 5.0,
  cameraHeight: 5.5,
  cameraLookAhead: 8.5,
  cameraSmoothness: 5.0,
  showColliders: false,
};

export function createDebugUI(params: DebugParams): GUI {
  const gui = new GUI({ title: 'Ski Physics' });
  gui.close();

  const physicsFolder = gui.addFolder('Physics');
  physicsFolder.add(params, 'gravity', 5, 30, 0.5);
  physicsFolder.add(params, 'maxSpeed', 20, 80, 1);
  physicsFolder.add(params, 'carveForceMultiplier', 10, 50, 1);
  physicsFolder.add(params, 'jumpForce', 4, 16, 0.5);
  physicsFolder.add(params, 'maxTiltAngle', 0.3, 1.5, 0.05).name('Max Tilt (rad)');
  physicsFolder.add(params, 'airControlMultiplier', 0, 0.5, 0.05);

  const turnFolder = gui.addFolder('Turn Radius');
  turnFolder.add(params, 'turnRadiusAtMinSpeed', 1, 10, 0.5);
  turnFolder.add(params, 'turnRadiusAtMaxSpeed', 5, 30, 1);

  const cameraFolder = gui.addFolder('Camera');
  cameraFolder.add(params, 'cameraDistance', 5, 35, 0.5);
  cameraFolder.add(params, 'cameraHeight', 2, 25, 0.5);
  cameraFolder.add(params, 'cameraLookAhead', 0, 20, 0.5);
  cameraFolder.add(params, 'cameraSmoothness', 1, 15, 0.5);

  const debugFolder = gui.addFolder('Debug');
  debugFolder.add(params, 'showColliders');

  return gui;
}
