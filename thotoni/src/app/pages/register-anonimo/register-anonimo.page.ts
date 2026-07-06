import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { AuthService } from '../../services/auth.service';
import { environment } from 'src/environments/environment';
import { UiService } from 'src/app/services/ui.service';

@Component({
    selector: 'app-register-anonimo',
    templateUrl: './register-anonimo.page.html',
    styleUrls: ['./register-anonimo.page.scss'],
    standalone: false,
})
export class RegisterAnonimoPage implements OnInit {
    form!: FormGroup;
    image: string | undefined;
    useImage = environment.useMockImage;
    registerEstado: 'idle' | 'cargando' | 'exito' = 'idle';

    constructor(
        private fb: FormBuilder,
        private authService: AuthService,
        private router: Router,
        private ui: UiService
    ) {}

    ngOnInit() {
        this.form = this.fb.group({
            nombre: ['', [Validators.required, Validators.minLength(2)]],
        });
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
            this.ui.showToast('No se pudo tomar la foto');
        }
    }

    async onRegister() {
        if (this.registerEstado !== 'idle') return;

        if (this.form.invalid) {
            this.ui.showToast('El nombre es obligatorio (mínimo 2 caracteres)');
            return;
        }

        if (!this.image) {
            this.ui.showToast('Debe tomar una foto');
            return;
        }

        const { nombre } = this.form.value;
        this.registerEstado = 'cargando';

        try {
            await this.authService.registerAnonymous(nombre.trim(), this.image);
            this.registerEstado = 'exito';

            setTimeout(() => {
                this.ui.showToast('Registro anónimo exitoso', 'success');
                this.router.navigate(['/inicio']);
                this.registerEstado = 'idle';
            }, 600);
        } catch (error: any) {
            console.error('REGISTER ANON ERROR:', error);
            this.registerEstado = 'idle';
            this.ui.showToast(error.message || 'Error al registrarse', 'danger');
        }
    }
}
