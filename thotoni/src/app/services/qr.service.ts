import { Injectable } from '@angular/core';
import { BarcodeScanner, ScanResult } from '@capacitor-mlkit/barcode-scanning';
import { Preferences } from '@capacitor/preferences';
import { Capacitor } from '@capacitor/core';

@Injectable({
    providedIn: 'root',
})
export class QrService {
    async scan(): Promise<ScanResult | undefined> {
        // Fallback para navegador (no es dispositivo nativo)
        if (!Capacitor.isNativePlatform()) {
            const valor = prompt('⚠️ Modo navegador — ingresá el valor del QR manualmente:');
            if (!valor) return undefined;

            return {
                barcodes: [
                    {
                        displayValue: valor.trim(),
                        rawValue: valor.trim(),
                        format: 'QR_CODE' as any,
                        valueType: 'TEXT' as any,
                        cornerPoints: [],
                    },
                ],
            } as unknown as ScanResult;
        }

        // Flujo normal en dispositivo
        const status = await BarcodeScanner.checkPermissions();
        if (status.camera !== 'granted') {
            const request = await BarcodeScanner.requestPermissions();
            if (request.camera !== 'granted') {
                throw new Error('Permiso de cámara denegado');
            }
        }

        const result: ScanResult | undefined = await BarcodeScanner.scan();

        if (result.barcodes.length > 0) {
            await Preferences.set({ key: 'qr', value: JSON.stringify(result.barcodes[0].rawValue) });
            return result;
        }

        return undefined;
    }
}
