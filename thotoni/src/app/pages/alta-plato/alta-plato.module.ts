import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { AltaPlatoPageRoutingModule } from './alta-plato-routing.module';

import { AltaPlatoPage } from './alta-plato.page';
import { RouterLink } from '@angular/router';

@NgModule({
    imports: [CommonModule, RouterLink, FormsModule, IonicModule, AltaPlatoPageRoutingModule, ReactiveFormsModule],
    declarations: [AltaPlatoPage],
    exports: [AltaPlatoPage],
})
export class AltaPlatoPageModule {}
