import React, { useRef } from 'react';
import { PanResponder, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NoteView, FrameView, ImageView } from './NoteView';
import { useTheme } from '../contexts/SettingsContext';

// Margem extra ao redor do elemento: aumenta a área de toque e dá espaço
// para a alça de redimensionar (no Android, toques fora do pai não chegam).
const PAD = 14;
const HANDLE = 28;

const MIN = {
  note: { w: 90, h: 70 },
  frame: { w: 180, h: 130 },
  image: { w: 60, h: 40 },
};

// ---------------------------------------------------------------------------
// Envolve um elemento da mesa (post-it, moldura ou imagem) e cuida dos gestos:
//  - arrastar para mover (frames levam os post-its de dentro junto)
//  - toque para selecionar / ligar (modo Conectar)
//  - toque duplo para editar
//  - alça no canto para redimensionar
// A posição na tela é calculada a partir da câmera, e o conteúdo é escalado.
// ---------------------------------------------------------------------------
export default function ElementView({
  el,
  camera,
  tool,
  selected,
  connectSource,
  dimmed,
  category,
  actions,
  onEdit,
}) {
  const t = useTheme();
  const live = useRef({});
  live.current = { el, camera, tool, actions, onEdit };
  const g = useRef({ moved: false, start: { x: 0, y: 0 }, group: null, lastTap: 0 }).current;
  const rs = useRef({ w: 0, h: 0 }).current;

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => ['select', 'connect'].includes(live.current.tool),
      onMoveShouldSetPanResponder: () => ['select', 'connect'].includes(live.current.tool),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const { el: e, tool: tl, actions: a } = live.current;
        g.moved = false;
        g.group = null;
        g.start = { x: e.x, y: e.y };
        if (tl === 'select') a.select(e.id);
      },
      onPanResponderMove: (evt, gs) => {
        const { el: e, camera: cam, tool: tl, actions: a } = live.current;
        if (tl !== 'select') return;
        if (!g.moved) {
          if (Math.hypot(gs.dx, gs.dy) < 5) return;
          g.moved = true;
          a.snapshot();
          if (e.type === 'frame') {
            // Tudo cujo centro está dentro da moldura anda junto com ela.
            g.group = a
              .getState()
              .elements.filter(
                (o) =>
                  (o.type === 'note' || o.type === 'image') &&
                  o.x + o.w / 2 >= e.x &&
                  o.x + o.w / 2 <= e.x + e.w &&
                  o.y + o.h / 2 >= e.y &&
                  o.y + o.h / 2 <= e.y + e.h
              )
              .map((o) => ({ id: o.id, x: o.x, y: o.y }));
          }
        }
        const dx = gs.dx / cam.k;
        const dy = gs.dy / cam.k;
        if (g.group) {
          const map = { [e.id]: { x: g.start.x + dx, y: g.start.y + dy } };
          g.group.forEach((o) => (map[o.id] = { x: o.x + dx, y: o.y + dy }));
          a.setPositions(map);
        } else {
          a.patch(e.id, { x: g.start.x + dx, y: g.start.y + dy });
        }
      },
      onPanResponderRelease: () => {
        if (g.moved) return;
        const { el: e, tool: tl, actions: a, onEdit: edit } = live.current;
        if (tl === 'connect') {
          const from = a.getState().connectFrom;
          if (!from) {
            a.select(e.id);
            a.setConnectFrom(e.id);
          } else if (from === e.id) {
            a.setConnectFrom(null);
          } else {
            a.toggleLink(from, e.id);
          }
          return;
        }
        const now = Date.now();
        if (now - g.lastTap < 380 && e.type !== 'image') edit(e.id);
        g.lastTap = now;
      },
    })
  ).current;

  const resize = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const { el: e, actions: a } = live.current;
        a.snapshot();
        rs.w = e.w;
        rs.h = e.h;
      },
      onPanResponderMove: (evt, gs) => {
        const { el: e, camera: cam, actions: a } = live.current;
        const min = MIN[e.type] || MIN.note;
        const w = Math.max(min.w, rs.w + gs.dx / cam.k);
        const h = e.type === 'image' ? w * (rs.h / rs.w) : Math.max(min.h, rs.h + gs.dy / cam.k);
        a.patch(e.id, { w, h });
      },
    })
  ).current;

  const k = camera.k;
  const sw = el.w * k;
  const sh = el.h * k;
  const isFrame = el.type === 'frame';

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: el.x * k + camera.x - PAD,
        top: el.y * k + camera.y - PAD,
        width: sw + PAD * 2,
        height: sh + PAD * 2,
        opacity: dimmed ? 0.18 : 1,
      }}
    >
      <View
        pointerEvents="box-none"
        {...(isFrame ? {} : pan.panHandlers)}
        style={{ position: 'absolute', left: PAD, top: PAD, width: sw, height: sh }}
      >
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            left: (sw - el.w) / 2,
            top: (sh - el.h) / 2,
            width: el.w,
            height: el.h,
            transform: [{ scale: k }],
          }}
        >
          {el.type === 'note' && <NoteView el={el} category={category} actions={actions} />}
          {el.type === 'frame' && <FrameView el={el} handlers={pan.panHandlers} />}
          {el.type === 'image' && <ImageView el={el} />}
        </View>

        {(selected || connectSource) && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: -4,
              top: -4,
              right: -4,
              bottom: -4,
              borderWidth: connectSource ? 3.5 : 2.5,
              borderColor: t.accent,
              borderStyle: connectSource ? 'dashed' : 'solid',
              borderRadius: isFrame ? 22 : 12,
            }}
          />
        )}
      </View>

      {selected && tool === 'select' && (
        <View
          {...resize.panHandlers}
          style={{
            position: 'absolute',
            left: PAD + sw - HANDLE / 2,
            top: PAD + sh - HANDLE / 2,
            width: HANDLE,
            height: HANDLE,
            borderRadius: HANDLE / 2,
            backgroundColor: t.accent,
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'nwse-resize',
          }}
        >
          <Ionicons name="resize" size={15} color={t.accentInk} />
        </View>
      )}
    </View>
  );
}
