export type TipoContenidoPremium = 'ruta' | 'audioguia' | 'beneficio' | 'pase';

export interface ContenidoPremium {
  /** Convención: `ruta-<id de la ruta>`, `audio-<id del lugar>` o identificador de beneficio/pase */
  id: string;
  tipo: TipoContenidoPremium;
  titulo: string;
  descripcion: string;
  /** Precio en soles */
  precio: number;
  rutaId?: number;
  lugarId?: number;
  audioUrl?: string;
  etiqueta?: string;
  beneficios?: string[];
  tamanoMB?: number;
  duracion?: string;
  idiomas?: string[];
  esDestacado?: boolean;
}
