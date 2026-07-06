import { Component, OnInit } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { LoadingController, ToastController } from '@ionic/angular';
import { supabase } from 'src/app/services/supabase.service';
import { environment } from 'src/environments/environment';
import { BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';

// Validador personalizado: solo letras y espacios
function soloLetras(control: AbstractControl): ValidationErrors | null {
    const valor = control.value as string;
    if (!valor) return null;
    const valido = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]+$/.test(valor.trim());
    return valido ? null : { soloLetras: true };
}

// Validador personalizado: al menos una letra y un número
function passwordSegura(control: AbstractControl): ValidationErrors | null {
    const valor = control.value as string;
    if (!valor) return null;
    const tieneLetra = /[a-zA-Z]/.test(valor);
    const tieneNumero = /[0-9]/.test(valor);
    return tieneLetra && tieneNumero ? null : { passwordSegura: true };
}

@Component({
    selector: 'app-alta-empleado',
    templateUrl: './alta-empleado.page.html',
    styleUrls: ['./alta-empleado.page.scss'],
    standalone: false,
})
export class AltaEmpleadoPage implements OnInit {
    formulario!: FormGroup;
    image: string | null = null;
    fotoPreview: string | null = null;
    useImage = environment.useMockImage;
    mostrarPassword = false;

    constructor(private fb: FormBuilder, private loadingCtrl: LoadingController, private toastCtrl: ToastController) {}

