import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ProfileService } from '../services/profile.service';
import { UiService } from '../services/ui.service';

/** Bloquea rutas reservadas a clientes registrados (no anónimos). */
export const clienteRegistradoGuard: CanActivateFn = async () => {
    const profileService = inject(ProfileService);
    const router = inject(Router);
    const ui = inject(UiService);

    const perfil = await profileService.getPerfil();

    if (perfil === 'cliente') {
        return true;
    }

    if (perfil === 'anonimo') {
        await ui.showToast('Los clientes anónimos solo pueden ver encuestas previas');
        return router.parseUrl('/inicio');
    }

    return router.parseUrl('/ingresar');
};
