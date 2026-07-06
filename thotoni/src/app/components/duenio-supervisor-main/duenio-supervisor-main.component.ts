import { Component, OnInit, OnDestroy, signal, inject } from '@angular/core';
import { Router } from '@angular/router';
import { supabase } from 'src/app/services/supabase.service';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { NotificationService } from 'src/app/services/notification';
import emailjs from '@emailjs/browser';
import { environment } from 'src/environments/environment';
import { ProfileService } from 'src/app/services/profile.service';
import { AuthService } from 'src/app/services/auth.service';

interface ClientePendiente {
    id: string;
    nombre: string;
    apellido: string;
    email: string;
    foto_url: string | null;
    created_at: string;
    estado: string;
}

@Component({
    selector: 'app-duenio-supervisor-main',
    templateUrl: './duenio-supervisor-main.component.html',
    styleUrls: ['./duenio-supervisor-main.component.scss'],
    standalone: false,
})
export class DuenioSupervisorMainComponent implements OnInit, OnDestroy {
    clientesPendientes = signal<ClientePendiente[]>([]);
    cargando = signal(false);
    procesando = signal<string | null>(null);
    toastVisible = signal(false);
    toastMensaje = signal('');
    toastColor = signal('success');
    profileService = inject(ProfileService);
    perfil: any = null;
    usuario: any = null;
    authService = inject(AuthService);

    tabActivo = 'pendiente';

    private subscription: any;

    constructor(private router: Router, private notificationService: NotificationService) {}

    async cargarPerfil() {
        this.usuario = await this.profileService.getLocalUser();
        this.perfil = await this.profileService.getLocalProfile();

        console.log('Usuario completo:', this.usuario);
        console.log('Perfil (rol):', this.perfil);
    }

    async ngOnInit() {
        this.cargarPerfil();
        await this.cargarMesas();
        this.suscribirCambios();
        await this.cargarPendientes();
    }

    mesas = signal<any[]>([]);

    async cargarMesas() {
        const { data } = await supabase
            .from('mesas')
            .select('id, numero, capacidad, tipo, disponibilidad, cliente_id')
            .order('numero', { ascending: true });

        if (data) this.mesas.set(data);
    }

    ngOnDestroy() {
        if (this.subscription) {
            supabase.removeChannel(this.subscription);
        }
    }

    cambiarTab(tab: string) {
        this.tabActivo = tab;
    }

    async cargarPendientes() {
        this.cargando.set(true);
        const { data, error } = await supabase
            .from('profiles')
            .select('id, nombre, apellido, email, foto_url, created_at, estado')
            .eq('estado', 'pendiente')
            .eq('perfil', 'cliente')
            .order('created_at', { ascending: false });

        if (!error && data) {
            this.clientesPendientes.set(data);
        }
        this.cargando.set(false);
    }

