import * as FileSystem from "expo-file-system/legacy";
import { IMAGENES_BANNER_AYACUCHO } from "../data/bannerInicio";
import lugaresData from "../data/lugares.json";

// Se guarda en documentDirectory (y no en cache) para que el sistema no lo borre solo
const DIRECTORIO = `${FileSystem.documentDirectory ?? ""}imagenes-lugares/`;

type LugarConImagenes = { imagen?: string; galeria?: string[] };

export type ProgresoDescarga = { hechas: number; total: number };
export type ResultadoDescarga = { descargadas: number; fallidas: number };

// Todas las URLs de "imagen" y "galeria" de los lugares, sin repetidas
export function obtenerUrlsLugares(): string[] {
  const urls = new Set<string>();
  (lugaresData as LugarConImagenes[]).forEach((lugar) => {
    if (lugar.imagen) urls.add(lugar.imagen);
    (lugar.galeria ?? []).forEach((u) => {
      if (u) urls.add(u);
    });
  });

  // También las imágenes del banner de Inicio
  IMAGENES_BANNER_AYACUCHO.forEach((u) => urls.add(u));

  return Array.from(urls);
}

function hash(texto: string): string {
  let h = 5381;
  for (let i = 0; i < texto.length; i++) {
    h = ((h * 33) ^ texto.charCodeAt(i)) >>> 0;
  }
  return h.toString(16);
}

function extension(url: string): string {
  const limpia = url.split("?")[0];
  const m = limpia.match(/\.(jpg|jpeg|png|webp|gif)$/i);
  return m ? m[1].toLowerCase() : "jpg";
}

// Ruta local donde se guarda (o se guardará) la imagen de esa URL
export function obtenerRutaLocal(url: string): string {
  return `${DIRECTORIO}${hash(url)}.${extension(url)}`;
}

export async function estaDescargado(url: string): Promise<boolean> {
  try {
    const info = await FileSystem.getInfoAsync(obtenerRutaLocal(url));
    return info.exists && info.size > 0;
  } catch {
    return false;
  }
}

// Evita dos descargas en paralelo
let enCurso: Promise<ResultadoDescarga> | null = null;

export function descargarImagenesLugares(
  onProgreso?: (p: ProgresoDescarga) => void,
): Promise<ResultadoDescarga> {
  if (enCurso) return enCurso;

  enCurso = (async () => {
    try {
      await FileSystem.makeDirectoryAsync(DIRECTORIO, { intermediates: true });
    } catch {
      // Si ya existe, seguimos
    }

    // Solo se descargan las que faltan
    const pendientes: string[] = [];
    for (const url of obtenerUrlsLugares()) {
      if (!(await estaDescargado(url))) pendientes.push(url);
    }
    if (pendientes.length === 0) return { descargadas: 0, fallidas: 0 };

    let hechas = 0;
    let descargadas = 0;
    let fallidas = 0;
    onProgreso?.({ hechas, total: pendientes.length });

    // Una por una; si una falla, se sigue con las demás
    for (const url of pendientes) {
      const destino = obtenerRutaLocal(url);
      try {
        const r = await FileSystem.downloadAsync(url, destino);
        if (r.status === 200) {
          descargadas++;
        } else {
          fallidas++;
          await FileSystem.deleteAsync(destino, { idempotent: true });
        }
      } catch {
        fallidas++;
        try {
          await FileSystem.deleteAsync(destino, { idempotent: true });
        } catch {
          // nada
        }
      }
      hechas++;
      onProgreso?.({ hechas, total: pendientes.length });
    }

    return { descargadas, fallidas };
  })().finally(() => {
    enCurso = null;
  });

  return enCurso;
}
