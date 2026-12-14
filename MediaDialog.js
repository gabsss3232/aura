import React, { useState } from 'react';
import { Modal, Pressable, Text, TextInput, View, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMedia } from '../contexts/MediaContext';
import { useTheme } from '../contexts/SettingsContext';
import { PrimaryButton, GhostButton } from './Buttons';
import { FONT, RADIUS, shadow } from '../styles';

// Janela para escolher o que tocar: link do YouTube, link direto ou arquivo.
export default function MediaDialog() {
  const m = useMedia();
  const t = useTheme();
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  const close = () => {
    setError('');
    m.hideDialog();
  };

  const play = (value) => {
    if (m.openUrl(value)) {
      setText('');
      close();
    } else {
      setError('Não reconheci esse link. Use um link do YouTube ou o endereço de um arquivo (.mp3, .mp4...).');
    }
  };

  const pickFile = async () => {
    try {
      if (await m.openFile()) close();
    } catch (e) {
      setError('Não foi possível abrir o arquivo.');
    }
  };

  return (
    <Modal visible={m.dialogOpen} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={[styles.backdrop, { backgroundColor: t.overlay }]} onPress={close}>
        <Pressable style={[styles.card, { backgroundColor: t.surface }, shadow(3)]} onPress={() => {}}>
          <View style={styles.titleRow}>
            <Ionicons name="musical-notes" size={22} color={t.accent} />
            <Text style={[styles.title, { color: t.ink }]}>Música, podcast ou vídeo</Text>
          </View>

          <TextInput
            value={text}
            onChangeText={(v) => {
              setText(v);
              setError('');
            }}
            placeholder="Cole um link do YouTube ou de um arquivo de áudio/vídeo"
            placeholderTextColor={t.inkSoft}
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.input, { color: t.ink, borderColor: t.line, backgroundColor: t.desk }]}
            onSubmitEditing={() => play(text)}
          />
          {error ? <Text style={[styles.error, { color: t.danger }]}>{error}</Text> : null}

          <View style={styles.actions}>
            <PrimaryButton label="Tocar" icon="play" onPress={() => play(text)} disabled={!text.trim()} />
            <GhostButton label="Escolher arquivo" icon="folder-open-outline" onPress={pickFile} />
          </View>

          {m.recent.length > 0 && (
            <>
              <Text style={[styles.sub, { color: t.inkSoft }]}>Recentes</Text>
              <ScrollView style={{ maxHeight: 150 }}>
                {m.recent.map((r) => (
                  <Pressable
                    key={r.url}
                    onPress={() => play(r.url)}
                    style={({ pressed }) => [styles.recent, pressed && { backgroundColor: t.surfaceAlt }]}
                  >
                    <Ionicons
                      name={r.kind === 'youtube' ? 'logo-youtube' : 'musical-note'}
                      size={18}
                      color={t.inkSoft}
                    />
                    <Text numberOfLines={1} style={[styles.recentText, { color: t.ink }]}>
                      {r.url}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          )}

          <Text style={[styles.hint, { color: t.inkSoft }]}>
            Dica: o player fica na frente da mesa. Arraste pela barra de cima, redimensione pelo canto e
            minimize sem parar o som.
          </Text>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  card: { width: '100%', maxWidth: 520, borderRadius: RADIUS.lg, padding: 20 },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  title: { fontFamily: FONT, fontSize: 18, fontWeight: '700', marginLeft: 10 },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    height: 48,
    fontFamily: FONT,
    fontSize: 14,
  },
  error: { fontFamily: FONT, fontSize: 13, marginTop: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  sub: { fontFamily: FONT, fontSize: 12, fontWeight: '700', marginTop: 18, marginBottom: 6, textTransform: 'uppercase' },
  recent: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 6, borderRadius: RADIUS.sm },
  recentText: { fontFamily: FONT, fontSize: 13, marginLeft: 10, flex: 1 },
  hint: { fontFamily: FONT, fontSize: 12, marginTop: 16, lineHeight: 17 },
});
