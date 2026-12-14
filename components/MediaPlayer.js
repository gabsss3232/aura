import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { WebView } from 'react-native-webview';
import { VideoView, useVideoPlayer } from 'expo-video';
import { Ionicons } from '@expo/vector-icons';
import { useMedia } from '../contexts/MediaContext';
import { useTheme } from '../contexts/SettingsContext';
import VolumeSlider from './VolumeSlider';
import MediaDialog from './MediaDialog';
import { FONT, RADIUS, shadow } from '../styles';

const MIN_W = 250;
const MIN_H = 200;
const CHROME_H = 36 + 52; // barra de cima + barra de controles
const PILL_H = 48;

// ---------------------------------------------------------------------------
// Arquivo ou URL direta (mp3, mp4...). Usa expo-video, que também toca áudio.
// ---------------------------------------------------------------------------
function FilePlayer({ source, playing, volume, setPlaying }) {
  const t = useTheme();
  const [progress, setProgress] = useState(0);
  const player = useVideoPlayer(source.url, (p) => {
    p.loop = false;
    p.staysActiveInBackground = true; // continua tocando em segundo plano (app nativo)
  });

  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [playing, player]);

  useEffect(() => {
    player.volume = volume;
  }, [volume, player]);

  useEffect(() => {
    const sub = player.addListener('playToEnd', () => setPlaying(false));
    return () => sub.remove();
  }, [player, setPlaying]);

  useEffect(() => {
    const id = setInterval(() => {
      const d = player.duration;
      if (d && isFinite(d) && d > 0) setProgress(Math.min(1, player.currentTime / d));
    }, 500);
    return () => clearInterval(id);
  }, [player]);

  return (
    <View style={styles.fill}>
      <VideoView
        player={player}
        style={styles.fill}
        nativeControls={false}
        contentFit="contain"
        allowsPictureInPicture
      />
      {!source.isVideo && (
        <View style={[StyleSheet.absoluteFill, styles.audioCard, { backgroundColor: t.surfaceAlt }]}>
          <Ionicons name="musical-notes" size={44} color={t.accent} />
          <Text numberOfLines={2} style={[styles.audioTitle, { color: t.ink }]}>
            {source.title}
          </Text>
        </View>
      )}
      <View style={[styles.progress, { backgroundColor: t.line }]}>
        <View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: t.accent }} />
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// YouTube: iframe (Web) ou WebView (celular). Os comandos usam a IFrame API
// do YouTube via postMessage, então play/pause/volume funcionam nos dois.
// ---------------------------------------------------------------------------
function embedUrl(source, withOrigin) {
  const base = source.videoId
    ? `https://www.youtube.com/embed/${source.videoId}`
    : 'https://www.youtube.com/embed/videoseries';
  const q = [
    'enablejsapi=1',
    'autoplay=1',
    'playsinline=1',
    'rel=0',
    'modestbranding=1',
    `controls=${Platform.OS === 'web' ? 1 : 0}`,
  ];
  if (source.listId) q.push(`list=${source.listId}`);
  if (withOrigin && typeof window !== 'undefined') q.push(`origin=${encodeURIComponent(window.location.origin)}`);
  return `${base}?${q.join('&')}`;
}

const ytMessage = (func, args = []) => JSON.stringify({ event: 'command', func, args });

