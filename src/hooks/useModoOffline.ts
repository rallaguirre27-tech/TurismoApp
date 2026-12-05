import { usePremium } from "../context/PremiumContext";
import { useConexion } from "./useConexion";

export function useModoOffline() {
  const { esPremium, cargando: cargandoPremium } = usePremium();
  const { conectado, verificando } = useConexion();

  return {
    // Premium y sin internet: se usa el contenido offline
    modoOffline: esPremium && !conectado,
    // No premium y sin internet: se muestra la pantalla "Sin conexión"
    bloqueado: !esPremium && !conectado,
    esPremium,
    conectado,
    cargando: cargandoPremium || verificando,
  };
}
