import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppIcon, type IconName } from "@/components/AppIcon";
import { AccountScreen } from "@/screens/AccountScreen";
import { FavoritesScreen } from "@/screens/FavoritesScreen";
import { HomeScreen } from "@/screens/HomeScreen";
import { ShoppingScreen } from "@/screens/ShoppingScreen";
import { colors, fonts, shadows } from "@/theme/tokens";

import type { MainTabParamList } from "./types";

const Tab = createBottomTabNavigator<MainTabParamList>();

const TAB_ICON: Record<
  keyof MainTabParamList,
  { active: IconName; idle: IconName }
> = {
  Home: { active: "compass", idle: "compass-outline" },
  Favorites: { active: "heart", idle: "heart-outline" },
  Shopping: { active: "basket", idle: "basket-outline" },
  Account: { active: "person", idle: "person-outline" },
};

export function MainTabs() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 4);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelPosition: "below-icon",
        tabBarStyle: [
          styles.tabBar,
          {
            height: 52 + bottomPad,
            paddingTop: 4,
            paddingBottom: bottomPad,
          },
        ],
        tabBarItemStyle: styles.tabItem,
        tabBarLabelStyle: styles.tabLabel,
        tabBarIcon: ({ focused, color }) => {
          const icons = TAB_ICON[route.name];
          return (
            <AppIcon
              name={focused ? icons.active : icons.idle}
              size={20}
              color={color}
            />
          );
        },
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{ title: "Khám phá" }}
      />
      <Tab.Screen
        name="Favorites"
        component={FavoritesScreen}
        options={{ title: "Yêu thích" }}
      />
      <Tab.Screen
        name="Shopping"
        component={ShoppingScreen}
        options={{ title: "Chợ & Tủ" }}
      />
      <Tab.Screen
        name="Account"
        component={AccountScreen}
        options={{ title: "Tài khoản" }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    ...shadows.card,
  },
  tabItem: {
    justifyContent: "center",
    paddingVertical: 0,
  },
  tabLabel: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 14,
    marginTop: 1,
  },
});
