import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { environment } from 'src/environments/environment';
import { AuthMockService } from './auth.mock';
import { AuthApiService } from './auth.api';
import { AuthResponse } from './auth-response';
import { ProfileService } from './profile.service';
import { Preferences } from '@capacitor/preferences';
import { supabase } from './supabase.service';
import { UserInterface } from '../interfaces/user.interface';

@Injectable({
    providedIn: 'root',
})
export class AuthService {
    private authState = new BehaviorSubject<boolean>(false);
    authState$ = this.authState.asObservable();

    constructor(private mock: AuthMockService, private api: AuthApiService, private profileService: ProfileService) {
        this.init();
    }

    private async init() {
        const user = await this.getStoredUser();
        this.authState.next(!!user); // "!!" convierte el valor a booleano
    }

    async getStoredUser(): Promise<UserInterface | null> {
        const { value } = await Preferences.get({
            key: 'user',
        });

        return value ? JSON.parse(value) : null;
    }

    async login(email: string, password: string) {
        // const data = environment.useMockAuth
        //     ? await this.mock.login(email, password)
        //     : await this.api.login(email, password);

        const data = await this.api.login(email, password);

        if (!data.id) {
            throw new Error('No se pudo recuperar el usuario autenticado');
        }

        await Preferences.set({
            key: 'user',
            value: JSON.stringify(data),
        });

        this.authState.next(true);

        return data;
    }

    async logout() {
        if (environment.useMockAuth) {
            this.mock.logout();
        } else {
            await this.api.logout();
        }

        await this.profileService.clearLocalUser();

        this.authState.next(false);
    }

    // async getUserRole() {
    //     const user = await this.getStoredUser();
    //     return user?.perfil ?? null;
    // }

    async updateStoredUser(data: any) {
        await Preferences.set({
            key: 'user',
            value: JSON.stringify(data),
        });
    }

    isLoggedIn() {
        return this.authState.value;
    }

    async register(email: string, password: string): Promise<AuthResponse> {
        return environment.useMockAuth ? this.mock.register(email, password) : this.api.register(email, password);
    }

    async createProfile(profile: any) {
        return environment.useMockAuth ? this.mock.createProfile(profile) : this.api.createProfile(profile);
    }

    async getSession() {
        return environment.useMockAuth ? this.mock.getSession() : this.api.getSession();
    }

    async getPerfil(email: string) {
        const { data, error } = await supabase.from('profiles').select('perfil').eq('email', email).single();

        if (error) {
            console.error('Error al obtener perfil:', error);
            return null;
        }

        return data?.perfil;
    }

    async registerAnonymous(nombre: string, fotoDataUrl: string) {
        const data = environment.useMockAuth
            ? await this.mock.registerAnonymous(nombre, fotoDataUrl)
            : await this.api.registerAnonymous(nombre, fotoDataUrl);

        await Preferences.set({
            key: 'user',
            value: JSON.stringify(data),
        });

        this.authState.next(true);
        return data;
    }
}
