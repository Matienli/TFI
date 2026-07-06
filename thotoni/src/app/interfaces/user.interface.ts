export interface UserInterface {
    id: string;
    email: string;
    nombre: string;
    apellido: string;
    dni: string;
    foto_url: string;
    perfil: string;
    estado: string;
    mesa_asignada: string | null;
}

export interface MesaInterface {
    id: number;
    numero: number;
    tipo: string; //('vip','estandar','movilidad_reducida')
    disponibilidad: string; // ('libre','ocupada')
    capacidad: string;
    cliente_id: string | null;
    created_at: string;
    foto_url: string;
    qr_url: string;
}