import { UserInterface } from './../interfaces/user.interface';
import { Injectable } from '@angular/core';
import { supabase } from './supabase.service';
import { AuthResponse } from './auth-response';

@Injectable({
    providedIn: 'root',
})
export class AuthApiService {
    async login(email: string, password: string): Promise<UserInterface> {
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
        });

        if (error) throw error;

        const user = data.user;

        const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .single();

        if (profileError) throw profileError;

        // Clientes registrados requieren aprobación; anónimos ingresan directo
        if (profile.perfil === 'cliente' && profile.estado !== 'aprobado') {
            await supabase.auth.signOut();

            throw new Error(
                profile.estado === 'pendiente' ? 'Tu cuenta está pendiente de aprobación' : 'Tu cuenta fue rechazada'
            );
        }

        return {
            id: user.id,
            email: user.email ?? profile.email,
            nombre: profile.nombre,
            apellido: profile.apellido ?? '',
            dni: profile.dni ?? '',
            foto_url: profile.foto_url,
            perfil: profile.perfil,
            estado: profile.estado,
            mesa_asignada: profile.mesa_asignada ?? null,
        } as UserInterface;
    }

    async register(email: string, password: string): Promise<AuthResponse> {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
        });

        if (error) throw error;

        // return {
        //     user: {
        //         id: data.user?.id ?? '',
        //         email: data.user?.email ?? '',
        //     },
        //     perfil: 'cliente',
        //     estado: 'pendiente',
        //     mesa_asignada: null,
        // };

        return {
            user: data.user
                ? {
                      id: data.user.id,
                      email: data.user.email ?? '',
                  }
                : null,
            session: data.session,
            perfil: 'cliente',
        };
    }

    async createProfile(profile: any) {
        const { error } = await supabase.from('profiles').insert(profile);
        if (error) throw error;
    }

    async logout() {
        await supabase.auth.signOut();
    }

    async getSession() {
        const { data } = await supabase.auth.getSession();
        return data.session?.user ?? null;
    }

    async registerAnonymous(nombre: string, fotoDataUrl: string): Promise<UserInterface> {
        const uid = crypto.randomUUID();
        const email = `anonimo.${uid}@thotoni.local`;
        const password = `${crypto.randomUUID()}Aa1!`;

        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
            email,
            password,
        });

        if (signUpError) throw signUpError;
        if (!signUpData.user) throw new Error('No se pudo crear el usuario anónimo');

        const user = signUpData.user;
        let foto_url = fotoDataUrl;

        if (fotoDataUrl.startsWith('data:image')) {
            const fileName = `${user.id}.jpg`;
            const base64 = fotoDataUrl.split(',')[1];
            const byteCharacters = atob(base64);
            const byteNumbers = new Array(byteCharacters.length);
            for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
            }
            const byteArray = new Uint8Array(byteNumbers);
            const blob = new Blob([byteArray], { type: 'image/jpeg' });

            const { error: uploadError } = await supabase.storage
                .from('profilePics')
                .upload(fileName, blob, { contentType: 'image/jpeg', upsert: true });

            if (uploadError) throw uploadError;

            const { data: urlData } = supabase.storage.from('profilePics').getPublicUrl(fileName);
            foto_url = urlData.publicUrl;
        }

        const { error: profileError } = await supabase.from('profiles').insert({
            id: user.id,
            nombre,
            apellido: '',
            dni: `ANON-${uid.slice(0, 8)}`,
            email,
            foto_url,
            perfil: 'anonimo',
            estado: 'aprobado',
        });

        if (profileError) throw profileError;

        if (!signUpData.session) {
            const { error: loginError } = await supabase.auth.signInWithPassword({ email, password });
            if (loginError) throw loginError;
        }

        return {
            id: user.id,
            email,
            nombre,
            apellido: '',
            dni: `ANON-${uid.slice(0, 8)}`,
            foto_url,
            perfil: 'anonimo',
            estado: 'aprobado',
            mesa_asignada: null,
        };
    }
}
