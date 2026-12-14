import React, { memo } from 'react';
import { Image, Pressable, Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NOTE_INK } from '../colors';
import { FONT, shadow } from '../styles';

// Raio do canto conforme a forma escolhida.
export const shapeRadius = (shape, w, h) => {
  if (shape === 'circulo') return Math.min(w, h) / 2;
  if (shape === 'arredondado') return 30;
  return 6;
};

// ---------------------------------------------------------------------------
// Post-it. É memo: só redesenha quando o próprio elemento muda, então mover a
// câmera (pan/zoom) não obriga a refazer o texto de todos os post-its.
// ---------------------------------------------------------------------------
export const NoteView = memo(function NoteView({ el, category, actions }) {
  const { w, h, color, shape, title, text, items = [] } = el;
  const round = shape === 'circulo';
  const pad = round ? Math.round(Math.min(w, h) * 0.17) : 12;
  const empty = !title && !text && items.length === 0;

  const toggle = (itemId) => {
    actions.snapshot();
    actions.patch(el.id, { items: items.map((i) => (i.id === itemId ? { ...i, done: !i.done } : i)) });
  };

  return (
    <View
      style={[
        {
          width: w,
          height: h,
          backgroundColor: color,
          borderRadius: shapeRadius(shape, w, h),
          padding: pad,
          overflow: 'hidden',
          justifyContent: round ? 'center' : 'flex-start',
        },
        shadow(1),
      ]}
    >
      {empty ? (
        <Text style={[styles.placeholder, round && { textAlign: 'center' }]}>Toque duas vezes para escrever</Text>
      ) : null}
      {title ? (
        <Text style={[styles.title, round && { textAlign: 'center' }]} numberOfLines={round ? 3 : 4}>
          {title}
        </Text>
      ) : null}
      {text ? (
        <Text style={[styles.text, round && { textAlign: 'center' }]} numberOfLines={round ? 5 : 12}>
          {text}
        </Text>
      ) : null}
      {items.slice(0, 12).map((it) => (
        <Pressable key={it.id} onPress={() => toggle(it.id)} style={styles.itemRow} hitSlop={4}>
          <Ionicons
            name={it.done ? 'checkbox' : 'square-outline'}
            size={18}
            color={NOTE_INK}
            style={{ opacity: it.done ? 0.55 : 0.9 }}
          />
          <Text style={[styles.itemText, it.done && styles.done]} numberOfLines={2}>
            {it.t}
          </Text>
        </Pressable>
      ))}
      {category ? (
        <View style={styles.chip}>
          <Text style={styles.chipText} numberOfLines={1}>
            {category.name}
          </Text>
        </View>
      ) : null}
    </View>
  );
});

// Moldura que agrupa post-its. Só a barra do título é "pegável"; o miolo deixa
// os toques passarem, para que dê para mover a mesa e criar notas lá dentro.
export const FrameView = memo(function FrameView({ el, handlers }) {
  const { w, h, color, title } = el;
  return (
    <View pointerEvents="box-none" style={{ width: w, height: h }}>
      <View
        pointerEvents="none"
        style={{
          ...StyleSheet.absoluteFillObject,
          borderWidth: 2.5,
          borderStyle: 'dashed',
          borderColor: color,
          borderRadius: 18,
          backgroundColor: color + '14',
        }}
      />
      <View {...handlers} style={[styles.frameTitle, { backgroundColor: color }]}>
        <Ionicons name="albums-outline" size={16} color="#FFFFFF" />
        <Text style={styles.frameTitleText} numberOfLines={1}>
          {title || 'Grupo'}
        </Text>
      </View>
    </View>
  );
});

export const ImageView = memo(function ImageView({ el }) {
  return (
    <View style={[{ width: el.w, height: el.h, borderRadius: 8, overflow: 'hidden', backgroundColor: '#fff' }, shadow(1)]}>
      <Image source={{ uri: el.uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
    </View>
  );
});

const styles = StyleSheet.create({
  placeholder: { fontFamily: FONT, color: NOTE_INK, opacity: 0.45, fontSize: 14, fontStyle: 'italic' },
  title: { fontFamily: FONT, color: NOTE_INK, fontSize: 18, fontWeight: '800', marginBottom: 4 },
  text: { fontFamily: FONT, color: NOTE_INK, fontSize: 15, lineHeight: 20 },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 5 },
  itemText: { flex: 1, fontFamily: FONT, color: NOTE_INK, fontSize: 14, marginLeft: 6, lineHeight: 19 },
  done: { textDecorationLine: 'line-through', opacity: 0.5 },
  chip: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    backgroundColor: 'rgba(43,38,34,0.12)',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    maxWidth: '70%',
  },
  chipText: { fontFamily: FONT, fontSize: 11, fontWeight: '700', color: NOTE_INK },
  frameTitle: {
    position: 'absolute',
    left: 12,
    top: 10,
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '80%',
  },
  frameTitleText: { fontFamily: FONT, color: '#FFFFFF', fontWeight: '800', fontSize: 14, marginLeft: 6 },
});
