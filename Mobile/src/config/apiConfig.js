import Constants from 'expo-constants';
import { Platform } from 'react-native';

function getDevelopmentHost() {
  const expoHost = Constants.expoConfig?.hostUri || Constants.expoGoConfig?.debuggerHost || '';
  const parsedExpoHost = expoHost.replace(/^[a-z]+:\/\//i, '').split('/')[0].split(':')[0];
  if (parsedExpoHost && !['localhost', '127.0.0.1'].includes(parsedExpoHost)) return parsedExpoHost;

  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.hostname;
  if (Platform.OS === 'android') return '10.0.2.2';
  return parsedExpoHost || 'localhost';
}

const configuredUrl = process.env.EXPO_PUBLIC_API_BASE_URL || Constants.expoConfig?.extra?.apiBaseUrl;
const developmentUrl = `http://${getDevelopmentHost()}:5000/api`;

export const API_BASE_URL = (configuredUrl || developmentUrl).replace(/\/$/, '');

export function requireApiUrl() {
  return API_BASE_URL;
}