import { FlatList, StyleSheet, Text, View } from "react-native";

import ImagenOffline from "../../components/ImagenOffline";
import { Colores } from "../../constants/colores";
import { comercios } from "../../data";
import type { Comercio } from "../../types/comercio";

const COLOR_UBICACION = "#E8A04C"; // naranja de la ubicación

// Tarjeta informativa: muestra todo el contenido y no es pulsable
function TarjetaComercio({ comercio }: { comercio: Comercio }) {
  return (
    <View style={styles.tarjeta}>
      {/* Foto del local (si falta o falla, muestra un placeholder) */}
      <ImagenOffline
        uri={comercio.imagen || null}
        style={styles.imagen}
        resizeMode="cover"
      />

      <View style={styles.cuerpo}>
        {/* Tipo de comercio */}
        <View style={styles.etiqueta}>
          <Text style={styles.textoEtiqueta}>{comercio.tipo}</Text>
        </View>

        <Text style={styles.nombre}>{comercio.nombre}</Text>

        {/* Ubicación */}
        <Text style={styles.ubicacion}>📍 {comercio.direccion}</Text>

        {/* Horario completo, sin recortar */}
        {comercio.horario ? (
          <Text style={styles.horario}>🕒 {comercio.horario}</Text>
        ) : null}

        {/* Descripción completa */}
        <Text style={styles.descripcion}>{comercio.descripcion}</Text>

        {/* Oferta para el usuario */}
        {comercio.oferta ? (
          <View style={styles.oferta}>
            <Text style={styles.ofertaTitulo}>🎁 OFERTA PARA TI</Text>
            <Text style={styles.ofertaTexto}>{comercio.oferta}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

export default function ComerciosScreen() {
  return (
    <View style={styles.contenedor}>
      <FlatList
        data={comercios}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.lista}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.encabezado}>
            <Text style={styles.titulo}>Comercios locales</Text>
            <Text style={styles.subtitulo}>
              Apoya a los negocios de Ayacucho y aprovecha sus ofertas
            </Text>
          </View>
        }
        renderItem={({ item }) => <TarjetaComercio comercio={item} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: Colores.fondo },
  lista: { padding: 16, paddingBottom: 30 },
  encabezado: { marginBottom: 14 },
  titulo: { fontSize: 24, fontWeight: "bold", color: Colores.texto },
  subtitulo: { fontSize: 14, color: Colores.textoSuave, marginTop: 2 },

  tarjeta: {
    backgroundColor: Colores.tarjeta,
    borderRadius: 18,
    overflow: "hidden",
    marginBottom: 16,
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  imagen: { width: "100%", height: 170 },
  cuerpo: { padding: 14 },

  etiqueta: {
    alignSelf: "flex-start",
    backgroundColor: Colores.primario,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  textoEtiqueta: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },

  nombre: {
    fontSize: 19,
    fontWeight: "bold",
    color: Colores.texto,
    marginTop: 12,
  },
  ubicacion: {
    fontSize: 14,
    fontWeight: "600",
    color: COLOR_UBICACION,
    marginTop: 6,
  },
  horario: { fontSize: 14, color: Colores.textoSuave, marginTop: 6 },
  descripcion: {
    fontSize: 14,
    lineHeight: 21,
    color: Colores.textoSuave,
    marginTop: 10,
  },

  oferta: {
    backgroundColor: "#E5F2F3",
    borderRadius: 10,
    padding: 10,
    marginTop: 12,
  },
  ofertaTitulo: { fontSize: 11, fontWeight: "bold", color: Colores.primario },
  ofertaTexto: {
    fontSize: 14,
    fontWeight: "600",
    color: Colores.texto,
    marginTop: 3,
  },
});
