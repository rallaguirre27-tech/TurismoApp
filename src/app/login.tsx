/**
 * Pantalla de autenticación (Login y Registro) — MAYPI
 * Ubicación: src/app/login.tsx  →  ruta /login
 *
 * - Expo Router + StyleSheet nativo + Ionicons (@expo/vector-icons).
 * - Sin backend: el envío se simula con un setTimeout de 1 s.
 */
import { Ionicons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  ComponentProps,
  ComponentRef,
  forwardRef,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const NOMBRE_APP = "MAYPI";

const COLORES = {
  fondo: "#FFFFFF",
  texto: "#111827",
  textoSuave: "#6B7280",
  placeholder: "#9CA3AF",
  acento: "#2563EB",
  borde: "#E5E7EB",
  error: "#DC2626",
};

const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Modo = "login" | "registro";
type Campo = "nombre" | "correo" | "password" | "confirmar";
type Errores = Partial<Record<Campo, string>>;
type NombreIcono = ComponentProps<typeof Ionicons>["name"];
type TextInputRef = ComponentRef<typeof TextInput>;

const PESTANAS: { modo: Modo; titulo: string }[] = [
  { modo: "login", titulo: "Iniciar sesión" },
  { modo: "registro", titulo: "Registrarse" },
];

/* ------------------------------------------------------------------ */
/* Campo de texto reutilizable (etiqueta + icono + input + error)      */
/* ------------------------------------------------------------------ */

type CampoTextoProps = TextInputProps & {
  etiqueta: string;
  icono: NombreIcono;
  error?: string;
  esPassword?: boolean;
  passwordVisible?: boolean;
  onTogglePassword?: () => void;
};

const CampoTexto = forwardRef<TextInputRef, CampoTextoProps>(
  function CampoTexto(
    {
      etiqueta,
      icono,
      error,
      esPassword = false,
      passwordVisible = false,
      onTogglePassword,
      onFocus,
      onBlur,
      ...resto
    },
    ref,
  ) {
    const [enfocado, setEnfocado] = useState(false);
    const colorBorde = enfocado
      ? COLORES.acento
      : error
        ? COLORES.error
        : COLORES.borde;

    return (
      <View style={styles.grupo}>
        <Text style={styles.etiqueta}>{etiqueta}</Text>
        <View style={[styles.contenedorInput, { borderColor: colorBorde }]}>
          <Ionicons
            name={icono}
            size={20}
            color={enfocado ? COLORES.acento : COLORES.textoSuave}
          />
          <TextInput
            ref={ref}
            style={styles.input}
            placeholderTextColor={COLORES.placeholder}
            selectionColor={COLORES.acento}
            secureTextEntry={esPassword && !passwordVisible}
            accessibilityLabel={etiqueta}
            onFocus={(e) => {
              setEnfocado(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setEnfocado(false);
              onBlur?.(e);
            }}
            {...resto}
          />
          {esPassword ? (
            <Pressable
              onPress={onTogglePassword}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={
                passwordVisible ? "Ocultar contraseña" : "Mostrar contraseña"
              }
            >
              <Ionicons
                name={passwordVisible ? "eye-off-outline" : "eye-outline"}
                size={20}
                color={COLORES.textoSuave}
              />
            </Pressable>
          ) : null}
        </View>
        {error ? <Text style={styles.textoError}>{error}</Text> : null}
      </View>
    );
  },
);

/* ------------------------------------------------------------------ */
/* Pantalla                                                            */
/* ------------------------------------------------------------------ */

export default function LoginScreen() {
  const router = useRouter();

  const [modo, setModo] = useState<Modo>("login");
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [errores, setErrores] = useState<Errores>({});
  const [cargando, setCargando] = useState(false);

  const correoRef = useRef<TextInputRef>(null);
  const passwordRef = useRef<TextInputRef>(null);
  const confirmarRef = useRef<TextInputRef>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  const esRegistro = modo === "registro";

  // Evita actualizar el estado si la pantalla se cierra durante el envío
  useEffect(() => {
    return () => {
      if (temporizador.current) clearTimeout(temporizador.current);
    };
  }, []);

  const limpiarError = (...campos: Campo[]) => {
    setErrores((previos) => {
      if (!campos.some((campo) => previos[campo])) return previos;
      const nuevos = { ...previos };
      campos.forEach((campo) => delete nuevos[campo]);
      return nuevos;
    });
  };

  const cambiarModo = (nuevoModo: Modo) => {
    if (cargando || nuevoModo === modo) return;
    setModo(nuevoModo);
    setErrores({});
    setMostrarPassword(false);
  };

  const validar = (): Errores => {
    const nuevos: Errores = {};
    const correoLimpio = correo.trim();

    if (esRegistro && nombre.trim().length < 2) {
      nuevos.nombre = "Ingresa tu nombre";
    }
    if (!correoLimpio) {
      nuevos.correo = "Ingresa tu correo";
    } else if (!REGEX_CORREO.test(correoLimpio)) {
      nuevos.correo = "Ingresa un correo válido";
    }
    if (password.length < 6) {
      nuevos.password = "La contraseña debe tener al menos 6 caracteres";
    }
    if (esRegistro && confirmar !== password) {
      nuevos.confirmar = "Las contraseñas no coinciden";
    }
    return nuevos;
  };

  const enviar = () => {
    if (cargando) return;
    Keyboard.dismiss();

    const nuevosErrores = validar();
    setErrores(nuevosErrores);
    if (Object.keys(nuevosErrores).length > 0) return;

    setCargando(true);

    // TODO: conectar auth aquí
    //   login:    await auth.signIn(correo.trim(), password)
    //   registro: await auth.signUp(nombre.trim(), correo.trim(), password)
    temporizador.current = setTimeout(() => {
      setCargando(false);
      router.replace("/(tabs)");
    }, 1000);
  };

  return (
    <SafeAreaView style={styles.pantalla}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style="dark" />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.contenido}>
            {/* Marca */}
            <View style={styles.marca}>
              {/* TODO: reemplazar por el logo real, por ejemplo:
                  <Image source={require('../../assets/images/logo.png')} style={...} /> */}
              <View style={styles.logo}>
                <Ionicons name="compass" size={32} color="#FFFFFF" />
              </View>
              <Text style={styles.nombreApp}>{NOMBRE_APP}</Text>
              <Text style={styles.subtitulo}>
                {esRegistro
                  ? "Crea tu cuenta para empezar"
                  : "Inicia sesión para continuar"}
              </Text>
            </View>

            {/* Selector de pestañas */}
            <View style={styles.pestanas} accessibilityRole="tablist">
              {PESTANAS.map((pestana) => {
                const activa = pestana.modo === modo;
                return (
                  <Pressable
                    key={pestana.modo}
                    style={[styles.pestana, activa && styles.pestanaActiva]}
                    onPress={() => cambiarModo(pestana.modo)}
                    disabled={cargando}
                    accessibilityRole="tab"
                    accessibilityState={{
                      selected: activa,
                      disabled: cargando,
                    }}
                  >
                    <Text
                      style={[
                        styles.pestanaTexto,
                        activa && styles.pestanaTextoActivo,
                      ]}
                    >
                      {pestana.titulo}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Formulario */}
            <View style={styles.formulario}>
              {esRegistro ? (
                <CampoTexto
                  etiqueta="Nombre"
                  icono="person-outline"
                  placeholder="Tu nombre"
                  value={nombre}
                  onChangeText={(texto) => {
                    setNombre(texto);
                    limpiarError("nombre");
                  }}
                  error={errores.nombre}
                  autoCapitalize="words"
                  autoComplete="name"
                  textContentType="name"
                  returnKeyType="next"
                  editable={!cargando}
                  onSubmitEditing={() => correoRef.current?.focus()}
                />
              ) : null}

              <CampoTexto
                ref={correoRef}
                etiqueta="Correo electrónico"
                icono="mail-outline"
                placeholder="correo@ejemplo.com"
                value={correo}
                onChangeText={(texto) => {
                  setCorreo(texto);
                  limpiarError("correo");
                }}
                error={errores.correo}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                editable={!cargando}
                onSubmitEditing={() => passwordRef.current?.focus()}
              />

              <CampoTexto
                ref={passwordRef}
                etiqueta="Contraseña"
                icono="lock-closed-outline"
                placeholder="Mínimo 6 caracteres"
                value={password}
                onChangeText={(texto) => {
                  setPassword(texto);
                  limpiarError("password", "confirmar");
                }}
                error={errores.password}
                esPassword
                passwordVisible={mostrarPassword}
                onTogglePassword={() =>
                  setMostrarPassword((visible) => !visible)
                }
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={esRegistro ? "new-password" : "password"}
                returnKeyType={esRegistro ? "next" : "done"}
                editable={!cargando}
                onSubmitEditing={
                  esRegistro ? () => confirmarRef.current?.focus() : enviar
                }
              />

              {esRegistro ? (
                <CampoTexto
                  ref={confirmarRef}
                  etiqueta="Confirmar contraseña"
                  icono="lock-closed-outline"
                  placeholder="Repite tu contraseña"
                  value={confirmar}
                  onChangeText={(texto) => {
                    setConfirmar(texto);
                    limpiarError("confirmar");
                  }}
                  error={errores.confirmar}
                  esPassword
                  passwordVisible={mostrarPassword}
                  onTogglePassword={() =>
                    setMostrarPassword((visible) => !visible)
                  }
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  returnKeyType="done"
                  editable={!cargando}
                  onSubmitEditing={enviar}
                />
              ) : null}
            </View>

            {/* Botón principal */}
            <Pressable
              style={({ pressed }) => [
                styles.boton,
                cargando && styles.botonDeshabilitado,
                pressed && !cargando && styles.botonPresionado,
              ]}
              onPress={enviar}
              disabled={cargando}
              accessibilityRole="button"
              accessibilityState={{ disabled: cargando, busy: cargando }}
            >
              {cargando ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.botonTexto}>
                  {esRegistro ? "Crear cuenta" : "Entrar"}
                </Text>
              )}
            </Pressable>

            {/* Alternar entre login y registro */}
            <View style={styles.cambio}>
              <Text style={styles.cambioTexto}>
                {esRegistro ? "¿Ya tienes cuenta?" : "¿No tienes cuenta?"}
              </Text>
              <Pressable
                onPress={() => cambiarModo(esRegistro ? "login" : "registro")}
                disabled={cargando}
                hitSlop={8}
                accessibilityRole="button"
              >
                <Text style={styles.cambioEnlace}>
                  {esRegistro ? "Inicia sesión" : "Regístrate"}
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ------------------------------------------------------------------ */
/* Estilos                                                             */
/* ------------------------------------------------------------------ */

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  pantalla: {
    flex: 1,
    backgroundColor: COLORES.fondo,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  contenido: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
  },

  // Marca
  marca: {
    alignItems: "center",
    marginBottom: 32,
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: COLORES.acento,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  nombreApp: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: 2,
    color: COLORES.texto,
  },
  subtitulo: {
    fontSize: 15,
    color: COLORES.textoSuave,
    marginTop: 4,
  },

  // Pestañas
  pestanas: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: COLORES.borde,
    marginBottom: 24,
  },
  pestana: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
    marginBottom: -1,
  },
  pestanaActiva: {
    borderBottomColor: COLORES.acento,
  },
  pestanaTexto: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORES.textoSuave,
  },
  pestanaTextoActivo: {
    color: COLORES.acento,
  },

  // Formulario
  formulario: {
    marginBottom: 8,
  },
  grupo: {
    marginBottom: 16,
  },
  etiqueta: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORES.texto,
    marginBottom: 6,
  },
  contenedorInput: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderRadius: 12,
    backgroundColor: COLORES.fondo,
  },
  input: {
    flex: 1,
    height: "100%",
    paddingVertical: 0,
    fontSize: 16,
    color: COLORES.texto,
  },
  textoError: {
    fontSize: 13,
    color: COLORES.error,
    marginTop: 6,
  },

  // Botón
  boton: {
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORES.acento,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  botonDeshabilitado: {
    opacity: 0.7,
  },
  botonPresionado: {
    opacity: 0.85,
  },
  botonTexto: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  // Cambio de modo
  cambio: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    marginTop: 20,
  },
  cambioTexto: {
    fontSize: 14,
    color: COLORES.textoSuave,
  },
  cambioEnlace: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORES.acento,
  },
});
