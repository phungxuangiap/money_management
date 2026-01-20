import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';
import 'react-native-reanimated';

import { AuthProvider } from '@/context/AuthContext';
import { useColorScheme } from '@/hooks/use-color-scheme';

// Prevent splash screen from auto-hiding
SplashScreen.preventAutoHideAsync();

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [appIsReady, setAppIsReady] = useState(false);
  const [fadeAnim] = useState(new Animated.Value(1));

  useEffect(() => {
    async function prepare() {
      try {
        // Simulate loading time (you can add actual initialization here)
        await new Promise(resolve => setTimeout(resolve, 3000));
      } catch (e) {
        console.warn(e);
      } finally {
        setAppIsReady(true);
        // Hide splash screen
        await SplashScreen.hideAsync();
        // Fade out custom loading screen
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }).start();
      }
    }

    prepare();
  }, []);

  if (!appIsReady) {
    return (
      <View style={styles.loadingContainer}>
        <Animated.View style={[styles.loadingContent, { opacity: fadeAnim }]}>
          <View style={styles.logoContainer}>
            <View style={styles.logo}>
              <View style={styles.iconContent}>
                <View style={styles.heartShape}>
                  <View style={styles.heartLeft} />
                  <View style={styles.heartRight} />
                  <View style={styles.heartBottom} />
                </View>
                <View style={styles.plusSign}>
                  <View style={styles.plusHorizontal} />
                  <View style={styles.plusVertical} />
                </View>
              </View>
            </View>
          </View>
          <Text style={styles.appName}>Healthy Room</Text>
          <ActivityIndicator size="large" color="#4ade80" style={styles.loader} />
        </Animated.View>
      </View>
    );
  }

  return (
    <AuthProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack>
          <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)/register" options={{ headerShown: false }} />
          <Stack.Screen name="dashboard" options={{ headerShown: false }} />
          <Stack.Screen name="create-group" options={{ headerShown: false }} />
          <Stack.Screen name="invitations" options={{ headerShown: false }} />
          <Stack.Screen name="group/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="group/[id]/add-expense" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
        </Stack>
        <StatusBar style="auto" />
      </ThemeProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContent: {
    alignItems: 'center',
  },
  logoContainer: {
    marginBottom: 40,
  },
  logo: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#4ade80',
  },
  iconContent: {
    width: 70,
    height: 70,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  heartShape: {
    width: 50,
    height: 50,
    position: 'relative',
  },
  heartLeft: {
    position: 'absolute',
    top: 0,
    left: 10,
    width: 20,
    height: 30,
    backgroundColor: '#4ade80',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    transform: [{ rotate: '-45deg' }],
  },
  heartRight: {
    position: 'absolute',
    top: 0,
    right: 10,
    width: 20,
    height: 30,
    backgroundColor: '#4ade80',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    transform: [{ rotate: '45deg' }],
  },
  heartBottom: {
    position: 'absolute',
    bottom: 0,
    left: 15,
    width: 20,
    height: 20,
    backgroundColor: '#4ade80',
    transform: [{ rotate: '45deg' }],
  },
  plusSign: {
    position: 'absolute',
    top: 20,
    left: 20,
    width: 30,
    height: 30,
  },
  plusHorizontal: {
    position: 'absolute',
    top: 13,
    left: 5,
    width: 20,
    height: 4,
    backgroundColor: '#000',
    borderRadius: 2,
  },
  plusVertical: {
    position: 'absolute',
    top: 5,
    left: 13,
    width: 4,
    height: 20,
    backgroundColor: '#000',
    borderRadius: 2,
  },
  appName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 20,
    marginBottom: 10,
    letterSpacing: 1,
  },
  loader: {
    marginTop: 20,
  },
});
