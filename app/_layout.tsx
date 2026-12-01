import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/auth';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { session, business, isLoaded, setSession, setBusiness, setLoaded } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoaded(true);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      if (session) {
        const { data } = await supabase
          .from('businesses')
          .select('*')
          .eq('owner_id', session.user.id)
          .single();
        setBusiness(data ?? null);
      } else {
        setBusiness(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    SplashScreen.hideAsync();

    const inAuth = segments[0] === '(auth)';

    if (!session && !inAuth) {
      router.replace('/(auth)/login');
    } else if (session && inAuth) {
      router.replace(business ? '/(app)' : '/onboarding');
    } else if (session && !inAuth && !business && segments[0] !== 'onboarding') {
      router.replace('/onboarding');
    }
  }, [session, business, segments, isLoaded]);

  return <Stack screenOptions={{ headerShown: false }} />;
}
