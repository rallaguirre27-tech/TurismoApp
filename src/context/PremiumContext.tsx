import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const CLAVE_PREMIUM = "turismoapp:esPremium";

type PremiumContextoTipo = {
  esPremium: boolean;
  cargando: boolean;
  activarPremium: () => Promise<void>;
  desactivarPremium: () => Promise<void>;
};

const PremiumContext = createContext<PremiumContextoTipo | undefined>(
  undefined,
);

export function PremiumProvider({ children }: { children: ReactNode }) {
  const [esPremium, setEsPremium] = useState(false);
  const [cargando, setCargando] = useState(true);

  // Al iniciar la app, leer si el usuario ya era premium
  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const valor = await AsyncStorage.getItem(CLAVE_PREMIUM);
        if (activo) setEsPremium(valor === "true");
      } catch (error) {
        console.warn("No se pudo leer el estado premium", error);
      } finally {
        if (activo) setCargando(false);
      }
    })();
    return () => {
      activo = false;
    };
  }, []);

  const activarPremium = useCallback(async () => {
    setEsPremium(true);
    try {
      await AsyncStorage.setItem(CLAVE_PREMIUM, "true");
    } catch (error) {
      console.warn("No se pudo guardar el estado premium", error);
    }
  }, []);

  const desactivarPremium = useCallback(async () => {
    setEsPremium(false);
    try {
      await AsyncStorage.removeItem(CLAVE_PREMIUM);
    } catch (error) {
      console.warn("No se pudo borrar el estado premium", error);
    }
  }, []);

  const valor = useMemo(
    () => ({ esPremium, cargando, activarPremium, desactivarPremium }),
    [esPremium, cargando, activarPremium, desactivarPremium],
  );

  return (
    <PremiumContext.Provider value={valor}>{children}</PremiumContext.Provider>
  );
}

export function usePremium() {
  const ctx = useContext(PremiumContext);
  if (!ctx) {
    throw new Error("usePremium debe usarse dentro de <PremiumProvider>");
  }
  return ctx;
}
