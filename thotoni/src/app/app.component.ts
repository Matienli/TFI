import { Component } from '@angular/core';
import { AuthService } from './services/auth.service';
import { Router } from '@angular/router';
import { NotificationService } from './services/notification';

@Component({
    selector: 'app-root',
    templateUrl: 'app.component.html',
    styleUrls: ['app.component.scss'],
    standalone: false,
})
export class AppComponent {
    constructor(
        public authService: AuthService,
        private router: Router,
        private notificationService: NotificationService
    ) {}

    logged$ = this.authService.authState$;

    async ngOnInit() {
        await this.notificationService.init();
    }

    async logout() {
        await this.authService.logout();
        await this.router.navigate(['/ingresar']);
    }
}
