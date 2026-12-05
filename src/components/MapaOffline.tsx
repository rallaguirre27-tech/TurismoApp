import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Colores } from "../constants/colores";
import {
  MAPA_GENERAL,
  NOMBRE_MAPA_GENERAL,
  nombreRuta,
  RUTAS,
} from "../data/imagenesOffline";
import lugaresData from "../data/lugares.json";
import BannerOffline from "./BannerOffline";
import ZoomImagen from "./ZoomImagen";

type Lugar = {
  id: number;
  nombre: string;
  categoria: string;
  ciudad: string;
  horario: string;
};

const LUGARES = lugaresData as Lugar[];

export default function MapaOffline() {
  const [seleccionadoId, setSeleccionadoId] = useState<number | null>(null);
  const lugar = LUGARES.find((l) => l.id === seleccionadoId) ?? null;

  const fuente = lugar ? (RUTAS[lugar.id] ?? null) : MAPA_GENERAL;
  const archivo = lugar ? nombreRuta(lugar.id) : NOMBRE_MAPA_GENERAL;

  return (
    <View style={styles.contenedor}>
      <BannerOffline />

      {/* Imagen estática con zoom; el key reinicia el zoom al cambiar de imagen */}
      <ZoomImagen
        key={lugar ? `ruta-${lugar.id}` : "general"}
        source={fuente}
        nombreArchivo={archivo}
      />

      {/* Texto del lugar seleccionado */}
      <View style={styles.info}>
        {lugar ? (
          <>
            <Text style={styles.nombre} numberOfLines={2}>
              {lugar.nombre}
            </Text>
            <Text style={styles.detalle}>
              {lugar.ciudad} · {lugar.horario}
            </Text>
            <Text style={styles.detalle}>Ruta desde Ayacucho (Huamanga)</Text>
            <Pressable
              style={styles.botonGeneral}
              onPress={() => setSeleccionadoId(null)}
            >
              <Ionicons name="map-outline" size={16} color="#fff" />
              <Text style={styles.botonGeneralTexto}>Ver mapa general</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.nombre}>Mapa general de Ayacucho</Text>
            <Text style={styles.detalle}>
              Elige un lugar para ver su ruta desde Huamanga
            </Text>
          </>
        )}
      </View>

      {/* Selector horizontal de lugares */}
      <View style={styles.selector}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 12, gap: 8 }}
        >
          {LUGARES.map((l) => {
            const activo = l.id === seleccionadoId;
            return (
              <Pressable
                key={l.id}
                onPress={() => setSeleccionadoId(l.id)}
                style={[styles.chip, activo && styles.chipActivo]}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.chipTexto, activo && styles.chipTextoActivo]}
                >
                  {l.nombre}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: Colores.fondo },
  info: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  nombre: { fontSize: 16, fontWeight: "bold", color: Colores.texto },
  detalle: { fontSize: 13, color: Colores.textoSuave, marginTop: 2 },
  botonGeneral: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colores.primario,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    marginTop: 8,
  },
  botonGeneralTexto: { color: "#fff", fontSize: 13, fontWeight: "600" },
  selector: { paddingVertical: 12 },
  chip: {
    maxWidth: 210,
    backgroundColor: "#fff",
    borderWidth: 2,
    borderColor: "#e0e0e0",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 18,
  },
  chipActivo: {
    borderColor: Colores.primario,
    backgroundColor: Colores.primario,
  },
  chipTexto: { fontSize: 13, color: Colores.texto, fontWeight: "600" },
  chipTextoActivo: { color: "#fff" },
});
