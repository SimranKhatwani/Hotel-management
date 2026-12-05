import { useEffect, useState } from 'react';
import { publicApi } from './hotelBackendApi';

export function usePublicAvailability({
  propertyId,
  checkIn,
  checkOut,
  adults = 1,
  numberOfRooms = 1,
}) {
  const [availability, setAvailability] = useState({
    loading: false,
    categoriesById: {},
  });

  useEffect(() => {
    if (!propertyId || !checkIn || !checkOut || checkOut <= checkIn) {
      setAvailability({ loading: false, categoriesById: {} });
      return;
    }

    let cancelled = false;
    setAvailability((prev) => ({ ...prev, loading: true }));

    publicApi
      .getAvailability(propertyId, {
        checkIn,
        checkOut,
        adults: Number(adults || 1),
        numberOfRooms: Number(numberOfRooms || 1),
      })
      .then((res) => {
        if (cancelled) return;
        const map = {};
        for (const item of res?.categories || []) {
          const catId = item.category?._id;
          if (catId) {
            map[catId] = item;
          }
        }
        setAvailability({ loading: false, categoriesById: map });
      })
      .catch(() => {
        if (!cancelled) {
          setAvailability({ loading: false, categoriesById: {} });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [propertyId, checkIn, checkOut, adults, numberOfRooms]);

  return availability;
}
