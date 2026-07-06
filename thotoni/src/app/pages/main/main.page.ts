import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from 'src/app/services/auth.service';
import { ProfileService } from './../../services/profile.service';

@Component({
    selector: 'app-main',
    templateUrl: './main.page.html',
    styleUrls: ['./main.page.scss'],
    standalone: false,
})
export class MainPage implements OnInit {
    perfil: string | null = null;

    constructor(private profileService: ProfileService, private auth: AuthService, private router: Router) {}

    async ngOnInit() {
        await this.cargarPerfil();

        this.auth.authState$.subscribe(async (loggedIn) => {
            if (loggedIn) {
                await this.cargarPerfil();
            }
        });
    }

    private async cargarPerfil() {
        const sessionData = await this.auth.getSession();

        if (!sessionData) {
            this.router.navigateByUrl('/ingresar');
            return;
        }

        const profile = await this.profileService.getLocalProfile();
        console.log('Profile completo:', JSON.stringify(profile));

        if (!profile) {
            this.router.navigateByUrl('/ingresar');
            return;
        }

        this.perfil = typeof profile === 'string' ? profile : profile?.perfil;
        console.log('Perfil cargado:', this.perfil);
    }

    get esDuenio() {
        return this.perfil === 'duenio';
    }
    get esSupervisor() {
        return this.perfil === 'supervisor';
    }
    get esMetre() {
        return this.perfil === 'metre';
    }
    get esMozo() {
        return this.perfil === 'mozo';
    }
    get esCocinero() {
        return this.perfil === 'cocinero';
    }
    get esCantinero() {
        return this.perfil === 'cantinero';
    }
    get esCliente() {
        return this.perfil === 'cliente';
    }
    get esAnonimo() {
        return this.perfil === 'anonimo';
    }
    get esClienteOAnonimo() {
        return this.esCliente || this.esAnonimo;
    }

    irAltaEmpleado() {
        this.router.navigateByUrl('/alta-empleado');
    }
    irLista() {
        this.router.navigateByUrl('/lista-empleados');
    }
    irAltaPlato() {
        this.router.navigateByUrl('/alta-plato');
    }
    irAltaBebida() {
        this.router.navigateByUrl('/alta-bebida');
    }
    irAltaMesa() {
        this.router.navigateByUrl('/alta-mesa');
    }

    logout() {
        this.auth.logout();
        this.router.navigateByUrl('/ingresar');
    }
}
