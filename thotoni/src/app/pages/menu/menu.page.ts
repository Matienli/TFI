import { Component, OnInit } from '@angular/core';
import { CarritoService } from 'src/app/services/carrito';
import { supabase } from 'src/app/services/supabase.service';

@Component({
    selector: 'app-menu',
    templateUrl: './menu.page.html',
    styleUrls: ['./menu.page.scss'],
    standalone: false,
})
export class MenuPage implements OnInit {
    constructor(private carrito: CarritoService) {}

    platos: any[] = [];
    bebidas: any[] = [];
    cargando: boolean = true;

    ngOnInit() {
        this.cargarMenu();
    }

    async cargarMenu() {
        this.cargando = true;

        const { data: platos, error: errorPlatos } = await supabase.from('menu').select('*').eq('tipo', 'plato');
        const { data: bebidas, error: errorBebidas } = await supabase.from('menu').select('*').eq('tipo', 'bebida');

        if (errorPlatos || errorBebidas) {
            console.log('Error al cargar el menu: ', errorPlatos || errorBebidas);
        } else {
            this.platos = platos || [];
            this.bebidas = bebidas || [];
        }

        this.cargando = false;
    }

    agregarAlCarrito(item: any) {
        this.carrito.agregar(item);
    }

    getCantidad(item: any): number {
        return this.carrito.getCantidad(item.id);
    }

    quitarDelCarrito(item: any) {
        this.carrito.quitar(item.id);
    }

    tieneCantidad(item: any): boolean {
        return this.carrito.tieneCantidad(item.id);
    }

    getTotal(): number {
        return this.carrito.getTotal();
    }

    getTiempoEstimado(): number {
        return this.carrito.getTiempoEstimado();
    }

    getCantidadTotal(): number {
        return this.carrito.getItems().reduce((acc, i) => acc + i.cantidad, 0);
    }
}
