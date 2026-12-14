import { API_BASE_URL } from '../config/apiConfig';

const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export const hotelImages = {
  jaipur: require('../../assets/images/jaipur-palace.jpg'),
  udaipur: require('../../assets/images/udaipur-lakeview.jpg'),
  mumbai: require('../../assets/images/mumbai-heritage.jpg'),
  suite: require('../../assets/images/presidential-suite.jpg'),
  dining: require('../../assets/images/fine-dining.jpg'),
  spa: require('../../assets/images/spa-sanctuary.jpg'),
};

const localImageByFile = {
  'hero_royal_palace_jaipur_1796214924065.jpg': hotelImages.jaipur,
  'hero_lakeview_udaipur_1796214923919.jpg': hotelImages.udaipur,
  'hero_grand_heritage_mumbai_1796214924811.jpg': hotelImages.mumbai,
  'suite_presidential_interior_1796214926045.jpg': hotelImages.suite,
  'dining_fine_restaurant_1796214925937.jpg': hotelImages.dining,
  'spa_ayurvedic_sanctuary_1796214925973.jpg': hotelImages.spa,
  'paneer-tikka.jpg': require('../../assets/images/food/paneer-tikka.jpg'),
  'murgh-malai-kebab.jpg': require('../../assets/images/food/murgh-malai-kebab.jpg'),
  'dal-bukhara.jpg': require('../../assets/images/food/dal-bukhara.jpg'),
  'truffle-fettuccine.jpg': require('../../assets/images/food/truffle-fettuccine.jpg'),
  'laal-maas.jpg': require('../../assets/images/food/laal-maas.jpg'),
  'gulab-jamun-tart.jpg': require('../../assets/images/food/gulab-jamun-tart.jpg'),
  'saffron-chai.jpg': require('../../assets/images/food/saffron-chai.jpg'),
  'high-tea-stand.jpg': require('../../assets/images/food/high-tea-stand.jpg'),
  'gruyere-tartlet.jpg': require('../../assets/images/food/gruyere-tartlet.jpg'),
  'burrata-pizza.jpg': require('../../assets/images/food/burrata-pizza.jpg'),
  'lotus-stem.jpg': require('../../assets/images/food/lotus-stem.jpg'),
  'watermelon-fizz.jpg': require('../../assets/images/food/watermelon-fizz.jpg'),
};

export function normalizeHotelImage(value) {
  if (typeof value === 'number') return value;
  const image = typeof value === 'string' ? value : value?.url || value?.src || value?.path;
  if (!image) return null;
  const filename = image.split(/[?#]/)[0].split('/').pop();
  if (localImageByFile[filename]) return localImageByFile[filename];
  if (image.startsWith('/public/')) return `${API_BASE_URL}${image}`;
  if (image.startsWith('/api/') || image.startsWith('/uploads/')) return `${API_ORIGIN}${image}`;
  return image;
}

export function getPropertyImage(property, index = 0) {
  const available = [
    ...(Array.isArray(property?.images) ? property.images : []),
    property?.heroImage,
    property?.image,
  ];
  for (const candidate of available) {
    const source = normalizeHotelImage(candidate);
    if (source) return source;
  }

  const location = `${property?.city || ''} ${property?.name || ''} ${property?.hotelName || ''}`.toLowerCase();
  if (location.includes('udaipur') || location.includes('lake')) return hotelImages.udaipur;
  if (location.includes('mumbai')) return hotelImages.mumbai;
  if (location.includes('jaipur')) return hotelImages.jaipur;
  return hotelImages.jaipur;
}

export function getRoomImage(category, index = 0) {
  const images = Array.isArray(category?.images) ? category.images : [];
  for (const candidate of images) {
    const source = normalizeHotelImage(candidate);
    if (source) return source;
  }
  return index % 2 === 0 ? hotelImages.suite : hotelImages.jaipur;
}