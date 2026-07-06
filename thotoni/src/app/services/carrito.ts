import { computed, Injectable, signal } from '@angular/core';

export interface ItemCarrito {
    id: number;
    nombre: string;
    precio: number;
    tiempo: number;
    tipo: string;
    cantidad: number;
}

@Injectable({
    providedIn: 'root',
})
export class CarritoService {
    // private items: ItemCarrito[] = [];
    items = signal<any[]>([]);

    total = computed(() => {
        return this.items().reduce((acc, item) => acc + item.precio * item.cantidad, 0);
    });

    cantidadTotal = computed(() => {
        return this.items().reduce((acc, item) => acc + item.cantidad, 0);
    });

    tiempoEstimado = computed(() => {
        return this.items().reduce((max, item) => Math.max(max, item.tiempo), 0);
    });

    // agregar(producto: any) {
    //     const existente = this.items().find((i) => i.id === producto.id);
    //     console.log(existente   )
    //     if (existente) {
    //         existente.cantidad++;
    //     } else {
    //         const item = {
    //             id: producto.id,
    //             nombre: producto.nombre,
    //             precio: producto.precio,
    //             tiempo: producto.tiempo,
    //             tipo: producto.tipo,
    //             cantidad: 1,
    //         };
    //         this.items.update((items) => [...items, item]);
    //     }
    // }
    agregar(producto: any) {
        const existente = this.items().find((i) => i.id === producto.id);

        if (existente) {
            this.items.update((items) =>
                items.map((i) => (i.id === producto.id ? { ...i, cantidad: i.cantidad + 1 } : i))
            );
        } else {
            const item = {
                id: producto.id,
                nombre: producto.nombre,
                precio: producto.precio,
                tiempo: producto.tiempo,
                tipo: producto.tipo,
                cantidad: 1,
            };
            this.items.update((items) => [...items, item]);
        }
    }

    quitar(productoId: number) {
        const existente = this.items().find((i) => i.id === productoId);
        if (!existente) return;

        if (existente.cantidad > 1) {
            this.items.update((items) =>
                items.map((i) => (i.id === productoId ? { ...i, cantidad: i.cantidad - 1 } : i))
            );
        } else {
            this.items.update((items) => items.filter((i) => i.id !== productoId));
            // this.items() = this.items().filter((i) => i.id !== productoId);
        }
    }

    getCantidad(productoId?: number): number {
        if (typeof productoId === 'number') {
            const item = this.items().find((i) => i.id === productoId);
            return item ? item.cantidad : 0;
        }
        return this.items().reduce((tot, i) => tot + i.cantidad, 0);
    }

    getItems(): ItemCarrito[] {
        return this.items();
    }

    // Return quantity for a specific product if id provided, otherwise total
    getCantidadPorProducto(productoId: number): number {
        const item = this.items().find((i) => i.id === productoId);
        return item ? item.cantidad : 0;
    }

    tieneCantidad(productoId: number): boolean {
        return this.getCantidadPorProducto(productoId) > 0;
    }

    getTotal(): number {
        return this.items().reduce((acc, i) => acc + i.precio * i.cantidad, 0);
    }

    getTiempoEstimado(): number {
        return this.items().reduce((max, item) => Math.max(max, item.tiempo), 0);
    }

    limpiar() {
        this.items.set([]);
    }

    setLocalPedido(pedido: any) {
        localStorage.setItem('pedido', JSON.stringify(pedido));
    }

    // tieneCantidad(productoId: number): boolean {
    //     return this.getCantidad(productoId) > 0;
    // }
}
