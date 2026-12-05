// Simulación de "sin internet" SOLO para desarrollo (Expo Go).
// En producción (__DEV__ = false) nunca tiene efecto.

let forzado = false;
const oyentes = new Set<() => void>();

export function obtenerForzarOffline(): boolean {
  return __DEV__ && forzado;
}

export function alternarForzarOffline(): void {
  forzado = !forzado;
  oyentes.forEach((fn) => fn());
}

export function suscribirForzarOffline(fn: () => void): () => void {
  oyentes.add(fn);
  return () => {
    oyentes.delete(fn);
  };
}
