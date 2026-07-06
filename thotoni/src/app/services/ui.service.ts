import { Injectable } from '@angular/core';
import { ToastController } from '@ionic/angular';

@Injectable({
    providedIn: 'root',
})
export class UiService {
    constructor(private toastCtrl: ToastController) {}

    async showToast(
        mensaje: string,
        color: string = 'danger',
        duracion: number = 2000,
        posicion: 'top' | 'middle' | 'bottom' = 'top'
    ) {
        const toast = await this.toastCtrl.create({
            message: mensaje,
            duration: duracion,
            color,
            position: posicion,
        });

        await toast.present();
    }
}