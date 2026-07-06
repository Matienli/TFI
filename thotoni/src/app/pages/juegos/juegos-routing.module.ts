import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { JuegosPage } from './juegos.page';

const routes: Routes = [
  {
    path: '',
    component: JuegosPage
  },  {
    path: 'ahorcado',
    loadChildren: () => import('./ahorcado/ahorcado.module').then( m => m.AhorcadoPageModule)
  },
  {
    path: 'trivia',
    loadChildren: () => import('./trivia/trivia.module').then( m => m.TriviaPageModule)
  },
  {
    path: 'memotest',
    loadChildren: () => import('./memotest/memotest.module').then( m => m.MemotestPageModule)
  }

];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class JuegosPageRoutingModule {}
