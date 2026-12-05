import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  Image,
  ImageResizeMode,
  ImageStyle,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import { estaDescargado, obtenerRutaLocal } from "../services/cacheImagenes";

type Props = {
  uri?: string | null; // URL original de la imagen (la del JSON)
  style?: StyleProp<ImageStyle>;
  resizeMode?: ImageResizeMode;
};

// Muestra la imagen desde la copia local si existe; si no, desde internet;
// y si todo falla, un placeholder (nunca queda en blanco).
export default function ImagenOffline({
  uri,
  style,
  resizeMode = "cover",
}: Props) {
  const [fuente, setFuente] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    let activo = true;
    setFuente(null);
    setFallo(false);
    setListo(false);

    if (!uri) {
      setListo(true);
      return;
    }

    (async () => {
      const local = (await estaDescargado(uri)) ? obtenerRutaLocal(uri) : null;
      if (!activo) return;
      setFuente(local ?? uri);
      setListo(true);
    })();

    return () => {
      activo = false;
    };
  }, [uri]);

  if (!uri || !listo || !fuente || fallo) {
    return (
      <View style={[styles.placeholder, style as StyleProp<ViewStyle>]}>
        <Ionicons name="image-outline" size={28} color="#9aa0a6" />
      </View>
    );
  }

  return (
    <Image
      source={{ uri: fuente }}
      style={style}
      resizeMode={resizeMode}
      onError={() => {
        // Si falló la copia local, probar con la URL original una vez
        if (fuente !== uri) setFuente(uri);
        else setFallo(true);
      }}
    />
  );
}

const styles = StyleSheet.create({
  placeholder: {
    backgroundColor: "#e3e6e8",
    alignItems: "center",
    justifyContent: "center",
  },
});
