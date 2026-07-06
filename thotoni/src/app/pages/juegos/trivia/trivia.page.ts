import { Component, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { supabase } from 'src/app/services/supabase.service';
import { ProfileService } from 'src/app/services/profile.service';

@Component({
    selector: 'app-trivia',
    templateUrl: './trivia.page.html',
    styleUrls: ['./trivia.page.scss'],
    standalone: false,
})
export class TriviaPage implements OnInit {

    usuario: any = null;
    perfil: any = null;
    pedidoActivo: any = null;

    preguntaActual = signal(0);
    correctas = signal(0);

    juegoFinalizado = signal(false);
    gano = signal(false);

    preguntas = [
        {
            pregunta: '¿Cuál es la capital de Australia?',
            opciones: ['Sydney', 'Melbourne', 'Canberra', 'Perth'],
            correcta: 'Canberra',
        },
        {
            pregunta: '¿Cuántos planetas tiene el sistema solar?',
            opciones: ['7', '8', '9', '10'],
            correcta: '8',
        },
        {
            pregunta: '¿Qué elemento químico tiene símbolo O?',
            opciones: ['Oro', 'Oxígeno', 'Osmio', 'Plata'],
            correcta: 'Oxígeno',
        },
        {
            pregunta: '¿Quién pintó la Mona Lisa?',
            opciones: ['Picasso', 'Van Gogh', 'Da Vinci', 'Miguel Ángel'],
            correcta: 'Da Vinci',
        },
        {
            pregunta: '¿Cuál es el océano más grande?',
            opciones: ['Atlántico', 'Índico', 'Pacífico', 'Ártico'],
            correcta: 'Pacífico',
        },
        {
            pregunta: '¿Cuántos continentes existen?',
            opciones: ['5', '6', '7', '8'],
            correcta: '7',
        },
        {
            pregunta: '¿Cuál es el país más grande del mundo?',
            opciones: ['China', 'Canadá', 'Rusia', 'EEUU'],
            correcta: 'Rusia',
        },
        {
            pregunta: '¿Quién escribió Don Quijote?',
            opciones: [
                'Cervantes',
                'Borges',
                'Neruda',
                'Shakespeare',
            ],
            correcta: 'Cervantes',
        },
        {
            pregunta: '¿Qué planeta es conocido como el planeta rojo?',
            opciones: ['Venus', 'Marte', 'Júpiter', 'Saturno'],
            correcta: 'Marte',
        },
        {
            pregunta: '¿Cuánto es 9 x 9?',
            opciones: ['72', '81', '90', '99'],
            correcta: '81',
        },
    ];

    constructor(
        private profileService: ProfileService,
        private router: Router
    ) {}

    async ngOnInit() {

        this.usuario =
            await this.profileService.getLocalUser();

        this.perfil =
            await this.profileService.getLocalProfile();

        const { data } = await supabase
            .from('pedidos')
            .select('*')
            .eq('cliente_id', this.usuario.id)
            .neq('estado', 'pagado')
            .order('created_at', {
                ascending: false
            })
            .limit(1)
            .single();

        this.pedidoActivo = data;
    }

    responder(opcion: string) {

        const pregunta =
            this.preguntas[this.preguntaActual()];

        let nuevasCorrectas = this.correctas();

        if (opcion === pregunta.correcta) {
            nuevasCorrectas++;
            this.correctas.set(nuevasCorrectas);
        }

        if (
            this.preguntaActual() >=
            this.preguntas.length - 1
        ) {
            this.finalizarJuego(
                nuevasCorrectas === 10
            );
            return;
        }

        this.preguntaActual.update(v => v + 1);
    }

    async finalizarJuego(gano: boolean) {

        this.gano.set(gano);
        this.juegoFinalizado.set(true);

        const esCliente =
            typeof this.perfil === 'string'
                ? this.perfil === 'cliente'
                : this.perfil?.perfil === 'cliente';

        const { data: descuentoExistente } = await supabase
            .from('juegos_cliente')
            .select('*')
            .eq('pedido_id', this.pedidoActivo.id)
            .gt('descuento_obtenido', 0);

        const yaTieneDescuento =
            descuentoExistente &&
            descuentoExistente.length > 0;

        const { data: intentos } = await supabase
            .from('juegos_cliente')
            .select('*')
            .eq('pedido_id', this.pedidoActivo.id)
            .eq('juego', 'trivia');

        const cantidadIntentos =
            intentos?.length ?? 0;

        const primerIntento =
            cantidadIntentos === 0;

        let descuento = 0;

        if (
            gano &&
            primerIntento &&
            !yaTieneDescuento &&
            esCliente
        ) {

            descuento = 15;

            await supabase
                .from('pedidos')
                .update({
                    descuento: 15
                })
                .eq('id', this.pedidoActivo.id);
        }

        await supabase
            .from('juegos_cliente')
            .insert({
                cliente_id: this.usuario.id,
                pedido_id: this.pedidoActivo.id,
                juego: 'trivia',
                intento: cantidadIntentos + 1,
                gano,
                descuento_obtenido: descuento,
                primer_intento: primerIntento
            });
    }

    volver() {
        this.router.navigate(['/juegos']);
    }

    get pregunta() {
        return this.preguntas[this.preguntaActual()];
    }
}