import React from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/SettingsContext';
import { FONT, RADIUS, shadow } from '../styles';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Cartão de uma mesa na tela inicial.
export default function BoardCard({ board, onOpen, onMenu }) {
  const t = useTheme();
  const date = new Date(board.updated_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  return (
    <Pressable
      onPress={onOpen}
      onLongPress={onMenu}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: t.surface, borderColor: t.line },
        shadow(1),
        pressed && { transform: [{ scale: 0.98 }] },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Abrir mesa ${board.name}`}
    >
      <View style={[styles.band, { backgroundColor: board.color }]}>
        {/* Miniatura decorativa: três post-its */}
        <View style={[styles.mini, { left: 18, top: 14, backgroundColor: '#FFE27A', transform: [{ rotate: '-6deg' }] }]} />
        <View style={[styles.mini, { left: 54, top: 26, backgroundColor: '#A8E6C3', transform: [{ rotate: '4deg' }] }]} />
        <View style={[styles.mini, { left: 34, top: 44, backgroundColor: '#FFFFFF', transform: [{ rotate: '-2deg' }] }]} />
      </View>
      <View style={styles.body}>
        <View style={styles.row}>
          <Text numberOfLines={1} style={[styles.name, { color: t.ink }]}>
            {board.name}
          </Text>
          <Pressable onPress={onMenu} hitSlop={10} accessibilityLabel="Opções da mesa">
            <Ionicons name="ellipsis-horizontal" size={20} color={t.inkSoft} />
          </Pressable>
        </View>
        <Text style={[styles.meta, { color: t.inkSoft }]}>
          {plural(board.notes, 'post-it', 'post-its')} · {plural(board.strokes, 'desenho', 'desenhos')}
        </Text>
        <Text style={[styles.meta, { color: t.inkSoft }]}>Atualizada em {date}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: RADIUS.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', margin: 8 },
  band: { height: 96, overflow: 'hidden' },
  mini: { position: 'absolute', width: 46, height: 42, borderRadius: 4, opacity: 0.95 },
  body: { padding: 14, gap: 3 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { flex: 1, fontFamily: FONT, fontSize: 16, fontWeight: '800', marginRight: 8 },
  meta: { fontFamily: FONT, fontSize: 12 },
});
