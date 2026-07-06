import { Injectable } from '@angular/core';
 
@Injectable({
  providedIn: 'root',
})
export class QrService {
  
  async generarQrDataUrl(contenido: string): Promise<string> {
    // Importación dinámica para no romper SSR/builds
    const QRCode = await import('qrcode');
    const dataUrl = await QRCode.toDataURL(contenido, {
      width: 300,
      margin: 2,
      color: {
        dark: '#1a1a2e',
        light: '#ffffff',
      },
    });
    return dataUrl;
  }
}