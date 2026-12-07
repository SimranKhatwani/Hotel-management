import { useEffect, useState } from 'react';
import { extractErrorMessage } from './apiClients';
import { publicApi } from './hotelBackendApi';

export function usePublicWebsiteContent(propertyId) {
  const [result, setResult] = useState({
    propertyId: null,
    items: [],
    loading: Boolean(propertyId),
    error: '',
  });

  useEffect(() => {
    if (!propertyId) {
      setResult({ propertyId: null, items: [], loading: false, error: '' });
      return undefined;
    }

    let cancelled = false;
    setResult({ propertyId, items: [], loading: true, error: '' });
    publicApi
      .getWebsiteContent(propertyId)
      .then((response) => {
        if (!cancelled) {
          setResult({ propertyId, items: response?.items || [], loading: false, error: '' });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setResult({
            propertyId,
            items: [],
            loading: false,
            error: extractErrorMessage(error, 'Unable to load this hotel’s website content.'),
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [propertyId]);

  return result.propertyId === propertyId
    ? result
    : { propertyId, items: [], loading: Boolean(propertyId), error: '' };
}
