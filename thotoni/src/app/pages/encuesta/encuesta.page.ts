import { Component, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { supabase } from 'src/app/services/supabase.service';
import { ProfileService } from 'src/app/services/profile.service';
import { Location } from '@angular/common';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

@Component({
  selector: 'app-encuesta',
  templateUrl: './encuesta.page.html',
  styleUrls: ['./encuesta.page.scss'],
  standalone: false,
})
export class EncuestaPage implements OnInit {

  perfil: any = null;
  mesaId!: number;
  pedidoId!: number;

  yaRespondio = signal(false);
  cargando = signal(true);
  enviando = signal(false);
  enviado = signal(false);
  mensajeError = signal('');

  pasoActual = signal(0);
  totalPasos = 6;

  // Respuestas
  calidad_comida = 3;
  estetica = '';
  atencion_mozos: boolean | null = null;
  tiempo_espera = '';
  funcionamiento_app = '';
  precios = '';

  opcionesEstetica = ['Excelente', 'Muy buena', 'Buena', 'Regular', 'Mala'];
  opcionesTiempo = ['Muy rápido', 'Rápido', 'Normal', 'Lento', 'Muy lento'];
  opcionesPrecios = ['Muy accesibles', 'Accesibles', 'Normales', 'Caros', 'Muy caros'];
  opcionesFuncionamiento = [
    { valor: 'excelente', emoji: '🤩', label: 'Excelente' },
    { valor: 'bueno', emoji: '😊', label: 'Bueno' },
    { valor: 'regular', emoji: '😐', label: 'Regular' },
    { valor: 'malo', emoji: '😞', label: 'Malo' },
  ];

  constructor(
    private route: ActivatedRoute,
    private profileService: ProfileService,
    private location: Location
  ) {}

  async ngOnInit() {
    this.mesaId = Number(this.route.snapshot.paramMap.get('mesaId'));
    this.pedidoId = Number(this.route.snapshot.paramMap.get('pedidoId'));

    const profile = await this.profileService.getLocalProfile();
    if (typeof profile === 'string') {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
        this.perfil = data;
      }
    } else {
      this.perfil = profile;
    }

    await this.verificarEncuesta();
    this.cargando.set(false);
  }

  async verificarEncuesta() {
    if (!this.perfil?.id || !this.pedidoId) return;
    const { data } = await supabase
      .from('encuestas')
      .select('id')
      .eq('cliente_id', this.perfil.id)
      .eq('pedido_id', this.pedidoId)
      .maybeSingle();
    this.yaRespondio.set(!!data);
  }

  get progreso(): number {
    return ((this.pasoActual() + 1) / this.totalPasos) * 100;
  }

  get pasoValido(): boolean {
    switch (this.pasoActual()) {
      case 0: return this.calidad_comida >= 1;
      case 1: return this.estetica !== '';
      case 2: return this.atencion_mozos !== null;
      case 3: return this.tiempo_espera !== '';
      case 4: return this.funcionamiento_app !== '';
      case 5: return this.precios !== '';
      default: return false;
    }
  }

  get esUltimoPaso(): boolean {
    return this.pasoActual() === this.totalPasos - 1;
  }

  siguiente() {
    if (!this.pasoValido) {
      Haptics.impact({ style: ImpactStyle.Heavy });
      this.mensajeError.set('Por favor respondé esta pregunta antes de continuar.');
      setTimeout(() => this.mensajeError.set(''), 2500);
      return;
    }
    if (!this.esUltimoPaso) {
      this.pasoActual.update(p => p + 1);
    }
  }

  anterior() {
    if (this.pasoActual() > 0) {
      this.pasoActual.update(p => p - 1);
    }
  }

  seleccionarFuncionamiento(valor: string) {
    this.funcionamiento_app = valor;
  }

  seleccionarAtencion(valor: boolean) {
    this.atencion_mozos = valor;
  }

  async enviar() {
    if (!this.pasoValido) {
      await Haptics.impact({ style: ImpactStyle.Heavy });
      this.mensajeError.set('Por favor respondé esta pregunta antes de enviar.');
      setTimeout(() => this.mensajeError.set(''), 2500);
      return;
    }

    this.enviando.set(true);

    const { error } = await supabase.from('encuestas').insert({
      cliente_id: this.perfil.id,
      mesa_id: this.mesaId,
      pedido_id: this.pedidoId,
      calidad_comida: this.calidad_comida,
      estetica: this.estetica,
      atencion_mozos: this.atencion_mozos,
      tiempo_espera: this.tiempo_espera,
      funcionamiento_app: this.funcionamiento_app,
      precios: this.precios,
    });

    this.enviando.set(false);

    if (error) {
      await Haptics.impact({ style: ImpactStyle.Heavy });
      this.mensajeError.set('Error al enviar la encuesta. Intentá de nuevo.');
      setTimeout(() => this.mensajeError.set(''), 3000);
      return;
    }

    await Haptics.impact({ style: ImpactStyle.Light });
    this.enviado.set(true);
    this.yaRespondio.set(true);
  }

  volver() {
    this.location.back();
  }
}