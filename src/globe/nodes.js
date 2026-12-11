// 市场节点：小圆点 + 柔和光晕 + 贴合球面的到达脉冲环 + 到达闪白
import * as THREE from 'three';
import { latLonToVec3, R } from './globe.js';

export const COLORS = {
  neutral: '#A6E2F2',
  dim: '#4E7890',     // 尚未到达
  up: '#FF6B5E',      // 涨：红（中国市场惯例）
  down: '#3EDC9A',    // 跌：绿
  selected: '#FFFFFF'
};

const CAP_ANGLE = 0.34;
const capGeo = new THREE.SphereGeometry(1.008, 40, 20, 0, Math.PI * 2, 0, CAP_ANGLE);

function makeCapMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: -1 }, uColor: { value: new THREE.Color(COLORS.neutral) } },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uT;
      uniform vec3 uColor;
      varying vec3 vPos;
      const float MAXA = ${CAP_ANGLE.toFixed(3)};
      void main() {
        float ang = acos(clamp(normalize(vPos).y, -1.0, 1.0));
        float p = uT * MAXA * 0.92;
        float w = 0.010 + 0.018 * uT;
        float r1 = exp(-pow((ang - p) / w, 2.0));
        float r2 = exp(-pow((ang - p * 0.55) / w, 2.0)) * 0.55;
        float fade = (1.0 - uT) * smoothstep(MAXA, MAXA * 0.82, ang);
        gl_FragColor = vec4(uColor * (r1 + r2) * fade, 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false
  });
}

export class NodeLayer {
  constructor(globe, markets) {
    this.globe = globe;
    this.group = new THREE.Group();
    globe.scene.add(this.group);
    this.nodes = new Map();
    const geo = new THREE.SphereGeometry(0.0105, 16, 12);
    const up = new THREE.Vector3(0, 1, 0);

    for (const m of markets) {
      const vec = latLonToVec3(m.lat, m.lon, R * 1.006);
      const unit = vec.clone().normalize();
      const core = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: COLORS.neutral }));
      core.position.copy(vec);

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: globe.glowTex, color: COLORS.neutral, transparent: true, opacity: 0.5,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      halo.position.copy(vec);
      halo.scale.setScalar(0.085);

      // 贴合球面的脉冲环（球冠 + 角距离着色器）
      const cap = new THREE.Mesh(capGeo, makeCapMaterial());
      cap.quaternion.setFromUnitVectors(up, unit);
      cap.visible = false;

      // 到达瞬间的闪白
      const flash = new THREE.Sprite(new THREE.SpriteMaterial({
        map: globe.glowTex, color: '#FFFFFF', transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      flash.position.copy(vec);
      flash.visible = false;

      this.group.add(core, halo, cap, flash);
      this.nodes.set(m.id, {
        id: m.id, ref: m, vec, unit, core, halo, cap, flash,
        color: new THREE.Color(COLORS.neutral),
        lit: false
      });
    }
    this.result = null;
  }

  setResult(result) {
    this.result = result;
    for (const n of this.nodes.values()) {
      n.color.set(COLORS.neutral);
      n.lit = false;
      n.core.material.color.set(COLORS.dim);
      n.halo.material.color.set(COLORS.dim);
      n.cap.visible = false;
      n.flash.visible = false;
    }
  }

  update(t, reveal, selection, hover) {
    const res = this.result;
    const hasSel = !!selection;
    for (const n of this.nodes.values()) {
      const rv = reveal ? reveal.get(n.id) : null;
      let k = 0, target = COLORS.neutral;
      const m = res ? res.markets.find(x => x.id === n.id) : null;
      if (res && rv && m) {
        const mag = Math.min(1, Math.abs(m.delta) / res.maxAbs);
        target = m.delta >= 0 ? COLORS.up : COLORS.down;
        k = rv.market * (0.35 + 0.65 * mag);
      }
      const lit = !!res && !!rv && rv.market > 0.01;
      n.lit = lit;
      n.color.set(lit ? COLORS.neutral : COLORS.dim).lerp(new THREE.Color(target), k);

      const isSel = hasSel && selection.marketId === n.id;
      const isHover = hover === n.id;
      const dimOthers = hasSel && !isSel && !isHover ? 0.75 : 1;

      n.core.material.color.copy(n.color);
      if (isSel) n.core.material.color.lerp(new THREE.Color('#FFFFFF'), 0.6);
      n.halo.material.color.copy(n.color);
      n.halo.material.opacity = (lit ? 0.45 + 0.4 * k : 0.22) * dimOthers + (isSel ? 0.3 : 0) + (isHover ? 0.2 : 0);
      n.halo.scale.setScalar((isSel ? 0.14 : lit ? 0.085 * (1 + 0.4 * k) : 0.066) * (isHover ? 1.25 : 1));
      n.core.scale.setScalar(isSel ? 1.55 : isHover ? 1.3 : lit ? 1 : 0.82);

      // 到达脉冲环与闪白
      if (m && rv && rv.first) {
        const dt = t - m.arrival;
        if (dt >= 0 && dt < 1.4) {
          n.cap.visible = true;
          n.cap.material.uniforms.uT.value = dt / 1.4;
          n.cap.material.uniforms.uColor.value.copy(n.color);
        } else n.cap.visible = false;
        if (dt >= 0 && dt < 0.5) {
          const p = dt / 0.5;
          n.flash.visible = true;
          n.flash.scale.setScalar(0.05 + p * 0.15);
          n.flash.material.opacity = (1 - p) * 0.7;
          n.flash.material.color.set('#FFFFFF').lerp(new THREE.Color(target), p);
        } else n.flash.visible = false;
      } else {
        n.cap.visible = false;
        n.flash.visible = false;
      }
    }
  }

  vecOf(id) { return this.nodes.get(id).vec; }
}
