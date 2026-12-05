import { Ionicons } from "@expo/vector-icons";
import { useSyncExternalStore } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  alternarForzarOffline,
  obtenerForzarOffline,
  suscribirForzarOffline,
} from "../services/simulacionOffline";

// Botón flotante [DEV] para simular que no hay internet. No existe en producción.
export default function BotonDevOffline() {
  const insets = useSafeAreaInsets();
  const forzado = useSyncExternalStore(
    suscribirForzarOffline,
    obtenerForzarOffline,
    obtenerForzarOffline,
  );

  if (!__DEV__) return null;

  return (
    <Pressable
      onPress={alternarForzarOffline}
      style={[
        styles.boton,
        { top: insets.top + 64 },
        forzado ? styles.botonOffline : styles.botonOnline,
      ]}
    >
      <Ionicons
        name={forzado ? "cloud-offline-outline" : "cloud-done-outline"}
        size={14}
        color="#fff"
      />
      <Text style={styles.texto}>
        {forzado ? "DEV: sin internet" : "DEV: con internet"}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  boton: {
    position: "absolute",
    right: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 14,
    opacity: 0.9,
  },
  botonOnline: { backgroundColor: "#2e8b57" },
  botonOffline: { backgroundColor: "#d9534f" },
  texto: { color: "#fff", fontSize: 11, fontWeight: "600" },
});
