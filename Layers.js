import React, { memo, useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Path, Pattern, Rect, Line } from 'react-native-svg';
import { arrowHeadPath, edgePoint, smoothPath } from '../services/geometry';

// ---------------------------------------------------------------------------
// Camadas de SVG que ficam atrás/na frente dos post-its. Todas recebem a
// câmera (x, y, k) e desenham em coordenadas do mundo dentro de um <G>.
// ---------------------------------------------------------------------------

// Fundo: pontos, grade ou liso. Acompanha o zoom e a posição da câmera.
export const GridBackground = memo(function GridBackground({ camera, kind, color, width, height }) {
  if (kind === 'liso') return null;
  let step = 40 * camera.k;
  while (step < 18) step *= 2;
  const ox = ((camera.x % step) + step) % step;
  const oy = ((camera.y % step) + step) % step;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height}>
        <Defs>
          <Pattern id="grid" x={ox} y={oy} width={step} height={step} patternUnits="userSpaceOnUse">
            {kind === 'grade' ? (
              <>
                <Line x1="0" y1="0" x2={step} y2="0" stroke={color} strokeWidth="1" />
                <Line x1="0" y1="0" x2="0" y2={step} stroke={color} strokeWidth="1" />
              </>
            ) : (
              <Circle cx="1.5" cy="1.5" r="1.5" fill={color} />
            )}
          </Pattern>
        </Defs>
        <Rect x="0" y="0" width={width} height={height} fill="url(#grid)" />
      </Svg>
    </View>
  );
});

// Um traço desenhado (memo: só redesenha se o traço mudar).
export const StrokeShape = memo(function StrokeShape({ stroke }) {
  const { tool, points, color, width } = stroke;
  if (!points || !points.length) return null;
  const a = points[0];
  const b = points[points.length - 1];

  if (tool === 'rect') {
    return (
      <Rect
        x={Math.min(a[0], b[0])}
        y={Math.min(a[1], b[1])}
        width={Math.abs(b[0] - a[0])}
        height={Math.abs(b[1] - a[1])}
        stroke={color}
        strokeWidth={width}
        strokeLinejoin="round"
        fill="none"
      />
    );
  }
  if (tool === 'ellipse') {
    return (
      <Ellipse
        cx={(a[0] + b[0]) / 2}
        cy={(a[1] + b[1]) / 2}
        rx={Math.abs(b[0] - a[0]) / 2}
        ry={Math.abs(b[1] - a[1]) / 2}
        stroke={color}
        strokeWidth={width}
        fill="none"
      />
    );
  }
  if (tool === 'line' || tool === 'arrow') {
    return (
      <>
        <Path d={`M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}`} stroke={color} strokeWidth={width} strokeLinecap="round" fill="none" />
        {tool === 'arrow' && (
          <Path
            d={arrowHeadPath(a[0], a[1], b[0], b[1], 10 + width * 2.2)}
            stroke={color}
            strokeWidth={width}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        )}
      </>
    );
  }
  // caneta e marca-texto (mão livre)
  const marker = tool === 'marker';
  return (
    <Path
      d={smoothPath(points)}
      stroke={color}
      strokeWidth={marker ? width * 3.5 : width}
      strokeOpacity={marker ? 0.38 : 1}
      strokeLinecap={marker ? 'butt' : 'round'}
      strokeLinejoin="round"
      fill="none"
    />
  );
});

// Camada de cima: todos os traços + o traço que está sendo desenhado agora.
export const StrokesLayer = memo(function StrokesLayer({ camera, strokes, draft, width, height }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height}>
        <G transform={`translate(${camera.x} ${camera.y}) scale(${camera.k})`}>
          {strokes.map((s) => (
            <StrokeShape key={s.id} stroke={s} />
          ))}
          {draft ? <StrokeShape stroke={draft} /> : null}
        </G>
      </Svg>
    </View>
  );
});

// Camada de baixo: ligações (linhas e setas) entre post-its.
export const LinksLayer = memo(function LinksLayer({ camera, elements, selectedId, accent, width, height }) {
  const items = useMemo(() => {
    const byId = {};
    elements.forEach((e) => {
      if (e.type !== 'link' && e.type !== 'stroke') byId[e.id] = e;
    });
    return elements
      .filter((e) => e.type === 'link' && byId[e.from] && byId[e.to])
      .map((l) => ({ link: l, from: byId[l.from], to: byId[l.to] }));
  }, [elements]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height}>
        <G transform={`translate(${camera.x} ${camera.y}) scale(${camera.k})`}>
          {items.map(({ link, from, to }) => {
            const c1 = { x: to.x + to.w / 2, y: to.y + to.h / 2 };
            const c0 = { x: from.x + from.w / 2, y: from.y + from.h / 2 };
            const p1 = edgePoint(from, c1.x, c1.y);
            const p2 = edgePoint(to, c0.x, c0.y);
            const active = selectedId === link.from || selectedId === link.to;
            const col = active ? accent : link.color || '#2B2622';
            return (
              <G key={link.id}>
                <Path
                  d={`M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`}
                  stroke={col}
                  strokeWidth={active ? 3.5 : 3}
                  strokeLinecap="round"
                  fill="none"
                />
                {link.style === 'arrow' && (
                  <Path
                    d={arrowHeadPath(p1.x, p1.y, p2.x, p2.y, 16)}
                    stroke={col}
                    strokeWidth={active ? 3.5 : 3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                )}
              </G>
            );
          })}
        </G>
      </Svg>
    </View>
  );
});