    suscribirCambios() {
        this.subscription = supabase
            .channel('clientes-pendientes')
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'profiles' }, async (payload: any) => {
                const nuevo = payload.new as ClientePendiente;

                if (nuevo.estado === 'pendiente') {
                    const existe = this.clientesPendientes().find((c) => c.id === nuevo.id);
                    if (!existe) {
                        this.clientesPendientes.update((lista) => [nuevo, ...lista]);

                        await Haptics.impact({ style: ImpactStyle.Medium });

                        await this.notificationService.notificar(
                            'Nuevo cliente pendiente',
                            `${nuevo.nombre} ${nuevo.apellido} quiere registrarse`,
                            Date.now()
                        );

                        /*  this.mostrarToast('Nuevo cliente pendiente de aprobación', 'warning'); */
                    }
                }
            })
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'mesas' }, async () => {
                await this.cargarMesas();
            })
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles' }, (payload: any) => {
                const actualizado = payload.new as ClientePendiente;
                if (actualizado.estado !== 'pendiente') {
                    this.clientesPendientes.update((lista) => lista.filter((c) => c.id !== actualizado.id));
                    return;
                }
                this.clientesPendientes.update((lista) =>
                    lista.map((c) => (c.id === actualizado.id ? actualizado : c))
                );
            })
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pedidos' }, async (payload: any) => {
                const nuevo = payload.new;
                const anterior = payload.old;

                if (anterior.estado !== 'pagado' && nuevo.estado === 'pagado') {
                    await this.notificationService.notificar(
                        'Pago realizado',
                        `La mesa ${this.getNumeroDeMesa(nuevo.mesa_id)} realizo su pago | Esperando confirmación`,
                        Date.now()
                    );
                    /*  this.mostrarToast(`Mesa ${this.getNumeroDeMesa(nuevo.mesa_id)} pagó`, 'success'); */
                }

                if (anterior.estado !== 'finalizado' && nuevo.estado === 'finalizado') {
                    await this.notificationService.notificar(
                        'Pago confirmado',
                        `La mesa ${this.getNumeroDeMesa(nuevo.mesa_id)} pagó su cuenta | Mesa liberada`,
                        Date.now()
                    );
                    /*  this.mostrarToast(`Mesa ${this.getNumeroDeMesa(nuevo.mesa_id)} pagó`, 'success'); */
                }
            })
            .subscribe((status) => {
                console.log('Estado del canal Realtime:', status);
            });
    }

    private getNumeroDeMesa(mesaId: number): number {
        const mesa = this.mesas().find((m) => m.id === mesaId);
        return mesa?.numero ?? mesaId;
    }

    async aprobar(cliente: ClientePendiente) {
        await this.cambiarEstado(cliente, 'aprobado');
    }

    async rechazar(cliente: ClientePendiente) {
        await this.cambiarEstado(cliente, 'rechazado');
    }

    modalLiberarVisible = signal(false);
    mesaALiberar = signal<any>(null);
    procesandoModal = signal(false);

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
            this.mostrarToast('Error al liberar la mesa. Intentá de nuevo.', 'danger');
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
        await this.cargarMesas();
        this.mostrarToast('Mesa liberada correctamente', 'success');
    }

    private async cambiarEstado(cliente: ClientePendiente, estado: 'aprobado' | 'rechazado') {
        this.procesando.set(cliente.id);

        const { error } = await supabase.from('profiles').update({ estado }).eq('id', cliente.id);

        if (error) {
            await Haptics.impact({ style: ImpactStyle.Heavy });
            this.mostrarToast('Error al actualizar el estado. Intentá de nuevo.', 'danger');
            this.procesando.set(null);
            return;
        }

        await this.enviarEmail(cliente, estado);

        this.clientesPendientes.update((lista) => lista.filter((c) => c.id !== cliente.id));

        await Haptics.impact({ style: ImpactStyle.Light });
        this.mostrarToast(
            estado === 'aprobado' ? 'Cliente aprobado' : 'Cliente rechazado',
            estado === 'aprobado' ? 'success' : 'medium'
        );
        this.procesando.set(null);
    }

    private async enviarEmail(cliente: ClientePendiente, estado: 'aprobado' | 'rechazado') {
        try {
            const templateId =
                estado === 'aprobado' ? environment.emailJsTemplateAprobado : environment.emailJsTemplateRechazado;

            await emailjs.send(
                environment.emailJsService,
                templateId,
                {
                    nombre: `${cliente.nombre} ${cliente.apellido}`,
                    email: cliente.email,
                },
                environment.emailJsPublicKey
            );
        } catch (err) {
            console.error('Error al enviar email:', err);
        }
    }

    mostrarToast(mensaje: string, color: string) {
        this.toastMensaje.set(mensaje);
        this.toastColor.set(color);
        this.toastVisible.set(true);
    }

    irAltaEmpleado() {
        this.router.navigateByUrl('/alta-empleado');
    }

    irAltaMesa() {
        this.router.navigateByUrl('/alta-mesa');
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
}
