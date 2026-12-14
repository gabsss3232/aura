import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { IconButton } from './Buttons';
import ColorSwatches from './ColorSwatches';
import { useTheme } from '../contexts/SettingsContext';
import { PEN_COLORS } from '../colors';
import { FONT, RADIUS, shadow } from '../styles';

const WIDTHS = [2, 4, 8, 14];

const SHAPES = [
  { tool: 'line', icon: 'remove-outline', label: 'Linha' },
  { tool: 'arrow', icon: 'arrow-forward-outline', label: 'Seta' },
  { tool: 'rect', icon: 'square-outline', label: 'Retângulo' },
  { tool: 'ellipse', icon: 'ellipse-outline', label: 'Elipse' },
];

const DRAWING = ['pen', 'marker', 'line', 'arrow', 'rect', 'ellipse'];

// ---------------------------------------------------------------------------
// Barra de ferramentas inferior. Fica pequena: cada botão faz uma coisa e as
// opções de cor/espessura só aparecem quando uma ferramenta de desenho está ativa.
// ---------------------------------------------------------------------------
export default function Toolbar({ tool, penColor, penWidth, onTool, onPen, onAddNote, onAddFrame, onAddImage, onMedia }) {
  const t = useTheme();
  const [shapesOpen, setShapesOpen] = useState(false);
  const shapeActive = SHAPES.find((s) => s.tool === tool);
  const showOptions = DRAWING.includes(tool);

  const pick = (name) => {
    setShapesOpen(false);
    onTool(name);
  };

  return (
    <View pointerEvents="box-none" style={styles.wrap}>
      {shapesOpen && (
        <View style={[styles.pop, { backgroundColor: t.surface, borderColor: t.line }, shadow(2)]}>
          {SHAPES.map((s) => (
            <Pressable
              key={s.tool}
              onPress={() => pick(s.tool)}
              style={[styles.shapeBtn, tool === s.tool && { backgroundColor: t.accent }]}
            >
              <Ionicons name={s.icon} size={20} color={tool === s.tool ? t.accentInk : t.ink} />
              <Text style={[styles.shapeText, { color: tool === s.tool ? t.accentInk : t.ink }]}>{s.label}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {showOptions && (
        <View style={[styles.options, { backgroundColor: t.surface, borderColor: t.line }, shadow(2)]}>
          <ColorSwatches colors={PEN_COLORS} value={penColor} onChange={(c) => onPen({ color: c })} size={26} />
          <View style={styles.widths}>
            {WIDTHS.map((w) => (
              <Pressable
                key={w}
                onPress={() => onPen({ width: w })}
                accessibilityLabel={`Espessura ${w}`}
                style={[styles.widthBtn, penWidth === w && { backgroundColor: t.surfaceAlt, borderColor: t.accent }]}
              >
                <View style={{ width: 22, height: Math.min(w, 14), borderRadius: 7, backgroundColor: t.ink }} />
              </Pressable>
            ))}
          </View>
        </View>
      )}

      <View style={[styles.bar, { backgroundColor: t.surface, borderColor: t.line }, shadow(2)]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.barInner}>
          <IconButton name="hand-left-outline" label="Mover e selecionar" active={tool === 'select'} onPress={() => pick('select')} />
          <Divider />
          <IconButton name="document-text-outline" label="Novo post-it" onPress={onAddNote} />
          <IconButton name="albums-outline" label="Nova moldura (grupo)" onPress={onAddFrame} />
          <IconButton name="link-outline" label="Conectar post-its" active={tool === 'connect'} onPress={() => pick('connect')} />
          <Divider />
          <IconButton name="pencil" label="Caneta" active={tool === 'pen'} onPress={() => pick('pen')} />
          <IconButton name="brush" label="Marca-texto" active={tool === 'marker'} onPress={() => pick('marker')} />
          <IconButton
            name={shapeActive ? shapeActive.icon : 'shapes-outline'}
            label="Formas"
            active={!!shapeActive}
            onPress={() => setShapesOpen((o) => !o)}
          />
          <IconButton name="backspace-outline" label="Borracha" active={tool === 'eraser'} onPress={() => pick('eraser')} />
          <Divider />
          <IconButton name="image-outline" label="Inserir imagem" onPress={onAddImage} />
          <IconButton name="musical-notes" label="Música e vídeo" onPress={onMedia} />
        </ScrollView>
      </View>
    </View>
  );
}

const Divider = () => {
  const t = useTheme();
  return <View style={{ width: 1, height: 24, backgroundColor: t.line, marginHorizontal: 4 }} />;
};

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 14,
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  bar: {
    maxWidth: '100%',
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 6,
  },
  barInner: { alignItems: 'center', paddingVertical: 6 },
  options: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    padding: 10,
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 8,
    maxWidth: '100%',
  },
  widths: { flexDirection: 'row', gap: 6 },
  widthBtn: {
    width: 36,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  pop: {
    flexDirection: 'row',
    padding: 6,
    gap: 4,
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 8,
  },
  shapeBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, height: 38, borderRadius: 19 },
  shapeText: { fontFamily: FONT, fontSize: 13, fontWeight: '600', marginLeft: 6 },
});
