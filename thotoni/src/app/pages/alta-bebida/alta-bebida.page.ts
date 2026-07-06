import { Component, OnInit } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { supabase } from 'src/app/services/supabase.service';

@Component({
    selector: 'app-alta-bebida',
    templateUrl: './alta-bebida.page.html',
    styleUrls: ['./alta-bebida.page.scss'],
    standalone: false,
})
export class AltaBebidaPage implements OnInit {
    constructor() {}

    fotos: string[] = ['', '', ''];
    cargando: boolean = false;
    intentoEnviar: boolean = false;
    mensajeModal: { texto: string; exito: boolean } | null = null;

    formulario = new FormGroup({
        nombre: new FormControl('', [Validators.minLength(3), Validators.maxLength(50), Validators.required]),
        descripcion: new FormControl('', [Validators.minLength(3), Validators.maxLength(200), Validators.required]),
        tiempo: new FormControl('', [Validators.min(1), Validators.max(180), Validators.required]),
        precio: new FormControl('', [Validators.min(1), Validators.required]),
        fotos: new FormControl([], Validators.required),
    });

    async cargarFotos(indice: number) {
        try {
            const imagen = await Camera.getPhoto({
                quality: 90,
                resultType: CameraResultType.DataUrl,
                source: CameraSource.Prompt,
            });
            if (imagen.dataUrl) {
                this.fotos[indice] = imagen.dataUrl;
                this.formulario.controls.fotos.setValue(this.fotos.filter((f) => f !== '') as any);
                this.formulario.controls.fotos.markAsTouched();
            }
        } catch (error) {
            console.log('El usuario canceló');
        }
    }

    tieneFotosFaltantes(): boolean {
        return this.fotos.some((f) => f === '');
    }

    async subirFotos(base64: string, indice: number): Promise<string> {
        const response = await fetch(base64);
        const blob = await response.blob();
        const nombreArchivo = `bebidas/${Date.now()}_foto${indice}.jpg`;

        const { error } = await supabase.storage
            .from('menu')
            .upload(nombreArchivo, blob, { contentType: 'image/jpeg' }); // 👈 corregí el typo 'jpge'

        if (error) throw error;

        const { data } = supabase.storage.from('menu').getPublicUrl(nombreArchivo);
        return data.publicUrl;
    }

    async guardarBebida() {
        this.intentoEnviar = true;

        if (this.formulario.invalid) {
            this.formulario.markAllAsTouched();
            return;
        }

        if (this.tieneFotosFaltantes()) {
            return;
        }

        this.cargando = true;
        this.mensajeModal = null;

        try {
            const { nombre, descripcion, tiempo, precio } = this.formulario.value;

            const { data: existente } = await supabase
                .from('menu')
                .select('id')
                .eq('tipo', 'bebida')
                .ilike('nombre', nombre!)
                .single();

            if (existente) {
                this.cargando = false;
                this.formulario.get('nombre')?.setErrors({ duplicado: true });
                this.mensajeModal = { texto: 'Ya existe un trago con ese nombre en el menú', exito: false };
                setTimeout(() => (this.mensajeModal = null), 3000);
                return;
            }

            const foto_1_url = await this.subirFotos(this.fotos[0], 1);
            const foto_2_url = await this.subirFotos(this.fotos[1], 2);
            const foto_3_url = await this.subirFotos(this.fotos[2], 3);

            const { error } = await supabase.from('menu').insert({
                nombre,
                descripcion,
                tiempo,
                precio,
                tipo: 'bebida',
                foto_1_url,
                foto_2_url,
                foto_3_url,
            });

            if (error) {
                this.cargando = false;
                this.mensajeModal = { texto: 'Ocurrió un error al guardar el trago', exito: false };
                setTimeout(() => (this.mensajeModal = null), 3000);
            } else {
                this.cargando = false;
                this.mensajeModal = { texto: 'Trago agregado exitosamente', exito: true };
                this.formulario.reset();
                this.fotos = ['', '', ''];
                this.intentoEnviar = false;
                setTimeout(() => (this.mensajeModal = null), 2500);
            }
        } catch (error) {
            this.cargando = false;
            this.mensajeModal = { texto: 'Error inesperado, intentá de nuevo', exito: false };
            setTimeout(() => (this.mensajeModal = null), 3000);
        } finally {
            this.cargando = false;
        }
    }

    ngOnInit() {}
}