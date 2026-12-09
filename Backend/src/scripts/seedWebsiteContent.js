import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { Property, Tenant, WebsiteContent } from '../models/index.js';
import { storeWebsiteAssets } from '../services/websiteContent.service.js';
import { ENTITY_STATUS } from '../utils/constants.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendImagesDir = path.resolve(__dirname, '../../../Frontend/src/assets/images');

async function uploadLocalAssetToGridFS(filename, tenantId, propertyId) {
  const fullPath = path.join(frontendImagesDir, filename);
  const buffer = await fs.readFile(fullPath);
  const ext = path.extname(filename).toLowerCase();
  const mimetype = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const [saved] = await storeWebsiteAssets(
    [{ originalname: filename, mimetype, size: buffer.length, buffer }],
    { tenantId, propertyId }
  );
  return saved.url;
}

export async function seedWebsiteContent() {
  await connectDatabase();

  try {
    const properties = await Property.find({
      status: ENTITY_STATUS.ACTIVE,
      isPublished: true,
    }).lean();

    if (!properties.length) {
      console.log('[SEED] No active published properties found.');
      return;
    }

    for (const property of properties) {
      const tenant = await Tenant.findOne({ _id: property.tenantId, status: ENTITY_STATUS.ACTIVE }).lean();
      if (!tenant) continue;

      const existingTypes = new Set(
        await WebsiteContent.distinct('type', {
          tenantId: tenant._id,
          propertyId: property._id,
          status: ENTITY_STATUS.ACTIVE,
        })
      );

      const uploadCache = {};
      const getImage = async (file) => {
        if (!uploadCache[file]) {
          uploadCache[file] = await uploadLocalAssetToGridFS(file, tenant._id, property._id);
        }
        return uploadCache[file];
      };

      const entriesToCreate = [];

      if (!existingTypes.has('BANNER')) {
        const heroUrl = await getImage('hero_royal_palace_jaipur_1796214924065.jpg');
        entriesToCreate.push({
          type: 'BANNER',
          title: property.name,
          subtitle: 'Hero Banner',
          category: 'Hero',
          heading: property.name,
          subheading: 'Book direct for complimentary breakfast & priority courtyard suite upgrades',
          description: property.description || 'Experience timeless architecture, curated dining, and serene sanctuary stays.',
          coverImage: heroUrl,
          desktopImage: heroUrl,
          ctaLabel: 'Reserve Your Suite',
          ctaDestination: '/booking',
          displayOrder: 1,
          isPublished: true,
        });
      }

      if (!existingTypes.has('PAGE')) {
        const aboutImg = await getImage('hero_grand_heritage_mumbai_1796214924811.jpg');
        entriesToCreate.push(
          {
            type: 'PAGE',
            pageKey: 'home',
            title: 'Dining, Wellness & Experiences',
            subtitle: 'Current Offers',
            category: 'The Hotel',
            heading: property.name,
            shortDescription: `Discover dining, wellness and activities offered by ${property.name}.`,
            description: property.description || 'Restored heritage craftsmanship paired with modern luxury comforts.',
            contentBlocks: [
              { heading: '24/7 Concierge', body: 'Dedicated butler & travel desk', image: '' },
              { heading: 'Ayurvedic Spa', body: 'Traditional wellness therapies', image: '' },
              { heading: 'Heritage Dining', body: 'Regional & world cuisine', image: '' },
              { heading: 'Direct Benefits', body: 'Best rate guarantee online', image: '' },
            ],
            displayOrder: 1,
            isPublished: true,
          },
          {
            type: 'PAGE',
            pageKey: 'about',
            title: `About ${property.name}`,
            category: 'Heritage & Architecture',
            heading: `The Story of ${property.name}`,
            shortDescription: 'Architectural grace, warm hospitality, and curated local culture.',
            description: property.description || 'Crafted around tranquil courtyards and sunlit arches, welcoming discerning travellers.',
            coverImage: aboutImg,
            contentBlocks: [
              { heading: 'Royal Craftsmanship', body: 'Hand-carved stone arches, courtyards, and serene water features.' },
              { heading: 'Culinary Lineage', body: 'Heirloom regional recipes prepared with seasonal farm-to-table produce.' },
              { heading: 'Holistic Sanctuary', body: 'Restorative Ayurvedic treatments and private courtyard meditation.' },
            ],
            displayOrder: 2,
            isPublished: true,
          }
        );
      }

      if (!existingTypes.has('DINING')) {
        const diningUrl = await getImage('dining_fine_restaurant_1796214925937.jpg');
        entriesToCreate.push({
          type: 'DINING',
          title: 'Darbar Courtyard Dining',
          subtitle: 'Signature Restaurant',
          category: 'Fine Dining',
          shortDescription: 'Royal regional tasting menus and candlelit courtyard dinners under the stars.',
          description: 'Our flagship dining room celebrates slow-cooked heritage recipes, artisan breads, and curated cellar pairings.',
          cuisineType: 'Royal Indian & Contemporary Continental',
          openingHours: '07:00 AM – 11:00 PM',
          location: 'Main Courtyard Pavilion',
          contact: property.phone || '+91 141 220 4400',
          facilities: ['Courtyard Seating', 'Private Dining Salon', 'Vegetarian & Jain Menus'],
          menuInformation: 'Breakfast buffet, afternoon high tea, and 7-course tasting dinner.',
          coverImage: diningUrl,
          ctaLabel: 'Explore Dining →',
          ctaDestination: '/dining',
          displayOrder: 1,
          isPublished: true,
        });
      }

      if (!existingTypes.has('SPA')) {
        const spaUrl = await getImage('spa_ayurvedic_sanctuary_1796214925973.jpg');
        entriesToCreate.push({
          type: 'SPA',
          title: 'Prana Ayurvedic Sanctuary',
          subtitle: 'Wellness & Spa',
          category: 'Ayurveda & Holistic Care',
          shortDescription: 'Restorative herbal oil therapies, sound healing, and heated hydro-ritual pools.',
          description: 'Guided by resident Ayurvedic physicians, each treatment blends classical botanical oils with tranquil suite ambience.',
          openingHours: '08:00 AM – 09:00 PM',
          location: 'Garden Wing Lower Pavilion',
          facilities: ['Private Therapy Suites', 'Herbal Steam & Sauna', 'Relaxation Courtyard'],
          treatments: [
            { name: 'Abhyanga Royal Oil Ritual', description: 'Warm herbal sesame oil synchronization massage.', durationMinutes: 75, price: 6500 },
            { name: 'Shirodhara Serenity', description: 'Soothing third-eye warm oil flow for deep rest.', durationMinutes: 60, price: 5800 },
          ],
          coverImage: spaUrl,
          ctaLabel: 'Discover Wellness →',
          ctaDestination: '/spa',
          displayOrder: 2,
          isPublished: true,
        });
      }

      if (!existingTypes.has('EXPERIENCE')) {
        const expUrl = await getImage('hero_lakeview_udaipur_1796214923919.jpg');
        entriesToCreate.push({
          type: 'EXPERIENCE',
          title: 'Sunset Heritage Walk & High Tea',
          subtitle: 'Curated Experience',
          category: 'Culture & Heritage',
          shortDescription: 'Private historian-led architectural tour followed by artisan high tea on the terrace.',
          description: 'Trace centuries of craftsmanship across sunlit pavilions and marble colonnades at golden hour.',
          durationMinutes: 90,
          availability: 'Daily at 04:30 PM',
          pricingType: 'FIXED',
          price: 2500,
          coverImage: expUrl,
          ctaLabel: 'View Experiences →',
          ctaDestination: '/experiences',
          displayOrder: 3,
          isPublished: true,
        });
      }

      if (!existingTypes.has('OFFER')) {
        const offerUrl = await getImage('suite_presidential_interior_1796214926045.jpg');
        entriesToCreate.push({
          type: 'OFFER',
          title: 'Royal Weekend Retreat',
          subtitle: 'Direct Booking Privilege',
          category: 'Seasonal Offer',
          shortDescription: 'Stay 2 nights or more and enjoy complimentary breakfast, airport transfer, and late check-out.',
          description: 'Designed for lingering stays with daily artisan breakfast, evening refreshments, and priority suite upgrade subject to availability.',
          terms: 'Valid on direct online reservations. Subject to seasonal availability.',
          coverImage: offerUrl,
          ctaLabel: 'Book This Offer',
          ctaDestination: '/booking',
          displayOrder: 1,
          isPublished: true,
        });
      }

      if (!existingTypes.has('PATRON_NOTE')) {
        entriesToCreate.push(
          {
            type: 'PATRON_NOTE',
            title: 'An Unforgettable Courtyard Sanctuary',
            patronName: 'Aarav & Meera Kapoor',
            rating: 5,
            subtitle: 'Stayed in Royal Palace Suite',
            category: 'Patron Note',
            shortDescription: 'Every detail—from the warm saffron welcome to candlelit dining in the courtyard—felt effortlessly regal.',
            displayOrder: 1,
            isPublished: true,
          },
          {
            type: 'PATRON_NOTE',
            title: 'Timeless Architecture & Attentive Care',
            patronName: 'Vikramaditya Singhania',
            rating: 5,
            subtitle: 'Stayed in Heritage Chamber',
            category: 'Patron Note',
            shortDescription: 'The concierge arranged a private sunset tour and Ayurvedic spa ritual that made our anniversary unforgettable.',
            displayOrder: 2,
            isPublished: true,
          },
          {
            type: 'PATRON_NOTE',
            title: 'Serene Mornings & Culinary Excellence',
            patronName: 'Dr. Ananya Deshmukh',
            rating: 5,
            subtitle: 'Weekend Retreat Guest',
            category: 'Patron Note',
            shortDescription: 'Waking up to courtyard fountains and dining at Darbar was the highlight of our trip.',
            displayOrder: 3,
            isPublished: true,
          }
        );
      }

      if (!existingTypes.has('GALLERY')) {
        const gallerySeeds = [
          { title: 'Palace Facade & Arches', category: 'Architecture', caption: 'Golden-hour view of the sandstone facade and central courtyard.', file: 'hero_royal_palace_jaipur_1796214924065.jpg' },
          { title: 'Presidential Suite Interior', category: 'Suites', caption: 'Hand-crafted canopy four-poster bed and marble salon.', file: 'suite_presidential_interior_1796214926045.jpg' },
          { title: 'Candlelit Heritage Dining', category: 'Dining', caption: 'Evening ambiance inside our signature fine-dining pavilion.', file: 'dining_fine_restaurant_1796214925937.jpg' },
          { title: 'Ayurvedic Spa Pavilion', category: 'Wellness', caption: 'Tranquil treatment sanctuary bathed in warm lantern light.', file: 'spa_ayurvedic_sanctuary_1796214925973.jpg' },
          { title: 'Lakeview Poolside Terrace', category: 'Experiences', caption: 'Reflection pool and sunset colonnade promenade.', file: 'hero_lakeview_udaipur_1796214923919.jpg' },
          { title: 'Grand Heritage Exterior', category: 'Architecture', caption: 'Illuminated domes and ceremonial arrival forecourt.', file: 'hero_grand_heritage_mumbai_1796214924811.jpg' },
        ];
        for (let i = 0; i < gallerySeeds.length; i += 1) {
          const g = gallerySeeds[i];
          const url = await getImage(g.file);
          entriesToCreate.push({
            type: 'GALLERY',
            title: g.title,
            category: g.category,
            shortDescription: g.caption,
            coverImage: url,
            displayOrder: i + 1,
            isPublished: true,
          });
        }
      }

      if (entriesToCreate.length > 0) {
        const now = new Date();
        await WebsiteContent.insertMany(
          entriesToCreate.map((entry) => ({
            ...entry,
            tenantId: tenant._id,
            propertyId: property._id,
            status: ENTITY_STATUS.ACTIVE,
            publishedAt: entry.isPublished ? now : null,
          }))
        );
        console.log(`[SEED] Created ${entriesToCreate.length} WebsiteContent items (with GridFS assets) for ${property.name}.`);
      } else {
        console.log(`[SEED] WebsiteContent already populated for ${property.name}.`);
      }
    }
  } finally {
    await disconnectDatabase();
  }
}

if (env.NODE_ENV !== 'test') {
  seedWebsiteContent()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[SEED ERROR] Failed to seed website content:', err);
      process.exit(1);
    });
}
