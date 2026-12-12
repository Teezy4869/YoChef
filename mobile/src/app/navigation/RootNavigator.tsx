import { DefaultTheme, NavigationContainer, type Theme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { useAuth } from "@/features/auth/stores/AuthProvider";
import { SignInScreen } from "@/features/auth/components/SignInScreen";
import { SignUpScreen } from "@/features/auth/components/SignUpScreen";
import { CookingModeScreen } from "@/screens/CookingModeScreen";
import { RecipeDetailScreen } from "@/screens/RecipeDetailScreen";
import { SearchScreen } from "@/screens/SearchScreen";
import { colors, fonts } from "@/theme/tokens";

import type { RootStackParamList } from "./types";
import { MainTabs } from "./MainTabs";

const Stack = createNativeStackNavigator<RootStackParamList>();

const navTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    notification: colors.primary,
  },
};

export function RootNavigator() {
  const { status } = useAuth();

  // Wait for the persisted session so a signed-in user never sees the guest UI flash.
  if (status === "loading") {
    return (
      <View style={styles.splash} testID="auth-loading">
        <ActivityIndicator
          color={colors.primary}
          size="large"
          accessibilityLabel="Đang tải"
        />
      </View>
    );
  }

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenOptions={{
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.primary,
          headerTitleStyle: {
            color: colors.text,
            fontFamily: fonts.semibold,
            fontSize: 17,
          },
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen
          name="Main"
          component={MainTabs}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Search"
          component={SearchScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="RecipeDetail"
          component={RecipeDetailScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="CookingMode"
          component={CookingModeScreen}
          options={{ title: "Chế độ nấu" }}
        />
        {status === "signedOut" ? (
          <Stack.Group screenOptions={{ presentation: "modal" }}>
            <Stack.Screen
              name="SignIn"
              component={SignInScreen}
              options={{ title: "Đăng nhập" }}
            />
            <Stack.Screen
              name="SignUp"
              component={SignUpScreen}
              options={{ title: "Đăng ký" }}
            />
          </Stack.Group>
        ) : null}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
});
