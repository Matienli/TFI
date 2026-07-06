import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ProfileService } from '../services/profile.service';

export const approvedGuard: CanActivateFn = async () => {
  const profileService = inject(ProfileService);
  const router = inject(Router);

  const profile = await profileService.getLocalProfile();

  if (!profile) return router.parseUrl('/login');

  if (profile.estado === 'aprobado') return true;

  if (profile.estado === 'pendiente') {
    return router.parseUrl('/pendiente');
  }

  if (profile.estado === 'rechazado') {
    return router.parseUrl('/rechazado');
  }

  return router.parseUrl('/login');
};