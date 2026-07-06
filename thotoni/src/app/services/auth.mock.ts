import { Injectable } from '@angular/core';
import { AuthResponse } from './auth-response';

@Injectable({
    providedIn: 'root',
})
export class AuthMockService {
    // Ingreso
    async login(email: string, password: string): Promise<AuthResponse> {
        await new Promise((res) => setTimeout(res, 1000)); // Simula espera

        // Usuarios (quick access)
        const quickUsers = [
            {
                id: '1',
                email: 'admin@test.com',
                password: '12345678',
                perfil: 'duenio',
                estado: 'aprobado',
            },
            {
                id: '2',
                email: 'mozo@test.com',
                password: '12345678',
                perfil: 'mozo',
                estado: 'aprobado',
            },
            {
                id: '3',
                email: 'juangomez@gmail.com',
                password: '12345678',
                perfil: 'cliente',
                estado: 'aprobado',
            },
        ];

        const quickUser = quickUsers.find((u) => u.email === email && u.password === password);

        if (quickUser) {
            return Promise.resolve({
                user: {
                    id: quickUser.id,
                    email: quickUser.email,
                } as any,
                session: {
                    access_token: 'mock-token',
                } as any,
                perfil: quickUser.perfil,
            });
        }

        // Usuarios registrados (localStorage)
        const users = JSON.parse(localStorage.getItem('mock_users') || '[]');

        const user = users.find((u: any) => u.email === email && u.password === password);

        if (!user) {
            return Promise.reject(new Error('Credenciales inválidas'));
        }

        return Promise.resolve({
            user,
            session: {
                access_token: 'mock-token',
            } as any,
            perfil: user.perfil,
        });
    }

    // Registro
    register(email: string, password: string): Promise<AuthResponse> {
        const users = JSON.parse(localStorage.getItem('mock_users') || '[]');

        // validar email duplicado
        const exists = users.find((u: any) => u.email === email);
        if (exists) {
            return Promise.reject(new Error('El email ya está registrado'));
        }

        const user = {
            id: crypto.randomUUID(), // genera id aleatorio
            email,
            password, // solo mock
        };

        users.push(user);
        localStorage.setItem('mock_users', JSON.stringify(users));

        return Promise.resolve({
            user,
            session: {
                access_token: 'mock-token',
            } as any,
            perfil: 'cliente', // ACA DEVOLVER NULL
        });
    }

    async createProfile(profile: any) {
        await new Promise((res) => setTimeout(res, 500));

        const profiles = JSON.parse(localStorage.getItem('mock_profiles') || '[]');

        // validar documento único
        // const exists = profiles.find((p: any) => p.dni === profile.dni);
        // if (exists) {
        //     throw new Error('El documento ya está registrado');
        // }

        profiles.push(profile);

        localStorage.setItem('mock_profiles', JSON.stringify(profiles));
    }

    logout() {
        localStorage.removeItem('mock_session');
    }

    getSession() {
        const session = localStorage.getItem('mock_session');
        return session ? JSON.parse(session) : null;
    }

    getProfile(userId: string) {
        // Esta funcion sirve para filtrar que mostrar en el dashboard de usuario segun profile
        const quickProfiles = [
            {
                id: '1',
                nombre: 'Dueño',
                perfil: 'duenio',
                estado: 'aprobado',
            },
            {
                id: '2',
                nombre: 'Mozo',
                perfil: 'mozo',
                estado: 'aprobado',
            },
        ];

        const quick = quickProfiles.find((p) => p.id === userId);
        if (quick) return quick;

        const profiles = JSON.parse(localStorage.getItem('mock_profiles') || '[]');
        return profiles.find((p: any) => p.id === userId);
    }

    async registerAnonymous(nombre: string, fotoDataUrl: string) {
        const id = crypto.randomUUID();
        const email = `anonimo.${id}@thotoni.local`;

        const profile = {
            id,
            email,
            nombre,
            apellido: '',
            dni: `ANON-${id.slice(0, 8)}`,
            foto_url: fotoDataUrl,
            perfil: 'anonimo',
            estado: 'aprobado',
            mesa_asignada: null,
        };

        await this.createProfile(profile);

        return profile;
    }

    getProducts() {
        return [
            {
                id: '1',
                nombre: 'Coca Cola',
                precio: 150,
                categoria: 'Bebida',
                descripcion: 'Refresco de cola',
                imagen: 'https://example.com/coca-cola.jpg',
            },
        ];
    }
}
