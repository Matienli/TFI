import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard-guard';
import { clienteRegistradoGuard } from './guards/cliente-registrado.guard';

const routes: Routes = [
    {
        path: '',
        loadChildren: () => import('./splash/splash.module').then((m) => m.SplashPageModule),
    },
    {
        path: 'ingresar',
        loadChildren: () => import('./pages/login/login.module').then((m) => m.LoginPageModule),
    },
    {
        path: 'registrarse',
        loadChildren: () => import('./pages/register/register.module').then((m) => m.RegisterPageModule),
    },
    {
        path: 'registro-anonimo',
        loadChildren: () =>
            import('./pages/register-anonimo/register-anonimo.module').then((m) => m.RegisterAnonimoPageModule),
    },
    {
        path: 'inicio',
        loadChildren: () => import('./pages/main/main.module').then((m) => m.MainPageModule),
        canActivate: [authGuard],
    },
    {
        path: 'alta-empleado',
        loadChildren: () => import('./pages/alta-empleado/alta-empleado.module').then((m) => m.AltaEmpleadoPageModule),
    },
    {
        path: 'alta-plato',
        loadChildren: () => import('./pages/alta-plato/alta-plato.module').then((m) => m.AltaPlatoPageModule),
    },
    {
        path: 'alta-bebida',
        loadChildren: () => import('./pages/alta-bebida/alta-bebida.module').then((m) => m.AltaBebidaPageModule),
    },
    {
        path: 'menu',
        loadChildren: () => import('./pages/menu/menu.module').then((m) => m.MenuPageModule),
    },
    {
        path: 'alta-mesa',
        loadChildren: () => import('./pages/alta-mesa/alta-mesa.module').then((m) => m.AltaMesaPageModule),
    },
    {
        path: 'chat/:mesaId',
        loadChildren: () => import('./pages/chat/chat.module').then((m) => m.ChatPageModule),
        canActivate: [authGuard],
    },
    {
        path: 'encuesta/:mesaId/:pedidoId',
        loadChildren: () => import('./pages/encuesta/encuesta.module').then((m) => m.EncuestaPageModule),
        canActivate: [authGuard],
    },
    {
        path: 'encuestas-previas',
        loadChildren: () =>
            import('./pages/encuestas-previas/encuestas-previas.module').then((m) => m.EncuestasPreviasPageModule),
        canActivate: [authGuard],
    },
    {
        path: 'juegos',
        loadChildren: () => import('./pages/juegos/juegos.module').then( m => m.JuegosPageModule)
    },
    {
    path: 'juegos/ahorcado',
    loadChildren: () =>
        import('./pages/juegos/ahorcado/ahorcado.module')
        .then(m => m.AhorcadoPageModule)
    }


];
@NgModule({
    imports: [RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })],
    exports: [RouterModule],
})
export class AppRoutingModule {}
