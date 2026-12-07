import 'react-native-gesture-handler';
import React from 'react';
import { Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import AppNavigator from './src/navigation/AppNavigator';
import { colors } from './src/theme';

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    CormorantGaramond: require('./assets/fonts/CormorantGaramond-Regular.ttf'),
    PlayfairDisplay: require('./assets/fonts/PlayfairDisplay-Medium.ttf'),
    PlusJakartaSans: require('./assets/fonts/PlusJakartaSans-Regular.ttf'),
    PlusJakartaSansSemiBold: require('./assets/fonts/PlusJakartaSans-SemiBold.ttf'),
    PlusJakartaSansBold: require('./assets/fonts/PlusJakartaSans-Bold.ttf'),
  });

  if (!fontsLoaded && !fontError) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper }}>
      <Text style={{ color: colors.wine, fontFamily: 'serif', fontSize: 28 }}>Aurelia Palaces</Text>
      <Text style={{ color: colors.brass, fontSize: 9, fontWeight: '700', letterSpacing: 2, marginTop: 4 }}>HOTEL COLLECTION</Text>
    </View>;
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <AppNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}