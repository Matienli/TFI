import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { EncuestasPreviasPage } from './encuestas-previas.page';

const routes: Routes = [
  {
    path: '',
    component: EncuestasPreviasPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class EncuestasPreviasPageRoutingModule {}
