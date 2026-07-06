import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { AltaBebidaPageRoutingModule } from './alta-bebida-routing.module';

import { AltaBebidaPage } from './alta-bebida.page';

@NgModule({
    imports: [CommonModule, FormsModule, IonicModule, AltaBebidaPageRoutingModule, ReactiveFormsModule],
    declarations: [AltaBebidaPage],
    exports: [AltaBebidaPage],
})
export class AltaBebidaPageModule {}
