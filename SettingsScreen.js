import React from 'react';
import { Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSettings } from '../contexts/SettingsContext';
import { IconButton } from '../components/Buttons';
import { FONT, RADIUS } from '../styles';

const THEMES = [
  { id: 'claro', label: 'Claro', icon: 'sunny-outline' },
  { id: 'escuro', label: 'Escuro', icon: 'moon-outline' },
];

const BACKGROUNDS = [
  { id: 'pontos', label: 'Pontos', icon: 'ellipsis-horizontal' },
  { id: 'grade', label: 'Grade', icon: 'grid-outline' },
  { id: 'liso', label: 'Liso', icon: 'square-outline' },
];

const SHORTCUTS = [
  ['Roda do mouse', 'Zoom no ponto do cursor'],
  ['Arrastar o fundo', 'Mover a mesa'],
  ['Duplo clique no fundo', 'Novo post-it'],
  ['Duplo clique no post-it', 'Editar'],
  ['V · P · H · E', 'Mover · Caneta · Marca-texto · Borracha'],
  ['L · A · R · O · C', 'Linha · Seta · Retângulo · Elipse · Conectar'],
  ['Delete', 'Excluir selecionado'],
  ['Ctrl+Z / Ctrl+Y', 'Desfazer / Refazer'],
];

export default function SettingsScreen({ navigation }) {
  const { theme: t, themeMode, background, changeTheme, changeBackground } = useSettings();
  const insets = useSafeAreaInsets();

  const Segment = ({ options, value, onChange }) => (
    <View style={styles.segment}>
      {options.map((o) => {
        const on = value === o.id;
        return (
          <Pressable
            key={o.id}
            onPress={() => onChange(o.id)}
            style={[
              styles.seg,
              { borderColor: on ? t.accent : t.line, backgroundColor: on ? t.accent : t.surface },
            ]}
          >
            <Ionicons name={o.icon} size={18} color={on ? t.accentInk : t.ink} />
            <Text style={[styles.segText, { color: on ? t.accentInk : t.ink }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: t.desk }]}>
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <IconButton name="arrow-back" label="Voltar" onPress={() => navigation.goBack()} />
        <Text style={[styles.title, { color: t.ink }]}>Configurações</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.label, { color: t.inkSoft }]}>Tema</Text>
        <Segment options={THEMES} value={themeMode} onChange={changeTheme} />

        <Text style={[styles.label, { color: t.inkSoft }]}>Fundo da mesa</Text>
        <Segment options={BACKGROUNDS} value={background} onChange={changeBackground} />

        <Text style={[styles.label, { color: t.inkSoft }]}>Atalhos (computador)</Text>
        <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
          {SHORTCUTS.map(([k, v]) => (
            <View key={k} style={styles.shortcut}>
              <Text style={[styles.key, { color: t.ink }]}>{k}</Text>
              <Text style={[styles.val, { color: t.inkSoft }]}>{v}</Text>
            </View>
          ))}
        </View>

        <Text style={[styles.label, { color: t.inkSoft }]}>Sobre seus dados</Text>
        <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
          <Text style={[styles.about, { color: t.ink }]}>
            Suas mesas ficam salvas neste aparelho (banco SQLite local), de forma automática. Não há conta nem
            sincronização: o app instalado no celular e a página aberta no computador têm dados separados.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 8 },
  title: { fontFamily: FONT, fontSize: 20, fontWeight: '800', marginLeft: 6 },
  content: { padding: 16, paddingBottom: 60, maxWidth: 640, width: '100%', alignSelf: 'center' },
  label: { fontFamily: FONT, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', marginTop: 22, marginBottom: 10 },
  segment: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  seg: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    height: 46,
    borderRadius: RADIUS.pill,
    borderWidth: 1.5,
  },
  segText: { fontFamily: FONT, fontSize: 14, fontWeight: '700' },
  card: { borderRadius: RADIUS.md, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 10 },
  shortcut: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  key: { fontFamily: FONT, fontSize: 13, fontWeight: '700', flexShrink: 0 },
  val: { fontFamily: FONT, fontSize: 13, flex: 1, textAlign: 'right' },
  about: { fontFamily: FONT, fontSize: 14, lineHeight: 20 },
});
