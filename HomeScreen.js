import React, { useCallback, useState } from 'react';
import {
  FlatList,
  Image,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/SettingsContext';
import { useMedia } from '../contexts/MediaContext';
import { createBoard, deleteBoard, duplicateBoard, listBoards, renameBoard } from '../services/database';
import BoardCard from '../components/BoardCard';
import ColorSwatches from '../components/ColorSwatches';
import { GhostButton, IconButton, PrimaryButton } from '../components/Buttons';
import { BOARD_COLORS } from '../colors';
import { FONT, RADIUS, shadow } from '../styles';

// Tela inicial: lista de mesas (projetos), busca, criar / renomear / duplicar / excluir.
export default function HomeScreen({ navigation }) {
  const t = useTheme();
  const m = useMedia();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cols = Math.max(1, Math.floor((width - 16) / 260));

  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState(null); // {type:'new'|'menu'|'rename'|'delete', board?}
  const [name, setName] = useState('');
  const [color, setColor] = useState(BOARD_COLORS[0]);

  const load = useCallback(async () => {
    try {
      setBoards(await listBoards());
      setError('');
    } catch (e) {
      setError(
        'Não foi possível abrir o banco de dados. Se estiver na Web, confira se o vercel.json (cabeçalhos COOP/COEP) foi publicado.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const close = () => setDialog(null);

  const create = async () => {
    const id = await createBoard(name || 'Nova mesa', color);
    close();
    setName('');
    navigation.navigate('Board', { boardId: id });
  };

  const rename = async () => {
    await renameBoard(dialog.board.id, name);
    close();
    load();
  };

  const duplicate = async () => {
    await duplicateBoard(dialog.board.id);
    close();
    load();
  };

  const remove = async () => {
    await deleteBoard(dialog.board.id);
    close();
    load();
  };

  const filtered = boards.filter((b) => b.name.toLowerCase().includes(query.trim().toLowerCase()));

  const Header = (
    <View>
      <View style={[styles.top, { paddingTop: insets.top + 14 }]}>
        <Image source={require('../assets/icon.png')} style={styles.logo} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.brand, { color: t.ink }]}>Mesa</Text>
          <Text style={[styles.tagline, { color: t.inkSoft }]}>Seu espaço para pensar, planejar e criar.</Text>
        </View>
        <IconButton name="musical-notes" label="Música e vídeo" onPress={m.showDialog} />
        <IconButton name="settings-outline" label="Configurações" onPress={() => navigation.navigate('Settings')} />
      </View>

      <View style={[styles.search, { backgroundColor: t.surface, borderColor: t.line }]}>
        <Ionicons name="search" size={18} color={t.inkSoft} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar mesa pelo nome"
          placeholderTextColor={t.inkSoft}
          style={[styles.searchInput, { color: t.ink }]}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={t.inkSoft} />
          </Pressable>
        ) : null}
      </View>

      {error ? <Text style={[styles.error, { color: t.danger }]}>{error}</Text> : null}
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: t.desk }]}>
      <FlatList
        key={cols}
        data={filtered}
        numColumns={cols}
        keyExtractor={(b) => b.id}
        ListHeaderComponent={Header}
        contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: 120 }}
        renderItem={({ item }) => (
          <View style={{ flex: 1 / cols, maxWidth: `${100 / cols}%` }}>
            <BoardCard
              board={item}
              onOpen={() => navigation.navigate('Board', { boardId: item.id })}
              onMenu={() => {
                setName(item.name);
                setDialog({ type: 'menu', board: item });
              }}
            />
          </View>
        )}
        ListEmptyComponent={
          loading || error ? null : (
            <View style={styles.empty}>
              <Ionicons name="grid-outline" size={42} color={t.inkSoft} />
              <Text style={[styles.emptyTitle, { color: t.ink }]}>
                {query ? 'Nenhuma mesa encontrada' : 'Crie sua primeira mesa'}
              </Text>
              <Text style={[styles.emptyText, { color: t.inkSoft }]}>
                {query
                  ? 'Tente outro nome.'
                  : 'Cada mesa é um espaço infinito para um projeto: post-its, desenhos, imagens e música ao lado.'}
              </Text>
            </View>
          )
        }
      />

      <View pointerEvents="box-none" style={[styles.fabWrap, { bottom: insets.bottom + 20 }]}>
        <PrimaryButton
          label="Nova mesa"
          icon="add"
          onPress={() => {
            setName('');
            setColor(BOARD_COLORS[Math.floor(Math.random() * BOARD_COLORS.length)]);
            setDialog({ type: 'new' });
          }}
          style={[{ height: 54, paddingHorizontal: 24 }, shadow(2)]}
        />
      </View>

      {/* Janelas: nova / menu / renomear / excluir */}
      <Modal visible={!!dialog} transparent animationType="fade" onRequestClose={close}>
        <Pressable style={[styles.backdrop, { backgroundColor: t.overlay }]} onPress={close}>
          <Pressable style={[styles.sheet, { backgroundColor: t.surface }, shadow(3)]} onPress={() => {}}>
            {dialog?.type === 'new' && (
              <>
                <Text style={[styles.sheetTitle, { color: t.ink }]}>Nova mesa</Text>
                <TextInput
                  autoFocus
                  value={name}
                  onChangeText={setName}
                  onSubmitEditing={create}
                  placeholder="Nome do projeto"
                  placeholderTextColor={t.inkSoft}
                  style={[styles.input, { color: t.ink, borderColor: t.line, backgroundColor: t.desk }]}
                />
                <Text style={[styles.label, { color: t.inkSoft }]}>Cor</Text>
                <ColorSwatches colors={BOARD_COLORS} value={color} onChange={setColor} size={32} />
                <PrimaryButton label="Criar e abrir" onPress={create} style={{ marginTop: 20 }} />
              </>
            )}

            {dialog?.type === 'menu' && (
              <>
                <Text style={[styles.sheetTitle, { color: t.ink }]} numberOfLines={1}>
                  {dialog.board.name}
                </Text>
                <GhostButton label="Renomear" icon="create-outline" onPress={() => setDialog({ ...dialog, type: 'rename' })} style={styles.menuBtn} />
                <GhostButton label="Duplicar" icon="copy-outline" onPress={duplicate} style={styles.menuBtn} />
                <GhostButton label="Excluir" icon="trash-outline" danger onPress={() => setDialog({ ...dialog, type: 'delete' })} style={styles.menuBtn} />
              </>
            )}

            {dialog?.type === 'rename' && (
              <>
                <Text style={[styles.sheetTitle, { color: t.ink }]}>Renomear mesa</Text>
                <TextInput
                  autoFocus
                  value={name}
                  onChangeText={setName}
                  onSubmitEditing={rename}
                  style={[styles.input, { color: t.ink, borderColor: t.line, backgroundColor: t.desk }]}
                />
                <PrimaryButton label="Salvar" onPress={rename} style={{ marginTop: 16 }} />
              </>
            )}

            {dialog?.type === 'delete' && (
              <>
                <Text style={[styles.sheetTitle, { color: t.ink }]}>Excluir “{dialog.board.name}”?</Text>
                <Text style={[styles.emptyText, { color: t.inkSoft, textAlign: 'left' }]}>
                  Todos os post-its e desenhos desta mesa serão apagados. Não dá para desfazer.
                </Text>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
                  <GhostButton label="Cancelar" onPress={close} />
                  <PrimaryButton label="Excluir" onPress={remove} style={{ backgroundColor: t.danger }} />
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingBottom: 14, gap: 4 },
  logo: { width: 46, height: 46, borderRadius: 12, marginRight: 10 },
  brand: { fontFamily: FONT, fontSize: 26, fontWeight: '900', letterSpacing: -0.5 },
  tagline: { fontFamily: FONT, fontSize: 13 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 8,
    marginBottom: 10,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  searchInput: { flex: 1, fontFamily: FONT, fontSize: 15, outlineStyle: 'none' },
  error: { fontFamily: FONT, fontSize: 13, margin: 12, lineHeight: 18 },
  empty: { alignItems: 'center', paddingTop: 70, paddingHorizontal: 30, gap: 8 },
  emptyTitle: { fontFamily: FONT, fontSize: 18, fontWeight: '800' },
  emptyText: { fontFamily: FONT, fontSize: 14, lineHeight: 20, textAlign: 'center', maxWidth: 360 },
  fabWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  sheet: { width: '100%', maxWidth: 420, borderRadius: RADIUS.lg, padding: 20 },
  sheetTitle: { fontFamily: FONT, fontSize: 19, fontWeight: '800', marginBottom: 14 },
  input: { borderWidth: 1, borderRadius: RADIUS.md, paddingHorizontal: 14, height: 48, fontFamily: FONT, fontSize: 16 },
  label: { fontFamily: FONT, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', marginTop: 16, marginBottom: 8 },
  menuBtn: { marginBottom: 8, justifyContent: 'flex-start' },
});
