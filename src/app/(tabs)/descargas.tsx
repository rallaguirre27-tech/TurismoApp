import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import BannerSinConexion from '../../components/BannerSinConexion';
import DescargasOffline from '../../components/DescargasOffline';
import SinConexion from '../../components/SinConexion';
import { Colores } from '../../constants/colores';
import { useDesbloqueo } from '../../context/DesbloqueoContext';
import { usePremium } from '../../context/PremiumContext';
import { contenidosPremium, obtenerContenidoPremium, rutas } from '../../data';
import { useConexion } from '../../hooks/useConexion';
import { useModoOffline } from '../../hooks/useModoOffline';
import {
  descargarRuta,
  eliminarDescarga,
  listarDescargas,
  obtenerContenidoDescargado,
} from '../../services/descargas';
import type { ContenidoRutaDescargada } from '../../services/descargas';
import type { ContenidoPremium, TipoContenidoPremium } from '../../types/premium';
import type { Ruta } from '../../types/ruta';

const CLAVE_DESBLOQUEADOS = 'desbloqueados';
const ID_PASE_EXPLORADOR = 'pase-explorador';

type FiltroPremium = 'todos' | 'audioguia' | 'ruta' | 'vip';

const FILTROS_PREMIUM: { id: FiltroPremium; etiqueta: string }[] = [
  { id: 'todos', etiqueta: 'Todos' },
  { id: 'audioguia', etiqueta: 'Audioguías' },
  { id: 'ruta', etiqueta: 'Rutas GPS' },
  { id: 'vip', etiqueta: 'Beneficios VIP' },
];

function formatearPrecio(precio: number): string {
  return `S/ ${precio.toFixed(2)}`;
}

function obtenerIconoPremium(tipo: TipoContenidoPremium): keyof typeof Ionicons.glyphMap {
  switch (tipo) {
    case 'audioguia':
      return 'headset-outline';
    case 'ruta':
      return 'map-outline';
    case 'pase':
      return 'ribbon-outline';
    case 'beneficio':
    default:
      return 'sparkles-outline';
  }
}

function obtenerNombreTipo(tipo: TipoContenidoPremium): string {
  switch (tipo) {
    case 'audioguia':
      return 'Audioguía';
    case 'ruta':
      return 'Ruta GPS';
    case 'pase':
      return 'Pase Todo Incluido';
    case 'beneficio':
    default:
      return 'Beneficio VIP';
  }
}

function horaActualFormateada(): string {
  const ahora = new Date();
  const horas = String(ahora.getHours()).padStart(2, '0');
  const minutos = String(ahora.getMinutes()).padStart(2, '0');
  return `${horas}:${minutos}`;
}

function pesoEstimadoRutaMB(ruta: Ruta): number {
  const contenido = obtenerContenidoPremium(`ruta-${ruta.id}`);
  if (contenido?.tamanoMB !== undefined) {
    return contenido.tamanoMB;
  }
  return Number((ruta.paradas.length * 6.5 + 5.5).toFixed(1));
}

