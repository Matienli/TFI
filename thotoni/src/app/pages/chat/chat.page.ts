import { Component, OnInit, OnDestroy, signal, ViewChild, ElementRef } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { supabase } from 'src/app/services/supabase.service';
import { ProfileService } from 'src/app/services/profile.service';
import { Location } from '@angular/common';

interface Mensaje {
    id: number;
    mesa_id: number;
    remitente_id: string;
    remitente_nombre: string;
    remitente_perfil: string;
    contenido: string;
    created_at: string;
}

@Component({
    selector: 'app-chat',
    templateUrl: './chat.page.html',
    styleUrls: ['./chat.page.scss'],
    standalone: false,
})
export class ChatPage implements OnInit, OnDestroy {
    @ViewChild('scrollContainer') scrollContainer!: ElementRef;

    mensajes = signal<Mensaje[]>([]);
    nuevoMensaje = '';
    mesaId!: number;
    mesaNumero!: number;
    perfil: any = null;
    cargando = signal(true);
    private channel: any;

    constructor(private route: ActivatedRoute, private profileService: ProfileService, private location: Location) {}

    async ngOnInit() {
        this.mesaId = Number(this.route.snapshot.paramMap.get('mesaId'));

        // getLocalProfile devuelve string en tu app, usar getLocalUser en su lugar
        const profile = await this.profileService.getLocalProfile();

        // Si es string, buscar el perfil completo desde Supabase con la sesión actual
        if (typeof profile === 'string') {
            const {
                data: { user },
            } = await supabase.auth.getUser();
            if (user) {
                const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
                this.perfil = data;
            }
        } else {
            this.perfil = profile;
        }

        await this.cargarNumeroMesa();
        await this.cargarMensajes();
        this.suscribirMensajes();
        this.cargando.set(false);
    }

    ngOnDestroy() {
        if (this.channel) supabase.removeChannel(this.channel);
    }

    async cargarNumeroMesa() {
        const { data } = await supabase.from('mesas').select('numero').eq('id', this.mesaId).single();
        if (data) this.mesaNumero = data.numero;
    }

    async cargarMensajes() {
        const { data, error } = await supabase
            .from('mensajes')
            .select('*')
            .eq('mesa_id', this.mesaId)
            .order('created_at', { ascending: true });

        if (!error && data) {
            this.mensajes.set(data);
            this.scrollAlFinal();
        }
    }

    suscribirMensajes() {
        this.channel = supabase
            .channel(`chat-mesa-${this.mesaId}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'mensajes',
                    filter: `mesa_id=eq.${this.mesaId}`,
                },
                (payload: any) => {
                    const nuevo = payload.new as Mensaje;
                    this.mensajes.update((lista) => [...lista, nuevo]);
                    this.scrollAlFinal();
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'DELETE',
                    schema: 'public',
                    table: 'mensajes',
                    filter: `mesa_id=eq.${this.mesaId}`,
                },
                () => {
                    // Limpiar todos los mensajes cuando el mozo cierra la mesa
                    this.mensajes.set([]);
                }
            )
            .subscribe();
    }

    async enviarMensaje() {
        console.log('PERFIL:', this.perfil);
        console.log('MESA ID:', this.mesaId);
        const contenido = this.nuevoMensaje.trim();
        if (!contenido || !this.perfil) return;

        const { error } = await supabase.from('mensajes').insert({
            mesa_id: this.mesaId,
            remitente_id: this.perfil.id,
            remitente_nombre: `${this.perfil.nombre} ${this.perfil.apellido}`,
            remitente_perfil: this.perfil.perfil,
            contenido,
        });

        if (!error) {
            this.nuevoMensaje = '';
        }
    }

    esMiMensaje(mensaje: Mensaje): boolean {
        return mensaje.remitente_id === this.perfil?.id;
    }

    esEmpleado(perfil: string): boolean {
        return ['mozo', 'metre', 'duenio', 'supervisor'].includes(perfil);
    }

    scrollAlFinal() {
        setTimeout(() => {
            if (this.scrollContainer?.nativeElement) {
                this.scrollContainer.nativeElement.scrollTop = this.scrollContainer.nativeElement.scrollHeight;
            }
        }, 100);
    }

    volver() {
        this.location.back();
    }
}
