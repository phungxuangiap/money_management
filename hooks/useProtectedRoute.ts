import { useAuth } from '@/context/AuthContext';
import { useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';

export function useProtectedRoute() {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!user && !inAuthGroup) {
      // Redirect to login if not authenticated and trying to access protected route
      router.replace('/login');
    } else if (user && inAuthGroup) {
      // Redirect to dashboard if authenticated and trying to access auth screens
      router.replace('/dashboard');
    }
  }, [user, loading, segments]);

  return { user, loading };
}
