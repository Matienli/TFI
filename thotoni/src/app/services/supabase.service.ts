import { Preferences } from '@capacitor/preferences';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://jftpbkkuzyfkfrkxuooa.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpmdHBia2t1enlma2Zya3h1b29hIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ5MTIxNTgsImV4cCI6MjA5MDQ4ODE1OH0.jWE8hJymaJxy1jI7orcIBxfPBz1I-J2JIaFfK_36LBc';

// Adaptador para que Supabase entienda a Capacitor Preferences
const supabaseAuthStorage = {
  getItem: async (key: string) => {
    const { value } = await Preferences.get({ key });
    return value;
  },
  setItem: async (key: string, value: string) => {
    await Preferences.set({ key, value });
  },
  removeItem: async (key: string) => {
    await Preferences.remove({ key });
  },
};

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: supabaseAuthStorage,
    persistSession: true, 
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});