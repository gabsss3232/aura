import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import * as DocumentPicker from 'expo-document-picker';
import { getSetting, setSetting } from '../services/database';

// ---------------------------------------------------------------------------
// Estado do reprodutor de mídia. Fica no TOPO do app (acima da navegação),
// por isso a música continua tocando mesmo quando o usuário troca de mesa
// ou volta para a tela inicial.
// ---------------------------------------------------------------------------

const MediaContext = createContext(null);

const AUDIO_EXT = /\.(mp3|m4a|aac|wav|ogg|oga|flac|opus)(\?.*)?$/i;

// Interpreta o que o usuário colou: link do YouTube ou arquivo/URL direta.
export function parseMedia(input) {
  const text = (input || '').trim();
  if (!text) return null;

  const yt = text.match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i
  );
  const list = text.match(/[?&]list=([\w-]+)/i);
  if (yt || (list && /youtube\.com/i.test(text))) {
    return {
      kind: 'youtube',
      videoId: yt ? yt[1] : null,
      listId: list ? list[1] : null,
      url: text,
      title: 'YouTube',
      isVideo: true,
    };
  }

  if (/^https?:\/\//i.test(text)) {
    return {
      kind: 'file',
      url: text,
      title: decodeURIComponent(text.split('/').pop().split('?')[0] || text),
      isVideo: !AUDIO_EXT.test(text),
    };
  }
  return null;
}

export function MediaProvider({ children }) {
  const [source, setSource] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [minimized, setMinimized] = useState(false);
  const [rect, setRect] = useState(null); // posição/tamanho na tela
  const [recent, setRecent] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    getSetting('recentMedia', []).then(setRecent).catch(() => {});
  }, []);

  const remember = useCallback((item) => {
    setRecent((prev) => {
      const next = [item, ...prev.filter((r) => r.url !== item.url)].slice(0, 8);
      setSetting('recentMedia', next);
      return next;
    });
  }, []);

  const openUrl = useCallback(
    (input) => {
      const parsed = parseMedia(input);
      if (!parsed) return false;
      setSource(parsed);
      setPlaying(true);
      setMinimized(false);
      remember({ url: parsed.url, title: parsed.title, kind: parsed.kind });
      return true;
    },
    [remember]
  );

  const openFile = useCallback(async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['audio/*', 'video/*'],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.length) return false;
    const a = res.assets[0];
    setSource({
      kind: 'file',
      url: a.uri,
      title: a.name || 'Arquivo',
      isVideo: (a.mimeType || '').startsWith('video') || (!a.mimeType && !AUDIO_EXT.test(a.name || '')),
    });
    setPlaying(true);
    setMinimized(false);
    return true;
  }, []);

  const close = useCallback(() => {
    setPlaying(false);
    setSource(null);
  }, []);

  const value = useMemo(
    () => ({
      source,
      playing,
      volume,
      minimized,
      rect,
      recent,
      dialogOpen,
      setPlaying,
      togglePlay: () => setPlaying((p) => !p),
      setVolume,
      setMinimized,
      toggleMinimized: () => setMinimized((m) => !m),
      setRect,
      openUrl,
      openFile,
      close,
      showDialog: () => setDialogOpen(true),
      hideDialog: () => setDialogOpen(false),
    }),
    [source, playing, volume, minimized, rect, recent, dialogOpen, openUrl, openFile, close]
  );

  return <MediaContext.Provider value={value}>{children}</MediaContext.Provider>;
}

export const useMedia = () => useContext(MediaContext);