function YouTubePlayer({ source, playing, volume, setPlaying }) {
  const frameRef = useRef(null);
  const webRef = useRef(null);
  const ready = useRef(false);
  const latest = useRef({ playing, volume });
  latest.current = { playing, volume };

  const send = (func, args) => {
    if (!ready.current) return;
    if (Platform.OS === 'web') {
      frameRef.current?.contentWindow?.postMessage(ytMessage(func, args), '*');
    } else {
      const msg = ytMessage(func, args).replace(/'/g, "\\'");
      webRef.current?.injectJavaScript(
        `document.getElementById('p').contentWindow.postMessage('${msg}','*'); true;`
      );
    }
  };

  useEffect(() => {
    send(playing ? 'playVideo' : 'pauseVideo');
  }, [playing]);

  useEffect(() => {
    send('setVolume', [Math.round(volume * 100)]);
  }, [volume]);

  const onReady = () => {
    ready.current = true;
    if (Platform.OS === 'web') {
      // Pede ao YouTube que avise quando o estado mudar (play/pause/fim).
      frameRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
    }
    send('setVolume', [Math.round(latest.current.volume * 100)]);
    if (!latest.current.playing) send('pauseVideo');
  };

  // Web: sincroniza o botão de play quando o usuário usa os controles do próprio YouTube.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onMsg = (e) => {
      if (e.source !== frameRef.current?.contentWindow) return;
      let data = e.data;
      if (typeof data === 'string') {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      if (data?.event === 'onStateChange') {
        if (data.info === 1) setPlaying(true);
        else if (data.info === 2 || data.info === 0) setPlaying(false);
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [setPlaying]);

  const html = useMemo(
    () =>
      `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
       <style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100%;height:100%}</style></head>
       <body><iframe id="p" src="${embedUrl(source, false)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></body></html>`,
    [source]
  );

  useEffect(() => {
    ready.current = false;
  }, [source]);

  if (Platform.OS === 'web') {
    return React.createElement('iframe', {
      ref: frameRef,
      src: embedUrl(source, true),
      title: 'Reprodutor do YouTube',
      allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
      allowFullScreen: true,
      // A mesa usa isolamento de origem (SQLite Web); "credentialless" permite incorporar o YouTube mesmo assim.
      credentialless: '',
      onLoad: onReady,
      style: { width: '100%', height: '100%', border: 0, backgroundColor: '#000' },
    });
  }

  return (
    <WebView
      ref={webRef}
      originWhitelist={['*']}
      source={{ html, baseUrl: 'https://www.youtube.com' }}
      javaScriptEnabled
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      onLoadEnd={() => setTimeout(onReady, 1200)}
      style={{ flex: 1, backgroundColor: '#000' }}
    />
  );
}

// ---------------------------------------------------------------------------
// Janela flutuante: arrastar, redimensionar, minimizar, volume.
// ---------------------------------------------------------------------------
export default function MediaPlayer() {
  const m = useMedia();
  const t = useTheme();
  const { width: W, height: H } = useWindowDimensions();

  const rectRef = useRef(null);
  const minRef = useRef(false);
  const screen = useRef({ W, H });
  rectRef.current = m.rect;
  minRef.current = m.minimized;
  screen.current = { W, H };

  // Posição inicial: canto inferior direito.
  useEffect(() => {
    if (m.source && !m.rect) {
      const w = Math.min(340, W - 24);
      const h = Math.round(w * 0.56) + CHROME_H;
      m.setRect({ x: W - w - 12, y: H - h - 96, w, h });
    }
  }, [m.source]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mantém a janela dentro da tela quando ela muda de tamanho.
  useEffect(() => {
    const r = rectRef.current;
    if (!r) return;
    const w = Math.min(r.w, W - 8);
    const x = Math.max(4, Math.min(r.x, W - w - 4));
    const y = Math.max(4, Math.min(r.y, H - (minRef.current ? PILL_H : r.h) - 4));
    if (x !== r.x || y !== r.y || w !== r.w) m.setRect({ ...r, x, y, w });
  }, [W, H]); // eslint-disable-line react-hooks/exhaustive-deps

  const drag = useRef({ x: 0, y: 0 });
  const dragPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        drag.current = { x: rectRef.current.x, y: rectRef.current.y };
      },
      onPanResponderMove: (_, g) => {
        const r = rectRef.current;
        const { W: sw, H: sh } = screen.current;
        const h = minRef.current ? PILL_H : r.h;
        const x = Math.max(0, Math.min(drag.current.x + g.dx, sw - r.w));
        const y = Math.max(0, Math.min(drag.current.y + g.dy, sh - h));
        m.setRect({ ...r, x, y });
      },
    })
  ).current;

  const size = useRef({ w: 0, h: 0 });
  const resizePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        size.current = { w: rectRef.current.w, h: rectRef.current.h };
      },
      onPanResponderMove: (_, g) => {
        const r = rectRef.current;
        const { W: sw, H: sh } = screen.current;
        const w = Math.max(MIN_W, Math.min(size.current.w + g.dx, sw - r.x - 4));
        const h = Math.max(MIN_H, Math.min(size.current.h + g.dy, sh - r.y - 4));
        m.setRect({ ...r, w, h });
      },
    })
  ).current;

  if (!m.source || !m.rect) return <MediaDialog />;

  const { x, y, w, h } = m.rect;
  const minimized = m.minimized;
  const Player = m.source.kind === 'youtube' ? YouTubePlayer : FilePlayer;

  return (
    <>
      <View pointerEvents="box-none" style={styles.layer}>
        <View
          style={[
            styles.window,
            { left: x, top: y, width: w, height: minimized ? PILL_H : h, backgroundColor: t.surface, borderColor: t.line },
            shadow(3),
          ]}
        >
          {/* Barra de cima: arrasta a janela */}
          <View
            {...dragPan.panHandlers}
            style={[styles.header, { height: minimized ? PILL_H : 36, backgroundColor: t.surfaceAlt }]}
          >
            {minimized && (
              <Pressable onPress={() => m.togglePlay()} hitSlop={8} style={styles.pillPlay}>
                <Ionicons name={m.playing ? 'pause' : 'play'} size={18} color={t.accentInk} />
              </Pressable>
            )}
            <Ionicons name={m.source.isVideo ? 'videocam' : 'musical-notes'} size={14} color={t.inkSoft} style={{ marginLeft: minimized ? 8 : 12 }} />
            <Text numberOfLines={1} style={[styles.title, { color: t.ink }]}>
              {m.source.title}
            </Text>
            <Pressable onPress={() => m.toggleMinimized()} hitSlop={8} style={styles.hBtn} accessibilityLabel={minimized ? 'Expandir' : 'Minimizar'}>
              <Ionicons name={minimized ? 'chevron-up' : 'chevron-down'} size={20} color={t.ink} />
            </Pressable>
            <Pressable onPress={() => m.close()} hitSlop={8} style={styles.hBtn} accessibilityLabel="Fechar">
              <Ionicons name="close" size={20} color={t.ink} />
            </Pressable>
          </View>

          {/* Conteúdo: continua montado quando minimizado, assim o som não para */}
          <View style={minimized ? styles.hidden : styles.content}>
            <Player source={m.source} playing={m.playing} volume={m.volume} setPlaying={m.setPlaying} />
          </View>

          {!minimized && (
            <View style={[styles.controls, { borderTopColor: t.line }]}>
              <Pressable onPress={() => m.togglePlay()} style={[styles.play, { backgroundColor: t.accent }]} accessibilityLabel={m.playing ? 'Pausar' : 'Tocar'}>
                <Ionicons name={m.playing ? 'pause' : 'play'} size={20} color={t.accentInk} />
              </Pressable>
              <Pressable onPress={() => m.setVolume(m.volume > 0 ? 0 : 0.8)} hitSlop={8} style={{ marginLeft: 14 }}>
                <Ionicons name={m.volume === 0 ? 'volume-mute' : m.volume < 0.5 ? 'volume-low' : 'volume-high'} size={20} color={t.ink} />
              </Pressable>
              <VolumeSlider
                value={m.volume}
                onChange={m.setVolume}
                color={t.accent}
                trackColor={t.line}
                style={{ flex: 1, marginLeft: 8, marginRight: 22 }}
              />
            </View>
          )}

          {!minimized && (
            <View {...resizePan.panHandlers} style={styles.resize} accessibilityLabel="Redimensionar">
              <Ionicons name="resize" size={14} color={t.inkSoft} />
            </View>
          )}
        </View>
      </View>
      <MediaDialog />
    </>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, zIndex: 1000 },
  window: {
    position: 'absolute',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: { flexDirection: 'row', alignItems: 'center', paddingRight: 4, cursor: 'grab' },
  title: { flex: 1, fontFamily: FONT, fontSize: 13, fontWeight: '600', marginHorizontal: 8 },
  hBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  pillPlay: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D9663B',
  },
  content: { flex: 1, backgroundColor: '#000' },
  hidden: { position: 'absolute', width: 2, height: 2, opacity: 0.01, overflow: 'hidden', left: 0, bottom: 0 },
  controls: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  play: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  resize: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    padding: 4,
    cursor: 'nwse-resize',
  },
  fill: { flex: 1 },
  audioCard: { alignItems: 'center', justifyContent: 'center', padding: 16 },
  audioTitle: { fontFamily: FONT, fontSize: 14, fontWeight: '600', marginTop: 10, textAlign: 'center' },
  progress: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 },
});
