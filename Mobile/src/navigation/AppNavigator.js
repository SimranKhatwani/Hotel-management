import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { colors, typography } from '../theme';
import {
  PasswordToolsScreen,
  RegisterScreen,
  ScopeSelectScreen,
  SignInScreen,
} from '../screens/AuthScreens';
import {
  BookingDetailScreen,
  CustomerHomeScreen,
  ExploreScreen,
  HotelDetailScreen,
  ProfileScreen,
  SuiteSearchResultsScreen,
} from '../screens/CustomerScreens';
import { AdminHomeScreen, AdminModuleScreen, AdminProfileScreen, LoadingScreen } from '../screens/AdminScreens';
import AdminWebsiteCmsScreen from '../screens/AdminWebsiteCmsScreen';
import RoomServiceScreen from '../screens/RoomServiceScreen';

const Root = createNativeStackNavigator();
const Auth = createNativeStackNavigator();
const Customer = createNativeStackNavigator();
const Admin = createNativeStackNavigator();

const headerOptions = {
  headerStyle: { backgroundColor: colors.paper },
  headerTintColor: colors.wine,
  headerTitleStyle: { fontWeight: '700' },
  contentStyle: { backgroundColor: colors.paper },
};

function AuthNavigator() {
  return <Auth.Navigator screenOptions={{ ...headerOptions, headerShown: false }}>
    <Auth.Screen name="SignIn" component={SignInScreen} />
    <Auth.Screen name="Register" component={RegisterScreen} />
    <Auth.Screen name="PasswordTools" component={PasswordToolsScreen} />
  </Auth.Navigator>;
}

function CustomerNavigator() {
  return <Customer.Navigator screenOptions={{ ...headerOptions, headerShown: false }}>
    <Customer.Screen name="CustomerHome" component={CustomerHomeScreen} />
    <Customer.Screen name="Explore" component={ExploreScreen} />
    <Customer.Screen name="SuiteResults" component={SuiteSearchResultsScreen} />
    <Customer.Screen name="HotelDetail" component={HotelDetailScreen} />
    <Customer.Screen name="BookingDetail" component={BookingDetailScreen} />
    <Customer.Screen name="RoomService" component={RoomServiceScreen} />
    <Customer.Screen name="Account" component={ProfileScreen} />
    <Customer.Screen name="PasswordTools" component={PasswordToolsScreen} options={{ headerShown: true, title: 'Account security' }} />
  </Customer.Navigator>;
}

function AdminNavigator() {
  return <Admin.Navigator screenOptions={{ ...headerOptions, headerShown: false }}>
    <Admin.Screen name="AdminHome" component={AdminHomeScreen} options={{ title: 'Operations' }} />
    <Admin.Screen name="AdminModule" component={AdminModuleScreen} options={{ title: 'Hotel operations' }} />
    <Admin.Screen name="AdminWebsiteCms" component={AdminWebsiteCmsScreen} options={{ title: 'Website Management' }} />
    <Admin.Screen name="AdminProfile" component={AdminProfileScreen} options={{ title: 'Profile & settings' }} />
  </Admin.Navigator>;
}

function needsScope(session) {
  if (session?.accountType !== 'TENANT_USER') return false;
  if (!session.activeMembership) return true;
  return (session.activeMembership.assignedBranches || []).length > 1 && !session.activeBranch;
}

export default function AppNavigator() {
  const { session, booting } = useAuth();
  if (booting) return <LoadingScreen />;

  return <NavigationContainer>
    <Root.Navigator screenOptions={{ headerShown: false, ...headerOptions }}>
      {!session && <Root.Screen name="Authentication" component={AuthNavigator} />}
      {session?.accountType === 'CUSTOMER' && <Root.Screen name="CustomerApp" component={CustomerNavigator} />}
      {needsScope(session) && <Root.Screen name="ScopeSelect" component={ScopeSelectScreen} />}
      {session?.accountType === 'TENANT_USER' && !needsScope(session) && <Root.Screen name="StaffApp" component={AdminNavigator} />}
      {session && !['CUSTOMER', 'TENANT_USER'].includes(session.accountType) && <Root.Screen name="Authentication" component={AuthNavigator} />}
    </Root.Navigator>
  </NavigationContainer>;
}
