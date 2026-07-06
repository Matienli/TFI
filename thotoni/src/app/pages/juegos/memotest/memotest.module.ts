import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { MemotestPageRoutingModule } from './memotest-routing.module';

import { MemotestPage } from './memotest.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    MemotestPageRoutingModule
  ],
  declarations: [MemotestPage]
})
export class MemotestPageModule {}
