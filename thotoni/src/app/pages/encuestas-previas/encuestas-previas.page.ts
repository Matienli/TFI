import { Component, OnInit, signal, AfterViewInit, ViewChildren, QueryList, ElementRef } from '@angular/core';
import { Location } from '@angular/common';
import { supabase } from 'src/app/services/supabase.service';
import { ProfileService } from 'src/app/services/profile.service';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

interface Encuesta {
  calidad_comida: number;
  estetica: string;
  atencion_mozos: boolean;
  tiempo_espera: string;
  funcionamiento_app: string;
  precios: string;
  created_at: string;
}

@Component({
  selector: 'app-encuestas-previas',
  templateUrl: './encuestas-previas.page.html',
  styleUrls: ['./encuestas-previas.page.scss'],
  standalone: false,
})
export class EncuestasPreviasPage implements OnInit {

  @ViewChildren('chartCanvas') chartCanvases!: QueryList<ElementRef>;

  perfil: any = null;
  encuestas = signal<Encuesta[]>([]);
  cargando = signal(true);
  graficoActual = signal(0);
  charts: Chart[] = [];

  totalGraficos = 6;

  graficos = [
    { titulo: 'Calidad de la comida', subtitulo: 'Promedio de calificaciones', tipo: 'bar' },
    { titulo: 'Estética del establecimiento', subtitulo: 'Distribución de respuestas', tipo: 'pie' },
    { titulo: 'Atención de los mozos', subtitulo: 'Porcentaje Buena / Mala', tipo: 'doughnut' },
    { titulo: 'Tiempo de espera', subtitulo: 'Distribución de respuestas', tipo: 'bar' },
    { titulo: 'Funcionamiento de la app', subtitulo: 'Distribución de respuestas', tipo: 'pie' },
    { titulo: 'Precios de los productos', subtitulo: 'Distribución de respuestas', tipo: 'line' },
  ];

  constructor(
    private profileService: ProfileService,
    private location: Location
  ) {}

  async ngOnInit() {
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

    await this.cargarEncuestas();
    this.cargando.set(false);

    // Esperar a que el DOM se actualice antes de renderizar
    setTimeout(() => this.renderizarGraficoActual(), 300);
  }

  async cargarEncuestas() {
    const { data, error } = await supabase
      .from('encuestas')
      .select('*')
      .order('created_at', { ascending: true });

    if (!error && data) {
      this.encuestas.set(data);
    }
  }

  get graficoInfo() {
    return this.graficos[this.graficoActual()];
  }

  get totalEncuestas(): number {
    return this.encuestas().length;
  }

  siguiente() {
    if (this.graficoActual() < this.totalGraficos - 1) {
      this.graficoActual.update(g => g + 1);
      setTimeout(() => this.renderizarGraficoActual(), 100);
    }
  }

  anterior() {
    if (this.graficoActual() > 0) {
      this.graficoActual.update(g => g - 1);
      setTimeout(() => this.renderizarGraficoActual(), 100);
    }
  }

  renderizarGraficoActual() {
    const canvasArray = this.chartCanvases?.toArray();
    if (!canvasArray || canvasArray.length === 0) return;

    const canvas = canvasArray[0]?.nativeElement;
    if (!canvas) return;

    // Destruir gráfico anterior si existe
    const chartExistente = Chart.getChart(canvas);
    if (chartExistente) chartExistente.destroy();

    const datos = this.encuestas();
    if (datos.length === 0) return;

    switch (this.graficoActual()) {
      case 0: this.graficoCalidad(canvas, datos); break;
      case 1: this.graficoEstetica(canvas, datos); break;
      case 2: this.graficoAtencion(canvas, datos); break;
      case 3: this.graficoTiempo(canvas, datos); break;
      case 4: this.graficoApp(canvas, datos); break;
      case 5: this.graficoPrecios(canvas, datos); break;
    }
  }

