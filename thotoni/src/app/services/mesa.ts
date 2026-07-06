import { Injectable } from '@angular/core';
import { supabase } from './supabase.service';

export interface Mesa {
  id?: string;
  numero: number;
  capacidad: number;
  tipo: 'vip' | 'estandar' | 'movilidad_reducida';
  disponibilidad: 'vacia' | 'ocupada';
  foto_url?: string;
  qr_url?: string;
  created_at?: string;
}

@Injectable({
  providedIn: 'root',
})
export class MesaService {

  constructor() {}

  async existeMesa(numero: number): Promise<boolean> {
    const { data, error } = await supabase
      .from('mesas')
      .select('id')
      .eq('numero', numero)
      .single();

    if (error && error.code === 'PGRST116') return false;
    return !!data;
  }

  async subirFotoMesa(base64: string, numeroMesa: number): Promise<string | null> {
    try {
      const base64Data = base64.split(',')[1] ?? base64;
      const byteCharacters = atob(base64Data);
      const byteNumbers = new Array(byteCharacters.length);

      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }

      const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'image/jpeg' });

      const fileName = `mesa_${numeroMesa}_${Date.now()}.jpg`;

      const { error } = await supabase.storage
        .from('fotos-mesas')
        .upload(fileName, blob, {
          contentType: 'image/jpeg',
          upsert: true,
        });

      if (error) throw error;

      const { data } = supabase.storage
        .from('fotos-mesas')
        .getPublicUrl(fileName);

      return data.publicUrl;

    } catch (err) {
      console.error('Error subiendo foto:', err);
      return null;
    }
  }

  async subirQrMesa(qrBase64: string, numeroMesa: number): Promise<string | null> {
    try {
      const base64Data = qrBase64.split(',')[1] ?? qrBase64;
      const byteCharacters = atob(base64Data);
      const byteNumbers = new Array(byteCharacters.length);

      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }

      const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'image/png' });

      const fileName = `qr_mesa_${numeroMesa}.png`;

      const { error } = await supabase.storage
        .from('qr-mesas')
        .upload(fileName, blob, {
          contentType: 'image/png',
          upsert: true,
        });

      if (error) throw error;

      const { data } = supabase.storage
        .from('qr-mesas')
        .getPublicUrl(fileName);

      return data.publicUrl;

    } catch (err) {
      console.error('Error subiendo QR:', err);
      return null;
    }
  }

  async agregarMesa(mesa: Mesa) {
    const { data, error } = await supabase
      .from('mesas')
      .insert([mesa])
      .select()
      .single();

    return { data, error };
  }

  async obtenerMesas(): Promise<Mesa[]> {
    const { data, error } = await supabase
      .from('mesas')
      .select('*')
      .order('numero', { ascending: true });

    if (error) {
      console.error(error);
      return [];
    }

    return data ?? [];
  }
}