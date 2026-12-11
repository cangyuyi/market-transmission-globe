// 传导路径：错层大圆弧 + 贴地轨迹 + 渐变弧线 + 拖尾光点 + 到达后流动微光
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { CHANNELS } from '../data/channels.js';
import { latLonToVec3, R } from './globe.js';

const SEGMENTS = 96;
// 渠道错层：主渠道走基准弧高，次生渠道整体抬高，保证同一市场的两条弧线清晰可分
const ALT_BASE = 0.024;
const ALT_SPAN = 0.135;
const ALT_SECOND = 1.5;   // 次生渠道弧高倍数
const ALT_SECOND_ADD = 0.014;
const ALT_MAX = 0.26;

export function arcAltitude(omega, channel, primary) {
  const base = ALT_BASE + ALT_SPAN * Math.sin(omega / 2);
  if (channel === primary) return Math.min(ALT_MAX, base);
  return Math.min(ALT_MAX, base * ALT_SECOND + ALT_SECOND_ADD);
}

export function arcPoints(a, b, alt) {
  const omega = Math.acos(Math.max(-1, Math.min(1, a.dot(b))));
  const sinO = Math.sin(omega) || 1e-6;
  const pts = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS;
    const s0 = Math.sin((1 - t) * omega) / sinO;
    const s1 = Math.sin(t * omega) / sinO;
    const v = a.clone().multiplyScalar(s0).add(b.clone().multiplyScalar(s1));
    const h = R * (1 + alt * Math.sin(Math.PI * t));
    pts.push(v.multiplyScalar(h));
  }
  return pts;
}

function surfacePoints(a, b, r) {
  const omega = Math.acos(Math.max(-1, Math.min(1, a.dot(b))));
  const sinO = Math.sin(omega) || 1e-6;
  const pts = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS;
    const s0 = Math.sin((1 - t) * omega) / sinO;
    const s1 = Math.sin(t * omega) / sinO;
    pts.push(a.clone().multiplyScalar(s0).add(b.clone().multiplyScalar(s1)).multiplyScalar(r));
  }
  return pts;
}

function easeInOut(p) {
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
}

function positionAt(pts, p) {
  const f = Math.max(0, Math.min(1, p)) * SEGMENTS;
  const i = Math.min(SEGMENTS - 1, Math.floor(f));
  const k = f - i;
  return pts[i].clone().lerp(pts[i + 1], k);
}

function flat(pts) {
  const out = [];
  for (const p of pts) out.push(p.x, p.y, p.z);
  return out;
}

export class ArcLayer {
  constructor(globe) {
    this.globe = globe;
    this.group = new THREE.Group();
    globe.scene.add(this.group);
    this.arcs = [];
    this.source = null;
    this.materials = [];
    this.highlight = null;
  }

  clear() {
    for (const a of this.arcs) {
      if (a.ground) { a.ground.geometry.dispose(); a.ground.material.dispose(); }
      a.base.geometry.dispose(); a.base.material.dispose();
      a.active.geometry.dispose(); a.active.material.dispose();
    }
    for (const m of this.materials) m.dispose();
    this.group.clear();
    this.arcs = [];
    this.materials = [];
    this.source = null;
  }

