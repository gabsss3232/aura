import React from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useBoard } from '../contexts/BoardContext';
import { useTheme } from '../contexts/SettingsContext';
import { GhostButton, PrimaryButton } from './Buttons';
import ColorSwatches from './ColorSwatches';
import { NOTE_COLORS } from '../colors';
import { FONT, RADIUS, shadow } from '../styles';

// ---------------------------------------------------------------------------
// Categorias = cores com nome. Servem para organizar as ideias e para
// "destacar" um grupo: os post-its das outras categorias ficam esmaecidos.
// ---------------------------------------------------------------------------
export default function CategoriesPanel({ visible, onClose }) {
  const b = useBoard();
  const t = useTheme();
  const { actions } = b;
  const [editing, setEditing] = React.useState(null);

  const count = (id) => b.elements.filter((e) => e.type === 'note' && e.categoryId === id).length;

  const add = () => {
    const used = new Set(b.categories.map((c) => c.color));
    const color = NOTE_COLORS.find((c) => !used.has(c)) || NOTE_COLORS[0];
    const id = actions.addCategory('Nova categoria', color);
    setEditing(id);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: t.overlay }]} onPress={onClose}>
        <Pressable style={[styles.card, { backgroundColor: t.surface }, shadow(3)]} onPress={() => {}}>
          <View style={styles.head}>
            <Text style={[styles.heading, { color: t.ink }]}>Categorias</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={t.ink} />
            </Pressable>
          </View>
          <Text style={[styles.sub, { color: t.inkSoft }]}>
            Toque no olho para destacar uma categoria na mesa. Toque na cor para trocá-la.
          </Text>

          <ScrollView style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled">
            {b.categories.map((c) => {
              const focused = b.focusCategory === c.id;
              return (
                <View key={c.id} style={[styles.rowWrap, { borderColor: t.line }]}>
                  <View style={styles.row}>
                    <Pressable
                      onPress={() => setEditing(editing === c.id ? null : c.id)}
                      style={[styles.dot, { backgroundColor: c.color, borderColor: t.line }]}
                      accessibilityLabel="Trocar cor"
                    />
                    <TextInput
                      value={c.name}
                      onChangeText={(v) => actions.updateCategory(c.id, { name: v })}
                      style={[styles.name, { color: t.ink }]}
                      placeholder="Nome"
                      placeholderTextColor={t.inkSoft}
                    />
                    <Text style={[styles.count, { color: t.inkSoft }]}>{count(c.id)}</Text>
                    <Pressable onPress={() => actions.setFocus(c.id)} hitSlop={8} style={styles.iconBtn} accessibilityLabel="Destacar">
                      <Ionicons name={focused ? 'eye' : 'eye-outline'} size={22} color={focused ? t.accent : t.ink} />
                    </Pressable>
                    <Pressable onPress={() => actions.removeCategory(c.id)} hitSlop={8} style={styles.iconBtn} accessibilityLabel="Excluir categoria">
                      <Ionicons name="trash-outline" size={20} color={t.danger} />
                    </Pressable>
                  </View>
                  {editing === c.id && (
                    <ColorSwatches
                      colors={NOTE_COLORS}
                      value={c.color}
                      onChange={(col) => actions.updateCategory(c.id, { color: col })}
                      style={{ marginTop: 10, marginLeft: 4 }}
                    />
                  )}
                </View>
              );
            })}
            {b.categories.length === 0 && (
              <Text style={[styles.sub, { color: t.inkSoft, marginVertical: 16 }]}>Nenhuma categoria ainda.</Text>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <GhostButton label="Nova categoria" icon="add" onPress={add} />
            {b.focusCategory ? <GhostButton label="Mostrar tudo" icon="eye-outline" onPress={() => actions.setFocus(b.focusCategory)} /> : null}
            <PrimaryButton label="Pronto" onPress={onClose} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 14 },
  card: { width: '100%', maxWidth: 480, borderRadius: RADIUS.lg, padding: 18 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heading: { fontFamily: FONT, fontSize: 18, fontWeight: '800' },
  sub: { fontFamily: FONT, fontSize: 13, lineHeight: 18, marginTop: 6, marginBottom: 10 },
  rowWrap: { paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 30, height: 30, borderRadius: 15, borderWidth: 1 },
  name: { flex: 1, fontFamily: FONT, fontSize: 15, fontWeight: '600', marginHorizontal: 10, height: 36 },
  count: { fontFamily: FONT, fontSize: 13, marginRight: 4, minWidth: 18, textAlign: 'center' },
  iconBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14, justifyContent: 'flex-end' },
});
