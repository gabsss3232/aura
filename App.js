import React from 'react';
import { View, Text } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SettingsProvider, useSettings } from './contexts/SettingsContext.js';
import { MediaProvider } from './contexts/MediaContext.js';
import HomeScreen from './screens/HomeScreen';
import BoardScreen from './screens/BoardScreen';
import SettingsScreen from './screens/SettingsScreen';
import MediaPlayer from './components/MediaPlayer';

const Stack = createNativeStackNavigator();

function Root() {
  const { ready, theme, themeMode } = useSettings();

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.desk }}>
        <Text style={{ color: theme.inkSoft }}>Preparando a mesa…</Text>
      </View>
    );
  }

  const base = themeMode === 'escuro' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, background: theme.desk, card: theme.surface, text: theme.ink, border: theme.line, primary: theme.accent },
  };

  return (
    // O MediaProvider fica acima da navegação: a música continua ao trocar de tela.
    <MediaProvider>
      <NavigationContainer theme={navTheme} documentTitle={{ formatter: () => 'Mesa — organização criativa' }}>
        <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="Board" component={BoardScreen} />
          <Stack.Screen name="Settings" component={SettingsScreen} />
        </Stack.Navigator>
      </NavigationContainer>
      <MediaPlayer />
      <StatusBar style={themeMode === 'escuro' ? 'light' : 'dark'} />
    </MediaProvider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <Root />
      </SettingsProvider>
    </SafeAreaProvider>
  );
}
