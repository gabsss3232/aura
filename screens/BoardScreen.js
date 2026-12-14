import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Text, TextInput, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { BoardProvider, useBoard } from '../contexts/BoardContext';
import { useTheme } from '../contexts/SettingsContext';
import { useMedia } from '../contexts/MediaContext';
import BoardCanvas from '../components/BoardCanvas';
import Toolbar from '../components/Toolbar';
import Inspector from '../components/Inspector';
import NoteEditor from '../components/NoteEditor';
import CategoriesPanel from '../components/CategoriesPanel';
import { IconButton } from '../components/Buttons';
import { MAX_ZOOM, MIN_ZOOM, boundsOf, clamp, screenToWorld } from '../services/geometry';
import { FONT, RADIUS, shadow } from '../styles';

export default function BoardScreen({ route, navigation }) {
  return (
    <BoardProvider boardId={route.params.boardId}>
      <BoardInner navigation={navigation} />
    </BoardProvider>
  );
}

function BoardInner({ navigation }) {
  const b = useBoard();
  const t = useTheme();
  const m = useMedia();
  const insets = useSafeAreaInsets();
  const { actions } = b;

  const [editId, setEditId] = useState(null);
  const [catsOpen, setCatsOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState('');
  const sizeRef = useRef({ w: 360, h: 600 });

  // Centro da área visível, em coordenadas da mesa (com um pequeno desvio para não empilhar).
  const spot = () => {
    const jitter = () => (Math.random() - 0.5) * 50;
    const c = screenToWorld(b.camera, sizeRef.current.w / 2, sizeRef.current.h / 2);
    return { x: c.x + jitter(), y: c.y + jitter() };
  };

  const addNote = () => {
    const p = spot();
    const id = actions.addNote(p.x, p.y);
    actions.setTool('select');
    actions.select(id);
    setEditId(id);
  };

  const addFrame = () => {
    const p = spot();
    actions.setTool('select');
    actions.addFrame(p.x, p.y);
  };

  const addImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.5,
        base64: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const a = res.assets[0];
      const uri = a.base64 ? `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}` : a.uri;
      const p = spot();
      actions.setTool('select');
      actions.addImage(p.x, p.y, uri, a.width, a.height);
    } catch (e) {
      // sem permissão ou cancelado: nada a fazer
    }
  };

  const fit = () => {
    const bb = boundsOf(b.elements);
    const { w, h } = sizeRef.current;
    if (!bb) return actions.setCamera({ x: 0, y: 0, k: 1 });
    const k = clamp(Math.min((w - 80) / Math.max(bb.w, 1), (h - 220) / Math.max(bb.h, 1)), MIN_ZOOM, 1.2);
    actions.setCamera({
      k,
      x: w / 2 - (bb.x + bb.w / 2) * k,
      y: h / 2 - (bb.y + bb.h / 2) * k,
    });
  };

  const resetZoom = () => {
    const { w, h } = sizeRef.current;
    const c = screenToWorld(b.camera, w / 2, h / 2);
    actions.setCamera({ k: 1, x: w / 2 - c.x, y: h / 2 - c.y });
  };

  // Atalhos de teclado (Web / computador).
  const keyState = useRef({});
  keyState.current = { b, editId, catsOpen, renaming };
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (ev) => {
      const { b: s, editId: ed, catsOpen: co, renaming: rn } = keyState.current;
      const tag = (ev.target && ev.target.tagName) || '';
      if (ed || co || rn || tag === 'INPUT' || tag === 'TEXTAREA') return;
      const mod = ev.ctrlKey || ev.metaKey;
      const key = ev.key.toLowerCase();
      if (mod && key === 'z') {
        ev.preventDefault();
        ev.shiftKey ? actions.redo() : actions.undo();
      } else if (mod && key === 'y') {
        ev.preventDefault();
        actions.redo();
      } else if ((key === 'delete' || key === 'backspace') && s.selectedId) {
        ev.preventDefault();
        actions.remove(s.selectedId);
      } else if (key === 'escape') {
        actions.setTool('select');
        actions.select(null);
      } else if (!mod) {
        const map = { v: 'select', p: 'pen', h: 'marker', e: 'eraser', l: 'line', a: 'arrow', r: 'rect', o: 'ellipse', c: 'connect' };
        if (map[key]) actions.setTool(map[key]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [actions]);

  if (!b.loaded) {
    return (
      <View style={[styles.center, { backgroundColor: t.desk }]}>
        <Text style={{ color: t.inkSoft, fontFamily: FONT }}>Abrindo a mesa…</Text>
      </View>
    );
  }
  if (b.missing) {
    return (
      <View style={[styles.center, { backgroundColor: t.desk }]}>
        <Text style={{ color: t.ink, fontFamily: FONT, fontSize: 16, marginBottom: 12 }}>Mesa não encontrada.</Text>
        <IconButton name="arrow-back" label="Voltar" onPress={() => navigation.goBack()} />
      </View>
    );
  }

  const selected = b.selectedId ? b.elements.find((e) => e.id === b.selectedId) : null;
  const showInspector = selected && b.tool === 'select';

  const finishRename = () => {
    setRenaming(false);
    if (draftName.trim() && draftName.trim() !== b.name) actions.rename(draftName.trim());
  };

  return (
    <View style={[styles.screen, { backgroundColor: t.desk }]}>
      {/* Cabeçalho enxuto */}
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 6, backgroundColor: t.surface, borderBottomColor: t.line },
        ]}
      >
        <IconButton name="arrow-back" label="Voltar" onPress={() => navigation.goBack()} />
        <View style={[styles.colorTag, { backgroundColor: b.color }]} />
        <View style={styles.titleBox}>
          {renaming ? (
            <TextInput
              autoFocus
              value={draftName}
              onChangeText={setDraftName}
              onBlur={finishRename}
              onSubmitEditing={finishRename}
              style={[styles.titleInput, { color: t.ink, borderColor: t.accent }]}
              selectTextOnFocus
            />
          ) : (
            <Pressable
              onPress={() => {
                setDraftName(b.name);
                setRenaming(true);
              }}
            >
              <Text numberOfLines={1} style={[styles.title, { color: t.ink }]}>
                {b.name}
              </Text>
              <View style={styles.saveRow}>
                <Ionicons
                  name={b.saveState === 'salvo' ? 'cloud-done-outline' : 'sync-outline'}
                  size={12}
                  color={t.inkSoft}
                />
                <Text style={[styles.save, { color: t.inkSoft }]}>
                  {b.saveState === 'salvo' ? 'Salvo' : 'Salvando…'}
                </Text>
              </View>
            </Pressable>
          )}
        </View>
        <IconButton name="arrow-undo" label="Desfazer" disabled={!b.canUndo} onPress={actions.undo} size={20} />
        <IconButton name="arrow-redo" label="Refazer" disabled={!b.canRedo} onPress={actions.redo} size={20} />
        <Pressable onPress={resetZoom} style={styles.zoom} accessibilityLabel="Voltar o zoom para 100%">
          <Text style={[styles.zoomText, { color: t.inkSoft }]}>{Math.round(b.camera.k * 100)}%</Text>
        </Pressable>
        <IconButton name="scan-outline" label="Enquadrar tudo" onPress={fit} size={20} />
        <IconButton
          name="pricetags-outline"
          label="Categorias"
          onPress={() => setCatsOpen(true)}
          active={!!b.focusCategory}
          size={20}
        />
      </View>

      {/* Mesa */}
      <View style={styles.flex}>
        <BoardCanvas onEdit={setEditId} onSize={(s) => (sizeRef.current = s)} />

        {showInspector && (
          <Inspector el={selected} categories={b.categories} actions={actions} onEdit={setEditId} />
        )}

        {b.tool === 'connect' && (
          <View pointerEvents="none" style={styles.bannerWrap}>
            <View style={[styles.banner, { backgroundColor: t.ink }]}>
              <Text style={[styles.bannerText, { color: t.desk }]}>
                {b.connectFrom
                  ? 'Agora toque no post-it de destino. Tocar de novo troca seta → linha → remove.'
                  : 'Toque no post-it de origem e depois no de destino.'}
              </Text>
            </View>
          </View>
        )}

        <View pointerEvents="box-none" style={[styles.toolWrap, { bottom: insets.bottom }]}>
          <Toolbar
            tool={b.tool}
            penColor={b.penColor}
            penWidth={b.penWidth}
            onTool={actions.setTool}
            onPen={actions.setPen}
            onAddNote={addNote}
            onAddFrame={addFrame}
            onAddImage={addImage}
            onMedia={m.showDialog}
          />
        </View>
      </View>

      <NoteEditor elementId={editId} onClose={() => setEditId(null)} />
      <CategoriesPanel visible={catsOpen} onClose={() => setCatsOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    zIndex: 5,
  },
  colorTag: { width: 6, height: 28, borderRadius: 3, marginLeft: 2, marginRight: 8 },
  titleBox: { flex: 1, minWidth: 60 },
  title: { fontFamily: FONT, fontSize: 16, fontWeight: '800' },
  titleInput: {
    fontFamily: FONT,
    fontSize: 16,
    fontWeight: '800',
    borderBottomWidth: 2,
    paddingVertical: 2,
    outlineStyle: 'none',
  },
  saveRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  save: { fontFamily: FONT, fontSize: 11 },
  zoom: { paddingHorizontal: 6, height: 40, justifyContent: 'center' },
  zoomText: { fontFamily: FONT, fontSize: 12, fontWeight: '700' },
  bannerWrap: { position: 'absolute', top: 10, left: 0, right: 0, alignItems: 'center', paddingHorizontal: 12 },
  banner: { borderRadius: RADIUS.pill, paddingHorizontal: 16, paddingVertical: 10, maxWidth: 480 },
  bannerText: { fontFamily: FONT, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  toolWrap: { position: 'absolute', left: 0, right: 0, top: 0 },
});
