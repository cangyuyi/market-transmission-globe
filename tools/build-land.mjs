// 把 Natural Earth 1:50m land (public domain) 处理成紧凑的 JS 模块
// - 丢弃面积极小的碎屑岛屿
// - Douglas-Peucker 简化（容差约 0.03°，在全球尺度下不可见）
// - 坐标保留 2 位小数
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const src = path.join(root, 'data/ne_50m_land.geojson');
const out = path.join(root, 'src/data/land.js');

const MIN_AREA = 0.02; // 平方度
const TOL = 0.03;

const gj = JSON.parse(fs.readFileSync(src, 'utf8'));

function ringArea(r) {
  let a = 0;
  for (let i = 0; i < r.length - 1; i++) {
    a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1];
  }
  return Math.abs(a / 2);
}

function perpDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const x = a[0] + t * dx, y = a[1] + t * dy;
  return Math.hypot(p[0] - x, p[1] - y);
}

function dp(points, tol) {
  if (points.length < 3) return points.slice();
  const keep = new Uint8Array(points.length);
  keep[0] = 1; keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    let maxD = 0, idx = -1;
    for (let i = s + 1; i < e; i++) {
      const d = perpDist(points[i], points[s], points[e]);
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > tol && idx > 0) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  const res = [];
  for (let i = 0; i < points.length; i++) if (keep[i]) res.push(points[i]);
  return res;
}

function simplifyRing(r) {
  // 闭合环：拆成两段分别简化
  if (r.length < 8) return r.map(p => [p[0], p[1]]);
  let far = 0, fd = -1;
  for (let i = 1; i < r.length - 1; i++) {
    const d = Math.hypot(r[i][0] - r[0][0], r[i][1] - r[0][1]);
    if (d > fd) { fd = d; far = i; }
  }
  const a = dp(r.slice(0, far + 1), TOL);
  const b = dp(r.slice(far), TOL);
  return a.slice(0, -1).concat(b);
}

const polygons = [];
let keptPts = 0, keptRings = 0;

for (const f of gj.features) {
  const gm = f.geometry;
  const polys = gm.type === 'Polygon' ? [gm.coordinates] : gm.coordinates;
  for (const poly of polys) {
    const rings = [];
    poly.forEach((ring, ri) => {
      const area = ringArea(ring);
      if (ri === 0 && area < MIN_AREA) return;
      if (ri > 0 && area < MIN_AREA * 0.5) return;
      const simp = simplifyRing(ring);
      const flat = [];
      let last = null;
      for (const p of simp) {
        const x = Math.round(p[0] * 100) / 100, y = Math.round(p[1] * 100) / 100;
        if (last && last[0] === x && last[1] === y) continue;
        flat.push(x, y);
        last = [x, y];
      }
      if (flat.length < 8) return;
      rings.push(flat);
      keptPts += flat.length / 2;
      keptRings++;
    });
    if (rings.length) polygons.push(rings);
  }
}

const body = polygons.map(p => '[' + p.map(r => '[' + r.join(',') + ']').join(',') + ']').join(',\n');
const js = `// 自动生成，请勿手改。来源：Natural Earth 1:50m Land（公有领域）
// https://www.naturalearthdata.com/downloads/50m-physical-vectors/
// 每个元素为一个多边形：[外环, 洞...]，环为 [lon,lat,lon,lat,...] 扁平数组
export const LAND_POLYGONS = [
${body}
];
`;
fs.writeFileSync(out, js);
console.log('polygons', polygons.length, 'rings', keptRings, 'points', keptPts, 'size', (js.length / 1024).toFixed(0) + 'KB');
