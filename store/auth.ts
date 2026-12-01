import { create } from 'zustand';
import { Session, User } from '@supabase/supabase-js';
import { Business } from '@/lib/types';

interface AuthStore {
  session: Session | null;
  user: User | null;
  business: Business | null;
  isLoaded: boolean;
  setSession: (session: Session | null) => void;
  setBusiness: (business: Business | null) => void;
  setLoaded: (loaded: boolean) => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  session: null,
  user: null,
  business: null,
  isLoaded: false,
  setSession: (session) => set({ session, user: session?.user ?? null }),
  setBusiness: (business) => set({ business }),
  setLoaded: (isLoaded) => set({ isLoaded }),
}));
