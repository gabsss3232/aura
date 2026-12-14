import { Platform, StyleSheet } from 'react-native';

export const RADIUS = { sm: 8, md: 14, lg: 22, pill: 999 };
export const SPACE = { xs: 4, sm: 8, md: 14, lg: 20, xl: 28 };

export const FONT = Platform.select({
  web: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  default: undefined,
});

// Sombra que funciona na Web, no Android e no iOS.
export const shadow = (level = 1) => {
  const o = level === 1 ? 0.12 : level === 2 ? 0.18 : 0.26;
  const r = level === 1 ? 6 : level === 2 ? 12 : 22;
  return Platform.select({
    web: { boxShadow: `0 ${level * 2}px ${r}px rgba(43,38,34,${o})` },
    android: { elevation: level * 3 },
    default: {
      shadowColor: '#2B2622',
      shadowOpacity: o,
      shadowRadius: r,
      shadowOffset: { width: 0, height: level * 2 },
    },
  });
};

// Estilos compartilhados entre telas.
export const common = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  absoluteFill: StyleSheet.absoluteFillObject,
});
