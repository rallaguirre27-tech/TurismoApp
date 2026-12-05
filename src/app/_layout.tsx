import { Stack, useRootNavigationState, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";

import BotonDevOffline from "../components/BotonDevOffline";
import SincronizadorOffline from "../components/SincronizadorOffline";
import { Colores } from "../constants/colores";
import { DesbloqueoProvider } from "../context/DesbloqueoContext";
import { FavoritosProvider } from "../context/FavoritosContext";
import { PremiumProvider } from "../context/PremiumContext";

export default function RootLayout() {
  const router = useRouter();
  const estadoNavegacion = useRootNavigationState();
  const navegacionLista = Boolean(estadoNavegacion?.key);
  const loginMostrado = useRef(false);

  // Al abrir la app, lo primero que se ve es el login (una sola vez).
  // TODO: cuando exista sesión real, omitir el login si el usuario ya inició sesión.
  useEffect(() => {
    if (!navegacionLista || loginMostrado.current) return;
    loginMostrado.current = true;
    router.replace("/login");
  }, [navegacionLista, router]);

  return (
    <PremiumProvider>
      <FavoritosProvider>
        <DesbloqueoProvider>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: Colores.primario },
              headerTintColor: "#FFFFFF",
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="lugar/[id]"
              options={{ title: "Detalle del lugar" }}
            />
            <Stack.Screen name="ruta/[id]" options={{ title: "Ruta" }} />
            <Stack.Screen
              name="comercio/[id]"
              options={{ title: "Comercio" }}
            />
            <Stack.Screen
              name="pago"
              options={{ title: "Modo Offline Premium", presentation: "modal" }}
            />
          </Stack>
          {/* Descarga las imágenes para el modo offline (solo premium y con internet) */}
          <SincronizadorOffline />
          {/* Solo en desarrollo: simula que no hay internet */}
          <BotonDevOffline />
        </DesbloqueoProvider>
      </FavoritosProvider>
    </PremiumProvider>
  );
}
