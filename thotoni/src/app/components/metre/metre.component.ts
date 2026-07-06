import { Component, OnInit, OnDestroy, signal, inject } from '@angular/core';
import { Router } from '@angular/router';
import { supabase } from 'src/app/services/supabase.service';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { NotificationService } from 'src/app/services/notification';
import { ProfileService } from 'src/app/services/profile.service';

@Component({
    selector: 'app-metre',
    templateUrl: './metre.component.html',
    styleUrls: ['./metre.component.scss'],
    standalone: false,
})
export class MetreComponent implements OnInit, OnDestroy {
    profileService = inject(ProfileService);

    usuario: any = null;
    perfil: any = null;

    tabActivo = 'lista_espera';

    cargando = signal(false);
    procesando = signal<string | null>(null);

    toastVisible = signal(false);
    toastMensaje = signal('');

    clientesEspera = signal<any[]>([]);
    mesas = signal<any[]>([]);
    pedidosPendientes = signal<any[]>([]);
    pedidosPagados = signal<any[]>([]);
    mensajes = signal<any[]>([]);
    pagosPendientes = signal<any[]>([]);

    modalAsignacionVisible = signal(false);
    clienteSeleccionado = signal<any>(null);
    mesaElegida = signal<any>(null);
    procesandoModal = signal(false);

    filtroMesas: 'todas' | 'vacia' | 'ocupada' = 'todas';

    private subscription: any;

    constructor(private router: Router, private notificationService: NotificationService) {}

    async ngOnInit() {
        await this.cargarPerfil();
        await this.cargarDatos();
        this.suscribirCambios();
    }

    ngOnDestroy() {
        if (this.subscription) {
            supabase.removeChannel(this.subscription);
        }
    }

    async cargarPerfil() {
        this.usuario = await this.profileService.getLocalUser();
        this.perfil = await this.profileService.getLocalProfile();
    }

    modalLogoutVisible = signal(false);

    abrirModalLogout() {
        this.modalLogoutVisible.set(true);
    }

    cerrarModalLogout() {
        this.modalLogoutVisible.set(false);
    }

    async logout() {
        const audio = new Audio('/assets/audio/log-out.mp3');
        audio.volume = 0.8;
        audio.play().catch(() => {});

        await supabase.auth.signOut();
        await this.profileService.clearLocalUser();

        setTimeout(() => {
            this.cerrarModalLogout();
            this.router.navigate(['/ingresar']);
        }, 500);
    }

    async cargarDatos() {
        this.cargando.set(true);

        const pedidosSelect =
            'id, cliente_id, mesa_id, estado, descuento, propina, total, tiempo_estimado, created_at, pedido_items(cantidad, nombre, sector)';

        const [espera, mesas, pedidos, pedidosPagados, mensajes, pagosPendientes] = await Promise.all([
            supabase
                .from('lista_espera')
                .select('id, cliente_id, estado, created_at, profiles(nombre, apellido, foto_url, perfil)')
                .eq('estado', 'esperando'),

            supabase
                .from('mesas')
                .select('id, numero, capacidad, tipo, disponibilidad, cliente_id, foto_url, qr_url, created_at')
                .order('numero', { ascending: true }),

            supabase
                .from('pedidos')
                .select(pedidosSelect)
                .not('estado', 'in', '("entregado","rechazado","pagado")')
                .order('created_at', { ascending: false }),

            supabase
                .from('pedidos')
                .select(pedidosSelect)
                .eq('estado', 'pagado')
                .order('created_at', { ascending: false })
                .limit(50),

            supabase.from('mensajes').select('*').order('created_at', { ascending: false }),

            supabase
                .from('pedidos')
                .select(
                    `
                    id, cliente_id, mesa_id, estado,
                    total, descuento, propina, created_at,
                    mesas(numero),
                    profiles(nombre, apellido, foto_url)
                `
                )
                .eq('estado', 'pagado')
                .order('created_at', { ascending: false }),
        ]);

        const clientesConPerfil = (espera.data || []).map((item: any) => ({
            id: item.id,
            cliente_id: item.cliente_id,
            estado: item.estado,
            created_at: item.created_at,
            nombre: item.profiles?.nombre ?? '',
            apellido: item.profiles?.apellido ?? '',
            foto_url: item.profiles?.foto_url ?? null,
            perfil: item.profiles?.perfil ?? 'cliente',
        }));

        const pagosEnriquecidos = (pagosPendientes.data || []).map((p: any) => ({
            id: p.id,
            cliente_id: p.cliente_id,
            mesa_id: p.mesa_id,
            estado: p.estado,
            total: p.total,
            descuento: p.descuento ?? 0,
            propina: p.propina ?? 0,
            created_at: p.created_at,
            numero_mesa: p.mesas?.numero ?? p.mesa_id,
            cliente_nombre: `${p.profiles?.nombre ?? ''} ${p.profiles?.apellido ?? ''}`.trim(),
            cliente_foto: p.profiles?.foto_url ?? null,
        }));

        this.clientesEspera.set(clientesConPerfil);
        this.mesas.set(mesas.data || []);
        this.pedidosPendientes.set(pedidos.data || []);
        this.pedidosPagados.set(pedidosPagados.data || []);
        this.mensajes.set(mensajes.data || []);
        this.pagosPendientes.set(pagosEnriquecidos);

        this.cargando.set(false);
    }

