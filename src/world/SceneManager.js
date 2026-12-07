import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TIME_PRESETS } from '../core/GameState.js';

const QUALITY_MAP = {
  low: { pixelRatio: 1.0, shadowSize: 1024 },
  medium: { pixelRatio: 1.25, shadowSize: 1024 },
  high: { pixelRatio: Math.min(window.devicePixelRatio || 1, 1.75), shadowSize: 2048 },
  ultra: { pixelRatio: Math.min(window.devicePixelRatio || 1, 2.0), shadowSize: 2048 },
};

export class SceneManager {
  constructor(container, settingsManager) {
    this.container = container;
    this.settings = settingsManager;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      this.settings.get('fov') || 62,
      window.innerWidth / window.innerHeight,
      0.2,
      1200
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = Boolean(this.settings.get('shadows'));
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.78;
    pmrem.dispose();

    this._setupSkyDome();
    this._setupLights();
    this.applySettings();
    this.setTimePreset('golden');

    window.addEventListener('resize', () => this.onResize());
  }

  _setupSkyDome() {
    const skyGeo = new THREE.SphereGeometry(620, 32, 20);
    this.skyUniforms = {
      topColor: { value: new THREE.Color(0x2f5382) },
      horizonColor: { value: new THREE.Color(0xe6ad7a) },
    };
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition).y;
          float t = pow(max(h, 0.0), 0.52);
          gl_FragColor = vec4(mix(horizonColor, topColor, t), 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyMesh);
  }

  _setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0xc8dcf2, 0x3b4048, 0.65);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffc68a, 2.8);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 260;
    const d = 65;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  setTimePreset(presetKey) {
    const p = TIME_PRESETS[presetKey] || TIME_PRESETS.golden;
    this.currentPreset = presetKey;
    this.skyUniforms.topColor.value.setHex(p.skyTop);
    this.skyUniforms.horizonColor.value.setHex(p.skyHorizon);
    this.scene.fog = new THREE.FogExp2(p.fogColor, p.fogDensity);

    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.hemiLight.intensity = p.ambientIntensity;
    this.scene.environmentIntensity = presetKey === 'night' ? 0.36 : presetKey === 'noon' ? 0.92 : 0.78;

    const elev = THREE.MathUtils.degToRad(Math.max(p.sunElevation, 12));
    const azim = THREE.MathUtils.degToRad(p.sunAzimuth);
    this._sunOffset = new THREE.Vector3(
      Math.cos(elev) * Math.sin(azim) * 110,
      Math.sin(elev) * 110,
      Math.cos(elev) * Math.cos(azim) * 110
    );
    this.sunLight.position.copy(this._sunOffset);
    return p;
  }

  updateShadowFocus(targetPos) {
    if (!this._sunOffset) return;
    this.sunLight.position.copy(targetPos).add(this._sunOffset);
    this.sunLight.target.position.copy(targetPos);
    this.skyMesh.position.copy(targetPos);
  }

  applySettings() {
    const qKey = this.settings.get('quality') || 'high';
    const q = QUALITY_MAP[qKey] || QUALITY_MAP.high;
    this.renderer.setPixelRatio(q.pixelRatio);

    const shadows = Boolean(this.settings.get('shadows'));
    this.renderer.shadowMap.enabled = shadows;
    this.sunLight.castShadow = shadows;
    if (this.sunLight.shadow.mapSize.width !== q.shadowSize) {
      this.sunLight.shadow.mapSize.set(q.shadowSize, q.shadowSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }

    this.camera.fov = this.settings.get('fov') || 62;
    this.camera.updateProjectionMatrix();
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
