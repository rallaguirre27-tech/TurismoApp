import { Ionicons } from "@expo/vector-icons";
import { useRef } from "react";
import {
  Animated,
  GestureResponderEvent,
  ImageSourcePropType,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from "react-native";

const ESCALA_MAX = 4;

type Props = {
  source: ImageSourcePropType | null;
  nombreArchivo?: string; // solo para mostrar qué archivo falta
};

function distancia(evt: GestureResponderEvent): number {
  const t = evt.nativeEvent.touches;
  const dx = t[0].pageX - t[1].pageX;
  const dy = t[0].pageY - t[1].pageY;
  return Math.sqrt(dx * dx + dy * dy);
}

export default function ZoomImagen({ source, nombreArchivo }: Props) {
  const escala = useRef(new Animated.Value(1)).current;
  const x = useRef(new Animated.Value(0)).current;
  const y = useRef(new Animated.Value(0)).current;
  const medidas = useRef({ ancho: 0, alto: 0 }).current;

  // Estado interno del gesto
  const est = useRef({
    escala: 1,
    x: 0,
    y: 0,
    baseX: 0,
    baseY: 0,
    origenDx: 0,
    origenDy: 0,
    distInicial: 0,
    escalaInicial: 1,
    toques: 0,
  }).current;

  const aplicar = () => {
    escala.setValue(est.escala);
    x.setValue(est.x);
    y.setValue(est.y);
  };

  const limitar = (valor: number, max: number) =>
    Math.max(-max, Math.min(max, valor));

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        est.toques = 0;
        est.distInicial = 0;
        est.baseX = est.x;
        est.baseY = est.y;
        est.origenDx = 0;
        est.origenDy = 0;
      },
      onPanResponderMove: (evt, g) => {
        const n = evt.nativeEvent.touches.length;

        // Si cambia el número de dedos, se reinician las bases para no dar saltos
        if (n !== est.toques) {
          est.toques = n;
          est.baseX = est.x;
          est.baseY = est.y;
          est.origenDx = g.dx;
          est.origenDy = g.dy;
          est.distInicial = 0;
        }

        if (n >= 2) {
          const d = distancia(evt);
          if (est.distInicial === 0) {
            est.distInicial = d;
            est.escalaInicial = est.escala;
            return;
          }
          est.escala = Math.max(
            1,
            Math.min(ESCALA_MAX, (est.escalaInicial * d) / est.distInicial),
          );
        }

        if (est.escala > 1) {
          const maxX = (medidas.ancho * (est.escala - 1)) / 2;
          const maxY = (medidas.alto * (est.escala - 1)) / 2;
          est.x = limitar(est.baseX + g.dx - est.origenDx, maxX);
          est.y = limitar(est.baseY + g.dy - est.origenDy, maxY);
        } else {
          est.x = 0;
          est.y = 0;
        }
        aplicar();
      },
      onPanResponderRelease: () => {
        // Si casi no hay zoom, volver al tamaño original
        if (est.escala < 1.05) {
          est.escala = 1;
          est.x = 0;
          est.y = 0;
          aplicar();
        }
      },
    }),
  ).current;

  return (
    <View
      style={styles.contenedor}
      onLayout={(e) => {
        medidas.ancho = e.nativeEvent.layout.width;
        medidas.alto = e.nativeEvent.layout.height;
      }}
      {...panResponder.panHandlers}
    >
      {source ? (
        <>
          <Animated.Image
            source={source}
            resizeMode="contain"
            style={[
              styles.imagen,
              {
                transform: [
                  { translateX: x },
                  { translateY: y },
                  { scale: escala },
                ],
              },
            ]}
          />
          <View pointerEvents="none" style={styles.pista}>
            <Ionicons name="resize-outline" size={14} color="#fff" />
            <Text style={styles.pistaTexto}>Pellizca para acercar</Text>
          </View>
        </>
      ) : (
        <View style={styles.vacio}>
          <Ionicons name="image-outline" size={48} color="#9aa0a6" />
          <Text style={styles.vacioTitulo}>Imagen no disponible</Text>
          {__DEV__ && nombreArchivo ? (
            <Text style={styles.vacioDev}>
              [DEV] Agrega {nombreArchivo} en src/assets/offline/ y actívala en
              src/data/imagenesOffline.ts
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, overflow: "hidden", backgroundColor: "#eef0f2" },
  imagen: { width: "100%", height: "100%" },
  pista: {
    position: "absolute",
    bottom: 10,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  pistaTexto: { color: "#fff", fontSize: 12 },
  vacio: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  vacioTitulo: {
    marginTop: 8,
    fontSize: 16,
    color: "#5f6368",
    fontWeight: "600",
  },
  vacioDev: {
    marginTop: 8,
    fontSize: 12,
    color: "#9aa0a6",
    textAlign: "center",
  },
});
