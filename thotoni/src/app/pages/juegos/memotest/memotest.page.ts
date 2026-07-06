import { Component, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { supabase } from 'src/app/services/supabase.service';
import { ProfileService } from 'src/app/services/profile.service';

interface Carta {
    id: number;
    imagen: string;
    descubierta: boolean;
    encontrada: boolean;
}

@Component({
    selector: 'app-memotest',
    templateUrl: './memotest.page.html',
    styleUrls: ['./memotest.page.scss'],
    standalone: false,
})
export class MemotestPage implements OnInit {
    usuario: any = null;
    perfil: any = null;
    pedidoActivo: any = null;

    vidas = signal(5);
    juegoFinalizado = signal(false);
    gano = signal(false);
    bloqueado = false;

    primeraCarta: Carta | null = null;
    segundaCarta: Carta | null = null;
    cartas = signal<Carta[]>([]);

    imagenes = ['🍕', '🍔', '🥟', '☕', '🍺', '🍦', '🌮'];

    constructor(private profileService: ProfileService, private router: Router) {}

    async ngOnInit() {
        this.usuario = await this.profileService.getLocalUser();
        this.perfil = await this.profileService.getLocalProfile();

        if (this.usuario?.id) {
            const { data } = await supabase
                .from('pedidos')
                .select('*')
                .eq('cliente_id', this.usuario.id)
                .in('estado', ['confirmado', 'preparando', 'listo', 'entregado'])
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle();

            this.pedidoActivo = data ?? null;
        }

        this.crearTablero();
    }

    crearTablero() {
        let id = 0;
        const cartas = [...this.imagenes, ...this.imagenes].map((imagen) => ({
            id: ++id,
            imagen,
            descubierta: false,
            encontrada: false,
        }));
        cartas.sort(() => Math.random() - 0.5);
        this.cartas.set(cartas);
        this.vidas.set(5);
        this.juegoFinalizado.set(false);
        this.gano.set(false);
        this.primeraCarta = null;
        this.segundaCarta = null;
        this.bloqueado = false;
    }

    async seleccionarCarta(carta: Carta) {
        if (this.bloqueado || carta.descubierta || carta.encontrada) return;

        carta.descubierta = true;
        this.cartas.update((c) => [...c]);

        if (!this.primeraCarta) {
            this.primeraCarta = carta;
            return;
        }

        this.segundaCarta = carta;
        this.bloqueado = true;

        if (this.primeraCarta.imagen === this.segundaCarta.imagen) {
            this.primeraCarta.encontrada = true;
            this.segundaCarta.encontrada = true;
            this.reiniciarTurno();

            if (this.cartas().every((c) => c.encontrada)) {
                await this.finalizarJuego(true);
            }
            return;
        }

        setTimeout(async () => {
            this.primeraCarta!.descubierta = false;
            this.segundaCarta!.descubierta = false;
            this.vidas.update((v) => v - 1);
            this.reiniciarTurno();

            if (this.vidas() <= 0) {
                await this.finalizarJuego(false);
            }
        }, 1000);
    }

    reiniciarTurno() {
        this.primeraCarta = null;
        this.segundaCarta = null;
        this.bloqueado = false;
        this.cartas.update((c) => [...c]);
    }

    async finalizarJuego(gano: boolean) {
        this.gano.set(gano);
        this.juegoFinalizado.set(true);

        if (!this.pedidoActivo?.id) return;

        const esCliente = this.perfil?.perfil === 'cliente';

        const { data: descuentoExistente } = await supabase
            .from('juegos_cliente')
            .select('id')
            .eq('pedido_id', this.pedidoActivo.id)
            .gt('descuento_obtenido', 0);

        const yaTieneDescuento = (descuentoExistente?.length ?? 0) > 0;

        const { data: intentos } = await supabase
            .from('juegos_cliente')
            .select('id')
            .eq('pedido_id', this.pedidoActivo.id)
            .eq('juego', 'memotest');

        const cantidadIntentos = intentos?.length ?? 0;
        const primerIntento = cantidadIntentos === 0;

        let descuento = 0;

        if (gano && primerIntento && !yaTieneDescuento && esCliente) {
            descuento = 20;
            await supabase.from('pedidos').update({ descuento: 20 }).eq('id', this.pedidoActivo.id);
        }

        await supabase.from('juegos_cliente').insert({
            cliente_id: this.usuario.id,
            pedido_id: this.pedidoActivo.id,
            juego: 'memotest',
            intento: cantidadIntentos + 1,
            gano,
            descuento_obtenido: descuento,
            primer_intento: primerIntento,
        });
    }

    get paresEncontrados(): number {
        return this.cartas().filter((c: Carta) => c.encontrada).length / 2;
    }

    volver() {
        this.router.navigate(['/juegos']);
    }
}
