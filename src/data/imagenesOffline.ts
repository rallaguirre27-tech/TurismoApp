import { ImageSourcePropType } from "react-native";

// Mapa de Ayacucho con los 4 lugares marcados
export const MAPA_GENERAL: ImageSourcePropType | null = require("../assets/offline/mapa-general.png");

// Ruta desde Ayacucho (Huamanga) hasta cada lugar.
// La clave es el id del lugar en lugares.json
export const RUTAS: Record<number, ImageSourcePropType | null> = {
  1: require("../assets/offline/ruta-1.png"), // Complejo Wari
  2: require("../assets/offline/ruta-2.png"), // Pampa de Ayacucho (Quinua)
  3: require("../assets/offline/ruta-3.png"), // Aguas Turquesas de Millpu
  4: require("../assets/offline/ruta-4.png"), // Bosque de Puyas de Raimondi
};

// Nombres de archivo esperados (se muestran como pista en desarrollo)
export const NOMBRE_MAPA_GENERAL = "mapa-general.png";
export const nombreRuta = (id: number) => `ruta-${id}.png`;
