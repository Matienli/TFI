import { Component, OnInit } from '@angular/core';

import { FormBuilder, FormGroup, Validators } from '@angular/forms';

import { Router } from '@angular/router';

import { ToastController } from '@ionic/angular';

import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';

import { Haptics, ImpactStyle } from '@capacitor/haptics';

import { MesaService } from '../../services/mesa';
import { QrService } from '../../services/qr';

@Component({
    selector: 'app-alta-mesa',
    templateUrl: './alta-mesa.page.html',
    styleUrls: ['./alta-mesa.page.scss'],
    standalone: false,
})
export class AltaMesaPage implements OnInit {
    form!: FormGroup;

    fotoBase64: string | null = null;

    fotoPreview: string | null = null;

    qrDataUrl: string | null = null;

    cargando = false;

    constructor(
        private fb: FormBuilder,
        private mesaService: MesaService,
        private qrService: QrService,
        private router: Router,
        private toastCtrl: ToastController
    ) {}

    ngOnInit() {
        this.form = this.fb.group({
            numero: ['', [Validators.required, Validators.pattern('^[0-9]+$'), Validators.min(1), Validators.max(15)]],

            capacidad: [
                '',
                [Validators.required, Validators.pattern('^[0-9]+$'), Validators.min(1), Validators.max(10)],
            ],

            tipo: ['', [Validators.required]],
        });
    }

    get numero() {
        return this.form.get('numero');
    }

    get capacidad() {
        return this.form.get('capacidad');
    }

    get tipo() {
        return this.form.get('tipo');
    }

    get errorNumero(): string {
        const c = this.numero;

        if (!c?.touched || c.valid) {
            return '';
        }

        if (c.hasError('required')) {
            return 'El número de mesa es obligatorio.';
        }

        if (c.hasError('pattern')) {
            return 'Solo se permiten números.';
        }

        if (c.hasError('min')) {
            return 'El número mínimo es 1.';
        }

        if (c.hasError('max')) {
            return 'El número máximo es 15.';
        }

        return '';
    }

    get errorCapacidad(): string {
        const c = this.capacidad;

        if (!c?.touched || c.valid) {
            return '';
        }

        if (c.hasError('required')) {
            return 'La capacidad es obligatoria.';
        }

        if (c.hasError('pattern')) {
            return 'Solo se permiten números.';
        }

        if (c.hasError('min')) {
            return 'La capacidad mínima es 1.';
        }

        if (c.hasError('max')) {
            return 'La capacidad máxima es 10.';
        }

        return '';
    }

    get errorTipo(): string {
        const c = this.tipo;

        if (!c?.touched || c.valid) {
            return '';
        }

        if (c.hasError('required')) {
            return 'Seleccioná un tipo de mesa.';
        }

        return '';
    }

    async tomarFoto() {
        try {
            const imagen = await Camera.getPhoto({
                quality: 90,
                allowEditing: false,
                resultType: CameraResultType.DataUrl,
                source: CameraSource.Camera,
            });

            if (imagen.dataUrl) {
                this.fotoBase64 = imagen.dataUrl;

                this.fotoPreview = imagen.dataUrl;
            }
        } catch (error: any) {
            if (error?.message !== 'User cancelled photos app') {
                this.mostrarError('No se pudo acceder a la cámara');
            }
        }
    }

    exito = false;

    async guardar() {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            await Haptics.impact({ style: ImpactStyle.Heavy });
            this.mostrarError('Completá todos los campos correctamente');
            return;
        }

        if (!this.fotoBase64) {
            await Haptics.impact({ style: ImpactStyle.Heavy });
            this.mostrarError('Es obligatorio tomar una foto');
            return;
        }

        this.cargando = true;

        try {
            const numero = Number(this.form.value.numero);
            const capacidad = Number(this.form.value.capacidad);
            const tipo = this.form.value.tipo;

            const existe = await this.mesaService.existeMesa(numero);
            if (existe) {
                await Haptics.impact({ style: ImpactStyle.Heavy });
                this.mostrarError(`La mesa ${numero} ya existe`);
                return;
            }

            const fotoUrl = await this.mesaService.subirFotoMesa(this.fotoBase64, numero);
            if (!fotoUrl) {
                this.mostrarError('No se pudo subir la foto');
                return;
            }

            const contenidoQr = JSON.stringify({ tipo: 'mesa', numero });
            const qrBase64 = await this.qrService.generarQrDataUrl(contenidoQr);
            if (!qrBase64) {
                this.mostrarError('No se pudo generar el QR');
                return;
            }

            this.qrDataUrl = qrBase64;

            const qrUrl = await this.mesaService.subirQrMesa(qrBase64, numero);
            if (!qrUrl) {
                this.mostrarError('No se pudo subir el QR');
                return;
            }

            const { error } = await this.mesaService.agregarMesa({
                numero,
                capacidad,
                tipo,
                disponibilidad: 'vacia',
                foto_url: fotoUrl,
                qr_url: qrUrl,
            });

            if (error) throw error;

            await Haptics.impact({ style: ImpactStyle.Light });

            this.exito = true;
            setTimeout(() => {
                this.exito = false;
                this.mostrarExito('Mesa creada correctamente');
                this.form.reset();
                this.fotoBase64 = null;
                this.fotoPreview = null;
                this.qrDataUrl = null;
            }, 1000);
        } catch (error) {
            console.error('ERROR CREANDO MESA:', error);
            await Haptics.impact({ style: ImpactStyle.Heavy });
            this.mostrarError('Error inesperado al crear la mesa');
        } finally {
            this.cargando = false;
        }
    }

    async mostrarError(msg: string) {
        const toast = await this.toastCtrl.create({
            message: msg,

            duration: 2500,

            color: 'danger',

            position: 'top',
        });

        await toast.present();
    }

    async mostrarExito(msg: string) {
        const toast = await this.toastCtrl.create({
            message: msg,

            duration: 2500,

            color: 'success',

            position: 'top',
        });

        await toast.present();
    }

    volver() {
        this.router.navigate(['/inicio']);
    }
}
