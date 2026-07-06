import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from 'src/app/services/auth.service';
import { supabase } from 'src/app/services/supabase.service';
import { ProfileService } from 'src/app/services/profile.service';
import { NotificationService } from 'src/app/services/notification';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

@Component({
    selector: 'app-mozo',
    templateUrl: './mozo.component.html',
    styleUrls: ['./mozo.component.scss'],
    standalone: false,
})
export class MozoComponent implements OnInit, OnDestroy {
    authService = inject(AuthService);
    profileService = inject(ProfileService);
    notificationService = inject(NotificationService);
    router = inject(Router);

    perfil: any = null;
    usuario: any = null;
    pedidos: any[] = [];
    tabActivo: string = 'pendiente_mozo';

    mesasOcupadas = signal<any[]>([]);
    noLeidosPorMesa = signal<{ [key: number]: number }>({});

    toastVisible = signal(false);
    toastMensaje = signal('');
    toastColor = signal('success');

    modalLogoutVisible = signal(false);

    // métodos
    abrirModalLogout() {
        console.log('Modal abierto');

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

    get totalNoLeidos(): number {
        return Object.values(this.noLeidosPorMesa()).reduce((a, b) => a + b, 0);
    }

    private channel: any;
    private channelMensajes: any;

    async cargarPerfil() {
        this.usuario = await this.profileService.getLocalUser();
        this.perfil = await this.profileService.getLocalProfile();
    }

    get pedidosPendientes() {
        return this.pedidos.filter((p) => p.estado === 'pendiente_mozo');
    }
    get pedidosRechazados() {
        return this.pedidos.filter((p) => p.estado === 'rechazado');
    }
    get pedidosConfirmados() {
        return this.pedidos.filter((p) => p.estado === 'confirmado');
    }
    get pedidosPreparando() {
        return this.pedidos.filter((p) => p.estado === 'preparando');
    }
    get pedidosListos() {
        return this.pedidos.filter((p) => p.estado === 'listo');
    }
    get pedidosEntregados() {
        return this.pedidos.filter((p) => p.estado === 'entregado');
    }
    get pedidosCuentaSolicitada() {
        return this.pedidos.filter((p) => p.estado === 'cuenta_solicitada');
    }
    get pedidosPagoPendiente() {
        return this.pedidos.filter((p) => p.estado === 'pagado');
    }
    get pedidosPagados() {
        return this.pedidos.filter((p) => p.estado === 'finalizado');
    }

    ngOnInit() {
        this.cargarPerfil();
        this.cargarPedidos();
        this.cargarMesasOcupadas();
        this.escucharCambios();
        this.escucharMensajes();
    }

    ngOnDestroy() {
        if (this.channel) supabase.removeChannel(this.channel);
        if (this.channelMensajes) supabase.removeChannel(this.channelMensajes);
    }

    async cargarPedidos() {
        const { data, error } = await supabase
            .from('pedidos')
            .select(
                `id, mesa_id, cliente_id, estado, created_at,
                descuento, propina, total,
                pedido_items (id, nombre, cantidad, sector, estado_sector, producto_id, precio_unitario, menu(tipo))`
            )
            .in('estado', [
                'pendiente_mozo',
                'rechazado',
                'confirmado',
                'preparando',
                'listo',
                'entregado',
                'cuenta_solicitada',
                'cuenta_generada',
                'pagado',
            ])
            .order('created_at', { ascending: true });

        if (!error && data) {
            this.pedidos = data.map((p) => ({ ...p, items: p.pedido_items ?? [] }));
        } else {
            console.error('Error cargando pedidos:', error);
        }
    }

    private getNumeroDeMesa(mesaId: number): number {
        const mesa = this.mesasOcupadas().find((m) => m.id === mesaId);
        return mesa?.numero ?? mesaId;
    }

    async cargarMesasOcupadas() {
        const { data, error } = await supabase
            .from('mesas')
            .select('id, numero, tipo, cliente_id')
            .eq('disponibilidad', 'ocupada')
            .not('cliente_id', 'is', null);

        if (!error && data) {
            this.mesasOcupadas.set(data);
            await this.cargarNoLeidos(data.map((m: any) => m.id));
        }
    }

    async cargarNoLeidos(mesaIds: number[]) {
        if (mesaIds.length === 0) return;
        const noLeidos: { [key: number]: number } = {};

        for (const mesaId of mesaIds) {
            const { count } = await supabase
                .from('mensajes')
                .select('*', { count: 'exact', head: true })
                .eq('mesa_id', mesaId)
                .neq('remitente_perfil', 'mozo')
                .neq('remitente_perfil', 'supervisor')
                .neq('remitente_perfil', 'duenio');

            noLeidos[mesaId] = count ?? 0;
        }
        this.noLeidosPorMesa.set(noLeidos);
    }

    escucharMensajes() {
        this.channelMensajes = supabase
            .channel('mensajes_mozo')
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mensajes' }, async (payload: any) => {
                const msg = payload.new;
                if (msg.remitente_perfil === 'cliente' || msg.remitente_perfil === 'anonimo') {
                    this.noLeidosPorMesa.update((actual) => ({
                        ...actual,
                        [msg.mesa_id]: (actual[msg.mesa_id] ?? 0) + 1,
                    }));

                    await Haptics.impact({ style: ImpactStyle.Medium });
                    await this.notificationService.notificar(
                        'Nueva consulta de cliente',
                        `Mesa ${this.getNumeroDeMesa(payload.new.mesa_id)} : ${msg.contenido}`,
                        Date.now()
                    );
                    this.mostrarToast(`Nueva consulta — Mesa ${msg.mesa_id}`, 'warning');
                }
                await this.cargarMesasOcupadas();
            })
            .subscribe();
    }

    escucharCambios() {
        this.channel = supabase
            .channel('pedidos_mozo')
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pedidos' }, async (payload: any) => {
                await Haptics.impact({ style: ImpactStyle.Medium });
                await this.notificationService.notificar(
                    'Nuevo pedido recibido',
                    `Mesa ${this.getNumeroDeMesa(payload.new.mesa_id)} realizó un pedido`,
                    Date.now()
                );
                this.mostrarToast(`Nuevo pedido — Mesa ${this.getNumeroDeMesa(payload.new.mesa_id)} `, 'warning');
                await this.cargarPedidos();
            })
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pedidos' }, async (payload: any) => {
                const nuevo = payload.new;
                const anterior = payload.old;

                if (anterior.estado !== 'listo' && nuevo.estado === 'listo') {
                    await Haptics.impact({ style: ImpactStyle.Heavy });
                    await this.notificationService.notificar(
                        '¡Pedido completo!',
                        `El pedido de la mesa ${this.getNumeroDeMesa(payload.new.mesa_id)}  está listo para entregar.`,
                        Date.now()
                    );
                    this.mostrarToast(`Pedido listo — Mesa ${nuevo.mesa_id}`, 'success');
                }

                if (anterior.estado !== 'cuenta_solicitada' && nuevo.estado === 'cuenta_solicitada') {
                    await Haptics.impact({ style: ImpactStyle.Heavy });
                    await this.notificationService.notificar(
                        'Cuenta solicitada',
                        `La mesa ${this.getNumeroDeMesa(payload.new.mesa_id)}  solicitó la cuenta.`,
                        Date.now()
                    );
                    this.mostrarToast(
                        `Cuenta solicitada — Mesa ${this.getNumeroDeMesa(payload.new.mesa_id)} `,
                        'warning'
                    );
                }
                if (anterior.estado !== 'pagado' && nuevo.estado === 'pagado') {
                    await Haptics.impact({ style: ImpactStyle.Heavy });
                    await this.notificationService.notificar(
                        'Cuenta pagada | Confirmar pago',
                        `La mesa ${this.getNumeroDeMesa(payload.new.mesa_id)}  a realizado el pago.`,
                        Date.now()
                    );
                    this.mostrarToast(
                        `La mesa ${this.getNumeroDeMesa(payload.new.mesa_id)}  a realizado el pago. `,
                        'warning'
                    );
                }

                await this.cargarPedidos();
            })
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'pedido_items' },
                async () => await this.cargarPedidos()
            )
            .subscribe((status) => console.log('Realtime mozo:', status));
    }

    irAlChat(mesaId: number) {
        this.noLeidosPorMesa.update((actual) => ({ ...actual, [mesaId]: 0 }));
        this.router.navigate(['/chat', mesaId]);
    }

    noLeidosDeMesa(mesaId: number): number {
        return this.noLeidosPorMesa()[mesaId] ?? 0;
    }

    async confirmarPedido(pedido: any) {
        const { error } = await supabase.from('pedidos').update({ estado: 'confirmado' }).eq('id', pedido.id);
        if (!error) {
            for (const item of pedido.items) {
                const sector = item.menu?.tipo === 'bebida' ? 'bar' : 'cocina';
                await supabase.from('pedido_items').update({ sector, estado_sector: 'pendiente' }).eq('id', item.id);
            }
            await this.cargarPedidos();
        }
    }

    async rechazarPedido(pedido: any) {
        const { error } = await supabase.from('pedidos').update({ estado: 'rechazado' }).eq('id', pedido.id);
        if (!error) await this.cargarPedidos();
    }

    async marcarEntregado(pedido: any) {
        const { error } = await supabase.from('pedidos').update({ estado: 'entregado' }).eq('id', pedido.id);
        if (!error) {
            await supabase.from('pedido_items').update({ estado_sector: 'entregado' }).eq('pedido_id', pedido.id);
            await this.cargarPedidos();
        }
    }

    // =========================
    // COBROS CORREGIDOS
    // =========================

    calcularSubtotal(pedido: any): number {
        if (pedido.items && pedido.items.length > 0) {
            return pedido.items.reduce((acc: number, item: any) => {
                return acc + (item.precio_unitario * item.cantidad);
            }, 0);
        }
        return pedido.total ?? 0;
    }

    calcularTotal(pedido: any): number {
        const subtotal = this.calcularSubtotal(pedido);
        const desc = pedido.descuento ?? 0;
        const prop = pedido.propina ?? 0;
        const conDesc = subtotal * (1 - desc / 100);
        const conProp = conDesc * (1 + prop / 100);
        return Math.round(conProp * 100) / 100;
    }

    async generarTicketYCobrar(pedido: any) {
        const { error } = await supabase.from('pedidos').update({ estado: 'cuenta_generada' }).eq('id', pedido.id);
        if (!error) await this.cargarPedidos();
    }

    async confirmarPago(pedido: any) {
        const { error } = await supabase.from('pedidos').update({ estado: 'finalizado' }).eq('id', pedido.id);
        if (error) return;

        await supabase.from('mesas').update({ disponibilidad: 'vacia', cliente_id: null }).eq('id', pedido.mesa_id);

        if (pedido.cliente_id) {
            await supabase.from('profiles').update({ mesa_asignada: null }).eq('id', pedido.cliente_id);
        }

        await supabase.from('mensajes').delete().eq('mesa_id', pedido.mesa_id);

        this.noLeidosPorMesa.update((actual) => {
            const copia = { ...actual };
            delete copia[pedido.mesa_id];
            return copia;
        });

        await this.cargarPedidos();
        await this.cargarMesasOcupadas();
    }

    cambiarTab(tab: string) {
        this.tabActivo = tab;
        if (tab === 'consultas') this.cargarMesasOcupadas();
    }

    pedidosFiltrados() {
        switch (this.tabActivo) {
            case 'pendiente_mozo': return this.pedidosPendientes;
            case 'rechazado': return this.pedidosRechazados;
            case 'confirmado': return this.pedidosConfirmados;
            case 'preparando': return this.pedidosPreparando;
            case 'listo': return this.pedidosListos;
            case 'entregado': return this.pedidosEntregados;
            case 'cuenta_solicitada': return this.pedidosCuentaSolicitada;
            default: return this.pedidos;
        }
    }

    mostrarToast(mensaje: string, color: string = 'success') {
        this.toastMensaje.set(mensaje);
        this.toastColor.set(color);
        this.toastVisible.set(true);
    }
}