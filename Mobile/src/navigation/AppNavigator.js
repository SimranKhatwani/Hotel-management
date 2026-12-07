import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme';
import {
  EntryScreen,
  PasswordToolsScreen,
  RegisterScreen,
  ScopeSelectScreen,
  SignInScreen,
} from '../screens/AuthScreens';
import {
  BookingDetailScreen,
  BookingsScreen,
  CustomerHomeScreen,
  ExploreScreen,
  HotelDetailScreen,
  ProfileScreen,
  SavedHotelsScreen,
} from '../screens/CustomerScreens';
import { AdminHomeScreen, AdminModuleScreen, AdminProfileScreen, LoadingScreen } from '../screens/AdminScreens';

const Root = createNativeStackNavigator();
const Auth = createNativeStackNavigator();
const Customer = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();
const Admin = createNativeStackNavigator();

const headerOptions = {
  headerStyle: { backgroundColor: colors.paper },
  headerTintColor: colors.wine,
  headerTitleStyle: { fontWeight: '700' },
  contentStyle: { backgroundColor: colors.paper },
};

function AuthNavigator() {
  return <Auth.Navigator screenOptions={{ ...headerOptions, headerShown: false }}>
    <Auth.Screen name="Entry" component={EntryScreen} />
    <Auth.Screen name="SignIn" component={SignInScreen} />
    <Auth.Screen name="Register" component={RegisterScreen} />
    <Auth.Screen name="PasswordTools" component={PasswordToolsScreen} />
  </Auth.Navigator>;
}

function CustomerTabs() {
  const tabOptions = {
    headerShown: false,
    tabBarActiveTintColor: colors.wine,
    tabBarInactiveTintColor: colors.muted,
    tabBarLabelStyle: { fontSize: 10, fontWeight: '700', marginBottom: 3 },
    tabBarStyle: { height: 62, paddingTop: 7, backgroundColor: colors.white, borderTopColor: colors.line },
  };
  return <Tabs.Navigator screenOptions={tabOptions}>
    <Tabs.Screen name="Home" component={CustomerHomeScreen} />
    <Tabs.Screen name="Explore" component={ExploreScreen} />
    <Tabs.Screen name="My Bookings" component={BookingsScreen} />
    <Tabs.Screen name="Saved" component={SavedHotelsScreen} options={{ tabBarLabel: 'Saved Hotels' }} />
    <Tabs.Screen name="Profile" component={ProfileScreen} />
  </Tabs.Navigator>;
}

function CustomerNavigator() {
  return <Customer.Navigator screenOptions={{ ...headerOptions, headerBackTitle: 'Back' }}>
    <Customer.Screen name="CustomerTabs" component={CustomerTabs} options={{ headerShown: false }} />
    <Customer.Screen name="HotelDetail" component={HotelDetailScreen} options={{ title: 'Hotel details' }} />
    <Customer.Screen name="BookingDetail" component={BookingDetailScreen} options={{ title: 'Booking details' }} />
  </Customer.Navigator>;
}

function AdminNavigator() {
  return <Admin.Navigator screenOptions={{ ...headerOptions, headerBackTitle: 'Dashboard' }}>
    <Admin.Screen name="AdminHome" component={AdminHomeScreen} options={{ title: 'Operations' }} />
    <Admin.Screen name="AdminModule" component={AdminModuleScreen} options={{ title: 'Hotel operations' }} />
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