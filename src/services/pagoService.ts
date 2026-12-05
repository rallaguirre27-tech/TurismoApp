// Servicio de pago SIMULADO. No cobra dinero real ni usa ninguna API externa.

export type MetodoPago = "yape" | "plin";

export type ResultadoPago = {
  exito: boolean;
  codigo?: string;
  mensaje?: string;
};

export type DatosPago = {
  metodo: MetodoPago;
  celular: string;
  monto: number;
};

export const PRECIO_PREMIUM = 2.0;

// Probabilidad de fallo simulado (15%) para poder probar el manejo de errores
const PROBABILIDAD_FALLO = 0.15;
const DEMORA_MS = 2000;

export async function procesarPago(datos: DatosPago): Promise<ResultadoPago> {
  // TODO (pasarela real): reemplazar TODO el contenido de esta función por la
  // llamada a tu backend / pasarela (Culqi, Niubiz, Izipay o Google Play Billing).
  // - Enviar { metodo, celular, monto } a TU servidor, nunca claves secretas desde la app.
  // - El servidor crea el cobro y responde con el estado.
  // - Mantener este mismo formato de respuesta { exito, codigo, mensaje }
  //   para no tener que cambiar pago.tsx.
  console.log("[Pago simulado]", datos.metodo, datos.monto);

  // Simula la demora de la red
  await new Promise<void>((resolve) => setTimeout(resolve, DEMORA_MS));

  // Simula un fallo aleatorio
  if (Math.random() < PROBABILIDAD_FALLO) {
    return {
      exito: false,
      mensaje: "No se pudo procesar el pago. Inténtalo nuevamente.",
    };
  }

  // Código de operación simulado de 6 dígitos
  const codigo = `SIM-${Math.floor(100000 + Math.random() * 900000)}`;
  return { exito: true, codigo };
}