    ngOnInit() {
        this.formulario = this.fb.group({
            nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50), soloLetras]],
            apellido: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50), soloLetras]],
            dni: [
                '',
                [Validators.required, Validators.pattern('^[0-9]+$'), Validators.minLength(7), Validators.maxLength(8)],
            ],
            cuil: [
                '',
                [
                    Validators.required,
                    Validators.pattern('^[0-9]+$'),
                    Validators.minLength(11),
                    Validators.maxLength(11),
                ],
            ],
            email: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
            password: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(20), passwordSegura]],
            perfil: ['', Validators.required],
        });
    }

    // ─── Getters para el HTML
    get nombre() {
        return this.formulario.get('nombre');
    }
    get apellido() {
        return this.formulario.get('apellido');
    }
    get dni() {
        return this.formulario.get('dni');
    }
    get email() {
        return this.formulario.get('email');
    }
    get password() {
        return this.formulario.get('password');
    }
    get perfil() {
        return this.formulario.get('perfil');
    }

    // Getter
    get cuil() {
        return this.formulario.get('cuil');
    }

    // Mensaje de error
    get errorCuil(): string {
        const c = this.cuil;
        if (!c?.touched || c.valid) return '';
        if (c.hasError('required')) return 'El CUIL es obligatorio.';
        if (c.hasError('pattern')) return 'El CUIL solo puede contener números.';
        if (c.hasError('minlength') || c.hasError('maxlength')) return 'El CUIL debe tener 11 dígitos.';
        return '';
    }

    // Scan y parse del DNI
    parseDNI(data: string | undefined) {
        if (!data) {
            this.showToast('Formato DNI no reconocido');
            return;
        }
        const campos = data.split('@');
        if (campos.length >= 5) {
            this.formulario.patchValue({
                nombre: campos[2],
                apellido: campos[1],
                dni: campos[4],
            });
        }
    }

    async scanDNI() {
        try {
            await BarcodeScanner.requestPermissions();
            const result = await BarcodeScanner.scan();
            if (result.barcodes.length > 0) {
                this.parseDNI(result.barcodes[0].rawValue);
            }
        } catch (error) {
            await this.showToast('Error escaneando DNI: ' + error);
        }
    }

    // ─── Mensajes de error
    get errorNombre(): string {
        const c = this.nombre;
        if (!c?.touched || c.valid) return '';
        if (c.hasError('required')) return 'El nombre es obligatorio.';
        if (c.hasError('minlength')) return 'Mínimo 2 caracteres.';
        if (c.hasError('maxlength')) return 'Máximo 50 caracteres.';
        if (c.hasError('soloLetras')) return 'Solo se permiten letras y espacios.';
        return '';
    }

    get errorApellido(): string {
        const c = this.apellido;
        if (!c?.touched || c.valid) return '';
        if (c.hasError('required')) return 'El apellido es obligatorio.';
        if (c.hasError('minlength')) return 'Mínimo 2 caracteres.';
        if (c.hasError('maxlength')) return 'Máximo 50 caracteres.';
        if (c.hasError('soloLetras')) return 'Solo se permiten letras y espacios.';
        return '';
    }

    get errorDni(): string {
        const c = this.dni;
        if (!c?.touched || c.valid) return '';
        if (c.hasError('required')) return 'El DNI es obligatorio.';
        if (c.hasError('pattern')) return 'El DNI solo puede contener números.';
        if (c.hasError('minlength')) return 'El DNI debe tener al menos 7 dígitos.';
        if (c.hasError('maxlength')) return 'El DNI no puede superar los 8 dígitos.';
        return '';
    }

    get errorEmail(): string {
        const c = this.email;
        if (!c?.touched || c.valid) return '';
        if (c.hasError('required')) return 'El correo electrónico es obligatorio.';
        if (c.hasError('email')) return 'Ingresá un correo electrónico válido.';
        if (c.hasError('maxlength')) return 'El correo no puede superar los 100 caracteres.';
        return '';
    }

    get errorPassword(): string {
        const c = this.password;
        if (!c?.touched || c.valid) return '';
        if (c.hasError('required')) return 'La contraseña es obligatoria.';
        if (c.hasError('minlength')) return 'Mínimo 6 caracteres.';
        if (c.hasError('maxlength')) return 'Máximo 20 caracteres.';
        if (c.hasError('passwordSegura')) return 'Debe contener al menos una letra y un número.';
        return '';
    }

    get errorPerfil(): string {
        const c = this.perfil;
        if (!c?.touched || c.valid) return '';
        if (c.hasError('required')) return 'Seleccioná un perfil.';
        return '';
    }

    guardandoEstado: 'idle' | 'cargando' | 'exito' = 'idle';

    // ─── Guardar
    async guardarEmpleado() {
        if (this.formulario.invalid) {
            this.formulario.markAllAsTouched();
            await Haptics.impact({ style: ImpactStyle.Heavy });
            await this.showToast('Completá todos los campos correctamente.');
            return;
        }

        if (!this.image) {
            await Haptics.impact({ style: ImpactStyle.Heavy });
            await this.showToast('Es obligatorio tomar una foto del empleado.');
            return;
        }

        const loading = await this.loadingCtrl.create({
            message: 'Verificando datos...',
        });
        await loading.present();

        try {
            const { nombre, apellido, dni, cuil, email, password, perfil } = this.formulario.value;

            // Verificar DNI duplicado
            const { data: dniExistente } = await supabase.from('profiles').select('id').eq('dni', dni).maybeSingle();

            if (dniExistente) {
                await loading.dismiss();
                await Haptics.impact({ style: ImpactStyle.Heavy });
                await this.showToast('Ya existe un empleado con ese DNI.');
                return;
            }

            // Verificar email duplicado
            const { data: emailExistente } = await supabase
                .from('profiles')
                .select('id')
                .eq('email', email)
                .maybeSingle();

            if (emailExistente) {
                await loading.dismiss();
                await Haptics.impact({ style: ImpactStyle.Heavy });
                await this.showToast('Ya existe un empleado con ese correo electrónico.');
                return;
            }

            loading.message = 'Creando empleado...';

            // Crear usuario en AUTH
            const { data, error: authError } = await supabase.auth.signUp({
                email,
                password,
            });

            if (authError) throw authError;

            const user = data.user;
            if (!user) throw new Error('No se pudo crear el usuario.');

            // Subir foto
            let foto_url = '';
            if (this.image) {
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

                    const { data: urlData } = supabase.storage.from('profilePics').getPublicUrl(fileName);

                    foto_url = urlData.publicUrl;
                } else {
                    foto_url = this.image;
                }
            }

            // Guardar en profiles
            const { error: profileError } = await supabase.from('profiles').insert({
                id: user.id,
                nombre: nombre.trim(),
                apellido: apellido.trim(),
                dni,
                cuil,
                email,
                perfil,
                estado: 'aprobado',
                foto_url,
            });

            if (profileError) throw profileError;

            await loading.dismiss();
            await this.showToast('Empleado creado correctamente.', 'success');

            this.formulario.reset();
            this.image = null;
            this.fotoPreview = null;
        } catch (error: any) {
            console.error('ERROR:', error);
            await loading.dismiss();
            await Haptics.impact({ style: ImpactStyle.Heavy });
            await this.showToast(error.message || 'Error al crear el empleado.');
        }
    }

    // ─── Cámara
    async takeSelfie() {
        try {
            const photo = await Camera.getPhoto({
                quality: 90,
                allowEditing: false,
                resultType: CameraResultType.DataUrl,
                source: CameraSource.Camera,
            });

            if (photo.dataUrl) {
                this.image = photo.dataUrl;
                this.fotoPreview = photo.dataUrl;
            }
        } catch (error: any) {
            if (error?.message !== 'User cancelled photos app') {
                await this.showToast('No se pudo acceder a la cámara.');
            }
        }
    }

    togglePassword() {
        this.mostrarPassword = !this.mostrarPassword;
    }

    // ─── Utilidades
    base64ToBlob(base64: string): Blob {
        const byteCharacters = atob(base64);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        return new Blob([new Uint8Array(byteNumbers)], { type: 'image/jpeg' });
    }

    async showToast(message: string, color: string = 'danger') {
        const toast = await this.toastCtrl.create({
            message,
            duration: 3000,
            color,
            position: 'top',
        });
        await toast.present();
    }
    
}
