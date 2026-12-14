import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Text, View, StyleSheet } from 'react-native';
import { useBoard } from '../contexts/BoardContext';
import { useSettings } from '../contexts/SettingsContext';
import ElementView from './ElementView';
import { GridBackground, LinksLayer, StrokesLayer } from './Layers';
import { MAX_ZOOM, MIN_ZOOM, clamp, screenToWorld, simplify, strokeHit, zoomAt } from '../services/geometry';
import { FONT } from '../styles';

const DRAW_TOOLS = ['pen', 'marker', 'line', 'arrow', 'rect', 'ellipse'];
const SHAPE_TOOLS = ['line', 'arrow', 'rect', 'ellipse'];

// ---------------------------------------------------------------------------
// A mesa em si: uma área infinita. Esta View recebe os gestos "do fundo":
//   - arrastar com 1 dedo/mouse  -> mover a mesa
//   - pinça com 2 dedos          -> zoom (roda do mouse na Web)
//   - ferramentas de desenho     -> traçar; borracha -> apagar traços
//   - toque duplo no fundo       -> novo post-it
// Os elementos (post-its etc.) cuidam dos próprios gestos em ElementView.
// ---------------------------------------------------------------------------
export default function BoardCanvas({ onEdit, onSize }) {
  const b = useBoard();
  const { actions } = b;
  const { theme: t, background } = useSettings();

  const [size, setSize] = useState({ w: 0, h: 0 });
  const [draft, setDraft] = useState(null);
  const box = useRef(null);
  const origin = useRef({ x: 0, y: 0 });
  const live = useRef({});
  live.current = { b, size, onEdit };

  const g = useRef({
    mode: null,
    startCam: null,
    startTouch: { x: 0, y: 0 },
    pinch: null,
    pinched: false,
    points: [],
    lastTap: 0,
    lastTapPos: { x: 0, y: 0 },
  }).current;

  const measure = () => {
    if (box.current && box.current.measureInWindow) {
      box.current.measureInWindow((x, y) => {
        origin.current = { x: x || 0, y: y || 0 };
      });
    }
  };

  const pt = (e, idx = 0) => {
    const n = e.nativeEvent;
    const tc = (n.touches && n.touches[idx]) || (n.changedTouches && n.changedTouches[idx]) || n;
    return { x: tc.pageX - origin.current.x, y: tc.pageY - origin.current.y };
  };

  const makeDraft = (points) => {
    const { b: s } = live.current;
    return { id: 'draft', tool: s.tool, color: s.penColor, width: s.penWidth, points };
  };

  const eraseAt = (p) => {
    const { b: s } = live.current;
    const w = screenToWorld(s.camera, p.x, p.y);
    const r = 14 / s.camera.k;
    const hit = s.elements.filter((e) => e.type === 'stroke' && strokeHit(e, w.x, w.y, r)).map((e) => e.id);
    if (hit.length) actions.removeMany(hit);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,

      onPanResponderGrant: (e) => {
        measure();
        const { b: s } = live.current;
        const p = pt(e);
        g.pinch = null;
        g.pinched = false;
        g.startTouch = p;
        g.startCam = { ...s.camera };
        if (s.tool === 'eraser') {
          g.mode = 'erase';
          eraseAt(p);
        } else if (DRAW_TOOLS.includes(s.tool)) {
          g.mode = 'draw';
          const w = screenToWorld(s.camera, p.x, p.y);
          g.points = [[w.x, w.y]];
          setDraft(makeDraft(g.points));
        } else {
          g.mode = 'pan';
        }
      },

      onPanResponderMove: (e) => {
        const { b: s } = live.current;
        const touches = e.nativeEvent.touches || [];

        // ----- Pinça: zoom + mover com dois dedos -----
        if (touches.length >= 2) {
          const a = pt(e, 0);
          const c = pt(e, 1);
          const d = Math.hypot(a.x - c.x, a.y - c.y) || 1;
          const mid = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 };
          if (!g.pinch) {
            g.pinch = { d0: d, cam0: { ...s.camera }, mid0: mid };
            g.pinched = true;
            g.points = [];
            setDraft(null);
            return;
          }
          const { d0, cam0, mid0 } = g.pinch;
          const k = clamp(cam0.k * (d / d0), MIN_ZOOM, MAX_ZOOM);
          const wx = (mid0.x - cam0.x) / cam0.k;
          const wy = (mid0.y - cam0.y) / cam0.k;
          actions.setCamera({ k, x: mid.x - wx * k, y: mid.y - wy * k });
          return;
        }

        // Um dedo voltou a ficar sozinho depois da pinça: recomeça movendo a mesa.
        if (g.pinch) {
          g.pinch = null;
          g.mode = 'pan';
          g.startTouch = pt(e);
          g.startCam = { ...s.camera };
          return;
        }

        const p = pt(e);

        if (g.mode === 'pan') {
          actions.setCamera({
            ...g.startCam,
            x: g.startCam.x + (p.x - g.startTouch.x),
            y: g.startCam.y + (p.y - g.startTouch.y),
          });
        } else if (g.mode === 'erase') {
          eraseAt(p);
        } else if (g.mode === 'draw') {
          const w = screenToWorld(s.camera, p.x, p.y);
          if (SHAPE_TOOLS.includes(s.tool)) {
            g.points = [g.points[0], [w.x, w.y]];
          } else {
            const last = g.points[g.points.length - 1];
            if (Math.hypot(w.x - last[0], w.y - last[1]) * s.camera.k < 2) return;
            g.points = [...g.points, [w.x, w.y]];
          }
          setDraft(makeDraft(g.points));
        }
      },

      onPanResponderRelease: (e) => {
        const { b: s, onEdit: edit } = live.current;
        if (g.mode === 'draw' && !g.pinched && g.points.length) {
          const isShape = SHAPE_TOOLS.includes(s.tool);
          const a = g.points[0];
          const z = g.points[g.points.length - 1];
          const moved = Math.hypot(z[0] - a[0], z[1] - a[1]) * s.camera.k;
          if (!isShape || moved > 6) {
            actions.addStroke({
              tool: s.tool,
              color: s.penColor,
              width: s.penWidth,
              points: isShape ? [a, z] : simplify(g.points, 1 / s.camera.k),
            });
          }
        }
        setDraft(null);
        g.points = [];

        // Toque no fundo: tira a seleção; toque duplo cria um post-it.
        if (g.mode === 'pan' && !g.pinched) {
          const p = g.startTouch;
          const cam = s.camera;
          const moved = Math.hypot(cam.x - g.startCam.x, cam.y - g.startCam.y);
          if (moved < 6) {
            const now = Date.now();
            const near = Math.hypot(p.x - g.lastTapPos.x, p.y - g.lastTapPos.y) < 30;
            if (s.tool === 'select' && now - g.lastTap < 380 && near) {
              const w = screenToWorld(cam, p.x, p.y);
              const id = actions.addNote(w.x, w.y);
              edit(id);
              g.lastTap = 0;
            } else {
              actions.select(null);
              g.lastTap = now;
              g.lastTapPos = p;
            }
          }
        }
        g.mode = null;
        g.pinch = null;
      },
    })
  ).current;

  // Web: roda do mouse = zoom no ponto do cursor; trackpad (dois dedos) = mover.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = box.current;
    if (!node || !node.addEventListener) return;
    const onWheel = (ev) => {
      ev.preventDefault();
      const { b: s } = live.current;
      const rect = node.getBoundingClientRect();
      const px = ev.clientX - rect.left;
      const py = ev.clientY - rect.top;
      const mouseWheel = ev.deltaMode !== 0 || (ev.deltaX === 0 && Math.abs(ev.deltaY) >= 50);
      if (ev.ctrlKey || ev.metaKey || mouseWheel) {
        const speed = ev.ctrlKey ? 0.01 : 0.0016;
        actions.setCamera(zoomAt(s.camera, Math.exp(-ev.deltaY * speed), px, py));
      } else {
        actions.setCamera({ ...s.camera, x: s.camera.x - ev.deltaX, y: s.camera.y - ev.deltaY });
      }
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, [actions]);

  const { camera, elements, tool } = b;
  const drawing = DRAW_TOOLS.includes(tool) || tool === 'eraser';

  // Só desenha o que aparece na tela (mais fluido com muitos elementos).
  const visible = useMemo(() => {
    const m = 120;
    const inView = (e) => {
      const x = e.x * camera.k + camera.x;
      const y = e.y * camera.k + camera.y;
      return x < size.w + m && y < size.h + m && x + e.w * camera.k > -m && y + e.h * camera.k > -m;
    };
    const boxes = elements.filter((e) => e.type === 'note' || e.type === 'frame' || e.type === 'image');
    const ok = size.w ? boxes.filter((e) => inView(e) || e.id === b.selectedId) : boxes;
    return [...ok.filter((e) => e.type === 'frame'), ...ok.filter((e) => e.type !== 'frame')];
  }, [elements, camera, size, b.selectedId]);

  const strokes = useMemo(() => elements.filter((e) => e.type === 'stroke'), [elements]);
  const catById = useMemo(() => {
    const m = {};
    b.categories.forEach((c) => (m[c.id] = c));
    return m;
  }, [b.categories]);

  const cursor = tool === 'eraser' ? 'cell' : DRAW_TOOLS.includes(tool) ? 'crosshair' : 'grab';
  const empty = !elements.some((e) => e.type !== 'link');

  return (
    <View
      ref={box}
      {...pan.panHandlers}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize({ w: width, h: height });
        onSize && onSize({ w: width, h: height });
        measure();
      }}
      style={[styles.board, { backgroundColor: t.desk, cursor, touchAction: 'none', userSelect: 'none' }]}
    >
      <GridBackground camera={camera} kind={background} color={t.dots} width={size.w} height={size.h} />
      <LinksLayer camera={camera} elements={elements} selectedId={b.selectedId} accent={t.accent} width={size.w} height={size.h} />

      <View pointerEvents={drawing ? 'none' : 'box-none'} style={StyleSheet.absoluteFill}>
        {visible.map((el) => (
          <ElementView
            key={el.id}
            el={el}
            camera={camera}
            tool={tool}
            selected={b.selectedId === el.id}
            connectSource={b.connectFrom === el.id}
            dimmed={!!b.focusCategory && el.type === 'note' && el.categoryId !== b.focusCategory}
            category={el.type === 'note' && el.categoryId ? catById[el.categoryId] : null}
            actions={actions}
            onEdit={onEdit}
          />
        ))}
      </View>

      <StrokesLayer camera={camera} strokes={strokes} draft={draft} width={size.w} height={size.h} />

      {empty && size.w > 0 && (
        <View pointerEvents="none" style={styles.hint}>
          <Text style={[styles.hintTitle, { color: t.ink }]}>Sua mesa está vazia</Text>
          <Text style={[styles.hintText, { color: t.inkSoft }]}>
            Toque duas vezes no fundo para criar um post-it, ou use a barra de baixo para desenhar, agrupar e
            colocar imagens.
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  board: { flex: 1, overflow: 'hidden' },
  hint: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: 40 },
  hintTitle: { fontFamily: FONT, fontSize: 20, fontWeight: '800', marginBottom: 6, textAlign: 'center' },
  hintText: { fontFamily: FONT, fontSize: 14, lineHeight: 20, textAlign: 'center', maxWidth: 360 },
});
