import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { LoadingController, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

import { environment } from 'src/environments/environment';
import { UiService } from 'src/app/services/ui.service';

@Component({
    selector: 'app-login',
    templateUrl: './login.page.html',
    styleUrls: ['./login.page.scss'],
    standalone: false,
})
export class LoginPage implements OnInit {
    loginForm!: FormGroup;
    isDev = environment.useMockAuth;

    avatarList: any = {
        cliente: 'https://api.dicebear.com/9.x/open-peeps/svg?seed=Michael',
        cliente2: 'https://api.dicebear.com/9.x/open-peeps/svg?seed=adeasd',
        'dueno-test': '/assets/icons/users/dueño.png',
        'metre-test': '/assets/icons/users/metre.png',
        'cocinero-test': '/assets/icons/users/cocinero.png',
        'cantinero-test': '/assets/icons/users/cantinera.png',
        'mozo-test': '/assets/icons/users/mozo.png',
    };
    testUsers = [
        {
            key: 'duenio',
            nombre: 'Dueño',
            email: 'dueniojorge1@gmail.com',
            password: '12345678',
            avatar: this.avatarList['dueno-test'],
        },
        {
            key: 'metre',
            nombre: 'Metre',
            email: 'metre1@gmail.com',
            password: '12345678m',
            avatar: this.avatarList['metre-test'],
        },
        {
            key: 'cocinero',
            nombre: 'Cocinero',
            email: 'cocinero@gmail.com',
            password: '12345678',
            avatar: this.avatarList['cocinero-test'],
        },
        {
            key: 'cantinero',
            nombre: 'Cantinera',
            email: 'cantinero@gmail.com',
            password: '12345678',
            avatar: this.avatarList['cantinero-test'],
        },
        {
            key: 'mozo',
            nombre: 'Mozo',
            email: 'mozo3@gmail.com',
            password: '12345678m',
            avatar: this.avatarList['mozo-test'],
        },
    ];
    testVisible = false;

    toggleTestUsers() {
        this.testVisible = !this.testVisible;
    }

    constructor(
        private fb: FormBuilder,
        private authService: AuthService,
        private loadingCtrl: LoadingController,
        private ui: UiService,
        private router: Router
    ) {}

    ngOnInit() {
        this.loginForm = this.fb.group({
            email: ['', [Validators.required, Validators.email]],
            password: ['', [Validators.required, Validators.minLength(8)]],
        });
    }

    loginEstado: 'idle' | 'cargando' | 'exito' = 'idle';

    async onLogin() {
        if (this.loginForm.invalid || this.loginEstado !== 'idle') {
            await Haptics.notification({ type: NotificationType.Error });

            const emailErrors = this.loginForm.controls['email'].errors;
            const passwordErrors = this.loginForm.controls['password'].errors;

            if (emailErrors?.['required']) {
                this.ui.showToast('El email es obligatorio');
                return;
            }
            if (emailErrors?.['email']) {
                this.ui.showToast('El formato del email no es válido');
                return;
            }
            if (passwordErrors?.['required']) {
                this.ui.showToast('La contraseña es obligatoria');
                return;
            }
            if (passwordErrors?.['minlength']) {
                this.ui.showToast('La contraseña es demasiado corta');
                return;
            }
            return;
        }

        const { email, password } = this.loginForm.value;
        this.loginEstado = 'cargando';

        try {
            await this.authService.login(email, password);
            this.loginEstado = 'exito';
            this.reproducirExito();

            setTimeout(() => {
                this.router.navigate(['/inicio']);
                this.loginEstado = 'idle';
            }, 900);
        } catch (error: any) {
            this.loginEstado = 'idle';
            await Haptics.notification({ type: NotificationType.Error });
            this.ui.showToast('Error al iniciar sesión: \n' + (error.message || 'Inténtalo de nuevo'));
        }
    }

    private reproducirExito() {
        const ctx = new AudioContext();

        const notas = [550, 660];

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

    quickSelect(user: any) {
        this.loginForm.patchValue({
            email: user.email,
            password: user.password,
        });
    }
}
