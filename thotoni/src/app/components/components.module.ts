import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { RouterModule } from '@angular/router';
import { ClientMainComponent } from './client.main/client.main.component';
import { CocineroComponent } from './cocinero/cocinero.component';
import { ProductComponent } from './product/product.component';
import { AltaPlatoPageModule } from '../pages/alta-plato/alta-plato.module';
import { MozoComponent } from './mozo/mozo.component';
import { CantineroComponent } from './cantinero/cantinero.component';
import { AltaBebidaPageModule } from '../pages/alta-bebida/alta-bebida.module';
import { DuenioSupervisorMainComponent } from './duenio-supervisor-main/duenio-supervisor-main.component';
import { MetreComponent } from './metre/metre.component';
import { RegisterPageModule } from '../pages/register/register.module';

@NgModule({
    declarations: [
        ClientMainComponent,
        CocineroComponent,
        MozoComponent,
        CantineroComponent,
        DuenioSupervisorMainComponent,
        ProductComponent,
        MetreComponent,
    ],
    imports: [CommonModule, IonicModule, AltaPlatoPageModule, AltaBebidaPageModule, RouterModule, RegisterPageModule],
    exports: [
        ClientMainComponent,
        CocineroComponent,
        MozoComponent,
        CantineroComponent,
        DuenioSupervisorMainComponent,
        ProductComponent,
        MetreComponent,
        RouterModule,
        IonicModule,
    ],
    schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ComponentsModule {}
