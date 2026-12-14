// Funções de geometria usadas pela mesa. Coordenadas "do mundo" são as da
// mesa (infinita); coordenadas "da tela" dependem do zoom e da posição.

export const MIN_ZOOM = 0.15;
export const MAX_ZOOM = 4;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const worldToScreen = (cam, x, y) => ({ x: x * cam.k + cam.x, y: y * cam.k + cam.y });
export const screenToWorld = (cam, x, y) => ({ x: (x - cam.x) / cam.k, y: (y - cam.y) / cam.k });

// Aplica um zoom mantendo fixo o ponto (px, py) da tela, como em mapas.
export function zoomAt(cam, factor, px, py) {
  const k = clamp(cam.k * factor, MIN_ZOOM, MAX_ZOOM);
  const f = k / cam.k;
  return { k, x: px - (px - cam.x) * f, y: py - (py - cam.y) * f };
}

// Ponto em que a reta do centro do retângulo até (tx, ty) cruza a borda.
export function edgePoint(r, tx, ty) {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const dx = tx - cx;
  const dy = ty - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const sx = dx !== 0 ? r.w / 2 / Math.abs(dx) : Infinity;
  const sy = dy !== 0 ? r.h / 2 / Math.abs(dy) : Infinity;
  const s = Math.min(sx, sy);
  return { x: cx + dx * s, y: cy + dy * s };
}

// Caminho SVG das duas "asas" de uma ponta de seta em (x2, y2).
export function arrowHeadPath(x1, y1, x2, y2, size = 16) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const a1 = ang + Math.PI - 0.45;
  const a2 = ang + Math.PI + 0.45;
  const p1 = { x: x2 + size * Math.cos(a1), y: y2 + size * Math.sin(a1) };
  const p2 = { x: x2 + size * Math.cos(a2), y: y2 + size * Math.sin(a2) };
  return `M ${p1.x} ${p1.y} L ${x2} ${y2} L ${p2.x} ${p2.y}`;
}

// Traço à mão livre -> caminho suave (curvas quadráticas pelos pontos médios).
export function smoothPath(points) {
  if (!points.length) return '';
  if (points.length === 1) {
    const [x, y] = points[0];
    return `M ${x} ${y} L ${x + 0.01} ${y}`;
  }
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i][0] + points[i + 1][0]) / 2;
    const my = (points[i][1] + points[i + 1][1]) / 2;
    d += ` Q ${points[i][0]} ${points[i][1]} ${mx} ${my}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last[0]} ${last[1]}`;
  return d;
}

// Distância de um ponto a um segmento.
export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// Contorno de qualquer traço como lista de pontos (usado pela borracha).
export function strokeOutline(s) {
  const pts = s.points;
  if (s.tool === 'rect' && pts.length >= 2) {
    const [a, b] = [pts[0], pts[pts.length - 1]];
    return [a, [b[0], a[1]], b, [a[0], b[1]], a];
  }
  if (s.tool === 'ellipse' && pts.length >= 2) {
    const [a, b] = [pts[0], pts[pts.length - 1]];
    const cx = (a[0] + b[0]) / 2;
    const cy = (a[1] + b[1]) / 2;
    const rx = Math.abs(b[0] - a[0]) / 2;
    const ry = Math.abs(b[1] - a[1]) / 2;
    const out = [];
    for (let i = 0; i <= 32; i++) {
      const t = (i / 32) * Math.PI * 2;
      out.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]);
    }
    return out;
  }
  if ((s.tool === 'line' || s.tool === 'arrow') && pts.length >= 2) {
    return [pts[0], pts[pts.length - 1]];
  }
  return pts;
}

// O ponto (wx, wy) está a menos de "radius" do traço?
export function strokeHit(s, wx, wy, radius) {
  const o = strokeOutline(s);
  const r = radius + (s.width || 2) / 2;
  if (o.length === 1) return Math.hypot(wx - o[0][0], wy - o[0][1]) <= r;
  for (let i = 0; i < o.length - 1; i++) {
    if (distToSegment(wx, wy, o[i][0], o[i][1], o[i + 1][0], o[i + 1][1]) <= r) return true;
  }
  return false;
}

// Reduz pontos muito próximos para o traço não ficar pesado.
export function simplify(points, minDist) {
  if (points.length < 3) return points;
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const p = out[out.length - 1];
    if (Math.hypot(points[i][0] - p[0], points[i][1] - p[1]) >= minDist) out.push(points[i]);
  }
  out.push(points[points.length - 1]);
  return out;
}

// Caixa que contém todos os elementos (para "enquadrar tudo").
export function boundsOf(elements) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const e of elements) {
    if (e.type === 'link') continue;
    if (e.type === 'stroke') {
      for (const p of e.points) {
        minX = Math.min(minX, p[0]);
        minY = Math.min(minY, p[1]);
        maxX = Math.max(maxX, p[0]);
        maxY = Math.max(maxY, p[1]);
      }
    } else {
      minX = Math.min(minX, e.x);
      minY = Math.min(minY, e.y);
      maxX = Math.max(maxX, e.x + e.w);
      maxY = Math.max(maxY, e.y + e.h);
    }
  }
  if (minX === Infinity) return null;
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}
