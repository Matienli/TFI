import { Component, OnInit, OnDestroy, signal } from '@angular/core';
import { Barcode } from '@capacitor-mlkit/barcode-scanning';
import { App } from '@capacitor/app';
import { Router } from '@angular/router';
import { MesaInterface, UserInterface } from 'src/app/interfaces/user.interface';
import { AuthService } from 'src/app/services/auth.service';
import { CarritoService } from 'src/app/services/carrito';
import { LocalService } from 'src/app/services/local.service';
import { ProfileService } from 'src/app/services/profile.service';
import { QrService } from 'src/app/services/qr.service';
import { UiService } from 'src/app/services/ui.service';
import { NotificationService } from 'src/app/services/notification';
import { supabase } from 'src/app/services/supabase.service';

@Component({
    selector: 'app-client-main',
    templateUrl: './client.main.component.html',
    styleUrls: ['./client.main.component.scss'],
    standalone: false,
})
export class ClientMainComponent implements OnInit, OnDestroy {
    usuario: UserInterface | null = null;

    drinks_list = signal<any[]>([]);
    dishes_list = signal<any[]>([]);

    perfilCliente = signal<string>('cliente');
    en_espera = signal<boolean>(false);
    mesa_asignada = signal<MesaInterface | null>(null);
    mesa_confirmada = signal<boolean>(false);
    estado_pedido = signal<string>('');
    pedido_activo = signal<any | null>(null);
    menuAbierto = signal<boolean>(false);

    toastVisible = signal(false);
    toastMensaje = signal('');
    toastColor = signal('success');

    ticketVisible = signal<boolean>(false);
    formTarjetaVisible = signal<boolean>(false);
    propinaSeleccionada = signal<number>(0);
    itemsTicket = signal<any[]>([]);
    fechaTicket = signal<string>('');
    pagando = signal<boolean>(false);

    modalPropinaVisible = signal<boolean>(false);

    tarjeta = {
        numero: '',
        nombre: '',
        vencimiento: '',
        cvv: '',
    };

    modalLogoutVisible = signal<boolean>(false);

    abrirModalLogout() {
        this.modalLogoutVisible.set(true);
    }

    cerrarModalLogout() {
        this.modalLogoutVisible.set(false);
    }

    private channelMesa: any;
    private channelPedido: any;
    private usuarioId: string | null = null;

    constructor(
        private profileService: ProfileService,
        private authService: AuthService,
        private qrService: QrService,
        private localService: LocalService,
        private ui: UiService,
        private router: Router,
        private notificationService: NotificationService,
        public chartService: CarritoService
    ) {
        this.setupRestoreListener();
    }

    async ngOnInit() {
        await this.cargarProductos();
        await this.cargarEstadoCliente();
        this.suscribirCambios();
    }

    ngOnDestroy() {
        if (this.channelMesa) supabase.removeChannel(this.channelMesa);
        if (this.channelPedido) supabase.removeChannel(this.channelPedido);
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

    suscribirCambios() {
        console.log('Intentando suscribir para el usuario ID:', this.usuarioId);
        if (!this.usuarioId) {
            console.warn('Suscripción cancelada: ¡No hay usuarioId!');
            return;
        }

        this.channelMesa = supabase
            .channel('cliente-perfil-' + this.usuarioId)
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'profiles',
                    filter: `id=eq.${this.usuarioId}`,
                },
                async (payload: any) => {
                    const nuevo = payload.new;
                    const anterior = payload.old;
                    if (!anterior.mesa_asignada && nuevo.mesa_asignada) {
                        await this.notificationService.notificar(
                            '¡Mesa asignada!',
                            `Se te asignó la mesa número ${nuevo.mesa_asignada}. Escaneá el QR para confirmar.`,
                            Date.now()
                        );
                        this.mostrarToast('¡Mesa asignada! Escaneá el QR de tu mesa.', 'success');
                        await this.cargarEstadoCliente();
                    }
                }
            )
            .subscribe((status) => console.log('Realtime cliente:', status));

