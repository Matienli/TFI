import { Injectable } from '@angular/core';
import { LocalNotifications } from '@capacitor/local-notifications';

@Injectable({
    providedIn: 'root',
})
export class NotificationService {
    constructor() {
        this.init();
    }

    async init() {
        await LocalNotifications.requestPermissions();

        await LocalNotifications.createChannel({
            id: 'canal-mensajes',
            name: 'Mensajes',
            importance: 5,
            visibility: 1,
            sound: 'undefined',
            vibration: true,
        });
    }

    async notificar(titulo: string, cuerpo: string, id: number = 1) {
        const idSeguro = id % 2147483647;
        console.log('NOTIFICAR LLAMADO:', titulo, cuerpo, idSeguro);
        try {
            await LocalNotifications.schedule({
                notifications: [
                    {
                        id: idSeguro,
                        title: titulo,
                        body: cuerpo,
                        channelId: 'canal-mensajes',
                        iconColor: '#bf0a0a',
                        smallIcon: 'ic_notification',
                        schedule: {
                            at: new Date(Date.now() + 500),
                        },
                        attachments: undefined,
                        actionTypeId: '',
                        extra: null,
                    },
                ],
            });
            console.log('SCHEDULE EXITOSO');
        } catch (err) {
            console.error('ERROR EN SCHEDULE:', err);
        }
    }
}
