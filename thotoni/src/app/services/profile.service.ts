import { Injectable } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { supabase } from './supabase.service';
import { throwError } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class ProfileService {
    private readonly STORAGE_KEY = 'user';

    // async fetchProfile(userId: string) {
    //     const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();

    //     if (error) throw error;

    //     return data;
    // }

    // async saveProfile(profile: any) {
    //     await Preferences.set({
    //         key: this.STORAGE_KEY,
    //         value: JSON.stringify(profile),
    //     });
    // }

    // async getLocalProfile() {
    //     const { value } = await Preferences.get({
    //         key: this.STORAGE_KEY,
    //     });

    //     return value ? JSON.parse(value) : null;
    // }

    async getLocalUser() {
        const { value } = await Preferences.get({
            key: this.STORAGE_KEY,
        });
        return value ? JSON.parse(value) : null
    }

    async setLocalUser(user:any) {
        await Preferences.set({
            key: this.STORAGE_KEY,
            value: JSON.stringify(user)
        })
    }

    async clearLocalUser() {
        await Preferences.remove({
            key: this.STORAGE_KEY,
        });
    }

    // async refreshProfile(userId: string) {
    //     const profile = await this.fetchProfile(userId);
    //     await this.saveProfile(profile);
    //     return profile;
    // }

    async getLocalProfile() {
        const { value } = await Preferences.get({
            key: this.STORAGE_KEY,
        });
        const user = value ? JSON.parse(value) : null;

        return user.perfil;
    }

    // Backwards-compatible helper used by components
    async getPerfil(): Promise<string | null> {
        const { value } = await Preferences.get({ key: this.STORAGE_KEY });
        const user = value ? JSON.parse(value) : null;
        return user ? user.perfil ?? null : null;
    }

    // async getEstado() {
    //     const profile = await this.getLocalProfile();
    //     return profile?.estado ?? null;
    // }
}
