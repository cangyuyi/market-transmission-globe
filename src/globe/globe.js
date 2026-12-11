// 三维地球：背景极光、陆地点阵（闪烁）、海岸线、经纬网、大气边缘光、地表冲击波与泛光后处理
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LAND_POLYGONS } from '../data/land.js';

export const R = 1;
const DEG = Math.PI / 180;
const DEFAULT_VIEW = { lat: 22, lon: 105, dist: 5.4 };

export function latLonToVec3(lat, lon, r = R) {
  const la = lat * DEG, lo = lon * DEG;
  return new THREE.Vector3(
    r * Math.cos(la) * Math.sin(lo),
    r * Math.sin(la),
    r * Math.cos(la) * Math.cos(lo)
  );
}

export function vec3ToLatLon(v) {
  const n = v.clone().normalize();
  return { lat: Math.asin(n.y) / DEG, lon: Math.atan2(n.x, n.z) / DEG };
}

function makeLandCanvas(w = 2048, h = 1024) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fff';
  const X = lon => ((lon + 180) / 360) * w;
  const Y = lat => ((90 - lat) / 180) * h;
  for (const poly of LAND_POLYGONS) {
    ctx.beginPath();
    for (const ring of poly) {
      ctx.moveTo(X(ring[0]), Y(ring[1]));
      for (let i = 2; i < ring.length; i += 2) ctx.lineTo(X(ring[i]), Y(ring[i + 1]));
      ctx.closePath();
    }
    ctx.fill('evenodd');
  }
  return { cv, ctx, w, h };
}

