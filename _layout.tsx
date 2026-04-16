import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { useEffect, useState } from 'react';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import * as Font from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { Ionicons, MaterialIcons, FontAwesome } from '@expo/vector-icons';

SplashScreen.preventAutoHideAsync();

// Pre-load ALL icon fonts eagerly and silently at module load time.
// This prevents `fontfaceobserver` timeouts when Ionicons first renders on a page.
Font.loadAsync({
  ...Ionicons.font,
  ...MaterialIcons.font,
  ...FontAwesome.font,
}).catch(() => {
  // Silently ignore – icons will still render (may fall back to ?)
});

function RootLayoutNav() {
  const { userData, isAuthReady } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const colorScheme = useColorScheme();

  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    // Mark ready as soon as auth is loaded
    if (isAuthReady) {
      setIsReady(true);
      return;
    }

    // Safety fallback: never hang longer than 1 second
    const timer = setTimeout(() => {
      setIsReady(true);
    }, 1000);

    return () => clearTimeout(timer);
  }, [isAuthReady]);

  useEffect(() => {
    if (isReady) {
      SplashScreen.hideAsync().catch(() => { });
    }
  }, [isReady]);

  useEffect(() => {
    if (!isReady) return;

    const segs = segments as any[];
    const isOnRoot = !segs[0] || segs[0] === 'index' || segs[0] === '';

    if (!userData && !isOnRoot) {
      router.replace('/');
    }
  }, [userData, segments, isReady]);

  if (!isReady) return null;

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="LogsDetails" options={{ headerShown: false }} />
        <Stack.Screen name="EmpLogs" options={{ headerShown: false }} />
        <Stack.Screen name="AdminLeave" options={{ headerShown: false }} />
        <Stack.Screen name="AdminPermission" options={{ headerShown: false }} />
        <Stack.Screen name="AdminOt" options={{ headerShown: false }} />
        <Stack.Screen name="AdminWfh" options={{ headerShown: false }} />
        <Stack.Screen name="AdminEmp" options={{ headerShown: false }} />
        <Stack.Screen name="AdminTimesheet" options={{ headerShown: false }} />
        <Stack.Screen name="AdminProject" options={{ headerShown: false }} />
        <Stack.Screen name="AdminAllocation" options={{ headerShown: false }} />
        <Stack.Screen name="AdminClient" options={{ headerShown: false }} />
        <Stack.Screen name="AdminCreateClient" options={{ headerShown: false }} />
        <Stack.Screen name="AdminViewClientEdit" options={{ headerShown: false }} />
        <Stack.Screen name="EmployeeLeave" options={{ headerShown: false }} />
        <Stack.Screen name="EmployeePermission" options={{ headerShown: false }} />
        <Stack.Screen name="EmployeeOt" options={{ headerShown: false }} />
        <Stack.Screen name="EmployeeWfh" options={{ headerShown: false }} />
        <Stack.Screen name="EmployeeProject" options={{ headerShown: false }} />
        <Stack.Screen name="ProfileScreen" options={{ headerShown: false }} />
        <Stack.Screen name="EmployeeTimesheet" options={{ headerShown: false }} />
      </Stack>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootLayoutNav />
    </AuthProvider>
  );
}