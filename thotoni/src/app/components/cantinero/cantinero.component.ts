import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { supabase } from 'src/app/services/supabase.service';
import { ProfileService } from 'src/app/services/profile.service';
import { NotificationService } from 'src/app/services/notification';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Router } from '@angular/router';

@Component({
    selector: 'app-cantinero',
    templateUrl: './cantinero.component.html',
    styleUrls: ['./cantinero.component.scss'],
    standalone: false,
})
export class CantineroComponent implements OnInit, OnDestroy {
    profileService = inject(ProfileService);
    router = inject(Router);
    notificationService = inject(NotificationService);

    pedidos: any[] = [];
    perfil: any = null;
    usuario: any = null;
    tabActivo: string = 'pendiente';

    modalLogoutVisible = signal(false);
    procesandoCocina = signal<string | null>(null);
    exitoCocina = signal<string | null>(null);
    listoCocina = signal<string | null>(null);
    exitoListo = signal<string | null>(null);

    toastVisible = signal(false);
    toastMensaje = signal('');
    toastColor = signal('success');


    private channel: any;

    get pedidosPendientes() {
        return this.pedidos.filter((p) => p.estado_sector === 'pendiente');
    }
    get pedidosEnProceso() {
        return this.pedidos.filter((p) => p.estado_sector === 'en_proceso');
    }
    get pedidosListos() {
        return this.pedidos.filter((p) => p.estado_sector === 'listo');
    }
    get pedidosEntregados() {
        return this.pedidos.filter((p) => p.estado_sector === 'entregado');
    }

    async cargarPerfil() {
        this.usuario = await this.profileService.getLocalUser();
        this.perfil = await this.profileService.getLocalProfile();
    }

    ngOnInit() {
        this.cargarPerfil();
        this.cargarPedidos();
        this.escucharCambios();
    }

    ngOnDestroy() {
        if (this.channel) supabase.removeChannel(this.channel);
    }

    async cargarPedidos() {
        const { data, error } = await supabase
            .from('pedido_items')
            .select(`*, pedidos(id, mesa_id, estado, created_at)`)
            .eq('sector', 'bar')
            .neq('estado_sector', 'entregado');

        if (!error && data) {
            const grupos: any = {};
            for (const item of data) {
                const pid = item.pedido_id;
                if (!grupos[pid]) {
                    grupos[pid] = {
                        pedido_id: pid,
                        mesa_id: item.pedidos?.mesa_id,
                        created_at: item.pedidos?.created_at,
                        estado_sector: item.estado_sector,
                        items: [],
                    };
                }
                grupos[pid].items.push(item);
            }
            this.pedidos = Object.values(grupos);
        }
    }

    escucharCambios() {
        this.channel = supabase
            .channel('pedido_items_bar')
            .on('postgres_changes',
                { event: 'INSERT', schema: 'public', table: 'pedido_items', filter: 'sector=eq.bar' },
                async (payload: any) => {
                    let numeroMesa = '';

                    // Buscamos el pedido padre para obtener el mesa_id real
                    if (payload.new.pedido_id) {
                        const { data } = await supabase
                            .from('pedidos')
                            .select('mesa_id')
                            .eq('id', payload.new.pedido_id)
                            .single();
                        
                        if (data?.mesa_id) {
                            numeroMesa = `Mesa ${data.mesa_id}`;
                        }
                    }

                    // Nuevo ítem de bar — notificar al cantinero con la mesa real
                    await Haptics.impact({ style: ImpactStyle.Medium });
                    await this.notificationService.notificar(
                        'Nuevo pedido en barra',
                        `${numeroMesa ? numeroMesa + ': ' : ''}${payload.new.nombre ?? 'nueva bebida'}`,
                        Date.now()
                    );
                    this.mostrarToast('Nuevo pedido en barra', 'warning');
                    await this.cargarPedidos();
                })
            .on('postgres_changes',
                { event: 'UPDATE', schema: 'public', table: 'pedido_items', filter: 'sector=eq.bar' },
                async () => await this.cargarPedidos())
            .subscribe();
    }

    async iniciarPedido(pedido: any) {
        this.procesandoCocina.set(pedido.pedido_id);
        const { error } = await supabase
            .from('pedido_items')
            .update({ estado_sector: 'en_proceso' })
            .eq('pedido_id', pedido.pedido_id)
            .eq('sector', 'bar');

        if (!error) {
            this.exitoCocina.set(pedido.pedido_id);
            setTimeout(() => {
                this.exitoCocina.set(null);
                this.procesandoCocina.set(null);
                this.cargarPedidos();
            }, 800);
        } else {
            this.procesandoCocina.set(null);
        }
    }

    async marcarListo(pedido: any) {
        this.listoCocina.set(pedido.pedido_id);
        const { error } = await supabase
            .from('pedido_items')
            .update({ estado_sector: 'listo' })
            .eq('pedido_id', pedido.pedido_id)
            .eq('sector', 'bar');

        if (!error) {
            const { data: itemsPendientes } = await supabase
                .from('pedido_items')
                .select('estado_sector')
                .eq('pedido_id', pedido.pedido_id)
                .neq('estado_sector', 'listo');

            if (!itemsPendientes || itemsPendientes.length === 0) {
                await supabase.from('pedidos').update({ estado: 'listo' }).eq('id', pedido.pedido_id);
            }

            this.exitoListo.set(pedido.pedido_id);
            setTimeout(() => {
                this.exitoListo.set(null);
                this.listoCocina.set(null);
                this.cargarPedidos();
            }, 800);
        } else {
            this.listoCocina.set(null);
        }
    }

    cambiarTab(tab: string) {
        this.tabActivo = tab;
    }

    pedidosFiltrados() {
        switch (this.tabActivo) {
            case 'pendiente': return this.pedidosPendientes;
            case 'en_proceso': return this.pedidosEnProceso;
            case 'listo': return this.pedidosListos;
            case 'entregado': return this.pedidosEntregados;
            default: return this.pedidos;
        }
    }

    mostrarToast(mensaje: string, color: string = 'success') {
        this.toastMensaje.set(mensaje);
        this.toastColor.set(color);
        this.toastVisible.set(true);
    }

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
}