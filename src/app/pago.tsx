import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Colores } from "../constants/colores";
import { useDesbloqueo } from "../context/DesbloqueoContext";
import { usePremium } from "../context/PremiumContext";
import {
  MetodoPago,
  PRECIO_PREMIUM,
  procesarPago,
} from "../services/pagoService";

type Fase = "formulario" | "confirmando" | "procesando" | "exito" | "error";

const COLOR_PRINCIPAL = Colores.primario;

const METODOS: {
  id: MetodoPago;
  nombre: string;
  color: string;
  icono: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    id: "yape",
    nombre: "Yape",
    color: "#742284",
    icono: "phone-portrait-outline",
  },
  {
    id: "plin",
    nombre: "Plin",
    color: "#00B3E6",
    icono: "swap-horizontal-outline",
  },
];

const BENEFICIOS = [
  "Mapa de Ayacucho y rutas sin internet",
  "Descripciones e historias de los lugares descargadas",
  "Pantalla de inicio disponible sin conexión",
  "Pago único, sin suscripciones",
];

// Valida el celular peruano: 9 dígitos y empieza con 9
function validarCelular(celular: string): string | null {
  if (celular.length === 0) return null; // no mostrar error si aún no escribió
  if (celular[0] !== "9") return "El número debe empezar con 9";
  if (celular.length < 9) return `Faltan ${9 - celular.length} dígito(s)`;
  return null;
}

// 987654321 -> 9•• ••• 321
function enmascarar(celular: string): string {
  return `9•• ••• ${celular.slice(-3)}`;
}