// Pantalla principal con Internet: integra HU-03 real + Modo Online + Catálogo Premium.
function DescargasEnLinea() {
  const { esPremium } = usePremium();
  const {
    desbloqueados: desbloqueadosContexto,
    estaDesbloqueado,
    desbloquear,
  } = useDesbloqueo();
  const { conectado } = useConexion();

  // Estado real de descargas sin conexión (HU-03)
  const [descargadas, setDescargadas] = useState<number[]>([]);
  const [desbloqueadosStorage, setDesbloqueadosStorage] = useState<string[]>([]);
  const [cargando, setCargando] = useState(true);
  const [procesandoId, setProcesandoId] = useState<number | null>(null);
  const [rutaExpandida, setRutaExpandida] = useState<number | null>(null);
  const [contenidoPorRuta, setContenidoPorRuta] = useState<
    Record<number, ContenidoRutaDescargada | null>
  >({});
  const [cargandoContenidoId, setCargandoContenidoId] = useState<number | null>(
    null,
  );
  const [mensajes, setMensajes] = useState<Record<number, string>>({});

  // Estado del Modo Online (simulador visual, actualizaciones y almacenamiento)
  const [simularSinConexion, setSimularSinConexion] = useState(false);
  const [buscandoActualizaciones, setBuscandoActualizaciones] = useState(false);
  const [mensajeActualizacion, setMensajeActualizacion] = useState<string | null>(
    null,
  );
  const [ultimaSincronizacion, setUltimaSincronizacion] = useState<string | null>(
    null,
  );

  // Estado del Catálogo Premium y modal de vista previa / desbloqueo
  const [filtroPremium, setFiltroPremium] = useState<FiltroPremium>('todos');
  const [premiumSeleccionado, setPremiumSeleccionado] =
    useState<ContenidoPremium | null>(null);
  const [procesandoDesbloqueo, setProcesandoDesbloqueo] = useState(false);
  const [confirmacionDesbloqueo, setConfirmacionDesbloqueo] = useState<
    string | null
  >(null);

  const temporizadoresRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const estaEnLinea = conectado && !simularSinConexion;

  // Combinar desbloqueos cargados en foco + estado vivo del contexto
  const desbloqueadosCombinados = useMemo(
    () => Array.from(new Set([...desbloqueadosStorage, ...desbloqueadosContexto])),
    [desbloqueadosStorage, desbloqueadosContexto],
  );

  const tienePaseExplorador =
    esPremium ||
    estaDesbloqueado(ID_PASE_EXPLORADOR) ||
    desbloqueadosCombinados.includes(ID_PASE_EXPLORADOR);

  // Limpiar temporizadores al desmontar
  useEffect(() => {
    const temporizadores = temporizadoresRef.current;
    return () => {
      temporizadores.forEach((temporizador) => clearTimeout(temporizador));
    };
  }, []);

  // Cargar el estado real de las descargas y desbloqueos (HU-03).
  useFocusEffect(
    useCallback(() => {
      let activa = true;

      async function cargarEstado() {
        setCargando(true);

        try {
          const [ids, valorDesbloqueados] = await Promise.all([
            listarDescargas(),
            AsyncStorage.getItem(CLAVE_DESBLOQUEADOS),
          ]);

          let listaDesbloqueados: string[] = [];

          if (valorDesbloqueados) {
            try {
              const datos: unknown = JSON.parse(valorDesbloqueados);

              if (
                Array.isArray(datos) &&
                datos.every((id) => typeof id === 'string')
              ) {
                listaDesbloqueados = datos;
              }
            } catch {
              listaDesbloqueados = [];
            }
          }

          if (activa) {
            setDescargadas(ids);
            setDesbloqueadosStorage(listaDesbloqueados);
          }
        } catch {
          if (activa) {
            setMensajes({
              0: 'No se pudo recuperar el estado de las descargas.',
            });
          }
        } finally {
          if (activa) {
            setCargando(false);
          }
        }
      }

      void cargarEstado();

      return () => {
        activa = false;
      };
    }, []),
  );

  // Cálculos dinámicos de almacenamiento ocupado en base a las rutas descargadas
  const almacenamientoTotalMB = useMemo(
    () => rutas.reduce((acum, ruta) => acum + pesoEstimadoRutaMB(ruta), 0),
    [],
  );

  const almacenamientoOcupadoMB = useMemo(
    () =>
      rutas
        .filter((ruta) => descargadas.includes(ruta.id))
        .reduce((acum, ruta) => acum + pesoEstimadoRutaMB(ruta), 0),
    [descargadas],
  );

  const porcentajeAlmacenamiento =
    almacenamientoTotalMB > 0
      ? Math.min(
          100,
          Math.round((almacenamientoOcupadoMB / almacenamientoTotalMB) * 100),
        )
      : 0;

  // Catálogo Premium: destacado + filtros
  const paseDestacado = useMemo(
    () => contenidosPremium.find((item) => item.esDestacado),
    [],
  );

  const contenidosPremiumFiltrados = useMemo(() => {
    if (filtroPremium === 'todos') return contenidosPremium;
    if (filtroPremium === 'audioguia') {
      return contenidosPremium.filter((item) => item.tipo === 'audioguia');
    }
    if (filtroPremium === 'ruta') {
      return contenidosPremium.filter((item) => item.tipo === 'ruta');
    }
    return contenidosPremium.filter(
      (item) => item.tipo === 'beneficio' || item.tipo === 'pase',
    );
  }, [filtroPremium]);

  const verificarItemDesbloqueado = (item: ContenidoPremium): boolean =>
    esPremium ||
    tienePaseExplorador ||
    estaDesbloqueado(item.id) ||
    desbloqueadosCombinados.includes(item.id);

  // Buscar actualizaciones en modo Online
  function handleBuscarActualizaciones() {
    if (!estaEnLinea) {
      Alert.alert(
        'Sin conexión a internet',
        'Vuelve al modo en línea para sincronizar horarios, clima en Millpu/Quinua y nuevos paquetes.',
      );
      return;
    }

    if (buscandoActualizaciones) return;

    setBuscandoActualizaciones(true);
    setMensajeActualizacion(null);

    const temporizador = setTimeout(() => {
      const hora = horaActualFormateada();
      setBuscandoActualizaciones(false);
      setUltimaSincronizacion(hora);
      setMensajeActualizacion(
        `Todo actualizado: horarios en Huamanga, clima en Millpu/Quinua y ${contenidosPremium.length} opciones Premium verificadas.`,
      );
    }, 1050);

    temporizadoresRef.current.push(temporizador);
  }

  // Descargar una ruta (lógica real HU-03 conservada intacta).
  async function manejarDescarga(ruta: Ruta) {
    if (!estaEnLinea) {
      setMensajes((actuales) => ({
        ...actuales,
        [ruta.id]:
          'Modo sin conexión activo. Vuelve a estar en línea para descargar nuevas rutas.',
      }));
      return;
    }

    const bloqueada =
      ruta.premium &&
      !esPremium &&
      !tienePaseExplorador &&
      !desbloqueadosCombinados.includes(`ruta-${ruta.id}`);

    if (bloqueada) {
      setMensajes((actuales) => ({
        ...actuales,
        [ruta.id]: 'Debes desbloquear esta ruta premium antes de descargarla.',
      }));
      return;
    }

    setProcesandoId(ruta.id);

    setMensajes((actuales) => ({
      ...actuales,
      [ruta.id]: '',
    }));

    try {
      await descargarRuta(ruta);

      const ids = await listarDescargas();

      setDescargadas(ids);

      setMensajes((actuales) => ({
        ...actuales,
        [ruta.id]: 'Ruta descargada correctamente.',
      }));
    } catch (error) {
      setMensajes((actuales) => ({
        ...actuales,
        [ruta.id]:
          error instanceof Error
            ? error.message
            : 'No se pudo descargar la ruta.',
      }));
    } finally {
      setProcesandoId(null);
    }
  }

  // Eliminar una ruta descargada (lógica real HU-03 conservada intacta).
  async function manejarEliminacion(rutaId: number) {
    setProcesandoId(rutaId);

    try {
      await eliminarDescarga(rutaId);

      const ids = await listarDescargas();

      setDescargadas(ids);

      setContenidoPorRuta((actuales) => {
        const nuevos = { ...actuales };
        delete nuevos[rutaId];
        return nuevos;
      });

      if (rutaExpandida === rutaId) {
        setRutaExpandida(null);
      }

      setMensajes((actuales) => ({
        ...actuales,
        [rutaId]: 'Descarga eliminada correctamente.',
      }));
    } catch {
      setMensajes((actuales) => ({
        ...actuales,
        [rutaId]: 'No se pudo eliminar la descarga.',
      }));
    } finally {
      setProcesandoId(null);
    }
  }

  // Leer el contenido guardado directamente del celular (lógica real HU-03 conservada intacta).
  async function mostrarContenido(rutaId: number) {
    if (rutaExpandida === rutaId) {
      setRutaExpandida(null);
      return;
    }

    setRutaExpandida(rutaId);

    if (contenidoPorRuta[rutaId]) {
      return;
    }

    setCargandoContenidoId(rutaId);

    try {
      const contenido = await obtenerContenidoDescargado(rutaId);

      setContenidoPorRuta((actuales) => ({
        ...actuales,
        [rutaId]: contenido,
      }));

      if (!contenido) {
        setMensajes((actuales) => ({
          ...actuales,
          [rutaId]: 'No se encontró el contenido guardado.',
        }));
      }
    } catch {
      setMensajes((actuales) => ({
        ...actuales,
        [rutaId]: 'No se pudo leer el contenido descargado.',
      }));
    } finally {
      setCargandoContenidoId(null);
    }
  }

  // Acciones del modal Premium
  function handleAbrirModalPremium(item: ContenidoPremium) {
    setConfirmacionDesbloqueo(null);
    setProcesandoDesbloqueo(false);
    setPremiumSeleccionado(item);
  }

  function handleCerrarModalPremium() {
    setPremiumSeleccionado(null);
    setProcesandoDesbloqueo(false);
    setConfirmacionDesbloqueo(null);
  }

  async function handleSimularDesbloqueo(item: ContenidoPremium) {
    if (!estaEnLinea) {
      Alert.alert(
        'Conexión requerida',
        'Necesitas estar en línea para activar beneficios Premium.',
      );
      return;
    }

    if (procesandoDesbloqueo) return;

    setProcesandoDesbloqueo(true);

    try {
      await desbloquear(item.id);
      setDesbloqueadosStorage((actuales) =>
        actuales.includes(item.id) ? actuales : [...actuales, item.id],
      );
      setConfirmacionDesbloqueo(
        item.id === ID_PASE_EXPLORADOR
          ? '¡Pase Explorador Ayacucho activado! Todas las audioguías, rutas GPS y beneficios VIP están desbloqueados.'
          : `¡${item.titulo} desbloqueado correctamente! Ya está listo para usar sin conexión.`,
      );
    } catch {
      Alert.alert(
        'Error al activar',
        'No se pudo guardar el desbloqueo en el dispositivo. Inténtalo nuevamente.',
      );
    } finally {
      setProcesandoDesbloqueo(false);
    }
  }

  function handleIrAPago(item: ContenidoPremium) {
    handleCerrarModalPremium();
    router.push({
      pathname: '/pago',
      params: { id: item.id, contenido: item.id },
    });
  }

  return (
    <View style={styles.contenedor}>
      <ScrollView
        contentContainerStyle={styles.contenido}
        showsVerticalScrollIndicator={false}
      >
        {/* ENCABEZADO MODO ONLINE + ALMACENAMIENTO + ACTUALIZACIONES */}
        <View style={styles.tarjetaEstado}>
          <View style={styles.filaEstadoSuperior}>
            <View
              style={[
                styles.pildoraConexion,
                estaEnLinea ? styles.pildoraEnLinea : styles.pildoraSinConexion,
              ]}
            >
              <View
                style={[
                  styles.puntoConexion,
                  estaEnLinea ? styles.puntoVerde : styles.puntoNaranja,
                ]}
              />
              <Text
                style={[
                  styles.textoPildoraConexion,
                  estaEnLinea ? styles.textoEnLinea : styles.textoSinConexion,
                ]}
              >
                {estaEnLinea
                  ? 'En línea • Listo para descargar'
                  : simularSinConexion
                    ? 'Sin conexión (simulado)'
                    : 'Sin conexión a internet'}
              </Text>
            </View>

            <Ionicons
              name={estaEnLinea ? 'cloud-done-outline' : 'cloud-offline-outline'}
              size={22}
              color={estaEnLinea ? Colores.primario : '#B45309'}
            />
          </View>

          <Text style={styles.titulo}>Mis descargas y Modo Online</Text>
          <Text style={styles.subtitulo}>
            Guarda tus rutas de Ayacucho para consultarlas sin Internet y explora beneficios
            Premium.
          </Text>

          {/* Interruptor de demostración Online / Offline */}
          <View style={styles.filaSimulador}>
            <View style={styles.textoSimuladorColumna}>
              <Text style={styles.tituloSimulador}>Simular modo sin conexión</Text>
              <Text style={styles.descripcionSimulador}>
                {simularSinConexion
                  ? 'Nuevas descargas pausadas; puedes consultar tus rutas guardadas'
                  : 'Actívalo para demostrar la experiencia sin señal'}
              </Text>
            </View>
            <Switch
              value={simularSinConexion}
              onValueChange={setSimularSinConexion}
              trackColor={{ false: Colores.borde, true: Colores.secundario }}
              thumbColor="#FFFFFF"
            />
          </View>

          {/* Barra dinámica de almacenamiento ocupado */}
          <View style={styles.cajaAlmacenamiento}>
            <View style={styles.filaAlmacenamiento}>
              <View style={styles.filaIconoTexto}>
                <Ionicons
                  name="folder-open-outline"
                  size={16}
                  color={Colores.primario}
                />
                <Text style={styles.etiquetaAlmacenamiento}>
                  Almacenamiento ocupado
                </Text>
              </View>
              <Text style={styles.valorAlmacenamiento}>
                {almacenamientoOcupadoMB.toFixed(1)} MB /{' '}
                {almacenamientoTotalMB.toFixed(1)} MB
              </Text>
            </View>

            <View style={styles.barraFondo}>
              <View
                style={[
                  styles.barraRelleno,
                  { width: `${porcentajeAlmacenamiento}%` },
                ]}
              />
            </View>

            <View style={styles.filaResumenAlmacenamiento}>
              <Text style={styles.textoSuavePequeno}>
                Rutas descargadas: {descargadas.length} de {rutas.length}
              </Text>
              <Text style={styles.textoSuavePequeno}>
                {porcentajeAlmacenamiento}%
              </Text>
            </View>
          </View>

          {/* Botón Buscar actualizaciones */}
          <Pressable
            onPress={handleBuscarActualizaciones}
            disabled={!estaEnLinea || buscandoActualizaciones}
            style={({ pressed }) => [
              styles.botonActualizar,
              (!estaEnLinea || buscandoActualizaciones) &&
                styles.botonDeshabilitado,
              pressed && estaEnLinea && styles.botonPresionado,
            ]}
          >
            {buscandoActualizaciones ? (
              <>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={styles.textoBotonActualizar}>
                  Sincronizando horarios y clima...
                </Text>
              </>
            ) : (
              <>
                <Ionicons name="refresh-outline" size={18} color="#FFFFFF" />
                <Text style={styles.textoBotonActualizar}>
                  Buscar actualizaciones
                </Text>
              </>
            )}
          </Pressable>

          {mensajeActualizacion ? (
            <View style={styles.bannerActualizado}>
              <Ionicons name="checkmark-circle" size={18} color="#157347" />
              <View style={styles.bannerActualizadoTextoCol}>
                <Text style={styles.textoBannerActualizado}>
                  {mensajeActualizacion}
                </Text>
                {ultimaSincronizacion ? (
                  <Text style={styles.horaSincronizacion}>
                    Última verificación: {ultimaSincronizacion}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : null}
        </View>

        <BannerSinConexion />

        {/* SECCIÓN 1: RUTAS SIN CONEXIÓN (LÓGICA REAL HU-03) */}
        <View style={styles.seccion}>
          <View style={styles.encabezadoSeccion}>
            <View style={styles.tituloSeccionFlexible}>
              <Text style={styles.tituloSeccion}>Rutas para usar sin conexión</Text>
              <Text style={styles.subtituloSeccion}>
                Descarga fichas, fotografías y coordenadas directamente en tu dispositivo
              </Text>
            </View>
            <View style={styles.badgeRutas}>
              <Text style={styles.textoBadgeRutas}>
                {descargadas.length}/{rutas.length}
              </Text>
            </View>
          </View>

          {!estaEnLinea ? (
            <View style={styles.avisoOffline}>
              <Ionicons
                name="information-circle-outline"
                size={20}
                color="#9A3412"
              />
              <Text style={styles.textoAvisoOffline}>
                Modo sin conexión activo: las nuevas descargas están deshabilitadas, pero
                puedes consultar las rutas que ya descargaste.
              </Text>
            </View>
          ) : null}

          {cargando ? (
            <View style={styles.cargando}>
              <ActivityIndicator size="large" color={Colores.primario} />
              <Text style={styles.textoSecundario}>Cargando descargas...</Text>
            </View>
          ) : rutas.length === 0 ? (
            <Text style={styles.textoVacio}>No hay rutas disponibles.</Text>
          ) : (
            rutas.map((ruta) => {
              const descargada = descargadas.includes(ruta.id);
              const bloqueada =
                ruta.premium &&
                !esPremium &&
                !tienePaseExplorador &&
                !desbloqueadosCombinados.includes(`ruta-${ruta.id}`);
              const expandida = rutaExpandida === ruta.id;
              const contenido = contenidoPorRuta[ruta.id];
              const pesoMB = pesoEstimadoRutaMB(ruta);
              const contenidoPremiumRuta = obtenerContenidoPremium(`ruta-${ruta.id}`);

              return (
                <View key={ruta.id} style={styles.tarjeta}>
                  <View style={styles.cabecera}>
                    <View style={styles.informacion}>
                      <Text style={styles.nombre}>{ruta.nombre}</Text>

                      <Text style={styles.descripcion}>{ruta.descripcion}</Text>

                      <Text style={styles.detalle}>
                        Duración: {ruta.duracionMin} minutos · {ruta.paradas.length}{' '}
                        paradas · {pesoMB.toFixed(1)} MB
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.etiqueta,
                        ruta.premium
                          ? styles.etiquetaPremium
                          : styles.etiquetaGratis,
                      ]}
                    >
                      <Text style={styles.textoEtiqueta}>
                        {ruta.premium ? 'PREMIUM' : 'GRATUITA'}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.estado,
                      descargada
                        ? styles.estadoDescargada
                        : bloqueada
                          ? styles.estadoBloqueada
                          : styles.estadoDisponible,
                    ]}
                  >
                    <Text style={styles.textoEstado}>
                      {descargada
                        ? 'Descargada ✓'
                        : bloqueada
                          ? 'Pendiente de desbloqueo'
                          : 'Disponible para descargar'}
                    </Text>
                  </View>

                  <View style={styles.botones}>
                    <Pressable
                      style={[
                        styles.botonDescargar,
                        (descargada ||
                          bloqueada ||
                          !estaEnLinea ||
                          procesandoId !== null) &&
                          styles.botonDeshabilitado,
                      ]}
                      disabled={
                        descargada ||
                        bloqueada ||
                        !estaEnLinea ||
                        procesandoId !== null ||
                        cargando
                      }
                      onPress={() => manejarDescarga(ruta)}
                    >
                      <Text style={styles.textoBoton}>
                        {procesandoId === ruta.id
                          ? 'Procesando...'
                          : descargada
                            ? 'Descargada'
                            : bloqueada
                              ? 'Bloqueada'
                              : !estaEnLinea
                                ? 'Sin conexión'
                                : 'Descargar'}
                      </Text>
                    </Pressable>

                    {descargada && (
                      <Pressable
                        style={[
                          styles.botonEliminar,
                          procesandoId !== null && styles.botonDeshabilitado,
                        ]}
                        disabled={procesandoId !== null}
                        onPress={() => manejarEliminacion(ruta.id)}
                      >
                        <Text style={styles.textoBotonEliminar}>Eliminar</Text>
                      </Pressable>
                    )}
                  </View>

                  {bloqueada && !descargada && (
                    <View style={styles.filaAvisoPremiumRuta}>
                      <Text style={styles.avisoPremium}>
                        Desbloquea esta ruta para poder descargarla.
                      </Text>
                      {contenidoPremiumRuta ? (
                        <Pressable
                          onPress={() =>
                            handleAbrirModalPremium(contenidoPremiumRuta)
                          }
                        >
                          <Text style={styles.enlaceDesbloquearRuta}>
                            Desbloquear ({formatearPrecio(contenidoPremiumRuta.precio)})
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  )}

                  {descargada && (
                    <Pressable
                      style={styles.botonContenido}
                      onPress={() => mostrarContenido(ruta.id)}
                    >
                      <Text style={styles.textoContenido}>
                        {expandida
                          ? 'Ocultar contenido'
                          : 'Ver contenido sin conexión'}
                      </Text>
                    </Pressable>
                  )}

                  {expandida && (
                    <View style={styles.contenidoOffline}>
                      {cargandoContenidoId === ruta.id ? (
                        <ActivityIndicator color={Colores.primario} />
                      ) : contenido ? (
                        contenido.lugares.map((lugar) => (
                          <View key={lugar.id} style={styles.tarjetaLugar}>
                            <Image
                              source={{ uri: lugar.imagen }}
                              style={styles.imagen}
                              resizeMode="cover"
                            />

                            <Text style={styles.nombreLugar}>{lugar.nombre}</Text>

                            <Text style={styles.categoria}>
                              {lugar.categoria} · {lugar.ciudad}
                            </Text>

                            <Text style={styles.descripcionLugar}>
                              {lugar.descripcion}
                            </Text>

                            <Text style={styles.coordenadas}>
                              Latitud: {lugar.latitud}
                            </Text>

                            <Text style={styles.coordenadas}>
                              Longitud: {lugar.longitud}
                            </Text>

                            {lugar.horario && (
                              <Text style={styles.coordenadas}>
                                Horario: {lugar.horario}
                              </Text>
                            )}

                            {(lugar.galeria ?? []).map((foto, indice) => (
                              <Image
                                key={`${lugar.id}-galeria-${indice}`}
                                source={{ uri: foto }}
                                style={styles.imagenGaleria}
                                resizeMode="cover"
                              />
                            ))}
                          </View>
                        ))
                      ) : (
                        <Text style={styles.textoSecundario}>
                          No se pudo recuperar el contenido guardado.
                        </Text>
                      )}
                    </View>
                  )}

                  {mensajes[ruta.id] ? (
                    <Text style={styles.mensaje}>{mensajes[ruta.id]}</Text>
                  ) : null}
                </View>
              );
            })
          )}

          {mensajes[0] ? <Text style={styles.mensaje}>{mensajes[0]}</Text> : null}
        </View>

        {/* SECCIÓN 2: EXPLORA TURISMOAPP PREMIUM */}
        <View style={styles.seccion}>
          <View style={styles.encabezadoSeccion}>
            <View style={styles.tituloSeccionFlexible}>
              <Text style={styles.tituloSeccion}>Explora TurismoApp Premium</Text>
              <Text style={styles.subtituloSeccion}>
                Audioguías en 3 idiomas, GPS topográfico y cupones VIP en Ayacucho
              </Text>
            </View>
            <View style={styles.badgePremium}>
              <Ionicons name="star" size={12} color="#FFFFFF" />
              <Text style={styles.textoBadgePremium}>PREMIUM</Text>
            </View>
          </View>

          {/* Banner destacado: Pase Explorador Ayacucho */}
          {paseDestacado ? (
            <View style={styles.bannerPase}>
              <View style={styles.filaBannerSuperior}>
                <View style={styles.etiquetaMejorValor}>
                  <Ionicons name="sparkles" size={12} color={Colores.texto} />
                  <Text style={styles.textoEtiquetaMejorValor}>
                    {paseDestacado.etiqueta?.toUpperCase() ?? 'MEJOR VALOR'}
                  </Text>
                </View>

                {tienePaseExplorador ? (
                  <View style={styles.badgePaseActivo}>
                    <Ionicons name="checkmark-circle" size={14} color="#FFFFFF" />
                    <Text style={styles.textoBadgePaseActivo}>Activo ✓</Text>
                  </View>
                ) : (
                  <Text style={styles.precioBanner}>
                    {formatearPrecio(paseDestacado.precio)}
                  </Text>
                )}
              </View>

              <Text style={styles.tituloBanner}>{paseDestacado.titulo}</Text>
              <Text style={styles.descripcionBanner}>
                {paseDestacado.descripcion}
              </Text>

              <View style={styles.listaBeneficiosBanner}>
                {(paseDestacado.beneficios ?? []).map((beneficio) => (
                  <View key={beneficio} style={styles.filaBeneficioBanner}>
                    <Ionicons
                      name="checkmark-circle"
                      size={16}
                      color={Colores.secundario}
                    />
                    <Text style={styles.textoBeneficioBanner}>{beneficio}</Text>
                  </View>
                ))}
              </View>

              <Pressable
                onPress={() => handleAbrirModalPremium(paseDestacado)}
                style={({ pressed }) => [
                  styles.botonBanner,
                  pressed && styles.botonPresionado,
                ]}
              >
                <Text style={styles.textoBotonBanner}>
                  {tienePaseExplorador
                    ? 'Ver mi Pase Explorador activo'
                    : `Ver Pase Explorador • ${formatearPrecio(paseDestacado.precio)}`}
                </Text>
                <Ionicons name="arrow-forward" size={17} color={Colores.texto} />
              </Pressable>
            </View>
          ) : null}

          {/* Filtros rápidos por tipo */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.contenedorFiltros}
          >
            {FILTROS_PREMIUM.map((filtro) => {
              const activo = filtroPremium === filtro.id;
              return (
                <Pressable
                  key={filtro.id}
                  onPress={() => setFiltroPremium(filtro.id)}
                  style={[styles.chipFiltro, activo && styles.chipFiltroActivo]}
                >
                  <Text
                    style={[
                      styles.textoChipFiltro,
                      activo && styles.textoChipFiltroActivo,
                    ]}
                  >
                    {filtro.etiqueta}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Tarjetas del catálogo Premium */}
          {contenidosPremiumFiltrados.map((item) => {
            const desbloqueado = verificarItemDesbloqueado(item);
            return (
              <View
                key={item.id}
                style={[
                  styles.tarjetaPremium,
                  item.esDestacado && styles.tarjetaPremiumDestacada,
                ]}
              >
                <View style={styles.filaSuperiorPremium}>
                  <View
                    style={[
                      styles.iconoPremiumContenedor,
                      item.esDestacado && styles.iconoPremiumDestacado,
                    ]}
                  >
                    <Ionicons
                      name={obtenerIconoPremium(item.tipo)}
                      size={20}
                      color={item.esDestacado ? '#FFFFFF' : Colores.primario}
                    />
                  </View>

                  <View style={styles.infoPremiumCol}>
                    <View style={styles.filaTipoYEtiqueta}>
                      <Text style={styles.tipoPremiumTexto}>
                        {obtenerNombreTipo(item.tipo)}
                      </Text>
                      {item.etiqueta ? (
                        <View
                          style={[
                            styles.badgeEtiquetaPremium,
                            item.esDestacado && styles.badgeEtiquetaDestacada,
                          ]}
                        >
                          <Text
                            style={[
                              styles.textoBadgeEtiquetaPremium,
                              item.esDestacado &&
                                styles.textoBadgeEtiquetaDestacada,
                            ]}
                          >
                            {item.etiqueta}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.tituloPremium}>{item.titulo}</Text>
                  </View>
                </View>

                <Text style={styles.descripcionPremium}>{item.descripcion}</Text>

                {/* Etiquetas de valor */}
                <View style={styles.filaEtiquetas}>
                  {item.idiomas && item.idiomas.length > 0 ? (
                    <View style={styles.etiquetaValor}>
                      <Ionicons
                        name="language-outline"
                        size={13}
                        color={Colores.primario}
                      />
                      <Text style={styles.textoEtiquetaValor}>
                        {item.idiomas.join(' • ')}
                      </Text>
                    </View>
                  ) : null}

                  {item.duracion ? (
                    <View style={styles.etiquetaSuave}>
                      <Text style={styles.textoEtiquetaSuave}>
                        {item.duracion}
                      </Text>
                    </View>
                  ) : null}

                  {item.tamanoMB !== undefined ? (
                    <View style={styles.etiquetaSuave}>
                      <Text style={styles.textoEtiquetaSuave}>
                        {item.tamanoMB.toFixed(1)} MB offline
                      </Text>
                    </View>
                  ) : null}
                </View>

                {/* Pie de tarjeta: precio y acción */}
                <View style={styles.pieTarjetaPremium}>
                  <View>
                    <Text style={styles.etiquetaPrecio}>Pago único</Text>
                    <Text style={styles.precioPremium}>
                      {formatearPrecio(item.precio)}
                    </Text>
                  </View>

                  {desbloqueado ? (
                    <Pressable
                      onPress={() => handleAbrirModalPremium(item)}
                      style={({ pressed }) => [
                        styles.botonDesbloqueado,
                        pressed && styles.botonPresionado,
                      ]}
                    >
                      <Ionicons
                        name="checkmark-circle"
                        size={16}
                        color="#157347"
                      />
                      <Text style={styles.textoBotonDesbloqueado}>
                        Desbloqueado ✓
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => handleAbrirModalPremium(item)}
                      style={({ pressed }) => [
                        styles.botonAccionPremium,
                        pressed && styles.botonPresionado,
                      ]}
                    >
                      <Ionicons
                        name="lock-open-outline"
                        size={16}
                        color="#FFFFFF"
                      />
                      <Text style={styles.textoBotonAccionPremium}>
                        Ver y desbloquear
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* MODAL DE VISTA PREVIA Y ACTIVACIÓN PREMIUM (CONECTADO A useDesbloqueo Y /pago) */}
      <Modal
        visible={premiumSeleccionado !== null}
        transparent
        animationType="slide"
        onRequestClose={handleCerrarModalPremium}
      >
        <View style={styles.fondoModal}>
          <View style={styles.tarjetaModal}>
            {premiumSeleccionado ? (
              <>
                <View style={styles.encabezadoModal}>
                  <View style={styles.badgeModalPremium}>
                    <Ionicons
                      name={obtenerIconoPremium(premiumSeleccionado.tipo)}
                      size={14}
                      color={Colores.primario}
                    />
                    <Text style={styles.textoBadgeModalPremium}>
                      {premiumSeleccionado.etiqueta ??
                        obtenerNombreTipo(premiumSeleccionado.tipo)}
                    </Text>
                  </View>

                  <Pressable
                    onPress={handleCerrarModalPremium}
                    hitSlop={10}
                    accessibilityLabel="Cerrar vista previa"
                  >
                    <Ionicons
                      name="close"
                      size={22}
                      color={Colores.textoSuave}
                    />
                  </Pressable>
                </View>

                <ScrollView
                  style={styles.cuerpoModalScroll}
                  contentContainerStyle={styles.cuerpoModalContenido}
                  showsVerticalScrollIndicator={false}
                >
                  <Text style={styles.tituloModal}>
                    {premiumSeleccionado.titulo}
                  </Text>
                  <Text style={styles.descripcionModal}>
                    {premiumSeleccionado.descripcion}
                  </Text>

                  <View style={styles.filaEtiquetas}>
                    {premiumSeleccionado.idiomas &&
                    premiumSeleccionado.idiomas.length > 0 ? (
                      <View style={styles.etiquetaValor}>
                        <Ionicons
                          name="language-outline"
                          size={13}
                          color={Colores.primario}
                        />
                        <Text style={styles.textoEtiquetaValor}>
                          {premiumSeleccionado.idiomas.join(' • ')}
                        </Text>
                      </View>
                    ) : null}
                    {premiumSeleccionado.duracion ? (
                      <View style={styles.etiquetaSuave}>
                        <Text style={styles.textoEtiquetaSuave}>
                          {premiumSeleccionado.duracion}
                        </Text>
                      </View>
                    ) : null}
                    {premiumSeleccionado.tamanoMB !== undefined ? (
                      <View style={styles.etiquetaSuave}>
                        <Text style={styles.textoEtiquetaSuave}>
                          {premiumSeleccionado.tamanoMB.toFixed(1)} MB
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {premiumSeleccionado.beneficios &&
                  premiumSeleccionado.beneficios.length > 0 ? (
                    <View style={styles.cajaBeneficiosModal}>
                      <Text style={styles.subtituloListaModal}>
                        Qué incluye este beneficio
                      </Text>
                      {premiumSeleccionado.beneficios.map((beneficio) => (
                        <View key={beneficio} style={styles.filaBeneficioModal}>
                          <Ionicons
                            name="checkmark-circle"
                            size={17}
                            color={Colores.primario}
                          />
                          <Text style={styles.textoBeneficioModal}>
                            {beneficio}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {confirmacionDesbloqueo ? (
                    <View style={styles.bannerActualizado}>
                      <Ionicons
                        name="checkmark-circle"
                        size={18}
                        color="#157347"
                      />
                      <Text style={styles.textoBannerActualizado}>
                        {confirmacionDesbloqueo}
                      </Text>
                    </View>
                  ) : null}
                </ScrollView>

                {verificarItemDesbloqueado(premiumSeleccionado) ? (
                  <View style={styles.bloqueYaDesbloqueado}>
                    <View style={styles.filaIconoTexto}>
                      <Ionicons
                        name="shield-checkmark"
                        size={18}
                        color="#157347"
                      />
                      <Text style={styles.textoYaDesbloqueado}>
                        {esPremium
                          ? 'Incluido en tu cuenta Modo Offline Premium'
                          : tienePaseExplorador &&
                              premiumSeleccionado.id !== ID_PASE_EXPLORADOR
                            ? 'Incluido en tu Pase Explorador Ayacucho'
                            : 'Beneficio activo en tu dispositivo (uso sin conexión)'}
                      </Text>
                    </View>
                    <Pressable
                      onPress={handleCerrarModalPremium}
                      style={({ pressed }) => [
                        styles.botonModalPrimario,
                        pressed && styles.botonPresionado,
                      ]}
                    >
                      <Text style={styles.textoBotonModalPrimario}>Listo</Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.bloqueAccionesModal}>
                    {!estaEnLinea ? (
                      <View style={styles.avisoOffline}>
                        <Ionicons
                          name="cloud-offline-outline"
                          size={18}
                          color="#9A3412"
                        />
                        <Text style={styles.textoAvisoOffline}>
                          Conéctate a internet para completar el desbloqueo Premium.
                        </Text>
                      </View>
                    ) : null}

                    <Pressable
                      onPress={() => handleIrAPago(premiumSeleccionado)}
                      disabled={!estaEnLinea}
                      style={({ pressed }) => [
                        styles.botonModalPrimario,
                        !estaEnLinea && styles.botonDeshabilitado,
                        pressed && estaEnLinea && styles.botonPresionado,
                      ]}
                    >
                      <View style={styles.filaIconoTexto}>
                        <Ionicons
                          name="card-outline"
                          size={18}
                          color="#FFFFFF"
                        />
                        <Text style={styles.textoBotonModalPrimario}>
                          Pagar con Yape / Plin •{' '}
                          {formatearPrecio(premiumSeleccionado.precio)}
                        </Text>
                      </View>
                    </Pressable>

                    <Pressable
                      onPress={() =>
                        void handleSimularDesbloqueo(premiumSeleccionado)
                      }
                      disabled={!estaEnLinea || procesandoDesbloqueo}
                      style={({ pressed }) => [
                        styles.botonModalSecundario,
                        (!estaEnLinea || procesandoDesbloqueo) &&
                          styles.botonDeshabilitadoSuave,
                        pressed && estaEnLinea && styles.botonPresionado,
                      ]}
                    >
                      {procesandoDesbloqueo ? (
                        <ActivityIndicator
                          size="small"
                          color={Colores.primario}
                        />
                      ) : (
                        <>
                          <Ionicons
                            name="flash-outline"
                            size={17}
                            color={Colores.primario}
                          />
                          <Text style={styles.textoBotonModalSecundario}>
                            Probar desbloqueo rápido (demo)
                          </Text>
                        </>
                      )}
                    </Pressable>
                  </View>
                )}
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

// Elige qué mostrar según el estado de premium y conexión real (HU-03 + Modo Offline).
export default function DescargasScreen() {
  const { modoOffline, bloqueado, cargando } = useModoOffline();

  if (cargando) {
    return (
      <View style={styles.centradoCarga}>
        <ActivityIndicator size="large" color={Colores.primario} />
      </View>
    );
  }
  if (bloqueado) return <SinConexion />;
  if (modoOffline) return <DescargasOffline />;
  return <DescargasEnLinea />;
}

const styles = StyleSheet.create({
  centradoCarga: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colores.fondo,
  },
  contenedor: {
    flex: 1,
    backgroundColor: Colores.fondo,
  },
  contenido: {
    padding: 16,
    paddingBottom: 36,
    gap: 18,
  },
  tarjetaEstado: {
    backgroundColor: Colores.tarjeta,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colores.borde,
    gap: 12,
  },
  filaEstadoSuperior: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pildoraConexion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  pildoraEnLinea: {
    backgroundColor: '#E6F4F5',
  },
  pildoraSinConexion: {
    backgroundColor: '#FEF3C7',
  },
  puntoConexion: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  puntoVerde: {
    backgroundColor: '#157347',
  },
  puntoNaranja: {
    backgroundColor: '#D97706',
  },
  textoPildoraConexion: {
    fontSize: 12,
    fontWeight: '700',
  },
  textoEnLinea: {
    color: Colores.primario,
  },
  textoSinConexion: {
    color: '#9A3412',
  },
  titulo: {
    fontSize: 22,
    fontWeight: 'bold',
    color: Colores.texto,
  },
  subtitulo: {
    fontSize: 13,
    lineHeight: 19,
    color: Colores.textoSuave,
    marginTop: -6,
  },
  filaSimulador: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colores.fondo,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Colores.borde,
    gap: 12,
  },
  textoSimuladorColumna: {
    flex: 1,
  },
  tituloSimulador: {
    fontSize: 14,
    fontWeight: '600',
    color: Colores.texto,
  },
  descripcionSimulador: {
    fontSize: 12,
    color: Colores.textoSuave,
    marginTop: 2,
  },
  cajaAlmacenamiento: {
    gap: 8,
    paddingTop: 2,
  },
  filaAlmacenamiento: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filaIconoTexto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  etiquetaAlmacenamiento: {
    fontSize: 13,
    fontWeight: '600',
    color: Colores.texto,
  },
  valorAlmacenamiento: {
    fontSize: 13,
    fontWeight: '700',
    color: Colores.primario,
  },
  barraFondo: {
    height: 8,
    borderRadius: 999,
    backgroundColor: Colores.borde,
    overflow: 'hidden',
  },
  barraRelleno: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: Colores.primario,
  },
  filaResumenAlmacenamiento: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  textoSuavePequeno: {
    fontSize: 12,
    color: Colores.textoSuave,
  },
  botonActualizar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colores.primario,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  textoBotonActualizar: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  bannerActualizado: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#E8F7EE',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#C3E6CB',
  },
  bannerActualizadoTextoCol: {
    flex: 1,
    gap: 2,
  },
  textoBannerActualizado: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: '#14532D',
    fontWeight: '500',
  },
  horaSincronizacion: {
    fontSize: 11,
    color: '#157347',
    fontWeight: '600',
  },
  seccion: {
    gap: 12,
  },
  encabezadoSeccion: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  tituloSeccionFlexible: {
    flex: 1,
  },
  tituloSeccion: {
    fontSize: 18,
    fontWeight: '700',
    color: Colores.texto,
  },
  subtituloSeccion: {
    fontSize: 13,
    color: Colores.textoSuave,
    marginTop: 2,
  },
  badgeRutas: {
    backgroundColor: '#E6F4F5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  textoBadgeRutas: {
    fontSize: 12,
    fontWeight: '700',
    color: Colores.primario,
  },
  badgePremium: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colores.secundario,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  textoBadgePremium: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  avisoOffline: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  textoAvisoOffline: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: '#9A3412',
    fontWeight: '500',
  },
  cargando: {
    padding: 30,
    alignItems: 'center',
    gap: 10,
  },
  tarjeta: {
    backgroundColor: Colores.tarjeta,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colores.borde,
  },
  cabecera: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  informacion: {
    flex: 1,
  },
  nombre: {
    fontSize: 17,
    fontWeight: 'bold',
    color: Colores.texto,
  },
  descripcion: {
    fontSize: 13,
    color: Colores.textoSuave,
    marginTop: 6,
    lineHeight: 19,
  },
  detalle: {
    fontSize: 12,
    color: Colores.textoSuave,
    marginTop: 6,
    fontWeight: '600',
  },
  etiqueta: {
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  etiquetaPremium: {
    backgroundColor: '#FFF0D9',
  },
  etiquetaGratis: {
    backgroundColor: '#DDF3E8',
  },
  textoEtiqueta: {
    fontSize: 10,
    fontWeight: 'bold',
    color: Colores.texto,
  },
  estado: {
    padding: 10,
    borderRadius: 8,
    marginTop: 12,
  },
  estadoDescargada: {
    backgroundColor: '#DDF3E8',
  },
  estadoBloqueada: {
    backgroundColor: '#FFF0D9',
  },
  estadoDisponible: {
    backgroundColor: '#E5F2F3',
  },
  textoEstado: {
    fontSize: 13,
    fontWeight: 'bold',
    color: Colores.texto,
  },
  botones: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  botonDescargar: {
    flex: 1,
    backgroundColor: Colores.primario,
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  botonEliminar: {
    backgroundColor: '#FCE8E8',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  botonDeshabilitado: {
    opacity: 0.5,
  },
  botonDeshabilitadoSuave: {
    opacity: 0.45,
  },
  botonPresionado: {
    opacity: 0.82,
  },
  textoBoton: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  textoBotonEliminar: {
    color: '#C62828',
    fontSize: 13,
    fontWeight: 'bold',
  },
  filaAvisoPremiumRuta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  avisoPremium: {
    color: '#A56A16',
    fontSize: 12,
  },
  enlaceDesbloquearRuta: {
    color: Colores.primario,
    fontSize: 12,
    fontWeight: '700',
  },
  botonContenido: {
    padding: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  textoContenido: {
    color: Colores.primario,
    fontWeight: 'bold',
    fontSize: 14,
  },
  contenidoOffline: {
    marginTop: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colores.borde,
  },
  tarjetaLugar: {
    marginBottom: 18,
  },
  imagen: {
    width: '100%',
    height: 180,
    borderRadius: 10,
  },
  nombreLugar: {
    fontSize: 17,
    fontWeight: 'bold',
    color: Colores.texto,
    marginTop: 10,
  },
  categoria: {
    color: Colores.primario,
    fontSize: 13,
    marginTop: 4,
  },
  descripcionLugar: {
    color: Colores.textoSuave,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
  },
  coordenadas: {
    color: Colores.textoSuave,
    fontSize: 12,
    marginTop: 5,
  },
  imagenGaleria: {
    width: '100%',
    height: 150,
    borderRadius: 9,
    marginTop: 10,
  },
  mensaje: {
    fontSize: 12,
    color: Colores.primario,
    marginTop: 10,
    fontWeight: '500',
  },
  textoSecundario: {
    color: Colores.textoSuave,
    fontSize: 13,
  },
  textoVacio: {
    color: Colores.textoSuave,
    textAlign: 'center',
    padding: 25,
  },
  bannerPase: {
    backgroundColor: Colores.primario,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  filaBannerSuperior: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  etiquetaMejorValor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colores.secundario,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  textoEtiquetaMejorValor: {
    fontSize: 11,
    fontWeight: '800',
    color: Colores.texto,
  },
  precioBanner: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  badgePaseActivo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#157347',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  textoBadgePaseActivo: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  tituloBanner: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  descripcionBanner: {
    fontSize: 13,
    lineHeight: 19,
    color: '#E6F4F5',
  },
  listaBeneficiosBanner: {
    gap: 6,
    marginVertical: 2,
  },
  filaBeneficioBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  textoBeneficioBanner: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  botonBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colores.secundario,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 4,
  },
  textoBotonBanner: {
    fontSize: 14,
    fontWeight: '800',
    color: Colores.texto,
  },
  contenedorFiltros: {
    gap: 8,
    paddingVertical: 2,
  },
  chipFiltro: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: Colores.tarjeta,
    borderWidth: 1,
    borderColor: Colores.borde,
  },
  chipFiltroActivo: {
    backgroundColor: Colores.primario,
    borderColor: Colores.primario,
  },
  textoChipFiltro: {
    fontSize: 13,
    fontWeight: '600',
    color: Colores.textoSuave,
  },
  textoChipFiltroActivo: {
    color: '#FFFFFF',
  },
  tarjetaPremium: {
    backgroundColor: Colores.tarjeta,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colores.borde,
    gap: 10,
  },
  tarjetaPremiumDestacada: {
    borderColor: Colores.secundario,
    borderWidth: 1.5,
  },
  filaSuperiorPremium: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  iconoPremiumContenedor: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#E6F4F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconoPremiumDestacado: {
    backgroundColor: Colores.secundario,
  },
  infoPremiumCol: {
    flex: 1,
    gap: 3,
  },
  filaTipoYEtiqueta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  tipoPremiumTexto: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: Colores.textoSuave,
  },
  badgeEtiquetaPremium: {
    backgroundColor: '#FEF3E6',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeEtiquetaDestacada: {
    backgroundColor: Colores.secundario,
  },
  textoBadgeEtiquetaPremium: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
  },
  textoBadgeEtiquetaDestacada: {
    color: Colores.texto,
  },
  tituloPremium: {
    fontSize: 15,
    fontWeight: '700',
    color: Colores.texto,
  },
  descripcionPremium: {
    fontSize: 13,
    lineHeight: 19,
    color: Colores.textoSuave,
  },
  filaEtiquetas: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  etiquetaSuave: {
    backgroundColor: Colores.fondo,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colores.borde,
  },
  textoEtiquetaSuave: {
    fontSize: 11,
    fontWeight: '600',
    color: Colores.textoSuave,
  },
  etiquetaValor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E6F4F5',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  textoEtiquetaValor: {
    fontSize: 11,
    fontWeight: '700',
    color: Colores.primario,
  },
  pieTarjetaPremium: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colores.borde,
    gap: 10,
  },
  etiquetaPrecio: {
    fontSize: 11,
    color: Colores.textoSuave,
  },
  precioPremium: {
    fontSize: 18,
    fontWeight: '800',
    color: Colores.texto,
  },
  botonAccionPremium: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colores.primario,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  textoBotonAccionPremium: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  botonDesbloqueado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#E8F7EE',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C3E6CB',
  },
  textoBotonDesbloqueado: {
    fontSize: 13,
    fontWeight: '700',
    color: '#157347',
  },
  fondoModal: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  tarjetaModal: {
    backgroundColor: Colores.tarjeta,
    borderRadius: 18,
    padding: 18,
    gap: 12,
    maxHeight: '85%',
  },
  cuerpoModalScroll: {
    flexGrow: 0,
  },
  cuerpoModalContenido: {
    gap: 12,
  },
  encabezadoModal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeModalPremium: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#E6F4F5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  textoBadgeModalPremium: {
    fontSize: 12,
    fontWeight: '700',
    color: Colores.primario,
  },
  tituloModal: {
    fontSize: 18,
    fontWeight: '800',
    color: Colores.texto,
  },
  descripcionModal: {
    fontSize: 13,
    lineHeight: 20,
    color: Colores.textoSuave,
  },
  subtituloListaModal: {
    fontSize: 13,
    fontWeight: '700',
    color: Colores.texto,
  },
  cajaBeneficiosModal: {
    backgroundColor: Colores.fondo,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colores.borde,
    gap: 8,
  },
  filaBeneficioModal: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  textoBeneficioModal: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: Colores.texto,
  },
  bloqueYaDesbloqueado: {
    gap: 10,
  },
  textoYaDesbloqueado: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#157347',
  },
  bloqueAccionesModal: {
    gap: 10,
  },
  botonModalPrimario: {
    backgroundColor: Colores.primario,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoBotonModalPrimario: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  botonModalSecundario: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Colores.primario,
  },
  textoBotonModalSecundario: {
    fontSize: 13,
    fontWeight: '700',
    color: Colores.primario,
  },
});
