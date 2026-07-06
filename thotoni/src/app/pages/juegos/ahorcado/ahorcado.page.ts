import { Component, OnInit } from '@angular/core';
import { supabase } from 'src/app/services/supabase.service';
import { ProfileService } from 'src/app/services/profile.service';

@Component({
    selector: 'app-ahorcado',
    templateUrl: './ahorcado.page.html',
    styleUrls: ['./ahorcado.page.scss'],
    standalone: false,
})
export class AhorcadoPage implements OnInit {

    palabra = '';
    letrasAdivinadas: string[] = [];
    letrasUsadas: string[] = [];

    errores = 0;
    maxErrores = 6;

    juegoFinalizado = false;
    gano = false;

    perfil: any;
    usuario: any;

    pedidoActivo: any;

    palabras = [
        'FERNET',
        'MOJITO',
        'LIMONADA',
        'MILANESA',
        'RAVIOLES',
        'BIFE',
        'EMPANADA',
        'SORRENTINOS'
    ];

    teclado = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');

    constructor(
        private profileService: ProfileService
    ) { }

    async ngOnInit() {
        await this.cargarDatos();
        this.iniciarJuego();
    }

    async cargarDatos() {

        this.usuario = await this.profileService.getLocalUser();
        this.perfil = await this.profileService.getLocalProfile();

        const { data } = await supabase
            .from('pedidos')
            .select('*')
            .eq('cliente_id', this.usuario.id)
            .neq('estado', 'pagado')
            .order('created_at', { ascending: false })
            .limit(1)
            .single();

        this.pedidoActivo = data;
    }

    iniciarJuego() {

        const random =
            this.palabras[Math.floor(Math.random() * this.palabras.length)];

        this.palabra = random;

        this.letrasAdivinadas = [];
        this.letrasUsadas = [];
        this.errores = 0;
        this.juegoFinalizado = false;
        this.gano = false;
    }

    mostrarPalabra() {

        return this.palabra
            .split('')
            .map(l =>
                this.letrasAdivinadas.includes(l)
                    ? l
                    : '_'
            )
            .join(' ');
    }

    async seleccionarLetra(letra: string) {

        if (this.juegoFinalizado) return;

        if (this.letrasUsadas.includes(letra)) return;

        this.letrasUsadas.push(letra);

        if (this.palabra.includes(letra)) {

            this.letrasAdivinadas.push(letra);

            const gano = this.palabra
                .split('')
                .every(l => this.letrasAdivinadas.includes(l));

            if (gano) {
                await this.finalizarJuego(true);
            }

        } else {

            this.errores++;

            if (this.errores >= this.maxErrores) {
                await this.finalizarJuego(false);
            }
        }
    }

    async finalizarJuego(resultado: boolean) {
        this.gano = resultado;
        this.juegoFinalizado = true;
 
        // Determinar si es cliente registrado
        // getLocalProfile() puede devolver string o objeto
        const esCliente = typeof this.perfil === 'string'
            ? this.perfil === 'cliente'
            : this.perfil?.perfil === 'cliente';
 
        // Verificar si ya tiene descuento en este pedido
        const { data: descuentoExistente } = await supabase
            .from('juegos_cliente')
            .select('*')
            .eq('pedido_id', this.pedidoActivo.id)
            .gt('descuento_obtenido', 0);
 
        const yaTieneDescuento = descuentoExistente && descuentoExistente.length > 0;
 
        // Verificar si es el primer intento en este juego para este pedido
        const { data: intentos } = await supabase
            .from('juegos_cliente')
            .select('*')
            .eq('pedido_id', this.pedidoActivo.id)
            .eq('juego', 'ahorcado');
 
        const cantidadIntentos = intentos?.length ?? 0;
        const primerIntento = cantidadIntentos === 0;
 
        let descuento = 0;
 
        if (resultado && primerIntento && !yaTieneDescuento && esCliente) {
            descuento = 10;
            await supabase
                .from('pedidos')
                .update({ descuento: 10 })
                .eq('id', this.pedidoActivo.id);
        }
 
        await supabase.from('juegos_cliente').insert({
            cliente_id: this.usuario.id,
            pedido_id: this.pedidoActivo.id,
            juego: 'ahorcado',
            intento: cantidadIntentos + 1,
            gano: resultado,
            descuento_obtenido: descuento,
            primer_intento: primerIntento
        });
    }

}