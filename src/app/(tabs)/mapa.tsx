import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MapView, { Marker } from "react-native-maps";
import MapaOffline from "../../components/MapaOffline";
import SinConexion from "../../components/SinConexion";
import { Colores } from "../../constants/colores";
import lugaresData from "../../data/lugares.json";
import { useModoOffline } from "../../hooks/useModoOffline";

type Lugar = {
  id: number;
  nombre: string;
  categoria: string;
  ciudad: string;
  imagen: string;
  latitud: number;
  longitud: number;
  horario: string;
};

const LUGARES: Lugar[] = lugaresData as Lugar[];

const ANCHO_TARJETA = 270;
const ESPACIO = 10;
const ALTO_PANEL = 170;

const COLOR_CATEGORIA: Record<string, string> = {
  Historia: "#b5651d",
  Naturaleza: "#2e8b57",
};

function distanciaKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatearDistancia(km: number) {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${Math.round(km)} km`;
}

function MapaEnLinea() {
  const mapRef = useRef<MapView>(null);
  const listaRef = useRef<FlatList<Lugar>>(null);

  const [ubicacion, setUbicacion] =
    useState<Location.LocationObjectCoords | null>(null);
  const [cargando, setCargando] = useState(true);
  const [permisoDenegado, setPermisoDenegado] = useState(false);
  const [seleccionadoId, setSeleccionadoId] = useState<number | null>(null);

  const obtenerUbicacion = useCallback(async () => {
    setCargando(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setPermisoDenegado(true);
        return;
      }
      setPermisoDenegado(false);
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setUbicacion(pos.coords);
      mapRef.current?.animateToRegion(
        {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        },
        700,
      );
    } catch {
      // Si falla el GPS, el mapa queda en la región inicial
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    obtenerUbicacion();
  }, [obtenerUbicacion]);

  const seleccionarLugar = (lugar: Lugar, desdeMarcador = false) => {
    setSeleccionadoId(lugar.id);
    mapRef.current?.animateToRegion(
      {
        latitude: lugar.latitud,
        longitude: lugar.longitud,
        latitudeDelta: 0.03,
        longitudeDelta: 0.03,
      },
      600,
    );
    if (desdeMarcador) {
      const index = LUGARES.findIndex((l) => l.id === lugar.id);
      listaRef.current?.scrollToIndex({ index, animated: true });
    }
  };

  const centrarEnUsuario = () => {
    if (!ubicacion) {
      obtenerUbicacion();
      return;
    }
    setSeleccionadoId(null);
    mapRef.current?.animateToRegion(
      {
        latitude: ubicacion.latitude,
        longitude: ubicacion.longitude,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      },
      600,
    );
  };

  // Ajusta el zoom para ver todos los lugares (y al usuario si hay ubicación)
  const verTodos = () => {
    setSeleccionadoId(null);
    const coords = LUGARES.map((l) => ({
      latitude: l.latitud,
      longitude: l.longitud,
    }));
    if (ubicacion)
      coords.push({
        latitude: ubicacion.latitude,
        longitude: ubicacion.longitude,
      });
    mapRef.current?.fitToCoordinates(coords, {
      edgePadding: { top: 80, right: 60, bottom: ALTO_PANEL + 60, left: 60 },
      animated: true,
    });
  };

  const comoLlegar = (lugar: Lugar) => {
    const destino = `${lugar.latitud},${lugar.longitud}`;
    Linking.openURL(
      `https://www.google.com/maps/dir/?api=1&destination=${destino}&travelmode=driving`,
    );
  };

  return (
    <View style={styles.contenedor}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        mapPadding={{ top: 0, left: 0, right: 0, bottom: ALTO_PANEL }}
        initialRegion={{
          latitude: -13.33,
          longitude: -74.15,
          latitudeDelta: 1.2,
          longitudeDelta: 1.2,
        }}
      >
        {LUGARES.map((lugar) => (
          <Marker
            key={lugar.id}
            coordinate={{ latitude: lugar.latitud, longitude: lugar.longitud }}
            title={lugar.nombre}
            description={lugar.ciudad}
            pinColor={
              lugar.id === seleccionadoId
                ? "#1a73e8"
                : (COLOR_CATEGORIA[lugar.categoria] ?? "tomato")
            }
            onPress={() => seleccionarLugar(lugar, true)}
          />
        ))}
      </MapView>

      {/* Botones flotantes */}
      <View style={styles.botones}>
        <Pressable style={styles.botonRedondo} onPress={verTodos}>
          <Ionicons name="map-outline" size={22} color="#1a73e8" />
        </Pressable>
        <Pressable style={styles.botonRedondo} onPress={centrarEnUsuario}>
          {cargando ? (
            <ActivityIndicator size="small" />
          ) : (
            <Ionicons name="locate" size={24} color="#1a73e8" />
          )}
        </Pressable>
      </View>

      {permisoDenegado && (
        <Pressable style={styles.aviso} onPress={() => Linking.openSettings()}>
          <Ionicons name="warning-outline" size={18} color="#fff" />
          <Text style={styles.avisoTexto}>
            Activa el permiso de ubicación para ver dónde estás. Toca aquí para
            ir a ajustes.
          </Text>
        </Pressable>
      )}

      {/* Panel inferior con la lista de lugares */}
      <View style={styles.panel}>
        <Text style={styles.panelTitulo}>Lugares ({LUGARES.length})</Text>
        <FlatList
          ref={listaRef}
          data={LUGARES}
          keyExtractor={(item) => String(item.id)}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={ANCHO_TARJETA + ESPACIO}
          decelerationRate="fast"
          contentContainerStyle={{ paddingHorizontal: 12 }}
          getItemLayout={(_, index) => ({
            length: ANCHO_TARJETA + ESPACIO,
            offset: (ANCHO_TARJETA + ESPACIO) * index,
            index,
          })}
          ItemSeparatorComponent={() => <View style={{ width: ESPACIO }} />}
          renderItem={({ item }) => {
            const activo = item.id === seleccionadoId;
            const dist = ubicacion
              ? formatearDistancia(
                  distanciaKm(
                    ubicacion.latitude,
                    ubicacion.longitude,
                    item.latitud,
                    item.longitud,
                  ),
                )
              : null;

            return (
              <Pressable
                onPress={() => seleccionarLugar(item)}
                style={[styles.tarjeta, activo && styles.tarjetaActiva]}
              >
                <Image
                  source={{ uri: item.imagen }}
                  style={styles.tarjetaImagen}
                />
                <View style={styles.tarjetaInfo}>
                  <Text style={styles.tarjetaNombre} numberOfLines={2}>
                    {item.nombre}
                  </Text>
                  <Text style={styles.tarjetaCiudad} numberOfLines={1}>
                    {item.categoria} · {item.ciudad}
                  </Text>
                  <View style={styles.tarjetaPie}>
                    <Text style={styles.tarjetaDistancia}>
                      {dist ? `📍 ${dist}` : "📍 …"}
                    </Text>
                    <Pressable
                      style={styles.botonRuta}
                      onPress={() => comoLlegar(item)}
                    >
                      <Ionicons name="navigate" size={13} color="#fff" />
                      <Text style={styles.botonRutaTexto}>Ir</Text>
                    </Pressable>
                  </View>
                </View>
              </Pressable>
            );
          }}
        />
      </View>
    </View>
  );
}
export default function MapaScreen() {
  const { modoOffline, bloqueado, cargando } = useModoOffline();

  if (cargando) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (bloqueado) return <SinConexion />;
  if (modoOffline) return <MapaOffline />;
  return <MapaEnLinea />;
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: Colores.fondo },
  botones: {
    position: "absolute",
    right: 16,
    bottom: ALTO_PANEL + 16,
    gap: 10,
  },
  botonRedondo: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    elevation: 5,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  aviso: {
    position: "absolute",
    top: 16,
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#d9534f",
    padding: 12,
    borderRadius: 10,
  },
  avisoTexto: { color: "#fff", flex: 1, fontSize: 13 },
  panel: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: ALTO_PANEL,
    backgroundColor: Colores.fondo,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 12,
    elevation: 10,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: -2 },
  },
  panelTitulo: {
    fontSize: 16,
    fontWeight: "bold",
    color: Colores.texto,
    marginLeft: 16,
    marginBottom: 8,
  },
  tarjeta: {
    width: ANCHO_TARJETA,
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 8,
    gap: 10,
    borderWidth: 2,
    borderColor: "transparent",
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  tarjetaActiva: { borderColor: "#1a73e8" },
  tarjetaImagen: {
    width: 80,
    height: "100%",
    borderRadius: 10,
    backgroundColor: "#ddd",
  },
  tarjetaInfo: { flex: 1 },
  tarjetaNombre: { fontSize: 13, fontWeight: "600", color: Colores.texto },
  tarjetaCiudad: { fontSize: 11, color: Colores.textoSuave, marginTop: 2 },
  tarjetaPie: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: "auto",
  },
  tarjetaDistancia: { fontSize: 12, color: Colores.textoSuave },
  botonRuta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#1a73e8",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  botonRutaTexto: { color: "#fff", fontSize: 12, fontWeight: "600" },
});
