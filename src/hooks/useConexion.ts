import NetInfo, { NetInfoState } from "@react-native-community/netinfo";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  obtenerForzarOffline,
  suscribirForzarOffline,
} from "../services/simulacionOffline";

// Último estado conocido, compartido entre pantallas (evita parpadeos al cambiar de pestaña)
let ultimoConectado = true;
let yaVerificado = false;

// null = "aún no se sabe" -> se considera conectado para evitar falsos positivos
function hayInternet(estado: NetInfoState): boolean {
  if (estado.isConnected === false) return false;
  if (estado.isInternetReachable === false) return false;
  return true;
}

export function useConexion() {
  const [conectadoReal, setConectadoReal] = useState(ultimoConectado);
  const [verificando, setVerificando] = useState(!yaVerificado);

  // Bandera de pruebas: se actualiza cuando alternas el botón [DEV]
  const forzarOffline = useSyncExternalStore(
    suscribirForzarOffline,
    obtenerForzarOffline,
    obtenerForzarOffline,
  );

  useEffect(() => {
    let activo = true;

    const actualizar = (estado: NetInfoState) => {
      const hay = hayInternet(estado);
      ultimoConectado = hay;
      yaVerificado = true;
      if (activo) {
        setConectadoReal(hay);
        setVerificando(false);
      }
    };

    NetInfo.fetch()
      .then(actualizar)
      .catch(() => {
        if (activo) setVerificando(false);
      });
    const cancelar = NetInfo.addEventListener(actualizar);

    return () => {
      activo = false;
      cancelar();
    };
  }, []);

  // Si la simulación está activa, la app "cree" que no hay internet
  return { conectado: forzarOffline ? false : conectadoReal, verificando };
}
