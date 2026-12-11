import React from 'react';
import { Text } from 'react-native';
import { CalendarDays, Heart, House, Search, UserRound } from 'lucide-react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { colors, typography } from '../theme';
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
  SuiteSearchResultsScreen,
} from '../screens/CustomerScreens';
import { AdminHomeScreen, AdminModuleScreen, AdminProfileScreen, LoadingScreen } from '../screens/AdminScreens';
import AdminWebsiteCmsScreen from '../screens/AdminWebsiteCmsScreen';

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
  const { unreadNotifications } = useAuth();
  const icons = { Home: House, Explore: Search, 'My Bookings': CalendarDays, Saved: Heart, Profile: UserRound };
  const tabOptions = {
    headerShown: false,
    tabBarActiveTintColor: colors.wine,
    tabBarInactiveTintColor: colors.muted,
    tabBarLabelStyle: { fontFamily: typography.sansStrong, fontSize: 9, fontWeight: '600', marginBottom: 5 },
    tabBarIconStyle: { height: 24 },
    tabBarStyle: { height: 68, maxWidth: 560, width: '100%', alignSelf: 'center', paddingTop: 6, backgroundColor: colors.white, borderTopColor: colors.line, borderTopWidth: 1, elevation: 8 },
  };
  return <Tabs.Navigator screenOptions={tabOptions}>
    {Object.entries({ Home: CustomerHomeScreen, Explore: ExploreScreen, 'My Bookings': BookingsScreen, Saved: SavedHotelsScreen, Profile: ProfileScreen }).map(([name, component]) => {
      const Icon = icons[name];
      return <Tabs.Screen key={name} name={name} component={component} options={{
        tabBarLabel: name === 'Saved' ? 'Saved Hotels' : name,
        tabBarBadge: name === 'Profile' && unreadNotifications > 0 ? unreadNotifications : undefined,
        tabBarIcon: ({ focused, color }) => <Icon color={color} size={19} strokeWidth={focused ? 2.2 : 1.8} />,
      }} />;
    })}
  </Tabs.Navigator>;
}

function CustomerNavigator() {
  return <Customer.Navigator screenOptions={{ ...headerOptions, headerBackTitle: 'Back' }}>
    <Customer.Screen name="CustomerTabs" component={CustomerTabs} options={{ headerShown: false }} />
    <Customer.Screen name="SuiteResults" component={SuiteSearchResultsScreen} options={{ title: 'Palace Suites & Rooms' }} />
    <Customer.Screen name="HotelDetail" component={HotelDetailScreen} options={{ title: 'Hotel details' }} />
    <Customer.Screen name="BookingDetail" component={BookingDetailScreen} options={{ title: 'Booking details' }} />
    <Customer.Screen name="PasswordTools" component={PasswordToolsScreen} options={{ title: 'Account security' }} />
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