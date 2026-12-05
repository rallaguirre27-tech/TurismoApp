import { Ionicons } from "@expo/vector-icons";
import { Tabs, useRouter } from "expo-router";
import { Pressable } from "react-native";

import { Colores } from "../../constants/colores";

export default function TabsLayout() {
  const router = useRouter();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colores.primario,
        tabBarInactiveTintColor: Colores.textoSuave,
        headerStyle: { backgroundColor: Colores.primario },
        headerTintColor: "#FFFFFF",
        // Botón "Cerrar sesión": aparece en el encabezado de todas las pestañas
        // TODO: cuando haya auth real, cerrar también la sesión aquí antes de navegar
        headerRight: () => (
          <Pressable
            onPress={() => router.replace("/login")}
            hitSlop={10}
            style={{ marginRight: 16 }}
            accessibilityRole="button"
            accessibilityLabel="Cerrar sesión"
          >
            <Ionicons name="log-out-outline" size={24} color="#FFFFFF" />
          </Pressable>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Inicio",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="mapa"
        options={{
          title: "Mapa",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="map" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="comercios"
        options={{
          title: "Comercios",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="storefront" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="descargas"
        options={{
          title: "Descargas",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="download" size={size} color={color as string} />
          ),
        }}
      />
      {/* Pestaña independiente de pago Premium */}
      <Tabs.Screen
        name="premium"
        options={{
          title: "Premium",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="diamond" size={size} color={color as string} />
          ),
        }}
      />
      {/* Favoritos no es parte de las 5 historias: queda oculta, sin pestaña. */}
      <Tabs.Screen name="favoritos" options={{ href: null }} />
    </Tabs>
  );
}
