import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import HomeScreen from './src/screens/HomeScreen';
import AddHabitScreen from './src/screens/AddHabitScreen';
import EditHabitScreen from './src/screens/EditHabitScreen';
import CameraProofScreen from './src/screens/CameraProofScreen';
import LeaderboardScreen from './src/screens/LeaderboardScreen';
import WidgetShopScreen from './src/screens/WidgetShopScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import THEME from './src/theme/theme';
import { LanguageProvider, useLanguage } from './src/context/LanguageContext';

const Stack = createNativeStackNavigator();

function AppNavigator() {
  const { t } = useLanguage();

  return (
    <NavigationContainer>
      <StatusBar style="dark" />
      <Stack.Navigator
        initialRouteName="Home"
        screenOptions={{
          headerStyle: {
            backgroundColor: THEME.colors.surface,
          },
          headerTintColor: THEME.colors.textPrimary,
          headerTitleStyle: {
            fontWeight: '700',
            fontSize: 17,
            color: THEME.colors.textPrimary,
          },
          headerShadowVisible: true,
          contentStyle: {
            backgroundColor: THEME.colors.canvas,
          },
        }}
      >
        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="AddHabit"
          component={AddHabitScreen}
          options={{
            title: t('nav_add_habit'),
            headerBackTitle: t('nav_back'),
          }}
        />
        <Stack.Screen
          name="EditHabit"
          component={EditHabitScreen}
          options={{
            title: t('nav_edit_habit'),
            headerBackTitle: t('nav_back'),
          }}
        />
        <Stack.Screen
          name="Profile"
          component={ProfileScreen}
          options={{
            title: t('nav_profile'),
            headerBackTitle: t('nav_back'),
          }}
        />
        <Stack.Screen
          name="Leaderboard"
          component={LeaderboardScreen}
          options={{
            title: t('nav_leaderboard'),
            headerBackTitle: t('nav_back'),
          }}
        />
        <Stack.Screen
          name="WidgetShop"
          component={WidgetShopScreen}
          options={{
            title: t('nav_widget_shop'),
            headerBackTitle: t('nav_back'),
          }}
        />
        <Stack.Screen
          name="CameraProof"
          component={CameraProofScreen}
          options={{
            headerShown: false,
            presentation: 'fullScreenModal',
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <AppNavigator />
      </LanguageProvider>
    </SafeAreaProvider>
  );
}
