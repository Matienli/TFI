import { Component, Input } from '@angular/core';
import { AuthService } from 'src/app/services/auth.service';
import { CarritoService } from 'src/app/services/carrito';

@Component({
    selector: 'app-product',
    templateUrl: './product.component.html',
    styleUrls: ['./product.component.scss'],
    standalone: false,
})
export class ProductComponent {
    constructor(public authService: AuthService, public chartService: CarritoService) {}

    @Input() product: any | null = null;
    cantidad: number = 0;

    sumar() {
        this.cantidad++;
        if (this.product) this.chartService.agregar(this.product);
    }

    restar() {
        if (this.cantidad > 0) {
            this.cantidad--;
            if (this.product) this.chartService.quitar(this.product.id);
        }
    }
}
