import { Injectable, inject } from '@angular/core';
import { supabase } from './supabase.service';

@Injectable({
    providedIn: 'root',
})
export class LocalService {
    async getEspera(userId: string): Promise<any | null> {
        const { data, error } = await supabase
            .from('lista_espera')
            .select('*')
            .eq('cliente_id', userId)
            .eq('estado', 'esperando')
            .maybeSingle();

        if (error) throw error;

        return data;
    }

    async ingresarListaEspera(userId: string) {
        const activa = await this.getEspera(userId);
        if (activa) {
            throw new Error('Ya estás en lista de espera');
        }

        const { error } = await supabase.from('lista_espera').insert({
            cliente_id: userId,
            estado: 'esperando',
        });

        if (error) throw error;

        return true;
    }

    async getProducts() {
        const { data, error } = await supabase.from('menu').select('*');
        if (error) throw error;
        return data;
    }

    async ocuparMesa(mesaId: number) {
        const { data, error } = await supabase
            .from('mesas')
            .update({ disponibilidad: 'ocupada' })
            .eq('id', mesaId)
            .select();

        if (error) throw error;

        return data;
    }

    async cargarPedido(pedido: any): Promise<any> {
        const { data, error } = await supabase.from('pedidos').insert([pedido]).select().single();
        if (error) throw error;

        return data;
    }

    async cargarDetallesPedido(detalles: any): Promise<any> {
        const { data, error } = await supabase.from('pedido_items').insert(detalles).select();
        if (error) throw error;

        return data;
    }

    async obtenerPedidoPorId(id: number) {
        const { data, error } = await supabase.from('pedidos').select('*').eq('id', id);
        if (error) throw error;

        return data;
    }

    async obtenerPedidoActivo(clienteId: string, mesaId: number): Promise<any | null> {
        const { data, error } = await supabase
            .from('pedidos')
            .select('*')
            .eq('cliente_id', clienteId)
            .eq('mesa_id', mesaId)
            .in('estado', [
                'pendiente_mozo',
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

        if (error) throw error;
        return data;
    }
    async actualizarEstadoPedido(pedidoId: number, estado: string): Promise<any> {
        const { data, error } = await supabase.from('pedidos').update({ estado }).eq('id', pedidoId).select().single();

        if (error) throw error;
        return data;
    }
}