    suscribirCambios() {
        this.subscription = supabase
            .channel('metre-realtime')

            // =========================
            // LISTA DE ESPERA
            // =========================
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'lista_espera',
                },
                async (payload) => {
                    console.log('LISTA_ESPERA realtime:', payload);

                    await this.cargarDatos();

                    // SOLO notificar cuando entra uno nuevo
                    if (payload.eventType === 'INSERT') {
                        await Haptics.impact({
                            style: ImpactStyle.Medium,
                        });

                        await this.notificationService.notificar(
                            'Nuevo cliente en espera',
                            'Un cliente está esperando ser asignado a una mesa',
                            Date.now()
                        );

                        this.mostrarToast(
                            'Nuevo cliente en lista de espera'
                        );
                    }
                }
            )

            // =========================
            // PEDIDOS
            // =========================
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'pedidos',
                },
                async (payload) => {
                    console.log('PEDIDOS realtime:', payload);

                    await this.cargarDatos();

                    if (payload.eventType === 'INSERT') {
                        await Haptics.impact({
                            style: ImpactStyle.Medium,
                        });

                        this.mostrarToast('Nuevo pedido recibido');
                    }
                }
            )

            // =========================
            // CONSULTAS
            // =========================
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'mensajes',
                },
                async (payload) => {
                    console.log('MENSAJES realtime:', payload);

                    await this.cargarDatos();

                    if (payload.eventType === 'INSERT') {
                        await Haptics.impact({
                            style: ImpactStyle.Medium,
                        });

                        this.mostrarToast(
                            'Nuevo mensaje de un cliente'
                        );
                    }
                }
            )

            // =========================
            // MESAS
            // =========================
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'mesas',
                },
                async (payload) => {
                    console.log('MESAS realtime:', payload);
                    await this.cargarDatos();
                }
            )

            // =========================
            // STATUS DEL CANAL
            // =========================
            .subscribe((status) => {
                console.log('Realtime status:', status);
            });
    }

    cambiarTab(tab: string) {
        this.tabActivo = tab;
    }

    irAltaCliente() {
        this.cambiarTab('alta_cliente');
    }

    mostrarToast(msg: string) {
        this.toastMensaje.set(msg);
        this.toastVisible.set(true);
        setTimeout(() => this.toastVisible.set(false), 2500);
    }

    totalNotificaciones() {
        return (
            this.clientesEspera().length +
            this.mensajes().filter((c) => !c.leido).length +
            this.pedidosPendientes().length +
            this.pagosPendientes().length
        );
    }

    calcularTotal(subtotal: number, descuento: number, propina: number): number {
        const conDescuento = subtotal * (1 - (descuento ?? 0) / 100);
        const conPropina = conDescuento * (1 + (propina ?? 0) / 100);
        return Math.round(conPropina * 100) / 100;
    }

    mesasFiltradas() {
        if (this.filtroMesas === 'todas') return this.mesas();
        return this.mesas().filter((m) => m.disponibilidad === this.filtroMesas);
    }

    mesasLibres() {
        return this.mesas().filter((m) => m.disponibilidad === 'vacia');
    }

    seleccionarMesa(mesa: any) {
        if (mesa.disponibilidad === 'ocupada') return;
        this.mesaElegida.set(mesa);
    }

    abrirModalAsignacion(cliente: any) {
        this.clienteSeleccionado.set(cliente);
        this.mesaElegida.set(null);
        this.modalAsignacionVisible.set(true);
    }

    cerrarModal() {
        this.modalAsignacionVisible.set(false);
        this.mesaElegida.set(null);
        this.clienteSeleccionado.set(null);
    }

    async confirmarAsignacion() {
        if (!this.mesaElegida() || !this.clienteSeleccionado()) return;

        this.procesandoModal.set(true);

        const cliente = this.clienteSeleccionado();
        const mesa = this.mesaElegida();

        const { error: errorMesa } = await supabase
            .from('mesas')
            .update({ disponibilidad: 'ocupada', cliente_id: cliente.cliente_id })
            .eq('id', mesa.id);

        if (errorMesa) {
            this.mostrarToast('Error al asignar la mesa. Intentá de nuevo.');
            this.procesandoModal.set(false);
            return;
        }

        await supabase.from('lista_espera').update({ estado: 'asignado' }).eq('id', cliente.id);
        await supabase.from('profiles').update({ mesa_asignada: mesa.numero }).eq('id', cliente.cliente_id);

        await Haptics.impact({ style: ImpactStyle.Light });
        this.procesandoModal.set(false);
        this.cerrarModal();
        await this.cargarDatos();
        this.mostrarToast('Mesa asignada correctamente');
    }

    async quitarDeEspera(cliente: any) {
        await supabase.from('lista_espera').update({ estado: 'cancelado' }).eq('id', cliente.id);
        await this.cargarDatos();
        this.mostrarToast('Cliente removido de la lista de espera');
    }

    async confirmarPedido(pedido: any) {
        await supabase.from('pedidos').update({ estado: 'en_preparacion' }).eq('id', pedido.id);
        await this.cargarDatos();
        this.mostrarToast('Pedido confirmado');
    }

    async rechazarPedido(pedido: any) {
        await supabase.from('pedidos').update({ estado: 'rechazado' }).eq('id', pedido.id);
        await this.cargarDatos();
        this.mostrarToast('Pedido rechazado');
    }

    async marcarEntregado(pedido: any) {
        await supabase.from('pedidos').update({ estado: 'entregado' }).eq('id', pedido.id);
        await this.cargarDatos();
        this.mostrarToast('Pedido marcado como entregado');
    }

    abrirChat(consulta: any) {
        this.router.navigate(['/chat', consulta.id]);
    }

    async confirmarPago(pedido: any) {
        this.procesando.set(pedido.id);

        const { error: errorPedido } = await supabase
            .from('pedidos')
            .update({ estado: 'finalizado' })
            .eq('id', pedido.id);

        if (errorPedido) {
            this.mostrarToast('Error al confirmar el pago. Intentá de nuevo.');
            this.procesando.set(null);
            return;
        }

        const { error: errorMesa } = await supabase
            .from('mesas')
            .update({ disponibilidad: 'vacia', cliente_id: null })
            .eq('id', pedido.mesa_id);

        if (errorMesa) {
            this.mostrarToast('Pago confirmado pero no se pudo liberar la mesa. Revisá manualmente.');
            this.procesando.set(null);
            await this.cargarDatos();
            return;
        }

        if (pedido.cliente_id) {
            await supabase.from('profiles').update({ mesa_asignada: null }).eq('id', pedido.cliente_id);
        }

        await Haptics.impact({ style: ImpactStyle.Light });
        this.procesando.set(null);
        await this.cargarDatos();
        this.mostrarToast('Pago confirmado — mesa liberada');
    }
    modalLiberarVisible = signal(false);
    mesaALiberar = signal<any>(null);

    abrirModalLiberar(mesa: any) {
        this.mesaALiberar.set(mesa);
        this.modalLiberarVisible.set(true);
    }

    cerrarModalLiberar() {
        this.modalLiberarVisible.set(false);
        this.mesaALiberar.set(null);
    }

    async confirmarLiberar() {
        const mesa = this.mesaALiberar();
        if (!mesa) return;

        this.procesandoModal.set(true);

        const { error } = await supabase
            .from('mesas')
            .update({ disponibilidad: 'vacia', cliente_id: null })
            .eq('id', mesa.id);

        if (error) {
            this.mostrarToast('Error al liberar la mesa. Intentá de nuevo.');
            this.procesandoModal.set(false);
            return;
        }

        if (mesa.cliente_id) {
            await supabase.from('profiles').update({ mesa_asignada: null }).eq('id', mesa.cliente_id);

            await supabase
                .from('lista_espera')
                .update({ estado: 'removido' })
                .eq('cliente_id', mesa.cliente_id)
                .eq('estado', 'asignado');
        }

        this.procesandoModal.set(false);
        this.cerrarModalLiberar();
        await this.cargarDatos();
        this.mostrarToast('Mesa liberada correctamente');
    }
}
