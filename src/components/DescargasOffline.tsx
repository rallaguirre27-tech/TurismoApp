import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Colores } from "../constants/colores";
import lugaresData from "../data/lugares.json";
import BannerOffline from "./BannerOffline";

type Lugar = {
  id: number;
  nombre: string;
  ciudad: string;
  descripcion: string;
  historia?: string;
};

const LUGARES = lugaresData as Lugar[];

// Solo descripción e historia corta de cada lugar, leídas del JSON local
export default function DescargasOffline() {
  return (
    <View style={styles.contenedor}>
      <BannerOffline />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {LUGARES.map((l) => (
          <View key={l.id} style={styles.tarjeta}>
            <Text style={styles.nombre}>{l.nombre}</Text>
            <Text style={styles.ciudad}>{l.ciudad}</Text>

            <Text style={styles.etiqueta}>Descripción</Text>
            <Text style={styles.texto}>{l.descripcion}</Text>

            <Text style={styles.etiqueta}>Historia</Text>
            <Text style={styles.texto}>
              {l.historia ?? "Historia próximamente."}
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: Colores.fondo },
  scroll: { padding: 16, gap: 14 },
  tarjeta: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 16,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  nombre: { fontSize: 17, fontWeight: "bold", color: Colores.texto },
  ciudad: { fontSize: 13, color: Colores.textoSuave, marginTop: 2 },
  etiqueta: {
    fontSize: 12,
    fontWeight: "700",
    color: Colores.primario,
    textTransform: "uppercase",
    marginTop: 12,
    marginBottom: 4,
  },
  texto: { fontSize: 14, color: Colores.texto, lineHeight: 21 },
});
