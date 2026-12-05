import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Colores } from "../constants/colores";

// Pantalla para quien NO es premium y no tiene internet
export default function SinConexion() {
  const router = useRouter();

  return (
    <View style={styles.contenedor}>
      <Ionicons
        name="cloud-offline-outline"
        size={72}
        color={Colores.textoSuave}
      />
      <Text style={styles.titulo}>Sin conexión</Text>
      <Text style={styles.texto}>
        Activa el Modo Offline por S/ 2.00 para usar el mapa y las descargas sin
        internet.
      </Text>
      <Pressable style={styles.boton} onPress={() => router.push("/premium")}>
        <Ionicons name="diamond" size={18} color="#fff" />
        <Text style={styles.botonTexto}>Activar Modo Offline</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    backgroundColor: Colores.fondo,
  },
  titulo: {
    fontSize: 22,
    fontWeight: "bold",
    color: Colores.texto,
    marginTop: 12,
  },
  texto: {
    fontSize: 14,
    color: Colores.textoSuave,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },
  boton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colores.primario,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 22,
  },
  botonTexto: { color: "#fff", fontSize: 15, fontWeight: "bold" },
});
