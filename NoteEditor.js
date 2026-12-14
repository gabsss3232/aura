import React, { useEffect, useRef } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useBoard } from '../contexts/BoardContext';
import { useTheme } from '../contexts/SettingsContext';
import { PrimaryButton, GhostButton } from './Buttons';
import ColorSwatches from './ColorSwatches';
import { NOTE_COLORS, BOARD_COLORS } from '../colors';
import { uid } from '../services/database';
import { FONT, RADIUS, shadow } from '../styles';

// ---------------------------------------------------------------------------
// Editor de post-its e molduras: título, texto, lista de itens, cor, categoria.
// As alterações são aplicadas na hora (e salvas automaticamente).
// ---------------------------------------------------------------------------
export default function NoteEditor({ elementId, onClose }) {
  const b = useBoard();
  const t = useTheme();
  const { actions } = b;
  const el = elementId ? b.elements.find((e) => e.id === elementId) : null;
  const opened = useRef(null);

  // Um único "desfazer" para toda a edição.
  useEffect(() => {
    if (elementId && opened.current !== elementId) {
      opened.current = elementId;
      actions.snapshot();
    }
    if (!elementId) opened.current = null;
  }, [elementId, actions]);

  if (!el) return null;
  const isNote = el.type === 'note';
  const items = el.items || [];

  const setItems = (next) => actions.patch(el.id, { items: next });

  const inputStyle = [styles.input, { color: t.ink, borderColor: t.line, backgroundColor: t.desk }];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.backdrop, { backgroundColor: t.overlay }]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.card, { backgroundColor: t.surface }, shadow(3)]}>
          <View style={styles.head}>
            <Text style={[styles.heading, { color: t.ink }]}>{isNote ? 'Editar post-it' : 'Editar moldura'}</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={t.ink} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 4 }}>
            <TextInput
              value={el.title || ''}
              onChangeText={(v) => actions.patch(el.id, { title: v })}
              placeholder={isNote ? 'Título' : 'Nome do grupo'}
              placeholderTextColor={t.inkSoft}
              autoFocus={!el.title && !el.text}
              style={[...inputStyle, { fontWeight: '700', fontSize: 17 }]}
            />

            {isNote && (
              <>
                <TextInput
                  value={el.text || ''}
                  onChangeText={(v) => actions.patch(el.id, { text: v })}
                  placeholder="Escreva sua ideia..."
                  placeholderTextColor={t.inkSoft}
                  multiline
                  style={[...inputStyle, { minHeight: 90, textAlignVertical: 'top', paddingTop: 12 }]}
                />

                <Text style={[styles.label, { color: t.inkSoft }]}>Lista</Text>
                {items.map((it) => (
                  <View key={it.id} style={styles.itemRow}>
                    <Pressable
                      onPress={() => setItems(items.map((i) => (i.id === it.id ? { ...i, done: !i.done } : i)))}
                      hitSlop={8}
                    >
                      <Ionicons name={it.done ? 'checkbox' : 'square-outline'} size={24} color={t.accent} />
                    </Pressable>
                    <TextInput
                      value={it.t}
                      onChangeText={(v) => setItems(items.map((i) => (i.id === it.id ? { ...i, t: v } : i)))}
                      placeholder="Item"
                      placeholderTextColor={t.inkSoft}
                      style={[...inputStyle, { flex: 1, marginHorizontal: 8, height: 42 }]}
                    />
                    <Pressable onPress={() => setItems(items.filter((i) => i.id !== it.id))} hitSlop={8}>
                      <Ionicons name="remove-circle-outline" size={24} color={t.danger} />
                    </Pressable>
                  </View>
                ))}
                <GhostButton
                  label="Adicionar item"
                  icon="add"
                  onPress={() => setItems([...items, { id: uid(), t: '', done: false }])}
                  style={{ alignSelf: 'flex-start', height: 38 }}
                />

                <Text style={[styles.label, { color: t.inkSoft }]}>Categoria</Text>
                <View style={styles.cats}>
                  {b.categories.map((c) => {
                    const on = el.categoryId === c.id;
                    return (
                      <Pressable
                        key={c.id}
                        onPress={() => actions.patch(el.id, on ? { categoryId: null } : { categoryId: c.id, color: c.color })}
                        style={[styles.cat, { backgroundColor: c.color, borderColor: on ? t.accent : 'transparent' }]}
                      >
                        <Text style={styles.catText}>{c.name}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            <Text style={[styles.label, { color: t.inkSoft }]}>Cor</Text>
            <ColorSwatches
              colors={isNote ? NOTE_COLORS : [...BOARD_COLORS, '#2B2622']}
              value={el.color}
              onChange={(c) => actions.patch(el.id, isNote ? { color: c, categoryId: null } : { color: c })}
            />
          </ScrollView>

          <PrimaryButton label="Pronto" icon="checkmark" onPress={onClose} style={{ marginTop: 14 }} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 14 },
  card: { width: '100%', maxWidth: 520, maxHeight: '90%', borderRadius: RADIUS.lg, padding: 18 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  heading: { fontFamily: FONT, fontSize: 18, fontWeight: '800' },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    height: 48,
    fontFamily: FONT,
    fontSize: 15,
  },
  label: { fontFamily: FONT, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', marginTop: 4 },
  itemRow: { flexDirection: 'row', alignItems: 'center' },
  cats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cat: { paddingHorizontal: 14, height: 34, borderRadius: 17, borderWidth: 3, justifyContent: 'center' },
  catText: { fontFamily: FONT, fontSize: 13, fontWeight: '700', color: '#2B2622' },
});
