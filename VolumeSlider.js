import React, { useRef, useState } from 'react';
import { PanResponder, View, StyleSheet } from 'react-native';

// Controle deslizante simples (0 a 1), por toque ou arrastar.
export default function VolumeSlider({ value, onChange, color, trackColor, style }) {
  const [width, setWidth] = useState(1);
  const widthRef = useRef(1);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const setFrom = (x) => {
    const v = Math.max(0, Math.min(1, x / widthRef.current));
    onChangeRef.current(v);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => setFrom(e.nativeEvent.locationX),
      onPanResponderMove: (e) => setFrom(e.nativeEvent.locationX),
    })
  ).current;

  return (
    <View
      style={[styles.hit, style]}
      onLayout={(e) => {
        widthRef.current = e.nativeEvent.layout.width || 1;
        setWidth(widthRef.current);
      }}
      {...pan.panHandlers}
    >
      <View pointerEvents="none" style={[styles.track, { backgroundColor: trackColor }]}>
        <View style={{ width: `${Math.round(value * 100)}%`, height: '100%', backgroundColor: color }} />
      </View>
      <View
        pointerEvents="none"
        style={[
          styles.thumb,
          { backgroundColor: color, left: Math.max(0, value * width - 7) },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hit: { height: 28, justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  thumb: { position: 'absolute', width: 14, height: 14, borderRadius: 7, top: 7 },
});