  build(result) {
    this.clear();
    const src = result.source;
    const srcVec = latLonToVec3(src.lat, src.lon, R * 1.006);
    const srcUnit = srcVec.clone().normalize();

    // 事件源：常驻光点 + 两道贴身脉冲环
    const srcGroup = new THREE.Group();
    const dot = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.globe.glowTex, color: '#FFF4D6', transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    dot.scale.setScalar(0.085);
    dot.position.copy(srcVec);
    srcGroup.add(dot);
    const rings = [];
    for (let i = 0; i < 2; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.globe.ringTex, color: '#F2DFB4', transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      s.position.copy(srcVec);
      srcGroup.add(s);
      rings.push(s);
    }
    this.group.add(srcGroup);
    this.source = { group: srcGroup, dot, rings, vec: srcVec, unit: srcUnit };

    for (const arc of result.arcs) {
      const market = result.markets.find(m => m.id === arc.marketId);
      const dst = latLonToVec3(market.ref.lat, market.ref.lon, R * 1.006);
      const dstUnit = dst.clone().normalize();
      const omega = Math.acos(Math.max(-1, Math.min(1, srcUnit.dot(dstUnit))));
      const alt = arcAltitude(omega, arc.channel, result.type.primary);
      const pts = arcPoints(srcUnit, dstUnit, alt);
      const ground = surfacePoints(srcUnit, dstUnit, R * 1.003);
      const ch = CHANNELS[arc.channel];
      const color = new THREE.Color(ch.color);

      // 贴地大圆轨迹：始终可见，交代地理关系（每条路径只画一条，避免重叠）
      let groundLine = null, groundMat = null;
      if (arc.channel === result.type.primary) {
        const groundGeo = new LineGeometry();
        groundGeo.setPositions(flat(ground));
        groundMat = new LineMaterial({
          color: color.clone().multiplyScalar(0.7), linewidth: 1.0,
          transparent: true, opacity: 0.11, depthWrite: false
        });
        groundLine = new Line2(groundGeo, groundMat);
      }

      // 潜在路径：尚未传播到的弧段
      const baseGeo = new LineGeometry();
      baseGeo.setPositions(flat(pts));
      const baseMat = new LineMaterial({
        color: color.clone().multiplyScalar(0.8), linewidth: 0.9,
        transparent: true, opacity: 0.07, depthWrite: false
      });
      const base = new Line2(baseGeo, baseMat);

      // 已传播弧段：起点暗、终点亮的顶点渐变
      const actGeo = new LineGeometry();
      actGeo.setPositions(flat(pts));
      const cols = [];
      for (let i = 0; i <= SEGMENTS; i++) {
        const t = i / SEGMENTS;
        const c = color.clone().multiplyScalar(0.45 + 0.65 * t);
        cols.push(c.r, c.g, c.b);
      }
      actGeo.setColors(cols);
      const actMat = new LineMaterial({
        vertexColors: true, linewidth: 1.4,
        transparent: true, opacity: 0, depthWrite: false
      });
      const active = new Line2(actGeo, actMat);
      actGeo.instanceCount = 0;

      if (groundLine) this.group.add(groundLine);
      this.group.add(base, active);
      this.materials.push(baseMat, actMat);
      if (groundMat) this.materials.push(groundMat);

      const head = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.globe.glowTex, color: color.clone().lerp(new THREE.Color('#FFFFFF'), 0.5),
        transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      head.scale.setScalar(0.055);
      this.group.add(head);
      const trail = [];
      for (let i = 1; i <= 6; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.globe.glowTex, color,
          transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        s.scale.setScalar(0.05 - i * 0.006);
        this.group.add(s);
        trail.push(s);
      }
      const flow = [];
      for (let i = 0; i < 2; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.globe.glowTex, color: color.clone().lerp(new THREE.Color('#FFFFFF'), 0.25),
          transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        s.scale.setScalar(0.03);
        this.group.add(s);
        flow.push(s);
      }

      this.arcs.push({
        data: arc, pts, ground: groundLine, base, active, head, trail, flow,
        color, strength: 0, widthActive: 1.4, opacityActive: 0.5,
        flowPhase: Math.random(),
        key: `${arc.marketId}|${arc.channel}`
      });
    }
    this.refresh(result);
    this.resize(this.globe.width, this.globe.height);
  }

