import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const TWO_PI = Math.PI * 2;

interface DiceObject {
  mesh: THREE.Mesh;
  body: CANNON.Body;
  type: 'attack' | 'defend';
}

export type ResultCallback = (
  attackValues: number[],
  defendValues: number[],
) => void;

export class DiceEngine {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private world: CANNON.World;
  private dice: DiceObject[] = [];
  private diceSize = 1;
  private diceMaterial: CANNON.Material;
  private animationId: number | null = null;
  private onResultCallback: ResultCallback | null = null;

  constructor(container: HTMLElement) {
    // Scene setup
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1a2e);

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      1000,
    );
    this.camera.position.set(0, 15, 15);
    this.camera.lookAt(0, 0, 0);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.maxPolarAngle = Math.PI / 2.1;
    this.controls.minDistance = 5;
    this.controls.maxDistance = 30;

    // Lighting
    this.setupLighting();

    // Physics
    this.world = new CANNON.World();
    this.world.gravity.set(0, -80, 0);
    this.world.broadphase = new CANNON.NaiveBroadphase();
    this.world.allowSleep = true;

    // Physics materials
    this.diceMaterial = new CANNON.Material('dice');
    this.setupPhysicsMaterials();
    this.setupFloorAndWalls();

    // Handle resize
    window.addEventListener('resize', this.handleResize);

    // Start animation
    this.animate();
  }

  private setupLighting() {
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
    directionalLight.position.set(10, 20, 10);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    directionalLight.shadow.camera.near = 0.5;
    directionalLight.shadow.camera.far = 50;
    directionalLight.shadow.camera.left = -15;
    directionalLight.shadow.camera.right = 15;
    directionalLight.shadow.camera.top = 15;
    directionalLight.shadow.camera.bottom = -15;
    this.scene.add(directionalLight);

    const pointLight = new THREE.PointLight(0xcfcfcf, 0.5, 30);
    pointLight.position.set(-5, 10, -5);
    this.scene.add(pointLight);
  }

  private setupPhysicsMaterials() {
    const floorMaterial = new CANNON.Material('floor');
    const wallMaterial = new CANNON.Material('wall');

    const diceFloorContact = new CANNON.ContactMaterial(
      this.diceMaterial,
      floorMaterial,
      {
        friction: 0.6,
        restitution: 2.3,
      },
    );
    const diceWallContact = new CANNON.ContactMaterial(
      this.diceMaterial,
      wallMaterial,
      {
        friction: 0.2,
        restitution: 0.5,
      },
    );
    const diceDiceContact = new CANNON.ContactMaterial(
      this.diceMaterial,
      this.diceMaterial,
      {
        friction: 0.3,
        restitution: 0.4,
      },
    );

    this.world.addContactMaterial(diceFloorContact);
    this.world.addContactMaterial(diceWallContact);
    this.world.addContactMaterial(diceDiceContact);
  }

  private setupFloorAndWalls() {
    const floorSize = 20;
    const floorMaterial = new CANNON.Material('floor');
    const wallMaterial = new CANNON.Material('wall');

    // Floor mesh
    const floorGeometry = new THREE.PlaneGeometry(floorSize, floorSize);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x2d3a4a,
      roughness: 0.8,
      metalness: 0.2,
    });
    const floor = new THREE.Mesh(floorGeometry, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Floor physics
    const floorBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      shape: new CANNON.Plane(),
      material: floorMaterial,
    });
    floorBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(floorBody);

    // Walls
    const wallHeight = 5;
    const wallThickness = 0.5;
    const halfFloor = floorSize / 2;

    const createWall = (position: CANNON.Vec3, size: CANNON.Vec3) => {
      const wallBody = new CANNON.Body({
        type: CANNON.Body.STATIC,
        shape: new CANNON.Box(size),
        material: wallMaterial,
      });
      wallBody.position.copy(position);
      this.world.addBody(wallBody);
    };

    createWall(
      new CANNON.Vec3(0, wallHeight / 2, -halfFloor),
      new CANNON.Vec3(halfFloor, wallHeight / 2, wallThickness),
    );
    createWall(
      new CANNON.Vec3(0, wallHeight / 2, halfFloor),
      new CANNON.Vec3(halfFloor, wallHeight / 2, wallThickness),
    );
    createWall(
      new CANNON.Vec3(-halfFloor, wallHeight / 2, 0),
      new CANNON.Vec3(wallThickness, wallHeight / 2, halfFloor),
    );
    createWall(
      new CANNON.Vec3(halfFloor, wallHeight / 2, 0),
      new CANNON.Vec3(wallThickness, wallHeight / 2, halfFloor),
    );
  }

  private handleResize = () => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private createDiceTexture(
    dots: number,
    isAttack: boolean,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = isAttack ? '#d41c1c' : '#ffffff';
    ctx.fillRect(0, 0, 128, 128);

    ctx.strokeStyle = isAttack ? '#d41c1c' : '#cccccc';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 124);

    ctx.fillStyle = isAttack ? '#ffffff' : '#1a1a2e';
    const dotRadius = 14;

    const positions: { [key: number]: [number, number][] } = {
      1: [[64, 64]],
      2: [
        [32, 32],
        [96, 96],
      ],
      3: [
        [32, 32],
        [64, 64],
        [96, 96],
      ],
      4: [
        [32, 32],
        [96, 32],
        [32, 96],
        [96, 96],
      ],
      5: [
        [32, 32],
        [96, 32],
        [64, 64],
        [32, 96],
        [96, 96],
      ],
      6: [
        [32, 32],
        [96, 32],
        [32, 64],
        [96, 64],
        [32, 96],
        [96, 96],
      ],
    };

    const dotPositions = positions[dots] || [];
    dotPositions.forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, dotRadius, 0, TWO_PI);
      ctx.fill();
    });

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    return texture;
  }

  private createDie(
    position: THREE.Vector3,
    type: 'attack' | 'defend',
  ): DiceObject {
    const isAttack = type === 'attack';

    const materials = [1, 6, 2, 5, 3, 4].map(
      (dots) =>
        new THREE.MeshStandardMaterial({
          map: this.createDiceTexture(dots, isAttack),
          roughness: 0.3,
          metalness: 0.3,
        }),
    );

    const geometry = new THREE.BoxGeometry(
      this.diceSize,
      this.diceSize,
      this.diceSize,
    );
    const mesh = new THREE.Mesh(geometry, materials);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.copy(position);
    this.scene.add(mesh);

    const shape = new CANNON.Box(
      new CANNON.Vec3(this.diceSize / 2, this.diceSize / 2, this.diceSize / 2),
    );
    const body = new CANNON.Body({
      mass: 1,
      shape,
      material: this.diceMaterial,
      linearDamping: 0.3,
      angularDamping: 0.3,
    });
    body.position.set(position.x, position.y, position.z);
    this.world.addBody(body);

    return { mesh, body, type };
  }

  private clearDice() {
    this.dice.forEach((d) => {
      this.scene.remove(d.mesh);
      this.world.removeBody(d.body);
      d.mesh.geometry?.dispose();
      if (Array.isArray(d.mesh.material)) {
        d.mesh.material.forEach((m) => m.dispose());
      }
    });
    this.dice.length = 0;
  }

  private getDiceFaceValue(die: DiceObject): number {
    const up = new THREE.Vector3(0, 1, 0);
    const faceNormals = [
      { face: 1, normal: new THREE.Vector3(1, 0, 0) },
      { face: 6, normal: new THREE.Vector3(-1, 0, 0) },
      { face: 2, normal: new THREE.Vector3(0, 1, 0) },
      { face: 5, normal: new THREE.Vector3(0, -1, 0) },
      { face: 3, normal: new THREE.Vector3(0, 0, 1) },
      { face: 4, normal: new THREE.Vector3(0, 0, -1) },
    ];

    let maxDot = -Infinity;
    let topFace = 1;

    faceNormals.forEach(({ face, normal }) => {
      const worldNormal = normal.clone().applyQuaternion(die.mesh.quaternion);
      const dot = worldNormal.dot(up);
      if (dot > maxDot) {
        maxDot = dot;
        topFace = face;
      }
    });

    return topFace;
  }

  private checkDiceSettled = () => {
    const allSettled = this.dice.every((d) => {
      const vel = d.body.velocity;
      const angVel = d.body.angularVelocity;
      return vel.length() < 0.1 && angVel.length() < 0.1;
    });

    if (allSettled) {
      this.showResult();
    } else {
      setTimeout(this.checkDiceSettled, 200);
    }
  };

  private showResult() {
    const attackDice = this.dice.filter((d) => d.type === 'attack');
    const defendDice = this.dice.filter((d) => d.type === 'defend');

    const attackValues = attackDice
      .map((die) => this.getDiceFaceValue(die))
      .sort((a, b) => b - a);
    const defendValues = defendDice
      .map((die) => this.getDiceFaceValue(die))
      .sort((a, b) => b - a);

    if (this.onResultCallback) {
      this.onResultCallback(attackValues, defendValues);
    }
  }

  private animate = () => {
    this.animationId = requestAnimationFrame(this.animate);

    this.world.step(1 / 60);

    this.dice.forEach(({ mesh, body }) => {
      mesh.position.copy(body.position as unknown as THREE.Vector3);
      mesh.quaternion.copy(body.quaternion as unknown as THREE.Quaternion);
    });

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  public rollDice(
    attackCount: number,
    defendCount: number,
    onResult: ResultCallback,
  ) {
    this.clearDice();
    this.onResultCallback = onResult;

    // Create attacking dice (left side)
    for (let i = 0; i < attackCount; i++) {
      const offsetX = -4 + (i - (attackCount - 1) / 2) * 1.5;
      const position = new THREE.Vector3(
        offsetX + (Math.random() - 0.5),
        3 + Math.random() * 1.5,
        (Math.random() - 0.5) * 3,
      );

      const die = this.createDie(position, 'attack');
      this.dice.push(die);

      die.body.quaternion.setFromEuler(
        Math.random() * TWO_PI,
        Math.random() * TWO_PI,
        Math.random() * TWO_PI,
      );
      die.body.velocity.set(
        (Math.random() - 0.5) * 8 + 3,
        -5,
        (Math.random() - 0.5) * 8,
      );
      die.body.angularVelocity.set(
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 20,
      );
    }

    // Create defending dice (right side)
    for (let i = 0; i < defendCount; i++) {
      const offsetX = 4 + (i - (defendCount - 1) / 2) * 1.5;
      const position = new THREE.Vector3(
        offsetX + (Math.random() - 0.5),
        3 + Math.random() * 1.5,
        (Math.random() - 0.5) * 3,
      );

      const die = this.createDie(position, 'defend');
      this.dice.push(die);

      die.body.quaternion.setFromEuler(
        Math.random() * TWO_PI,
        Math.random() * TWO_PI,
        Math.random() * TWO_PI,
      );
      die.body.velocity.set(
        (Math.random() - 0.5) * 8 - 3,
        -5,
        (Math.random() - 0.5) * 8,
      );
      die.body.angularVelocity.set(
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 20,
      );
    }

    setTimeout(this.checkDiceSettled, 500);
  }

  public dispose() {
    window.removeEventListener('resize', this.handleResize);
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    this.renderer.domElement.remove();
    this.renderer.dispose();
  }
}
