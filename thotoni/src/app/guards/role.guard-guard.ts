import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ProfileService } from '../services/profile.service';

export function roleGuard(rolesPermitidos: string[]): CanActivateFn {
  return async () => {
    const router = inject(Router);
    const profileService = inject(ProfileService);

    const profile = await profileService.getLocalProfile();

    if (!profile) {
      return router.parseUrl('/login');
    }

    if (rolesPermitidos.includes(profile.perfil)) {
      return true;
    }

    return router.parseUrl('/sin-acceso');
  };
}