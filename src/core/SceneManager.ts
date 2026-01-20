import * as THREE from 'three';

export class SceneManager {
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public renderer: THREE.WebGLRenderer;

  private resizeHandler: () => void;
  private sky!: THREE.Mesh;
  private clouds: THREE.Group = new THREE.Group();
  private directionalLight!: THREE.DirectionalLight;

  constructor() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xc9e5f5, 100, 400);

    this.createSkyGradient();

    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      500
    );
    this.camera.position.set(0, 10, 20);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(this.renderer.domElement);

    this.setupLighting();

    this.resizeHandler = this.onWindowResize.bind(this);
    window.addEventListener('resize', this.resizeHandler);
  }

  private createSkyGradient(): void {
    const vertexShader = `
      varying vec3 vLocalPosition;
      void main() {
        vLocalPosition = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;

    const fragmentShader = `
      varying vec3 vLocalPosition;
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      uniform float offset;
      uniform float exponent;
      void main() {
        float h = normalize(vLocalPosition + offset).y;
        gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
      }
    `;

    const uniforms = {
      topColor: { value: new THREE.Color(0x0077be) },
      bottomColor: { value: new THREE.Color(0xc9e5f5) },
      offset: { value: 33 },
      exponent: { value: 0.6 }
    };

    const skyGeo = new THREE.SphereGeometry(400, 32, 15);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: uniforms,
      vertexShader: vertexShader,
      fragmentShader: fragmentShader,
      side: THREE.BackSide
    });

    this.sky = new THREE.Mesh(skyGeo, skyMat);
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);

    // Create clouds
    this.clouds = new THREE.Group();
    this.createClouds();
    this.scene.add(this.clouds);
  }

  private createClouds(): void {
    const cloudGeometry = new THREE.SphereGeometry(1, 8, 6);
    const cloudMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.8,
    });

    // Create multiple cloud clusters
    for (let i = 0; i < 30; i++) {
      const cloudCluster = new THREE.Group();

      // Each cloud is made of several spheres
      const numPuffs = 4 + Math.floor(Math.random() * 4);
      for (let j = 0; j < numPuffs; j++) {
        const puff = new THREE.Mesh(cloudGeometry, cloudMaterial);
        const scale = 8 + Math.random() * 12;
        puff.scale.set(scale, scale * 0.6, scale);
        puff.position.set(
          (Math.random() - 0.5) * 20,
          (Math.random() - 0.5) * 5,
          (Math.random() - 0.5) * 20
        );
        cloudCluster.add(puff);
      }

      // Position cloud cluster in the sky
      cloudCluster.position.set(
        (Math.random() - 0.5) * 600,
        80 + Math.random() * 60,
        (Math.random() - 0.5) * 600
      );

      this.clouds.add(cloudCluster);
    }
  }

  private setupLighting(): void {
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambientLight);

    this.directionalLight = new THREE.DirectionalLight(0xffffff, 1.0);
    this.directionalLight.position.set(50, 100, 50);
    this.directionalLight.castShadow = true;
    this.directionalLight.shadow.mapSize.width = 2048;
    this.directionalLight.shadow.mapSize.height = 2048;
    this.directionalLight.shadow.camera.near = 10;
    this.directionalLight.shadow.camera.far = 300;
    this.directionalLight.shadow.camera.left = -100;
    this.directionalLight.shadow.camera.right = 100;
    this.directionalLight.shadow.camera.top = 100;
    this.directionalLight.shadow.camera.bottom = -100;
    this.scene.add(this.directionalLight);

    const hemisphereLight = new THREE.HemisphereLight(0x87ceeb, 0x98d2eb, 0.4);
    this.scene.add(hemisphereLight);
  }

  public updateSkyPosition(playerPosition: THREE.Vector3): void {
    // Move sky sphere with player so it's always surrounding them
    this.sky.position.copy(playerPosition);

    // Move clouds with player (offset so they appear distant)
    this.clouds.position.set(playerPosition.x, playerPosition.y, playerPosition.z);

    // Update fog to follow player
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.setHex(0xc9e5f5);
    }

    // Move directional light with player for consistent shadows
    this.directionalLight.position.set(
      playerPosition.x + 50,
      100,
      playerPosition.z + 50
    );
    this.directionalLight.target.position.copy(playerPosition);
    this.directionalLight.target.updateMatrixWorld();
  }

  private onWindowResize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    window.removeEventListener('resize', this.resizeHandler);
    this.renderer.dispose();
  }
}
