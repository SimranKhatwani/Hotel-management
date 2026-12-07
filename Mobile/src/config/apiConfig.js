import Constants from 'expo-constants';

const configuredUrl =
  process.env.EXPO_PUBLIC_API_BASE_URL || Constants.expoConfig?.extra?.apiBaseUrl || '';

export const API_BASE_URL = configuredUrl.replace(/\/$/, '');

export function requireApiUrl() {
  if (!API_BASE_URL) {
    throw new Error('Set EXPO_PUBLIC_API_BASE_URL to your backend URL, including /api.');
  }
  return API_BASE_URL;
}