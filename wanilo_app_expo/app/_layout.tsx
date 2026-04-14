import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useAuthStore } from '@/hooks/useAuthStore';
import { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

export { ErrorBoundary };

export default function RootLayout() {
  const { initialize, isInitialized } = useAuthStore();
  const [fontsLoaded] = useFonts({});

  useEffect(() => {
    initialize().catch(console.warn);
  }, []);

  useEffect(() => {
    if (isInitialized && fontsLoaded) {
      SplashScreen.hideAsync().catch(console.warn);
    }
  }, [isInitialized, fontsLoaded]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="auth" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(driver)" />
        <Stack.Screen name="trips/[id]" options={{ presentation: 'card' }} />
        <Stack.Screen name="bookings/[id]" options={{ presentation: 'card' }} />
        <Stack.Screen name="messages/[id]" options={{ presentation: 'card' }} />
        <Stack.Screen name="users/[id]" options={{ presentation: 'card' }} />
        <Stack.Screen name="payment/[bookingId]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="review/[bookingId]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="driver/apply" options={{ presentation: 'card' }} />
        <Stack.Screen name="driver/bookings" options={{ presentation: 'card' }} />
        <Stack.Screen name="driver/status" options={{ presentation: 'card' }} />
        <Stack.Screen name="settings" options={{ presentation: 'card' }} />
        <Stack.Screen name="transactions" options={{ presentation: 'card' }} />
        <Stack.Screen name="notifications" options={{ presentation: 'card' }} />
        <Stack.Screen name="trip-tracking/[bookingId]" options={{ presentation: 'card' }} />
        <Stack.Screen name="privacy-policy" options={{ presentation: 'card' }} />
        <Stack.Screen name="terms" options={{ presentation: 'card' }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
