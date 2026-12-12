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

const isDevelopmentBuild = typeof __DEV__ !== 'undefined' && __DEV__;
const configuredUrl =
  process.env.EXPO_PUBLIC_API_URL ||
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  Constants.expoConfig?.extra?.apiBaseUrl;
const developmentUrl = isDevelopmentBuild ? `http://${getDevelopmentHost()}:5000/api` : '';

export function normalizeApiBaseUrl(rawUrl) {
  const value = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!value) return '';
  return `${value.replace(/(?:\/api)+$/i, '')}/api`;
}

export const API_BASE_URL = normalizeApiBaseUrl(configuredUrl || developmentUrl);

export function requireApiUrl() {
  if (!API_BASE_URL) {
    throw new Error('Mobile API URL is missing. Set EXPO_PUBLIC_API_URL and build the app again.');
  }
  if (!/^https?:\/\/[^/]+(?:\/.*)?$/i.test(API_BASE_URL)) {
    throw new Error('EXPO_PUBLIC_API_URL must be an absolute HTTP or HTTPS URL.');
  }
  if (!isDevelopmentBuild && !/^https:\/\//i.test(API_BASE_URL)) {
    throw new Error('Release builds require an HTTPS EXPO_PUBLIC_API_URL.');
  }
  return API_BASE_URL;
}