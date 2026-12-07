import * as THREE from 'three';

export class TestCityBlock {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.colliders = []; // { minX, maxX, minZ, maxZ }
    this.mapRoads = [];
    this.mapBuildings = [];
    this.streetLightMaterials = [];
    this.windowMaterials = [];
    this.ramps = [];
    this.worldHalfSize = 155;

    this._buildGroundAndRoads();
    this._buildHarborWater();
    this._buildCentralPlaza();
    this._buildCityBuildings();
    this._buildStreetLights();
    this._buildStuntRamp();
    this._buildBoundaryGuardrails();

    this.scene.add(this.group);
  }

  _createAsphaltTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#2b2e33';
    ctx.fillRect(0, 0, 512, 512);

    // Realistic fine asphalt aggregate texture
    for (let i = 0; i < 7500; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 34 + Math.floor(Math.random() * 26);
      ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
      ctx.fillRect(x, y, 2, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(24, 24);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createFacadeTexture(baseHex, glassHex, litChance = 0.35) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 512);

    const cols = 6;
    const rows = 18;
    const padX = 8;
    const padY = 7;
    const w = (256 - padX * (cols + 1)) / cols;
    const h = (512 - padY * (rows + 1)) / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const isLit = Math.random() < litChance;
        ctx.fillStyle = isLit ? '#f7e6c4' : glassHex;
        ctx.fillRect(padX + c * (w + padX), padY + r * (h + padY), w, h);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createEmissiveWindowMap() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 256, 512);

    const cols = 6;
    const rows = 18;
    const padX = 8;
    const padY = 7;
    const w = (256 - padX * (cols + 1)) / cols;
    const h = (512 - padY * (rows + 1)) / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (Math.random() < 0.32) {
          ctx.fillStyle = Math.random() > 0.3 ? '#ffebc2' : '#e6effa';
          ctx.fillRect(padX + c * (w + padX), padY + r * (h + padY), w, h);
        }
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _buildGroundAndRoads() {
    // Concrete urban sidewalk & ground deck
    const deckGeo = new THREE.PlaneGeometry(340, 340);
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x7c8187,
      roughness: 0.92,
      metalness: 0.02,
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.rotation.x = -Math.PI / 2;
    deck.position.y = -0.04;
    deck.receiveShadow = true;
    this.group.add(deck);

    const asphaltTex = this._createAsphaltTexture();
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.85,
      metalness: 0.05,
    });

    const addRoad = (x, z, w, l) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, l), roadMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.0, z);
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.mapRoads.push({ x, z, w, l });
    };

    // Realistic city avenue grid + coastal loop
    addRoad(0, 0, 22, 290);      // North-South Central Blvd
    addRoad(0, 0, 290, 22);      // East-West Harbor Ave
    addRoad(-120, 0, 18, 260);   // West Commercial St
    addRoad(120, 0, 18, 260);    // East Pier Promenade
    addRoad(0, -120, 260, 18);   // North Midtown Ring
    addRoad(0, 120, 260, 18);    // South Bayfront Drive

    // Standard realistic road paint markings (white lane dividers & double yellow center)
    const whiteLineMat = new THREE.MeshBasicMaterial({ color: 0xe5e7eb });
    const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xdca434 });

    for (let z = -135; z <= 135; z += 11) {
      if (Math.abs(z) < 20) continue;
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 4.8), yellowLineMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.015, z);
      this.group.add(dash);
    }
    for (let x = -135; x <= 135; x += 11) {
      if (Math.abs(x) < 20) continue;
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.26), yellowLineMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.015, 0);
      this.group.add(dash);
    }

    [-9.6, 9.6].forEach((offset) => {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 280), whiteLineMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(offset, 0.012, 0);
      this.group.add(strip);
    });
  }

  _buildHarborWater() {
    const waterGeo = new THREE.PlaneGeometry(1400, 1400);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1d4a6b,
      roughness: 0.2,
      metalness: 0.55,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -2.2;
    this.group.add(water);

    // Realistic concrete harbor seawall
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x646b73, roughness: 0.9 });
    const seawall = new THREE.Mesh(new THREE.BoxGeometry(342, 2.4, 342), wallMat);
    seawall.position.y = -1.26;
    this.group.add(seawall);
  }

  _buildCentralPlaza() {
    // Clean stone roundabout plaza where the Tesla Model 3 spawns
    const padGeo = new THREE.CylinderGeometry(18, 18.4, 0.05, 48);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x3b3f46,
      roughness: 0.78,
      metalness: 0.06,
    });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(0, -0.01, 0);
    pad.receiveShadow = true;
    this.group.add(pad);

    // Painted white roundabout border ring
    const ringGeo = new THREE.RingGeometry(15.2, 15.65, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd8dce3,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.022;
    this.group.add(ring);

    // Realistic highway overhead steel gantry sign over North Blvd
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x5c636b,
      metalness: 0.65,
      roughness: 0.35,
    });
    const signGreenMat = new THREE.MeshStandardMaterial({
      color: 0x1b5e3c,
      roughness: 0.45,
      metalness: 0.1,
    });

    const archZ = 44;
    [-12.5, 12.5].forEach((x) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 9.8, 12), steelMat);
      pillar.position.set(x, 4.9, archZ);
      pillar.castShadow = true;
      this.group.add(pillar);
      this._addCollider(x, archZ, 1.4, 1.4);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(26, 0.8, 0.8), steelMat);
    beam.position.set(0, 9.6, archZ);
    beam.castShadow = true;
    this.group.add(beam);

    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(11.5, 2.2, 0.25), signGreenMat);
    signBoard.position.set(0, 9.6, archZ - 0.55);
    this.group.add(signBoard);
  }

  _buildCityBuildings() {
    const palettes = [
      { base: '#6e737b', glass: '#33485c', roof: 0x52575e }, // Modern steel & glass office
      { base: '#8c8377', glass: '#384654', roof: 0x6b645c }, // Warm limestone commercial
      { base: '#5a6370', glass: '#2c3d4f', roof: 0x454c57 }, // Slate high-rise
      { base: '#9e9589', glass: '#3a4a59', roof: 0x767067 }, // Coastal sandstone tower
    ];

    const blocks = [
      // NW Quadrant (Financial Center)
      { x: -62, z: -62, w: 34, d: 34, h: 68, p: 0 },
      { x: -65, z: -26, w: 28, d: 22, h: 42, p: 1 },
      { x: -28, z: -66, w: 22, d: 28, h: 54, p: 2 },
      { x: -92, z: -88, w: 24, d: 24, h: 82, p: 0 },

      // NE Quadrant (Midtown Towers)
      { x: 62, z: -62, w: 36, d: 32, h: 74, p: 2 },
      { x: 64, z: -26, w: 26, d: 22, h: 36, p: 3 },
      { x: 28, z: -64, w: 22, d: 24, h: 48, p: 1 },
      { x: 92, z: -90, w: 22, d: 26, h: 60, p: 0 },

      // SW Quadrant (Harbor Commercial & Hotels)
      { x: -64, z: 62, w: 36, d: 34, h: 52, p: 3 },
      { x: -28, z: 64, w: 22, d: 24, h: 34, p: 1 },
      { x: -88, z: 28, w: 24, d: 22, h: 44, p: 2 },

      // SE Quadrant (Waterfront Plaza & Port Authority)
      { x: 74, z: 72, w: 30, d: 30, h: 58, p: 0 },
      { x: 88, z: 30, w: 22, d: 20, h: 28, p: 3 },
    ];

    const sharedEmissive = this._createEmissiveWindowMap();

    blocks.forEach((b) => {
      const pal = palettes[b.p];
      const facadeTex = this._createFacadeTexture(pal.base, pal.glass, 0.12);
      const sideMat = new THREE.MeshStandardMaterial({
        map: facadeTex,
        emissiveMap: sharedEmissive,
        emissive: new THREE.Color(0xfff1d6),
        emissiveIntensity: 0.25,
        roughness: 0.42,
        metalness: 0.35,
      });
      this.windowMaterials.push(sideMat);

      const roofMat = new THREE.MeshStandardMaterial({
        color: pal.roof,
        roughness: 0.85,
        metalness: 0.1,
      });

      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, b.h, b.d),
        [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat]
      );
      mesh.position.set(b.x, b.h / 2, b.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);

      // Realistic concrete rooftop parapet & HVAC box
      const hvac = new THREE.Mesh(
        new THREE.BoxGeometry(b.w * 0.35, 3.2, b.d * 0.35),
        roofMat
      );
      hvac.position.set(b.x, b.h + 1.6, b.z);
      hvac.castShadow = true;
      this.group.add(hvac);

      this._addCollider(b.x, b.z, b.w, b.d);
      this.mapBuildings.push({ x: b.x, z: b.z, w: b.w, d: b.d });
    });
  }

  _buildStreetLights() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x454b54, metalness: 0.72, roughness: 0.38 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff5e4,
      emissive: 0xffd296,
      emissiveIntensity: 1.8,
    });
    this.streetLightMaterials.push(bulbMat);

    const positions = [];
    for (let z = -105; z <= 105; z += 35) {
      if (Math.abs(z) < 22) continue;
      positions.push([-12.2, z], [12.2, z]);
    }
    for (let x = -105; x <= 105; x += 35) {
      if (Math.abs(x) < 22) continue;
      positions.push([x, -12.2], [x, 12.2]);
    }

    const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 7.2, 8);
    const headGeo = new THREE.BoxGeometry(1.0, 0.2, 0.4);

    positions.forEach(([x, z]) => {
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(x, 3.6, z);
      pole.castShadow = true;
      this.group.add(pole);

      const head = new THREE.Mesh(headGeo, bulbMat);
      head.position.set(x, 7.2, z);
      this.group.add(head);
    });
  }

  _buildStuntRamp() {
    // Realistic concrete & steel harbor loading ramp
    const rampW = 9;
    const rampL = 16;
    const rampH = 3.2;
    const rx = 38;
    const rz = 65;

    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(rampL, 0);
    shape.lineTo(rampL, rampH);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: rampW, bevelEnabled: false });
    geo.translate(-rampL / 2, 0, -rampW / 2);
    geo.rotateY(Math.PI / 2);

    const mat = new THREE.MeshStandardMaterial({
      color: 0x6b7078,
      roughness: 0.85,
      metalness: 0.12,
    });
    const ramp = new THREE.Mesh(geo, mat);
    ramp.position.set(rx, 0, rz);
    ramp.castShadow = true;
    ramp.receiveShadow = true;
    this.group.add(ramp);

    // Industrial yellow safety lip (non-neon matte painted metal)
    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0xd49b27,
      roughness: 0.6,
      metalness: 0.2,
    });
    const edge = new THREE.Mesh(new THREE.BoxGeometry(rampW, 0.22, 0.35), edgeMat);
    edge.position.set(rx, rampH, rz - rampL / 2);
    this.group.add(edge);

    this.ramps.push({
      minX: rx - rampW / 2,
      maxX: rx + rampW / 2,
      minZ: rz - rampL / 2,
      maxZ: rz + rampL / 2,
      height: rampH,
      length: rampL,
    });
  }

  _buildBoundaryGuardrails() {
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x858b94,
      metalness: 0.15,
      roughness: 0.85,
    });
    const s = this.worldHalfSize + 6;
    const specs = [
      [0, -s, s * 2, 1.05, 1.1],
      [0, s, s * 2, 1.05, 1.1],
      [-s, 0, 1.1, 1.05, s * 2],
      [s, 0, 1.1, 1.05, s * 2],
    ];
    specs.forEach(([x, z, w, h, d]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), railMat);
      m.position.set(x, h / 2, z);
      this.group.add(m);
    });
  }

  _addCollider(x, z, w, d) {
    this.colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
  }

  getGroundHeight(x, z) {
    for (const r of this.ramps) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        const t = (r.maxZ - z) / r.length;
        return Math.max(0, Math.min(r.height, t * r.height));
      }
    }
    return 0;
  }

  setNightMode(isDark) {
    const lightIntensity = isDark ? 2.0 : 0.1;
    const winIntensity = isDark ? 0.78 : 0.0;
    this.streetLightMaterials.forEach((m) => { m.emissiveIntensity = lightIntensity; });
    this.windowMaterials.forEach((m) => { m.emissiveIntensity = winIntensity; });
  }
}