function makeGlowTexture(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,0.35)') {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.25, mid);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRingTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 96, 128, 128, 126);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.85)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Globe {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#040A18');
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
    this.camera.position.copy(latLonToVec3(DEFAULT_VIEW.lat, DEFAULT_VIEW.lon, DEFAULT_VIEW.dist));

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.rotateSpeed = 0.45;
    this.controls.zoomSpeed = 0.6;
    this.controls.minDistance = 1.7;
    this.controls.maxDistance = 7.5;
    this.controls.target.set(0, 0, 0);

    this.glowTex = makeGlowTexture();
    this.ringTex = makeRingTexture();
    this.land = makeLandCanvas(2048, 1024);

    this.time = 0;
    this.reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this._spring = null;
    this._fps = { acc: 0, frames: 0, low: 0 };

    this._buildBackground();
    this._buildStars();
    this._buildGlobe();
    this._buildAtmosphere();
    this._buildHalo();
    this._buildCoast();
    this._buildGraticule();
    this._buildDots();
    this._buildShockwave();
    this._buildComposer();

    this.autoRotate = true;
    this.userInteracted = false;
    this.controls.addEventListener('start', () => {
      this.userInteracted = true;
      this.autoRotate = false;
      this._spring = null;
    });

    this.resize();
  }

  // 背景：纵向渐变 + 跟随情景主渠道色的极光 + 暗角
  _buildBackground() {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color('#0A1730') },
        uBottom: { value: new THREE.Color('#03060F') },
        uGlow: { value: new THREE.Color('#3E7BD8') },
        uCenter: { value: new THREE.Vector2(0.5, 0.45) },
        uAspect: { value: 1.6 },
        uTime: { value: 0 },
        uStrength: { value: 0.1 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 1.0, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uBottom;
        uniform vec3 uGlow;
        uniform vec2 uCenter;
        uniform float uAspect;
        uniform float uTime;
        uniform float uStrength;
        varying vec2 vUv;
        void main() {
          vec3 col = mix(uBottom, uTop, smoothstep(0.0, 1.0, vUv.y));
          vec2 p = (vUv - uCenter) * vec2(uAspect, 1.0);
          float d = length(p);
          float halo = exp(-d * d * 3.2) * 0.62 + exp(-d * 2.4) * 0.14;
          float band = sin(p.x * 2.6 + uTime * 0.12) * sin(p.y * 2.1 - uTime * 0.09);
          float aurora = (0.5 + 0.5 * band) * exp(-d * 1.7) * 0.16;
          col += uGlow * (halo * 0.75 + aurora) * uStrength;
          float v = length((vUv - 0.5) * vec2(uAspect, 1.0));
          col *= 1.0 - 0.42 * smoothstep(0.5, 1.05, v);
          gl_FragColor = vec4(col, 1.0);
        }`,
      depthTest: false,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -1000;
    this.scene.add(mesh);
    this.background = mesh;
  }

  _buildStars() {
    const N = 900;
    const pos = new Float32Array(N * 3);
    const seed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const u = Math.random(), v = Math.random();
      const th = 2 * Math.PI * u, ph = Math.acos(2 * v - 1);
      const r = 34 + Math.random() * 26;
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph);
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      seed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.starMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: this.pixelRatio } },
      vertexShader: `
        attribute float aSeed;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = 0.75 + 0.25 * sin(uTime * (0.6 + aSeed * 1.4) + aSeed * 40.0);
          vA = (0.16 + 0.5 * aSeed * aSeed) * tw;
          gl_PointSize = (1.0 + 1.6 * aSeed) * uPixelRatio;
        }`,
      fragmentShader: `
        varying float vA;
        void main() {
          vec2 d = gl_PointCoord - vec2(0.5);
          float a = smoothstep(0.5, 0.05, length(d));
          gl_FragColor = vec4(vec3(0.72, 0.84, 1.0) * a * vA, 1.0);
        }`,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false
    });
    this.stars = new THREE.Points(geo, this.starMat);
    this.scene.add(this.stars);
  }

  _buildGlobe() {
    const tex = new THREE.CanvasTexture(this.land.cv);
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.anisotropy = 4;

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uLandTex: { value: tex },
        uOcean: { value: new THREE.Color('#071633') },
        uOceanDeep: { value: new THREE.Color('#040C1F') },
        uLand: { value: new THREE.Color('#123F63') },
        uShelf: { value: new THREE.Color('#1F6A90') },
        uRim: { value: new THREE.Color('#62CCEA') },
        uTint: { value: new THREE.Color('#3E7BD8') }
      },
      vertexShader: `
        varying vec3 vPos;
        varying vec3 vNormalView;
        void main() {
          vPos = position;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uLandTex;
        uniform vec3 uOcean;
        uniform vec3 uOceanDeep;
        uniform vec3 uLand;
        uniform vec3 uShelf;
        uniform vec3 uRim;
        uniform vec3 uTint;
        varying vec3 vPos;
        varying vec3 vNormalView;
        const float PI = 3.141592653589793;
        void main() {
          vec3 p = normalize(vPos);
          float lat = asin(clamp(p.y, -1.0, 1.0));
          float lon = atan(p.x, p.z);
          vec2 uv = vec2(lon / (2.0 * PI) + 0.5, lat / PI + 0.5);
          float land = texture2D(uLandTex, uv).r;
          float soft = smoothstep(0.35, 0.65, land);
          vec2 o = vec2(0.0032, 0.0064);
          float blur = (texture2D(uLandTex, uv + vec2(o.x, 0.0)).r + texture2D(uLandTex, uv - vec2(o.x, 0.0)).r
                      + texture2D(uLandTex, uv + vec2(0.0, o.y)).r + texture2D(uLandTex, uv - vec2(0.0, o.y)).r) * 0.25;
          float shelf = smoothstep(0.04, 0.5, blur) * (1.0 - soft);
          // 海洋随纬度与朝向有轻微深浅，极地更暗
          vec3 ocean = mix(uOcean, uOceanDeep, smoothstep(0.25, 0.95, abs(p.y)));
          vec3 col = mix(ocean, uLand, soft);
          col += uShelf * shelf * 0.45;
          col *= 0.9 + 0.1 * p.y;
          float ndv = max(dot(normalize(vNormalView), vec3(0.0, 0.0, 1.0)), 0.0);
          float fres = pow(1.0 - ndv, 2.4);
          col += mix(uRim, uTint, 0.35) * fres * 0.6;
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    this.globe = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), mat);
    this.scene.add(this.globe);
  }

  _buildAtmosphere() {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color('#4FB4E0') }, uPower: { value: 2.5 }, uIntensity: { value: 0.85 } },
      vertexShader: `
        varying vec3 vNormalView;
        void main() {
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uPower;
        uniform float uIntensity;
        varying vec3 vNormalView;
        void main() {
          float f = pow(max(0.0, -dot(normalize(vNormalView), vec3(0.0, 0.0, 1.0))), uPower);
          gl_FragColor = vec4(uColor * f * uIntensity, 1.0);
        }`,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false
    });
    this.atmosphere = new THREE.Mesh(new THREE.SphereGeometry(R * 1.16, 64, 48), mat);
    this.scene.add(this.atmosphere);
  }

  _buildHalo() {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color('#2E7FB8') }, uPower: { value: 3.0 }, uIntensity: { value: 0.26 } },
      vertexShader: `
        varying vec3 vNormalView;
        void main() {
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uPower;
        uniform float uIntensity;
        varying vec3 vNormalView;
        void main() {
          float f = pow(max(0.0, -dot(normalize(vNormalView), vec3(0.0, 0.0, 1.0))), uPower);
          gl_FragColor = vec4(uColor * f * uIntensity, 1.0);
        }`,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false
    });
    this.halo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.36, 64, 48), mat);
    this.scene.add(this.halo);
  }

  _buildCoast() {
    const pos = [];
    for (const poly of LAND_POLYGONS) {
      for (const ring of poly) {
        for (let i = 0; i + 3 < ring.length; i += 2) {
          const a = latLonToVec3(ring[i + 1], ring[i], R * 1.002);
          const b = latLonToVec3(ring[i + 3], ring[i + 2], R * 1.002);
          pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
        const n = ring.length;
        const a = latLonToVec3(ring[n - 1], ring[n - 2], R * 1.002);
        const b = latLonToVec3(ring[1], ring[0], R * 1.002);
        pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({ color: '#8FE3F5', transparent: true, opacity: 0.4, depthWrite: false });
    this.coast = new THREE.LineSegments(geo, mat);
    this.scene.add(this.coast);
  }

  _buildGraticule() {
    const pos = [];
    const r = R * 1.001;
    for (let lat = -75; lat <= 75; lat += 15) {
      for (let lon = -180; lon < 180; lon += 3) {
        const a = latLonToVec3(lat, lon, r), b = latLonToVec3(lat, lon + 3, r);
        pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
    }
    for (let lon = -180; lon < 180; lon += 15) {
      for (let lat = -84; lat < 84; lat += 3) {
        const a = latLonToVec3(lat, lon, r), b = latLonToVec3(lat + 3, lon, r);
        pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({ color: '#7FB2E6', transparent: true, opacity: 0.07, depthWrite: false });
    this.graticule = new THREE.LineSegments(geo, mat);
    this.scene.add(this.graticule);
  }

  _buildDots() {
    const { ctx, w, h } = this.land;
    const img = ctx.getImageData(0, 0, w, h).data;
    const N = 150000;
    const pos = [];
    const seed = [];
    const ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const rad = Math.sqrt(Math.max(0, 1 - y * y));
      const th = ga * i;
      const x = Math.cos(th) * rad, z = Math.sin(th) * rad;
      const lat = Math.asin(y) / DEG, lon = Math.atan2(x, z) / DEG;
      const px = Math.min(w - 1, Math.floor(((lon + 180) / 360) * w));
      const py = Math.min(h - 1, Math.floor(((90 - lat) / 180) * h));
      if (img[(py * w + px) * 4] > 128) {
        pos.push(x * R * 1.004, y * R * 1.004, z * R * 1.004);
        seed.push(Math.random());
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
    this.dotMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color('#86E8F6') },
        uSize: { value: 0.0070 },
        uScale: { value: 600 },
        uPixelRatio: { value: this.pixelRatio },
        uOpacity: { value: 0.56 },
        uTime: { value: 0 }
      },
      vertexShader: `
        attribute float aSeed;
        uniform float uSize;
        uniform float uScale;
        uniform float uPixelRatio;
        uniform float uTime;
        varying float vTw;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          // 点阵轻微闪烁：每点独立相位
          vTw = 0.72 + 0.28 * sin(uTime * (0.5 + aSeed * 1.2) + aSeed * 31.4);
          gl_PointSize = clamp(uSize * uScale * uPixelRatio / -mv.z * (0.85 + 0.3 * aSeed), 1.0, 9.0);
        }`,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vTw;
        void main() {
          vec2 d = gl_PointCoord - vec2(0.5);
          float a = smoothstep(0.5, 0.15, length(d));
          gl_FragColor = vec4(uColor * (0.34 + 0.22 * vTw), a * uOpacity * vTw);
        }`,
      transparent: true,
      depthWrite: false
    });
    this.dots = new THREE.Points(geo, this.dotMat);
    this.scene.add(this.dots);
    this.dotCount = pos.length / 3;
  }

  _buildShockwave() {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uSrc: { value: new THREE.Vector3(0, 1, 0) },
        uAngle: { value: 0 },
        uWidth: { value: 0.04 },
        uColor: { value: new THREE.Color('#D9BE8A') },
        uIntensity: { value: 0 }
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uSrc;
        uniform float uAngle;
        uniform float uWidth;
        uniform vec3 uColor;
        uniform float uIntensity;
        varying vec3 vPos;
        void main() {
          float ang = acos(clamp(dot(normalize(vPos), uSrc), -1.0, 1.0));
          float d = ang - uAngle;
          float band = exp(-(d * d) / (uWidth * uWidth));
          float trail = smoothstep(uAngle - 0.42, uAngle, ang) * step(ang, uAngle) * 0.16;
          gl_FragColor = vec4(uColor * (band + trail) * uIntensity, 1.0);
        }`,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false
    });
    this.shock = new THREE.Mesh(new THREE.SphereGeometry(R * 1.005, 96, 64), mat);
    this.shock.visible = false;
    this.scene.add(this.shock);
  }

  // 泛光后处理：只有弧线、光点、节点与陆地点阵越过阈值
  _buildComposer() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { samples: 4, type: THREE.HalfFloatType });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.46, 0.5, 0.86);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  setShockwave(srcUnit, color, angle, intensity) {
    if (!intensity || intensity <= 0.001 || angle > 3.3) {
      this.shock.visible = false;
      return;
    }
    const u = this.shock.material.uniforms;
    u.uSrc.value.copy(srcUnit);
    u.uColor.value.set(color).lerp(new THREE.Color('#FFFFFF'), 0.3);
    u.uAngle.value = angle;
    u.uWidth.value = 0.022 + 0.022 * angle;
    u.uIntensity.value = intensity;
    this.shock.visible = true;
  }

  // 情景氛围色：极光、球体边缘与大气随之微调
  setAmbient(color, strength = 0.55) {
    const c = new THREE.Color(color);
    this._ambientTarget = { c, strength };
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = w < 1100 ? 46 : 36;
    const offsetY = h > 620 ? Math.round(h * 0.07) : 0;
    this.camera.setViewOffset(w, h, 0, -offsetY, w, h);
    this.camera.updateProjectionMatrix();
    this.width = w; this.height = h;
    this.dotMat.uniforms.uScale.value = h / (2 * Math.tan((this.camera.fov * DEG) / 2));
    this.dotMat.uniforms.uPixelRatio.value = this.pixelRatio;
    this.starMat.uniforms.uPixelRatio.value = this.pixelRatio;
    this.background.material.uniforms.uAspect.value = w / h;
    if (this.onResize) this.onResize(w, h);
  }

  focusOn(lat, lon, dist = null) {
    this._spring = { dir: latLonToVec3(lat, lon, 1), dist: dist || this.camera.position.length() };
    this.autoRotate = false;
  }

  resetView() {
    this._spring = { dir: latLonToVec3(DEFAULT_VIEW.lat, DEFAULT_VIEW.lon, 1), dist: DEFAULT_VIEW.dist };
    this.autoRotate = false;
  }

  // 相机弹簧：临界阻尼式指数逼近，无回弹
  _updateSpring(dt) {
    if (!this._spring) return;
    const k = 1 - Math.exp(-3.4 * dt);
    const cur = this.camera.position.clone();
    const curDist = cur.length();
    const curDir = cur.normalize();
    curDir.lerp(this._spring.dir, k).normalize();
    const nextDist = curDist + (this._spring.dist - curDist) * k;
    this.camera.position.copy(curDir.multiplyScalar(nextDist));
    this.camera.lookAt(0, 0, 0);
    if (curDir.distanceTo(this._spring.dir) < 0.002 && Math.abs(nextDist - this._spring.dist) < 0.005) {
      this._spring = null;
    }
  }

  project(v) {
    const p = v.clone().project(this.camera);
    const camDir = this.camera.position.clone().normalize();
    const visible = v.clone().normalize().dot(camDir) > 0.12;
    return {
      x: (p.x * 0.5 + 0.5) * this.width,
      y: (-p.y * 0.5 + 0.5) * this.height,
      visible
    };
  }

  _updateAmbient(dt) {
    const u = this.background.material.uniforms;
    if (this._ambientTarget) {
      const k = 1 - Math.exp(-2.2 * dt);
      u.uGlow.value.lerp(this._ambientTarget.c, k);
      u.uStrength.value += (this._ambientTarget.strength - u.uStrength.value) * k;
      this.globe.material.uniforms.uTint.value.lerp(this._ambientTarget.c, k);
      const at = this.atmosphere.material.uniforms.uColor.value;
      at.lerp(new THREE.Color('#4FB4E0').lerp(this._ambientTarget.c, 0.45), k);
      const hc = this.halo.material.uniforms.uColor.value;
      hc.lerp(new THREE.Color('#2E7FB8').lerp(this._ambientTarget.c, 0.5), k);
    }
    // 背景极光中心跟随地球的屏幕位置
    const c = this.project(new THREE.Vector3(0, 0, 0));
    u.uCenter.value.set(c.x / this.width, 1 - c.y / this.height);
  }

  _watchFps(dt) {
    const f = this._fps;
    f.acc += dt; f.frames++;
    if (f.frames >= 90) {
      const fps = f.frames / f.acc;
      f.acc = 0; f.frames = 0;
      if (fps < 26 && this.bloom.enabled) {
        f.low++;
        if (f.low >= 2) {
          this.bloom.enabled = false;
          this.pixelRatio = Math.min(this.pixelRatio, 1.25);
          this.renderer.setPixelRatio(this.pixelRatio);
          this.resize();
        }
      } else f.low = 0;
    }
  }

  render(dt = 0.016) {
    if (!this.reducedMotion) this.time += dt;
    this._updateSpring(dt);
    if (this.autoRotate && !this.userInteracted) {
      this.controls.autoRotate = true;
      this.controls.autoRotateSpeed = 0.35;
    } else {
      this.controls.autoRotate = false;
    }
    this.controls.update();
    this.dotMat.uniforms.uTime.value = this.time;
    this.starMat.uniforms.uTime.value = this.time;
    this.background.material.uniforms.uTime.value = this.time;
    this._updateAmbient(dt);
    this.composer.render();
    this._watchFps(dt);
  }
}

export { makeGlowTexture, makeRingTexture };