        this.channelPedido = supabase
            .channel('cliente-pedidos-' + this.usuarioId)
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'pedidos',
                    filter: `cliente_id=eq.${this.usuarioId}`,
                },
                async (payload: any) => {
                    console.log('--- ¡EVENTO RECIBIDO EN CLIENTE! ---');
                    console.log('Payload completo recibido de Supabase:', payload);

                    const nuevo = payload.new;
                    const anterior = payload.old;

                    console.log('Estado Anterior:', anterior?.estado, '-> Estado Nuevo:', nuevo?.estado);

                    if (nuevo.estado === anterior.estado) {
                        console.log(
                            'Suscripción ignorada: El estado no cambió (ej: se actualizó el total o la propina).'
                        );
                        return;
                    }

                    let titulo = '';
                    let cuerpo = '';

                    switch (nuevo.estado) {
                        case 'rechazado':
                            titulo = 'Pedido rechazado';
                            cuerpo = 'El mozo rechazó tu pedido. Podés modificarlo y enviarlo nuevamente.';
                            break;
                        case 'confirmado':
                            titulo = 'Pedido confirmado';
                            cuerpo = 'El mozo confirmó tu pedido. ¡Está siendo preparado!';
                            break;
                        case 'listo':
                            titulo = '¡Pedido listo!';
                            cuerpo = 'Tu pedido está listo para ser entregado.';
                            break;
                        case 'entregado':
                            titulo = '¡Pedido entregado!';
                            cuerpo =
                                'El mozo entregó tu pedido. ¡Buen provecho! Ya podés acceder a los juegos y pedir la cuenta.';
                            break;
                        case 'cuenta_generada':
                            titulo = 'Ticket generado';
                            cuerpo = 'El mozo generó tu ticket. Ya podés realizar el pago.';
                            break;
                        case 'finalizado':
                            titulo = 'Pago confirmado';
                            cuerpo = 'El mozo confirmó tu pago. ¡Hasta la próxima!';
                            break;
                        default:
                            console.log('Estado no reconocido en el switch:', nuevo.estado);
                            break;
                    }

                    if (titulo) {
                        console.log(`Intentando disparar notificación local. Título: "${titulo}", Cuerpo: "${cuerpo}"`);

                        try {
                            await this.notificationService.notificar(titulo, cuerpo, Date.now());
                            console.log('¡NotificationService ejecutado con éxito!');
                        } catch (error) {
                            console.error('Error al ejecutar notificationService.notificar():', error);
                        }

                        this.mostrarToast(cuerpo, nuevo.estado === 'rechazado' ? 'danger' : 'success');
                    } else {
                        console.log('No se disparó notificación porque el título quedó vacío.');
                    }

                    if (this.usuarioId) {
                        localStorage.setItem('estado_pedido_' + this.usuarioId, nuevo.estado);
                    }

                    if (nuevo.estado === 'finalizado' && this.usuarioId) {
                        localStorage.removeItem('mesa_confirmada_' + this.usuarioId);
                        localStorage.removeItem('mesa_numero_' + this.usuarioId);
                        localStorage.removeItem('estado_pedido_' + this.usuarioId);
                        localStorage.removeItem('propina_' + this.usuarioId);
                    }

                    await this.cargarEstadoCliente();
                }
            )
            .subscribe((status) => {
                console.log(`Estado de la suscripción de Pedidos: ${status}`);
            });
    }

    private async cargarProductos() {
        try {
            const products = await this.localService.getProducts();
            this.drinks_list.set(products.filter((p: any) => p.tipo === 'bebida') ?? []);
            this.dishes_list.set(products.filter((p: any) => p.tipo === 'plato') ?? []);
        } catch (error) {
            console.error('Error cargando productos:', error);
        }
    }

    private async cargarEstadoCliente() {
        try {
            const user = await this.profileService.getLocalUser();
            if (!user) return;
            this.usuarioId = user.id;

            const { data: perfil } = await supabase.from('profiles').select('*').eq('id', user.id).single();
            if (!perfil) return;

            this.usuario = {
                ...user,
                nombre: perfil.nombre ?? user.nombre,
                apellido: perfil.apellido ?? user.apellido,
                foto_url: perfil.foto_url ?? user.foto_url ?? null,
            } as UserInterface;

            this.perfilCliente.set(perfil.perfil ?? 'cliente');

            const mesaConfirmadaGuardada = localStorage.getItem('mesa_confirmada_' + user.id);
            const mesaNumeroGuardado = localStorage.getItem('mesa_numero_' + user.id);
            const estadoPedidoGuardado = localStorage.getItem('estado_pedido_' + user.id);
            const propinaGuardada = localStorage.getItem('propina_' + user.id);

            if (propinaGuardada) {
                this.propinaSeleccionada.set(Number(propinaGuardada));
            }

            if (perfil.mesa_asignada != null) {
                const numeroMesa = perfil.mesa_asignada;
                const { data: mesa } = await supabase.from('mesas').select('*').eq('numero', numeroMesa).single();

                this.mesa_asignada.set(mesa ?? null);

                const { data: pedidoBD } = await supabase
                    .from('pedidos')
                    .select('*')
                    .eq('cliente_id', user.id)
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
                    .order('created_at', { ascending: false })
                    .limit(1)
                    .maybeSingle();

                this.pedido_activo.set(pedidoBD ?? null);

                if (pedidoBD) {
                    this.estado_pedido.set(pedidoBD.estado);
                    this.mesa_confirmada.set(mesaConfirmadaGuardada === 'true');
                    localStorage.setItem('mesa_confirmada_' + user.id, mesaConfirmadaGuardada ?? 'false');
                    localStorage.setItem('mesa_numero_' + user.id, String(numeroMesa));
                    localStorage.setItem('estado_pedido_' + user.id, pedidoBD.estado);
                } else {
                    this.estado_pedido.set('');
                    this.pedido_activo.set(null);
                    this.recepcionConfirmada.set(false);
                    this.mesa_confirmada.set(mesaConfirmadaGuardada === 'true');
                    localStorage.removeItem('estado_pedido_' + user.id);
                    localStorage.removeItem('propina_' + user.id);
                }
            } else {
                this.mesa_asignada.set(null);
                this.mesa_confirmada.set(false);
                this.estado_pedido.set('');
                this.pedido_activo.set(null);
                this.recepcionConfirmada.set(false);
                localStorage.removeItem('mesa_confirmada_' + user.id);
                localStorage.removeItem('mesa_numero_' + user.id);
                localStorage.removeItem('estado_pedido_' + user.id);
                localStorage.removeItem('propina_' + user.id);
            }

            const espera = await this.localService.getEspera(user.id);
            this.en_espera.set(!!espera);
        } catch (error) {
            console.error('Error cargando estado cliente:', error);
        }
    }

    private setupRestoreListener() {
        App.addListener('appRestoredResult', (result) => {
            if (result.pluginId === 'BarcodeScanning' && result.success && result.data) {
                const barcodes: Barcode[] = result.data.barcodes || [];
                if (barcodes.length > 0) this.validarQrIngreso(barcodes[0].displayValue);
            }
        });
    }

    async escanearQr(option: string) {
        try {
            const result = await this.qrService.scan();
            if (!result?.barcodes?.length) return;
            const resultado = result.barcodes[0].displayValue;
            switch (option) {
                case 'validarIngreso':
                    this.validarQrIngreso(resultado);
                    break;
                case 'validarMesa':
                    this.validarQrMesa(resultado);
                    break;
                case 'obtenerEstado':
                    this.obtenerEstadoPedido(resultado);
                    break;
            }
        } catch {
            this.ui.showToast('Error al abrir el escáner');
        }
    }

    private async validarQrIngreso(qr: string | null): Promise<void> {
        if (!qr) return;
        await new Promise((resolve) => setTimeout(resolve, 500));

        if (qr.trim().toUpperCase() !== 'INGRESO_LOCAL') {
            await this.ui.showToast('QR inválido');
            return;
        }

        try {
            const cliente = await this.authService.getSession();
            if (!cliente) {
                await this.ui.showToast('Sesión no encontrada');
                return;
            }

            const ingreso = await this.localService.ingresarListaEspera(cliente.id);
            if (ingreso) {
                this.en_espera.set(true);
                await this.ui.showToast('Agregado a lista de espera');
            }
            await this.cargarEstadoCliente();
        } catch (error: any) {
            const msg = error?.message?.includes('lista de espera')
                ? 'Ya estás en lista de espera'
                : 'Error al procesar el ingreso';
            this.ui.showToast(msg);
        }
    }

    async validarQrMesa(qr: string | null) {
        if (!qr) return;
        await new Promise((resolve) => setTimeout(resolve, 500));

        if (!this.mesa_asignada()) {
            await this.ui.showToast('No tenés mesa asignada. Primero escaneá el QR de ingreso y aguardá al maître.');
            return;
        }

        try {
            const data = JSON.parse(qr);
            if (data.numero != this.mesa_asignada()?.numero) {
                await this.ui.showToast('QR inválido: No corresponde a su mesa');
                return;
            }

            await this.localService.ocuparMesa(this.mesa_asignada()!.id);
            this.mesa_confirmada.set(true);

            if (this.usuarioId) {
                localStorage.setItem('mesa_confirmada_' + this.usuarioId, 'true');
                localStorage.setItem('mesa_numero_' + this.usuarioId, String(this.mesa_asignada()!.numero));
            }

            this.mesa_asignada.update((mesa) => (mesa ? { ...mesa, disponibilidad: 'ocupada' } : mesa));
            await this.ui.showToast('¡Mesa confirmada! Ya podés ver el menú.');
        } catch {
            this.ui.showToast('Error al procesar la mesa');
        }
    }

    async obtenerEstadoPedido(qr: string | null) {
        if (!qr) return;
        await new Promise((resolve) => setTimeout(resolve, 500));
        await this.cargarEstadoCliente();
    }

    recepcionConfirmada = signal<boolean>(false);

    confirmarRecepcion(): void {
        this.recepcionConfirmada.set(true);
        this.mostrarToast('¡Recepción confirmada! Ya podés pedir la cuenta o acceder a los juegos.', 'success');
    }

    async realizarPedido(): Promise<void> {
        const user: UserInterface | null = await this.authService.getStoredUser();
        if (!user) return;

        const pedido = {
            cliente_id: user.id,
            mesa_id: this.mesa_asignada()?.id,
            total: this.chartService.total(),
        };

        const response = await this.localService.cargarPedido(pedido);
        const detalle = this.chartService.items().map((item: any) => ({
            pedido_id: response.id,
            producto_id: item.id,
            cantidad: item.cantidad,
            precio_unitario: item.precio,
        }));

        await this.localService.cargarDetallesPedido(detalle);

        this.pedido_activo.set(response);
        this.estado_pedido.set('pendiente_mozo');

        if (this.usuarioId) {
            localStorage.setItem('estado_pedido_' + this.usuarioId, 'pendiente_mozo');
        }

        this.mostrarToast('Pedido enviado. Esperando confirmación del mozo.', 'primary');
        this.menuAbierto.set(false);
    }

    async confirmarPedido(): Promise<void> {
        await this.realizarPedido();
        this.menuAbierto.set(false);
    }

    async actualizarEstado() {
        await this.cargarEstadoCliente();
    }

    abrirModalPropina() {
        this.modalPropinaVisible.set(true);
    }

    cerrarModalPropina() {
        this.modalPropinaVisible.set(false);
    }
    async pedirCuenta() {
        this.cerrarModalPropina();
        try {
            const result = await this.qrService.scan();
            if (!result?.barcodes?.length) return;

            const qr = result.barcodes[0].displayValue;
            let propina = 0;

            switch (qr.trim().toUpperCase()) {
                case 'PROPINA_EXCELENTE':
                    propina = 20;
                    break;
                case 'PROPINA_MUY_BUENO':
                    propina = 15;
                    break;
                case 'PROPINA_BUENO':
                    propina = 10;
                    break;
                case 'PROPINA_REGULAR':
                    propina = 5;
                    break;
                case 'PROPINA_MALO':
                    propina = 0;
                    break;
                default:
                    await this.ui.showToast('QR de propina inválido');
                    return;
            }

            this.propinaSeleccionada.set(propina);

            const { data: pedidoBD } = await supabase
                .from('pedidos')
                .select('*')
                .eq('cliente_id', this.usuarioId)
                .eq('estado', 'entregado')
                .order('created_at', { ascending: false })
                .limit(1)
                .single();

            const pedido = pedidoBD ?? this.pedido_activo();
            if (!pedido) {
                await this.ui.showToast('No se encontró un pedido activo. Actualizá el estado e intentá de nuevo.');
                return;
            }

            if (!this.pedido_activo()) {
                this.pedido_activo.set(pedido);
            }

            await supabase.from('pedidos').update({ estado: 'cuenta_solicitada', propina }).eq('id', pedido.id);

            this.pedido_activo.set({ ...pedido, estado: 'cuenta_solicitada', propina });
            this.estado_pedido.set('cuenta_solicitada');

            if (this.usuarioId) {
                localStorage.setItem('estado_pedido_' + this.usuarioId, 'cuenta_solicitada');
                localStorage.setItem('propina_' + this.usuarioId, String(propina));
            }

            this.mostrarToast('Cuenta solicitada. El mozo generará tu ticket en breve.', 'success');
        } catch {
            await this.ui.showToast('Error al escanear el QR de propina');
        }
    }

    async abrirTicket() {
        const pedido = this.pedido_activo();
        if (!pedido) return;

        const { data: items } = await supabase
            .from('pedido_items')
            .select('nombre, cantidad, precio_unitario')
            .eq('pedido_id', pedido.id);

        this.itemsTicket.set(items ?? []);

        const { data: juego } = await supabase
            .from('juegos_cliente')
            .select('descuento_obtenido')
            .eq('pedido_id', pedido.id)
            .eq('gano', true)
            .eq('primer_intento', true)
            .maybeSingle();

        if (juego && juego.descuento_obtenido > 0) {
            this.pedido_activo.set({ ...pedido, descuento: juego.descuento_obtenido });
        }

        const propGuardada = localStorage.getItem('propina_' + this.usuarioId);
        this.propinaSeleccionada.set(propGuardada ? Number(propGuardada) : pedido.propina ?? 0);

        const ahora = new Date();
        this.fechaTicket.set(
            ahora.toLocaleDateString('es-AR') +
                ' ' +
                ahora.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
        );

        this.ticketVisible.set(true);
    }

    async pagarEfectivo() {
        await this.procesarPago();
    }

    async pagarConTarjeta() {
        if (!this.tarjeta.numero || !this.tarjeta.nombre || !this.tarjeta.vencimiento || !this.tarjeta.cvv) {
            await this.ui.showToast('Completá todos los datos de la tarjeta');
            return;
        }
        this.pagando.set(true);
        await new Promise((r) => setTimeout(r, 1500));
        await this.procesarPago();
        this.pagando.set(false);
    }

    private async procesarPago() {
        const pedido = this.pedido_activo();
        if (!pedido) return;

        const totalFinal = this.calcularTotalFinal();
        const descuento = this.descuentoAplicado();

        await supabase
            .from('pedidos')
            .update({
                estado: 'pagado',
                propina: this.propinaSeleccionada(),
                descuento: descuento,
                total: totalFinal,
            })
            .eq('id', pedido.id);

        this.pedido_activo.set({
            ...pedido,
            estado: 'pagado',
            propina: this.propinaSeleccionada(),
            descuento: descuento,
            total: totalFinal,
        });
        this.estado_pedido.set('pagado');

        if (this.usuarioId) {
            localStorage.setItem('estado_pedido_' + this.usuarioId, 'pagado');
        }

        this.ticketVisible.set(false);
        this.formTarjetaVisible.set(false);
        this.mostrarToast('¡Pago realizado! Esperando confirmación del mozo.', 'success');
    }

    // ─── Cálculos ─────────────────────────────────────────────────────────────

    descuentoAplicado(): number {
        return this.pedido_activo()?.descuento ?? 0;
    }

    calcularDescuento(): number {
        const subtotal = this.pedido_activo()?.total ?? 0;
        return Math.round(((subtotal * this.descuentoAplicado()) / 100) * 100) / 100;
    }

    calcularPropina(): number {
        const subtotal = this.pedido_activo()?.total ?? 0;
        const conDescuento = subtotal * (1 - this.descuentoAplicado() / 100);
        return Math.round(((conDescuento * this.propinaSeleccionada()) / 100) * 100) / 100;
    }

    calcularTotalFinal(): number {
        const subtotal = this.pedido_activo()?.total ?? 0;
        const conDescuento = subtotal * (1 - this.descuentoAplicado() / 100);
        const conPropina = conDescuento * (1 + this.propinaSeleccionada() / 100);
        return Math.round(conPropina * 100) / 100;
    }

    // ─── Navegación ───────────────────────────────────────────────────────────

    irAEncuesta() {
        const mesa = this.mesa_asignada();
        const pedido = this.pedido_activo();
        if (mesa && pedido) this.router.navigate(['/encuesta', mesa.id, pedido.id]);
    }

    irAEncuestasPrevias() {
        this.router.navigate(['/encuestas-previas']);
    }

    irAlChat() {
        const mesa = this.mesa_asignada();
        if (mesa) this.router.navigate(['/chat', mesa.id]);
    }

    irAJuegos() {
        this.router.navigate(['/juegos']);
    }

    // ─── Menú / Carrito ───────────────────────────────────────────────────────

    abrirMenu() {
        this.limpiarCarrito();
        this.menuAbierto.set(true);
    }

    cerrarMenu() {
        this.menuAbierto.set(false);
    }

    limpiarCarrito() {
        this.chartService.limpiar();
    }

    async escanearQrPrincipal() {
        if (!this.en_espera() && !this.mesa_asignada()) {
            await this.escanearQr('validarIngreso');
        } else if (this.mesa_asignada() && !this.mesa_confirmada()) {
            await this.escanearQr('validarMesa');
        } else {
            await this.escanearQr('obtenerEstado');
        }
    }

    // ─── Toast ────────────────────────────────────────────────────────────────

    mostrarToast(mensaje: string, color: string = 'success') {
        this.toastMensaje.set(mensaje);
        this.toastColor.set(color);
        this.toastVisible.set(true);
        setTimeout(() => this.toastVisible.set(false), 3000);
    }

    // ─── Getters de template ─────────────────────────────────────────────────

    get puedeVerEncuesta(): boolean {
        const estado = this.pedido_activo()?.estado ?? this.estado_pedido();
        if (estado === 'entregado') return this.recepcionConfirmada();
        return estado === 'cuenta_solicitada' || estado === 'pagado' || estado === 'finalizado';
    }

    get tieneCarrito(): boolean {
        return this.chartService.cantidadTotal() > 0;
    }

    get esAnonimo(): boolean {
        return this.perfilCliente() === 'anonimo';
    }
}
