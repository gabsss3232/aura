import React from 'react';
import { Pressable, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/SettingsContext';

// Fileira de bolinhas de cor (post-its, caneta, categorias, mesas).
export default function ColorSwatches({ colors, value, onChange, size = 28, style }) {
  const t = useTheme();
  return (
    <View style={[styles.row, style]}>
      {colors.map((c) => {
        const on = c.toLowerCase() === (value || '').toLowerCase();
        return (
          <Pressable
            key={c}
            onPress={() => onChange(c)}
            accessibilityRole="button"
            accessibilityLabel={`Cor ${c}`}
            style={[
              styles.dot,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: c,
                borderColor: on ? t.accent : t.line,
                borderWidth: on ? 3 : 1,
              },
            ]}
          >
            {on ? <Ionicons name="checkmark" size={size * 0.55} color="#2B2622" /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  dot: { alignItems: 'center', justifyContent: 'center' },
});
