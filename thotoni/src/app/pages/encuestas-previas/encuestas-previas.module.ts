import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { EncuestasPreviasPageRoutingModule } from './encuestas-previas-routing.module';

import { EncuestasPreviasPage } from './encuestas-previas.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    EncuestasPreviasPageRoutingModule
  ],
  declarations: [EncuestasPreviasPage]
})
export class EncuestasPreviasPageModule {}
