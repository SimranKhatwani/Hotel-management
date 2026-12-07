import jaipurHero from '../assets/images/hero_royal_palace_jaipur_1796214924065.jpg';
import udaipurHero from '../assets/images/hero_lakeview_udaipur_1796214923919.jpg';
import mumbaiHero from '../assets/images/hero_grand_heritage_mumbai_1796214924811.jpg';
import suiteInterior from '../assets/images/suite_presidential_interior_1796214926045.jpg';
import fineDining from '../assets/images/dining_fine_restaurant_1796214925937.jpg';
import spaSanctuary from '../assets/images/spa_ayurvedic_sanctuary_1796214925973.jpg';

export const IMAGES = {
  jaipurHero,
  udaipurHero,
  mumbaiHero,
  suiteInterior,
  fineDining,
  spaSanctuary,
};

export const HOTEL_GALLERY_DEFAULTS = [
  { url: IMAGES.jaipurHero, caption: 'Hotel Architecture', category: 'Architecture' },
  { url: IMAGES.suiteInterior, caption: 'Suite Interior', category: 'Suites' },
  { url: IMAGES.fineDining, caption: 'Dining', category: 'Dining' },
  { url: IMAGES.spaSanctuary, caption: 'Wellness', category: 'Wellness' },
  { url: IMAGES.udaipurHero, caption: 'Poolside', category: 'Experiences' },
  { url: IMAGES.mumbaiHero, caption: 'Hotel Exterior', category: 'Architecture' },
];
