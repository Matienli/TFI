import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { RegisterAnonimoPageRoutingModule } from './register-anonimo-routing.module';
import { RegisterAnonimoPage } from './register-anonimo.page';

@NgModule({
    imports: [CommonModule, ReactiveFormsModule, IonicModule, RegisterAnonimoPageRoutingModule],
    declarations: [RegisterAnonimoPage],
})
export class RegisterAnonimoPageModule {}
