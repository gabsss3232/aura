import React from 'react';
import { Pressable, Text, View, ScrollView, StyleSheet } from 'react-native';
import { IconButton } from './Buttons';
import ColorSwatches from './ColorSwatches';
import { useTheme } from '../contexts/SettingsContext';
import { NOTE_COLORS, BOARD_COLORS } from '../colors';
import { FONT, RADIUS, shadow } from '../styles';

const SHAPES = [
  { id: 'retangulo', icon: 'square-outline', label: 'Retângulo' },
  { id: 'arredondado', icon: 'tablet-landscape-outline', label: 'Arredondado' },
  { id: 'circulo', icon: 'ellipse-outline', label: 'Círculo' },
];

// ---------------------------------------------------------------------------
// Painel que aparece em cima da mesa quando um elemento está selecionado:
// cor, categoria, forma e ações rápidas (editar, duplicar, frente, excluir).
// ---------------------------------------------------------------------------
export default function Inspector({ el, categories, actions, onEdit }) {
  const t = useTheme();
  if (!el || el.type === 'link' || el.type === 'stroke') return null;

  const isNote = el.type === 'note';
  const isFrame = el.type === 'frame';

  return (
    <View pointerEvents="box-none" style={styles.wrap}>
      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }, shadow(2)]}>
        {isNote && categories.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {categories.map((c) => {
              const on = el.categoryId === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => {
                    actions.snapshot();
                    actions.patch(el.id, on ? { categoryId: null } : { categoryId: c.id, color: c.color });
                  }}
                  style={[styles.chip, { backgroundColor: c.color, borderColor: on ? t.accent : 'transparent' }]}
                >
                  <Text style={styles.chipText}>{c.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        <View style={styles.row}>
          <ColorSwatches
            colors={isFrame ? [...BOARD_COLORS, '#2B2622'] : NOTE_COLORS}
            value={el.color}
            size={24}
            onChange={(c) => {
              actions.snapshot();
              actions.patch(el.id, isNote ? { color: c, categoryId: null } : { color: c });
            }}
          />
        </View>

        <View style={styles.actions}>
          {isNote &&
            SHAPES.map((s) => (
              <IconButton
                key={s.id}
                name={s.icon}
                label={s.label}
                size={20}
                active={el.shape === s.id}
                style={styles.small}
                onPress={() => {
                  actions.snapshot();
                  actions.patch(el.id, { shape: s.id });
                }}
              />
            ))}
          {el.type !== 'image' && (
            <IconButton name="create-outline" label="Editar" size={20} style={styles.small} onPress={() => onEdit(el.id)} />
          )}
          {isNote && (
            <IconButton
              name="link-outline"
              label="Conectar a outro post-it"
              size={20}
              style={styles.small}
              onPress={() => {
                actions.setTool('connect');
                actions.select(el.id);
                actions.setConnectFrom(el.id);
              }}
            />
          )}
          <IconButton name="copy-outline" label="Duplicar" size={20} style={styles.small} onPress={() => actions.duplicate(el.id)} />
          <IconButton
            name="layers-outline"
            label="Trazer para frente"
            size={20}
            style={styles.small}
            onPress={() => (isFrame ? actions.toBack(el.id) : actions.toFront(el.id))}
          />
          <IconButton
            name="trash-outline"
            label="Excluir"
            size={20}
            color={t.danger}
            style={styles.small}
            onPress={() => actions.remove(el.id)}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 10, left: 0, right: 0, alignItems: 'center', paddingHorizontal: 10 },
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 10,
    gap: 8,
    maxWidth: 440,
    width: '100%',
  },
  chips: { gap: 6, paddingRight: 6 },
  chip: { paddingHorizontal: 12, height: 28, borderRadius: 14, borderWidth: 2.5, justifyContent: 'center' },
  chipText: { fontFamily: FONT, fontSize: 12, fontWeight: '700', color: '#2B2622' },
  row: { flexDirection: 'row' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  small: { width: 36, height: 36 },
});