  // 只更新强度相关的材质参数，不重建几何（拖动强度滑块时调用）
  refresh(result) {
    const maxC = Math.max(0.05, ...result.arcs.map(a => Math.abs(a.contribution)));
    const byKey = new Map(result.arcs.map(a => [`${a.marketId}|${a.channel}`, a]));
    for (const a of this.arcs) {
      const d = byKey.get(a.key);
      if (d) a.data = d;
      a.strength = Math.min(1, Math.abs(a.data.contribution) / maxC);
      a.widthActive = 1.6 + 1.9 * a.strength;
      a.opacityActive = 0.55 + 0.4 * a.strength;
    }
  }

  resize(w, h) {
    for (const m of this.materials) m.resolution.set(w, h);
  }

  setHighlight(keys) {
    this.highlight = keys && keys.size ? keys : null;
  }

  update(t, clock) {
    if (!this.source) return;
    const src = this.source;
    const pulsing = t > 0.02 && t < 4.4;
    src.rings.forEach((ring, i) => {
      const p = (((clock * 0.55 + i * 0.5) % 1) + 1) % 1;
      ring.scale.setScalar(0.04 + p * 0.2);
      ring.material.opacity = pulsing ? (1 - p) * 0.5 : 0;
    });
    src.dot.material.opacity = 0.78 + 0.18 * Math.sin(clock * 3.2);

    const hlOn = !!this.highlight;
    for (const a of this.arcs) {
      const d = a.data;
      const raw = d.dur <= 0 ? 1 : Math.max(0, Math.min(1, (t - d.start) / d.dur));
      const p = easeInOut(raw);
      const started = t >= d.start;
      const arrived = p >= 1;
      const fade = arrived ? Math.max(0, 1 - (t - d.arrival) / 0.9) : 1;
      const hl = hlOn ? (this.highlight.has(a.key) ? 1.3 : 0.08) : 1;

      if (a.ground) {
        a.ground.material.opacity = 0.11 * (hl > 1 ? 1.6 : hl < 1 ? 0.35 : 1);
        a.ground.visible = a.ground.material.opacity > 0.01;
      }

      a.base.material.opacity = (started ? 0.05 : 0.09) * (hl < 1 ? 0.4 : 1);
      a.base.visible = a.base.material.opacity > 0.008;

      a.active.geometry.instanceCount = Math.max(0, Math.round(p * SEGMENTS));
      const breathe = arrived ? 0.92 + 0.08 * Math.sin(clock * 1.6 + a.flowPhase * 6.28) : 1;
      a.active.material.opacity = (started ? a.opacityActive * (arrived ? 0.7 * breathe : 1) : 0) * hl;
      a.active.material.linewidth = a.widthActive * (hl > 1 ? 1.35 : 1);
      a.active.visible = a.active.material.opacity > 0.01 && a.active.geometry.instanceCount > 0;

      // 光点与拖尾
      const headOp = started && !arrived ? 1 : fade * 0.9;
      const pulse = started && !arrived ? 1 + 0.12 * Math.sin(clock * 9 + a.flowPhase * 6.28) : 1;
      const vis = hl > 1 || !hlOn ? 1 : 0.12;
      a.head.visible = headOp > 0.02;
      a.head.material.opacity = Math.min(1, headOp) * vis;
      a.head.scale.setScalar(0.058 * pulse);
      a.head.position.copy(positionAt(a.pts, p));
      a.trail.forEach((s, i) => {
        const tp = p - (i + 1) * 0.018;
        s.visible = started && tp > 0 && headOp > 0.02;
        s.material.opacity = Math.max(0, (headOp - i * 0.11) * 0.8) * vis;
        if (s.visible) s.position.copy(positionAt(a.pts, tp));
      });

      // 到达后的缓慢流动微光
      a.flow.forEach((s, i) => {
        if (!arrived || hl < 1) { s.visible = false; return; }
        const fp = (((clock * 0.16 + a.flowPhase + i * 0.5) % 1) + 1) % 1;
        s.visible = true;
        s.position.copy(positionAt(a.pts, fp));
        s.material.opacity = Math.sin(Math.PI * fp) * 0.42 * (hl > 1 ? 1.2 : 1);
      });
    }
  }
}
