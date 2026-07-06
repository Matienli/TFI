import { Component, Input, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { LoadingController, ToastController } from '@ionic/angular';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';
import { AuthService } from '../../services/auth.service';
import { supabase } from '../../services/supabase.service';
import { environment } from 'src/environments/environment';
import { UiService } from 'src/app/services/ui.service';

@Component({
    selector: 'app-register',
    templateUrl: './register.page.html',
    styleUrls: ['./register.page.scss'],
    standalone: false,
})
export class RegisterPage implements OnInit {
    registerForm!: FormGroup;
    image: string | undefined;
    default_image = 'https://cdn.prod.website-files.com/65e89895c5a4b8d764c0d70e/689f36244b9da2b6e44e1074_Ryan-7.jpg';
    useImage = environment.useMockImage;
    @Input() modoEmbebido = false;

    constructor(
        private fb: FormBuilder,
        private authService: AuthService,
        private loadingCtrl: LoadingController,
        private toastCtrl: ToastController,
        private router: Router,
        private ui: UiService
    ) {}

    ngOnInit() {
        this.registerForm = this.fb.group({
            nombre: ['', [Validators.required]],
            apellido: ['', [Validators.required]],
            dni: [
                '',
                [Validators.required, Validators.pattern('^[0-9]+$'), Validators.minLength(7), Validators.maxLength(8)],
            ],
            email: ['', [Validators.required, Validators.email]],
            password: ['', [Validators.required, Validators.minLength(8)]],
            confirmPassword: ['', [Validators.required]],
        });
    }

    registerEstado: 'idle' | 'cargando' | 'exito' = 'idle';

    private reproducirExito() {
        const ctx = new AudioContext();
        const notas = [880, 1100];
        notas.forEach((frecuencia, i) => {
            const oscilador = ctx.createOscillator();
            const ganancia = ctx.createGain();
            oscilador.connect(ganancia);
            ganancia.connect(ctx.destination);
            oscilador.type = 'sine';
            oscilador.frequency.value = frecuencia;
            const inicio = ctx.currentTime + i * 0.15;
            ganancia.gain.setValueAtTime(0.4, inicio);
            ganancia.gain.exponentialRampToValueAtTime(0.001, inicio + 0.3);
            oscilador.start(inicio);
            oscilador.stop(inicio + 0.3);
        });
    }

    async onRegister() {
        if (this.registerEstado !== 'idle') return;
        if (!this.validateForm()) return;

        if (!this.image) {
            this.ui.showToast('Debe tomar una foto');
            return;
        }

        const { nombre, apellido, dni, email, password } = this.registerForm.value;
        this.registerEstado = 'cargando';

        try {
            const { user } = await this.authService.register(email, password);
            if (!user) throw new Error('No se pudo crear el usuario');

            let foto_url = '';

            if (this.image.startsWith('data:image')) {
                const fileName = `${user.id}.jpg`;
                const base64 = this.image.split(',')[1];

                const { error: uploadError } = await supabase.storage
                    .from('profilePics')
                    .upload(fileName, this.base64ToBlob(base64), {
                        contentType: 'image/jpeg',
                        upsert: true,
                    });

                if (uploadError) throw uploadError;

                const { data } = supabase.storage.from('profilePics').getPublicUrl(fileName);
                foto_url = data.publicUrl;
            } else {
                foto_url = this.image;
            }

            await this.authService.createProfile({
                id: user.id,
                nombre,
                apellido,
                dni,
                email,
                foto_url,
                perfil: 'cliente',
                estado: 'pendiente',
            });

            this.registerEstado = 'exito';
            this.reproducirExito();

            setTimeout(() => {
                this.ui.showToast('Usuario registrado correctamente', 'success');
                this.router.navigate(['/ingresar']);
                this.registerEstado = 'idle';
            }, 900);
        } catch (error: any) {
            console.error('REGISTER ERROR:', error);
            this.registerEstado = 'idle';
            this.ui.showToast(error.message || 'Error al registrar', 'danger');
        }
    }

    // Validaciones
    validateForm(): Boolean {
        const controls = this.registerForm.controls;
        if (controls['apellido'].errors?.['required']) {
            this.ui.showToast('El apellido es obligatorio');
            return false;
        }

        if (controls['nombre'].errors?.['required']) {
            this.ui.showToast('El nombre es obligatorio');
            return false;
        }

        if (controls['dni'].errors) {
            if (controls['dni'].errors['required']) {
                this.ui.showToast('El DNI es obligatorio');
                return false;
            }
            if (controls['dni'].errors['pattern']) {
                this.ui.showToast('El DNI debe contener solo números');
                return false;
            }
            if (controls['dni'].errors['minlength'] || controls['dni'].errors['maxlength']) {
                this.ui.showToast('El DNI debe tener entre 7 y 8 dígitos');
                return false;
            }
        }

        if (controls['email'].errors) {
            if (controls['email'].errors['required']) {
                this.ui.showToast('El email es obligatorio');
                return false;
            }
            if (controls['email'].errors['email']) {
                this.ui.showToast('El formato del email no es válido');
                return false;
            }
        }

        if (controls['password'].errors) {
            if (controls['password'].errors['required']) {
                this.ui.showToast('La contraseña es obligatoria');
                return false;
            }
            if (controls['password'].errors['minlength']) {
                this.ui.showToast('La contraseña debe tener al menos 8 caracteres');
                return false;
            }
        }

        if (controls['password'].value !== controls['confirmPassword']?.value) {
            this.ui.showToast('Las contraseñas no coinciden');
            return false;
        }

        return true;
    }

    async takeSelfie() {
        try {
            if (this.useImage) {
                this.image = environment.mockImageUrl;
                return;
            }

            const photo = await Camera.getPhoto({
                quality: 90,
                allowEditing: false,
                resultType: CameraResultType.DataUrl,
                source: CameraSource.Camera,
            });

            this.image = photo.dataUrl;
        } catch (error) {
            console.error('Error al tomar foto', error);
        }
    }

    base64ToBlob(base64: string): Blob {
        const byteCharacters = atob(base64);
        const byteNumbers = new Array(byteCharacters.length);

        for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
        }

        const byteArray = new Uint8Array(byteNumbers);
        return new Blob([byteArray], { type: 'image/jpeg' });
    }

    parseDNI(data: string | undefined) {
        if (!data) {
            this.ui.showToast('Formato DNI no reconocido', 'danger');
            return;
        }

        const campos = data.split('@');

        if (campos.length >= 5) {
            this.registerForm.patchValue({
                nombre: campos[2],
                apellido: campos[1],
                genero: campos[3],
                dni: campos[4],
            });
        }
    }

    async scanDNI() {
        try {
            await BarcodeScanner.requestPermissions();

            const result = await BarcodeScanner.scan();

            if (result.barcodes.length > 0) {
                const rawValue = result.barcodes[0].rawValue;

                console.log('Código leído:', rawValue);
                this.parseDNI(rawValue);
            }
        } catch (error) {
            this.ui.showToast('Error escaneando DNI:' + error, 'danger');
        }
    }
}
