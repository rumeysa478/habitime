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

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <SafeAreaProvider>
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
              title: 'Yeni Alışkanlık Ekle',
              headerBackTitle: 'Geri',
            }}
          />
          <Stack.Screen
            name="EditHabit"
            component={EditHabitScreen}
            options={{
              title: 'Alışkanlığı Düzenle',
              headerBackTitle: 'Geri',
            }}
          />
          <Stack.Screen
            name="Profile"
            component={ProfileScreen}
            options={{
              title: 'Profil & Su Hedefi',
              headerBackTitle: 'Geri',
            }}
          />
          <Stack.Screen
            name="Leaderboard"
            component={LeaderboardScreen}
            options={{
              title: 'Haftalık Yarışma & Skor',
              headerBackTitle: 'Geri',
            }}
          />
          <Stack.Screen
            name="WidgetShop"
            component={WidgetShopScreen}
            options={{
              title: 'Yaşayan Maskot Pazarı',
              headerBackTitle: 'Geri',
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
    </SafeAreaProvider>
  );
}
