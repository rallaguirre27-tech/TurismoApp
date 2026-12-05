import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";

// Banner discreto que se muestra en las pestañas cuando el modo offline está activo
export default function BannerOffline() {
  return (
    <View style={styles.banner}>
      <Ionicons name="cloud-offline-outline" size={16} color="#fff" />
      <Text style={styles.texto}>Modo offline activo</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#455A64",
    paddingVertical: 6,
  },
  texto: { color: "#fff", fontSize: 13, fontWeight: "600" },
});