export default function PagoScreen() {
  const router = useRouter();
  const { esPremium, cargando, activarPremium, desactivarPremium } =
    usePremium();

  const { id } = useLocalSearchParams<{ id?: string | string[] }>(); // ← NUEVA
  const { desbloquear } = useDesbloqueo(); // ← NUEVA

  const [metodo, setMetodo] = useState<MetodoPago | null>(null);

  const [celular, setCelular] = useState("");
  const [fase, setFase] = useState<Fase>("formulario");
  const [codigo, setCodigo] = useState("");
  const [mensajeError, setMensajeError] = useState("");

  // Evita doble toque mientras se procesa
  const procesandoRef = useRef(false);

  const errorCelular = validarCelular(celular);
  const celularValido = celular.length === 9 && celular[0] === "9";
  const puedePagar = metodo !== null && celularValido && fase === "formulario";
  const metodoActual = METODOS.find((m) => m.id === metodo);

  const cambiarCelular = (texto: string) => {
    setCelular(texto.replace(/[^0-9]/g, "").slice(0, 9));
  };

  const confirmarPago = async () => {
    if (procesandoRef.current || !metodo) return;
    procesandoRef.current = true;
    setFase("procesando");

    try {
      const resultado = await procesarPago({
        metodo,
        celular,
        monto: PRECIO_PREMIUM,
      });

      if (resultado.exito) {
        await activarPremium();

        // Si se llegó desde un contenido concreto, desbloquearlo también
        const idContenido = Array.isArray(id) ? id[0] : id;
        if (idContenido) {
          try {
            await desbloquear(idContenido);
          } catch {
            // Premium ya está activo; si falla el guardado, no bloqueamos el flujo
          }
        }

        setCodigo(resultado.codigo ?? "");
        setFase("exito");
      } else {
        setMensajeError(resultado.mensaje ?? "No se pudo procesar el pago.");
        setFase("error");
      }
    } catch {
      setMensajeError("Ocurrió un error inesperado. Inténtalo de nuevo.");
      setFase("error");
    } finally {
      procesandoRef.current = false;
    }
  };

  const continuar = () => {
    setFase("formulario");
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  };

  // Botón de prueba (solo en desarrollo) para repetir el flujo
  const botonDesarrollo = __DEV__ ? (
    <Pressable
      style={styles.botonDev}
      onPress={async () => {
        await desactivarPremium();
        setFase("formulario");
        setMetodo(null);
        setCelular("");
      }}
    >
      <Ionicons name="bug-outline" size={16} color={Colores.textoSuave} />
      <Text style={styles.botonDevTexto}>[DEV] Desactivar premium</Text>
    </Pressable>
  ) : null;

  // Cargando el estado guardado
  if (cargando) {
    return (
      <View style={[styles.centrado, { backgroundColor: Colores.fondo }]}>
        <ActivityIndicator size="large" color={COLOR_PRINCIPAL} />
      </View>
    );
  }

  // Si ya es premium y no está mostrando el resultado del pago
  if (esPremium && fase !== "exito") {
    return (
      <View style={[styles.centrado, { backgroundColor: Colores.fondo }]}>
        <Ionicons name="checkmark-circle" size={80} color="#2e8b57" />
        <Text style={styles.tituloCentrado}>Modo Offline Premium activo</Text>
        <Text style={styles.textoCentrado}>
          Tu suscripción ya está activa. Puedes usar la app sin internet.
        </Text>
        <Pressable style={styles.botonPrincipal} onPress={continuar}>
          <Text style={styles.botonPrincipalTexto}>Volver</Text>
        </Pressable>
        {__DEV__ && botonDesarrollo}
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: Colores.fondo }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Encabezado */}
        <View style={styles.encabezado}>
          <Ionicons name="cloud-offline-outline" size={44} color="#fff" />
          <Text style={styles.titulo}>Modo Offline Premium</Text>
          <Text style={styles.precio}>S/ 2.00</Text>
          <Text style={styles.precioSub}>pago único</Text>
        </View>

        {/* Beneficios */}
        <View style={styles.tarjeta}>
          {BENEFICIOS.map((b) => (
            <View key={b} style={styles.beneficio}>
              <Ionicons name="checkmark-circle" size={20} color="#2e8b57" />
              <Text style={styles.beneficioTexto}>{b}</Text>
            </View>
          ))}
        </View>

        {/* Método de pago */}
        <Text style={styles.seccion}>Método de pago</Text>
        <View style={styles.fila}>
          {METODOS.map((m) => {
            const activo = metodo === m.id;
            return (
              <Pressable
                key={m.id}
                onPress={() => setMetodo(m.id)}
                style={[
                  styles.metodo,
                  { borderColor: activo ? m.color : "#e0e0e0" },
                  activo && { backgroundColor: m.color + "14" },
                ]}
              >
                <View
                  style={[styles.metodoIcono, { backgroundColor: m.color }]}
                >
                  <Ionicons name={m.icono} size={24} color="#fff" />
                </View>
                <Text
                  style={[styles.metodoNombre, activo && { color: m.color }]}
                >
                  {m.nombre}
                </Text>
                {activo && (
                  <Ionicons
                    name="checkmark-circle"
                    size={20}
                    color={m.color}
                    style={styles.metodoCheck}
                  />
                )}
              </Pressable>
            );
          })}
        </View>

        {/* Celular */}
        <Text style={styles.seccion}>Número de celular</Text>
        <TextInput
          value={celular}
          onChangeText={cambiarCelular}
          keyboardType="number-pad"
          maxLength={9}
          placeholder="9XX XXX XXX"
          placeholderTextColor="#aaa"
          style={[styles.input, errorCelular ? styles.inputError : null]}
        />
        {errorCelular ? (
          <Text style={styles.textoError}>{errorCelular}</Text>
        ) : (
          <Text style={styles.ayuda}>
            El número asociado a tu cuenta de Yape o Plin
          </Text>
        )}

        {/* Botón de pago */}
        <Pressable
          disabled={!puedePagar}
          onPress={() => setFase("confirmando")}
          style={[
            styles.botonPrincipal,
            { backgroundColor: metodoActual?.color ?? COLOR_PRINCIPAL },
            !puedePagar && styles.botonDeshabilitado,
          ]}
        >
          <Text style={styles.botonPrincipalTexto}>
            {metodoActual
              ? `Pagar S/ 2.00 con ${metodoActual.nombre}`
              : "Pagar S/ 2.00"}
          </Text>
        </Pressable>

        {/* Aviso de modo de prueba */}
        <View style={styles.aviso}>
          <Ionicons
            name="information-circle-outline"
            size={16}
            color={Colores.textoSuave}
          />
          <Text style={styles.avisoTexto}>
            Modo de prueba: no se realizará ningún cobro real.
          </Text>
        </View>

        {botonDesarrollo}
      </ScrollView>

      {/* Modal: confirmación, procesando, éxito y error */}
      <Modal
        visible={fase !== "formulario"}
        transparent
        animationType="fade"
        onRequestClose={() => {
          // No permitir cerrar con el botón atrás mientras procesa
          if (fase === "confirmando") setFase("formulario");
          if (fase === "error") setFase("formulario");
        }}
      >
        <View style={styles.fondoModal}>
          <View style={styles.modal}>
            {fase === "confirmando" && metodoActual && (
              <>
                <Text style={styles.modalTitulo}>Confirmar pago</Text>
                <View style={styles.resumen}>
                  <FilaResumen etiqueta="Método" valor={metodoActual.nombre} />
                  <FilaResumen etiqueta="Celular" valor={enmascarar(celular)} />
                  <FilaResumen etiqueta="Monto" valor="S/ 2.00" fuerte />
                </View>
                <Pressable
                  style={[
                    styles.botonPrincipal,
                    { backgroundColor: metodoActual.color },
                  ]}
                  onPress={confirmarPago}
                >
                  <Text style={styles.botonPrincipalTexto}>Confirmar</Text>
                </Pressable>
                <Pressable
                  style={styles.botonSecundario}
                  onPress={() => setFase("formulario")}
                >
                  <Text style={styles.botonSecundarioTexto}>Cancelar</Text>
                </Pressable>
              </>
            )}

            {fase === "procesando" && (
              <View style={styles.modalCentro}>
                <ActivityIndicator size="large" color={COLOR_PRINCIPAL} />
                <Text style={styles.modalTitulo}>Procesando pago…</Text>
                <Text style={styles.textoCentrado}>
                  Por favor, no cierres la app.
                </Text>
              </View>
            )}

            {fase === "exito" && (
              <View style={styles.modalCentro}>
                <Ionicons name="checkmark-circle" size={80} color="#2e8b57" />
                <Text style={styles.modalTitulo}>¡Pago exitoso!</Text>
                <Text style={styles.textoCentrado}>Código de operación</Text>
                <Text style={styles.codigo}>{codigo}</Text>
                <Pressable style={styles.botonPrincipal} onPress={continuar}>
                  <Text style={styles.botonPrincipalTexto}>Continuar</Text>
                </Pressable>
              </View>
            )}

            {fase === "error" && (
              <View style={styles.modalCentro}>
                <Ionicons name="close-circle" size={80} color="#d9534f" />
                <Text style={styles.modalTitulo}>
                  No se pudo procesar el pago
                </Text>
                <Text style={styles.textoCentrado}>{mensajeError}</Text>
                <Pressable
                  style={styles.botonPrincipal}
                  onPress={confirmarPago}
                >
                  <Text style={styles.botonPrincipalTexto}>Reintentar</Text>
                </Pressable>
                <Pressable
                  style={styles.botonSecundario}
                  onPress={() => setFase("formulario")}
                >
                  <Text style={styles.botonSecundarioTexto}>Cancelar</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function FilaResumen({
  etiqueta,
  valor,
  fuerte,
}: {
  etiqueta: string;
  valor: string;
  fuerte?: boolean;
}) {
  return (
    <View style={styles.filaResumen}>
      <Text style={styles.resumenEtiqueta}>{etiqueta}</Text>
      <Text
        style={[
          styles.resumenValor,
          fuerte && { fontSize: 18, fontWeight: "bold" },
        ]}
      >
        {valor}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  centrado: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  tituloCentrado: {
    fontSize: 20,
    fontWeight: "bold",
    color: Colores.texto,
    marginTop: 12,
    textAlign: "center",
  },
  textoCentrado: {
    fontSize: 14,
    color: Colores.textoSuave,
    textAlign: "center",
    marginTop: 6,
  },
  encabezado: {
    backgroundColor: COLOR_PRINCIPAL,
    borderRadius: 18,
    alignItems: "center",
    padding: 20,
    marginBottom: 14,
  },
  titulo: { color: "#fff", fontSize: 22, fontWeight: "bold", marginTop: 8 },
  precio: { color: "#fff", fontSize: 38, fontWeight: "bold", marginTop: 6 },
  precioSub: { color: "#ffffffcc", fontSize: 14 },
  tarjeta: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    gap: 10,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  beneficio: { flexDirection: "row", alignItems: "center", gap: 10 },
  beneficioTexto: { flex: 1, fontSize: 14, color: Colores.texto },
  seccion: {
    fontSize: 15,
    fontWeight: "600",
    color: Colores.texto,
    marginTop: 20,
    marginBottom: 8,
  },
  fila: { flexDirection: "row", gap: 12 },
  metodo: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 2,
    paddingVertical: 16,
    gap: 8,
  },
  metodoIcono: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  metodoNombre: { fontSize: 16, fontWeight: "600", color: Colores.texto },
  metodoCheck: { position: "absolute", top: 8, right: 8 },
  input: {
    backgroundColor: "#fff",
    borderWidth: 2,
    borderColor: "#e0e0e0",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 18,
    letterSpacing: 2,
    color: Colores.texto,
  },
  inputError: { borderColor: "#d9534f" },
  textoError: { color: "#d9534f", fontSize: 13, marginTop: 6 },
  ayuda: { color: Colores.textoSuave, fontSize: 12, marginTop: 6 },
  botonPrincipal: {
    backgroundColor: COLOR_PRINCIPAL,
    borderRadius: 14,
    paddingVertical: 15,
    paddingHorizontal: 24,
    alignItems: "center",
    marginTop: 22,
    alignSelf: "stretch",
  },
  botonDeshabilitado: { opacity: 0.4 },
  botonPrincipalTexto: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  botonSecundario: {
    paddingVertical: 12,
    alignItems: "center",
    alignSelf: "stretch",
  },
  botonSecundarioTexto: {
    color: Colores.textoSuave,
    fontSize: 15,
    fontWeight: "600",
  },
  aviso: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 14,
  },
  avisoTexto: { color: Colores.textoSuave, fontSize: 12 },
  botonDev: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 24,
    padding: 8,
  },
  botonDevTexto: { color: Colores.textoSuave, fontSize: 12 },
  fondoModal: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modal: {
    width: "100%",
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 22,
  },
  modalCentro: { alignItems: "center" },
  modalTitulo: {
    fontSize: 20,
    fontWeight: "bold",
    color: Colores.texto,
    marginTop: 10,
    marginBottom: 6,
    textAlign: "center",
  },
  resumen: {
    backgroundColor: "#f5f6f8",
    borderRadius: 12,
    padding: 14,
    gap: 10,
    marginTop: 8,
  },
  filaResumen: { flexDirection: "row", justifyContent: "space-between" },
  resumenEtiqueta: { color: Colores.textoSuave, fontSize: 14 },
  resumenValor: { color: Colores.texto, fontSize: 15, fontWeight: "600" },
  codigo: {
    fontSize: 24,
    fontWeight: "bold",
    color: Colores.texto,
    letterSpacing: 1,
    marginTop: 4,
  },
});
