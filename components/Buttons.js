import React from 'react';
import { Pressable, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/SettingsContext';
import { FONT, RADIUS } from '../styles';

// Botão só com ícone (barras de ferramentas, cabeçalhos).
export function IconButton({ name, onPress, active, disabled, size = 22, color, label, style, onLongPress }) {
  const t = useTheme();
  const tint = color || (active ? t.accentInk : t.ink);
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [
        styles.icon,
        active && { backgroundColor: t.accent },
        pressed && !active && { backgroundColor: t.surfaceAlt },
        disabled && { opacity: 0.35 },
        style,
      ]}
    >
      <Ionicons name={name} size={size} color={tint} />
    </Pressable>
  );
}

// Botão principal (ação mais importante da tela).
export function PrimaryButton({ label, onPress, icon, disabled, style }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.primary,
        { backgroundColor: t.accent },
        pressed && { opacity: 0.85 },
        disabled && { opacity: 0.4 },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={t.accentInk} style={{ marginRight: 8 }} /> : null}
      <Text style={[styles.primaryText, { color: t.accentInk }]}>{label}</Text>
    </Pressable>
  );
}

// Botão secundário (contorno).
export function GhostButton({ label, onPress, icon, danger, style }) {
  const t = useTheme();
  const c = danger ? t.danger : t.ink;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.ghost,
        { borderColor: t.line },
        pressed && { backgroundColor: t.surfaceAlt },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={c} style={{ marginRight: 8 }} /> : null}
      <Text style={[styles.ghostText, { color: c }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    height: 46,
    borderRadius: RADIUS.pill,
  },
  primaryText: { fontFamily: FONT, fontWeight: '700', fontSize: 15 },
  ghost: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    height: 44,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  ghostText: { fontFamily: FONT, fontWeight: '600', fontSize: 14 },
});