  // 1. Calidad de la comida — Barras
  graficoCalidad(canvas: any, datos: Encuesta[]) {
    const conteo = [0, 0, 0, 0, 0];
    datos.forEach(e => { if (e.calidad_comida >= 1 && e.calidad_comida <= 5) conteo[e.calidad_comida - 1]++; });

    new Chart(canvas, {
      type: 'bar',
      data: {
        labels: ['1 - Muy mala', '2 - Mala', '3 - Regular', '4 - Buena', '5 - Excelente'],
        datasets: [{
          label: 'Cantidad de respuestas',
          data: conteo,
          backgroundColor: ['#ef4444', '#f97316', '#facc15', '#84cc16', '#22c55e'],
          borderRadius: 8,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
      },
    });
  }

  // 2. Estética — Torta
  graficoEstetica(canvas: any, datos: Encuesta[]) {
    const opciones = ['Excelente', 'Muy buena', 'Buena', 'Regular', 'Mala'];
    const conteo = opciones.map(op => datos.filter(e => e.estetica === op).length);

    new Chart(canvas, {
      type: 'pie',
      data: {
        labels: opciones,
        datasets: [{
          data: conteo,
          backgroundColor: ['#22c55e', '#84cc16', '#facc15', '#f97316', '#ef4444'],
        }],
      },
      options: { responsive: true, plugins: { legend: { position: 'bottom' } } },
    });
  }

  // 3. Atención mozos — Dona
  graficoAtencion(canvas: any, datos: Encuesta[]) {
    const buena = datos.filter(e => e.atencion_mozos === true).length;
    const mala = datos.filter(e => e.atencion_mozos === false).length;

    new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: ['Buena', 'Mala'],
        datasets: [{
          data: [buena, mala],
          backgroundColor: ['#22c55e', '#ef4444'],
          borderWidth: 0,
        }],
      },
      options: { responsive: true, plugins: { legend: { position: 'bottom' } } },
    });
  }

  // 4. Tiempo de espera — Barras horizontales
  graficoTiempo(canvas: any, datos: Encuesta[]) {
    const opciones = ['Muy rápido', 'Rápido', 'Normal', 'Lento', 'Muy lento'];
    const conteo = opciones.map(op => datos.filter(e => e.tiempo_espera === op).length);

    new Chart(canvas, {
      type: 'bar',
      data: {
        labels: opciones,
        datasets: [{
          label: 'Respuestas',
          data: conteo,
          backgroundColor: '#bf0a0a',
          borderRadius: 8,
        }],
      },
      options: {
        indexAxis: 'y' as const,
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, ticks: { stepSize: 1 } } },
      },
    });
  }

  // 5. Funcionamiento app — Torta
  graficoApp(canvas: any, datos: Encuesta[]) {
    const opciones = ['excelente', 'bueno', 'regular', 'malo'];
    const labels = ['Excelente 🤩', 'Bueno 😊', 'Regular 😐', 'Malo 😞'];
    const conteo = opciones.map(op => datos.filter(e => e.funcionamiento_app === op).length);

    new Chart(canvas, {
      type: 'pie',
      data: {
        labels,
        datasets: [{
          data: conteo,
          backgroundColor: ['#22c55e', '#84cc16', '#facc15', '#ef4444'],
        }],
      },
      options: { responsive: true, plugins: { legend: { position: 'bottom' } } },
    });
  }

  // 6. Precios — Lineal
  graficoPrecios(canvas: any, datos: Encuesta[]) {
    const opciones = ['Muy accesibles', 'Accesibles', 'Normales', 'Caros', 'Muy caros'];
    const conteo = opciones.map(op => datos.filter(e => e.precios === op).length);

    new Chart(canvas, {
      type: 'line',
      data: {
        labels: opciones,
        datasets: [{
          label: 'Respuestas',
          data: conteo,
          borderColor: '#bf0a0a',
          backgroundColor: 'rgba(191,10,10,0.1)',
          tension: 0.4,
          fill: true,
          pointBackgroundColor: '#bf0a0a',
          pointRadius: 6,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
      },
    });
  }

  volver() {
    this.location.back();
  }
}