import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePremium } from "../context/PremiumContext";
import { useConexion } from "../hooks/useConexion";
import { descargarImagenesLugares } from "../services/cacheImagenes";

export default function SincronizadorOffline() {
  const { esPremium, cargando } = usePremium();
  const { conectado } = useConexion();
  const insets = useSafeAreaInsets();

  const [mensaje, setMensaje] = useState<string | null>(null);
  const [descargando, setDescargando] = useState(false);
  const montado = useRef(true);

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  useEffect(() => {
    // Solo si ya pagó y hay internet
    if (cargando || !esPremium || !conectado) return;

    let temporizador: ReturnType<typeof setTimeout> | undefined;

    (async () => {
      try {
        const resultado = await descargarImagenesLugares((p) => {
          if (!montado.current) return;
          setDescargando(true);
          setMensaje(
            `Guardando imágenes para el modo offline… ${p.hechas}/${p.total}`,
          );
        });

        if (!montado.current) return;
        setDescargando(false);

        if (resultado.descargadas > 0 || resultado.fallidas > 0) {
          setMensaje(
            resultado.fallidas > 0
              ? "Algunas imágenes no se pudieron guardar"
              : "Imágenes guardadas para el modo offline",
          );
          temporizador = setTimeout(() => {
            if (montado.current) setMensaje(null);
          }, 3000);
        }
      } catch {
        if (montado.current) {
          setDescargando(false);
          setMensaje(null);
        }
      }
    })();

    return () => {
      if (temporizador) clearTimeout(temporizador);
    };
  }, [esPremium, cargando, conectado]);

  if (!mensaje) return null;

  return (
    <View
      pointerEvents="none"
      style={[styles.contenedor, { top: insets.top + 60 }]}
    >
      <View style={styles.pastilla}>
        {descargando ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Ionicons name="checkmark-circle" size={16} color="#fff" />
        )}
        <Text style={styles.texto}>{mensaje}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  pastilla: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(38,50,56,0.92)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  texto: { color: "#fff", fontSize: 12 },
});
