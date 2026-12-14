import { connectDatabase, disconnectDatabase } from '../config/database.js';
import {
  DiningTable,
  MenuCategory,
  MenuItem,
  Property,
} from '../models/index.js';
import { ENTITY_STATUS } from '../utils/constants.js';

const LEGACY_DINING_IMAGE = '/assets/dining_fine_restaurant_1796214925937.jpg';
const LEGACY_SUITE_IMAGE = '/assets/suite_presidential_interior_1796214926045.jpg';

const FOOD_IMAGES = {
  paneerTikka: '/assets/food/paneer-tikka.jpg',
  murghMalai: '/assets/food/murgh-malai-kebab.jpg',
  dalBukhara: '/assets/food/dal-bukhara.jpg',
  trufflePasta: '/assets/food/truffle-fettuccine.jpg',
  laalMaas: '/assets/food/laal-maas.jpg',
  gulabJamun: '/assets/food/gulab-jamun-tart.jpg',
  saffronChai: '/assets/food/saffron-chai.jpg',
  highTeaStand: '/assets/food/high-tea-stand.jpg',
  gruyereTartlet: '/assets/food/gruyere-tartlet.jpg',
  burrataPizza: '/assets/food/burrata-pizza.jpg',
  lotusStem: '/assets/food/lotus-stem.jpg',
  watermelonFizz: '/assets/food/watermelon-fizz.jpg',
};

const MENU_SEED_BLUEPRINT = [
  {
    section: 'DINING',
    categories: [
      {
        name: 'Starters & Appetizers',
        description: 'Tandoor-roasted delicacies and plated royal hors d’oeuvres.',
        displayOrder: 0,
        items: [
          {
            name: 'Chargrilled Paneer Tikka',
            shortDescription: 'Cottage cheese marinated in smoked hung curd, Kashmiri chilli, and carom seeds.',
            description: 'Prepared over glowing charcoal in our clay tandoor with bell peppers, pickled pearl onions, and house mint-coriander chutney.',
            cuisineType: 'Rajasthani / North Indian',
            foodType: 'VEGETARIAN',
            imageUrl: FOOD_IMAGES.paneerTikka,
            ingredients: ['Paneer', 'Hung Curd', 'Kashmiri Chilli', 'Cardamom', 'Bell Peppers'],
            allergens: ['Dairy'],
            preparationTimeMinutes: 18,
            spicyLevel: 'MEDIUM',
            isChefSpecial: true,
            isRecommended: true,
            roomServiceAvailable: true,
            isPublished: true,
            servingOptions: [
              { name: 'Half Plate (4 pcs)', price: 350, isDefault: true, isAvailable: true, displayOrder: 0 },
              { name: 'Full Plate (8 pcs)', price: 600, isDefault: false, isAvailable: true, displayOrder: 1 },
            ],
            customizationGroups: [
              {
                name: 'Accompaniments & Add-ons',
                description: 'Enhance your starter with signature kitchen sides',
                isRequired: false,
                minSelections: 0,
                maxSelections: 2,
                options: [
                  { name: 'Extra Charred Masala Butter', additionalPrice: 60, isAvailable: true, displayOrder: 0 },
                  { name: 'Truffle Garlic Naan Bites', additionalPrice: 140, isAvailable: true, displayOrder: 1 },
                ],
              },
            ],
          },
          {
            name: 'Heritage Murgh Malai Kebab',
            shortDescription: 'Tender chicken supremes in cashew, cardamom, and aged cheddar marinade.',
            description: 'Silky tandoor-seared chicken morsels finished with saffron butter, toasted almonds, and charred lime.',
            cuisineType: 'Royal Mughlai',
            foodType: 'NON_VEGETARIAN',
            imageUrl: FOOD_IMAGES.murghMalai,
            ingredients: ['Chicken Breast', 'Cashew Paste', 'Cream', 'Green Cardamom', 'Saffron'],
            allergens: ['Dairy', 'Tree Nuts'],
            preparationTimeMinutes: 22,
            spicyLevel: 'MILD',
            isChefSpecial: false,
            isRecommended: true,
            roomServiceAvailable: true,
            isPublished: true,
            servingOptions: [
              { name: 'Half Plate (4 pcs)', price: 420, isDefault: true, isAvailable: true, displayOrder: 0 },
              { name: 'Full Plate (8 pcs)', price: 760, isDefault: false, isAvailable: true, displayOrder: 1 },
            ],
            customizationGroups: [
              {
                name: 'Extra Portions',
                isRequired: false,
                minSelections: 0,
                maxSelections: 2,
                options: [
                  { name: 'Extra Mint Labneh Dip', additionalPrice: 80, isAvailable: true, displayOrder: 0 },
                  { name: 'Grilled Pepper Skewers', additionalPrice: 120, isAvailable: true, displayOrder: 1 },
                ],
              },
            ],
          },
        ],
      },
      {
        name: 'Royal Main Course',
        description: 'Slow-simmered heritage curries, artisanal breads, and continental classics.',
        displayOrder: 1,
        items: [
          {
            name: 'Dal Bukhara Aurelia',
            shortDescription: 'Whole black urad lentils simmered overnight over charcoal with farm butter.',
            description: 'Our signature 24-hour slow-cooked black lentil delicacy finished with ginger juliennes, fenugreek, and fresh cream.',
            cuisineType: 'North Indian',
            foodType: 'VEGETARIAN',
            imageUrl: FOOD_IMAGES.dalBukhara,
            ingredients: ['Black Urad Lentils', 'Tomato Puree', 'White Butter', 'Cream', 'Ginger'],
            allergens: ['Dairy'],
            preparationTimeMinutes: 15,
            spicyLevel: 'MILD',
            isChefSpecial: true,
            isRecommended: true,
            roomServiceAvailable: true,
            isPublished: true,
            servingOptions: [
              { name: 'Individual Bowl', price: 480, isDefault: true, isAvailable: true, displayOrder: 0 },
              { name: 'Full Family Handi', price: 820, isDefault: false, isAvailable: true, displayOrder: 1 },
            ],
            customizationGroups: [
              {
                name: 'Bread Pairing',
                isRequired: false,
                minSelections: 0,
                maxSelections: 2,
                options: [
                  { name: 'Steamed Basmati Rice', additionalPrice: 180, isAvailable: true, displayOrder: 0 },
                  { name: 'Butter Garlic Naan (2 pcs)', additionalPrice: 160, isAvailable: true, displayOrder: 1 },
                ],
              },
            ],
          },
          {
            name: 'Truffle Wild Mushroom Fettuccine',
            shortDescription: 'Hand-rolled pasta tossed in roasted porcini emulsion and parmesan crisp.',
            description: 'Silky fettuccine ribbons finished with white truffle oil, sautéed thyme button mushrooms, and 24-month aged Parmigiano.',
            cuisineType: 'Continental',
            foodType: 'VEGETARIAN',
            imageUrl: FOOD_IMAGES.trufflePasta,
            ingredients: ['Fettuccine', 'Porcini Mushrooms', 'Parmesan', 'White Truffle Oil', 'Thyme'],
            allergens: ['Gluten', 'Dairy'],
            preparationTimeMinutes: 20,
            spicyLevel: 'NONE',
            isChefSpecial: false,
            isRecommended: true,
            isNewItem: true,
            roomServiceAvailable: true,
            isPublished: true,
            servingOptions: [
              { name: 'Small', price: 450, isDefault: false, isAvailable: true, displayOrder: 0 },
              { name: 'Medium', price: 650, isDefault: true, isAvailable: true, displayOrder: 1 },
              { name: 'Large', price: 850, isDefault: false, isAvailable: true, displayOrder: 2 },
            ],
            customizationGroups: [
              {
                name: 'Cheese Options',
                isRequired: false,
                minSelections: 0,
                maxSelections: 1,
                options: [
                  { name: 'Regular Parmesan', additionalPrice: 0, isAvailable: true, displayOrder: 0 },
                  { name: 'Extra Burrata & Aged Cheese', additionalPrice: 150, isAvailable: true, displayOrder: 1 },
                ],
              },
              {
                name: 'Side Options',
                isRequired: false,
                minSelections: 0,
                maxSelections: 2,
                options: [
                  { name: 'Herb Garlic Bread', additionalPrice: 150, isAvailable: true, displayOrder: 0 },
                  { name: 'Truffle French Fries', additionalPrice: 180, isAvailable: true, displayOrder: 1 },
                ],
              },
            ],
          },
          {
            name: 'Laal Maas Palace Style',
            shortDescription: 'Traditional Rajasthan fiery mutton curry crafted with Mathania chillies.',
            description: 'Slow-braised lamb morsels infused with hand-pounded Mathania red chillies, smoked cloves, and desi ghee.',
            cuisineType: 'Rajasthani',
            foodType: 'NON_VEGETARIAN',
            imageUrl: FOOD_IMAGES.laalMaas,
            ingredients: ['Mutton', 'Mathania Chilli', 'Desi Ghee', 'Garlic', 'Whole Spices'],
            allergens: ['Dairy'],
            preparationTimeMinutes: 25,
            spicyLevel: 'HOT',
            isChefSpecial: true,
            isRecommended: true,
            roomServiceAvailable: true,
            isPublished: true,
            servingOptions: [
              { name: 'Half Portion', price: 590, isDefault: true, isAvailable: true, displayOrder: 0 },
              { name: 'Full Portion', price: 980, isDefault: false, isAvailable: true, displayOrder: 1 },
            ],
            customizationGroups: [],
          },
        ],
      },
      {
        name: 'Heritage Desserts',
        description: 'Gilded Indian sweets and European patisserie creations.',
        displayOrder: 2,
        items: [
          {
            name: 'Warm Saffron Gulab Jamun Tart',
            shortDescription: 'Cardamom-infused milk dumplings nestled over pistachio rabri.',
            description: 'Served warm with reduced saffron rabri, toasted silver leaf pistachios, and dried rose petals.',
            cuisineType: 'Royal Patisserie',
            foodType: 'VEGETARIAN',
            imageUrl: FOOD_IMAGES.gulabJamun,
            ingredients: ['Khoya', 'Kashmiri Saffron', 'Pistachio', 'Rose Petals'],
            allergens: ['Dairy', 'Gluten', 'Tree Nuts'],
            preparationTimeMinutes: 12,
            spicyLevel: 'NONE',
            isRecommended: true,
            roomServiceAvailable: true,
            isPublished: true,
            servingOptions: [
              { name: 'Single Plating (2 pcs)', price: 320, isDefault: true, isAvailable: true, displayOrder: 0 },
              { name: 'Chef Platter (4 pcs)', price: 560, isDefault: false, isAvailable: true, displayOrder: 1 },
            ],
            customizationGroups: [
              {
                name: 'Finishings',
                isRequired: false,
                minSelections: 0,
                maxSelections: 1,
                options: [
                  { name: 'Vanilla Bean Gelato Scoop', additionalPrice: 120, isAvailable: true, displayOrder: 0 },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    section: 'HIGH_TEA',
    categories: [
      {
        name: 'Artisanal Teas & Coffee',
        description: 'Single-estate Darjeeling first flush, masala chai, and espresso pours.',
        displayOrder: 0,
        items: [
          {
            name: 'Darjeeling First Flush & Saffron Chai',
            shortDescription: 'Whole-leaf estate tea brewed tableside with spiced or floral infusions.',
            description: 'Choose classic royal cardamom-saffron masala chai or delicate Muscatel Darjeeling served in warm bone china.',
            cuisineType: 'Tea Lounge',
            foodType: 'VEGAN',
            imageUrl: FOOD_IMAGES.saffronChai,
            ingredients: ['Darjeeling Tea Leaves', 'Cardamom', 'Saffron', 'Ginger'],
            allergens: [],
            preparationTimeMinutes: 8,
            spicyLevel: 'NONE',
            isChefSpecial: true,
            isRecommended: true,
            roomServiceAvailable: true,
            isPublished: true,
            servingOptions: [
              { name: 'Single Cup', price: 240, isDefault: true, isAvailable: true, displayOrder: 0 },
              { name: 'Royal Pot (Serves 2)', price: 420, isDefault: false, isAvailable: true, displayOrder: 1 },
            ],
            customizationGroups: [
              {
                name: 'Milk Preference',
                isRequired: false,
                minSelections: 0,
                maxSelections: 1,
                options: [
                  { name: 'Regular Dairy Milk', additionalPrice: 0, isAvailable: true, displayOrder: 0 },
                  { name: 'Artisanal Almond / Oat Milk', additionalPrice: 80, isAvailable: true, displayOrder: 1 },
                ],
              },
            ],
          },
          {
            name: 'Courtyard Three-Tier High Tea Stand',
            shortDescription: 'Ribbon cucumber sandwiches, smoked paneer puffs, scones & clotted cream.',
            description: 'Curated afternoon stand featuring savoury brioche pinwheels, freshly baked buttermilk scones, fruit preserves, and macarons.',
            cuisineType: 'High Tea Tradition',
            foodType: 'EGG',
            imageUrl: FOOD_IMAGES.highTeaStand,
            ingredients: ['Brioche', 'English Scones', 'Clotted Cream', 'Macarons', 'Seasonal Berries'],
            allergens: ['Gluten', 'Dairy', 'Eggs'],
            preparationTimeMinutes: 15,
            spicyLevel: 'NONE',
            isChefSpecial: true,
            isRecommended: true,
            roomServiceAvailable: false,
            isPublished: true,
            servingOptions: [
              { name: 'Classic Stand (For 1)', price: 950, isDefault: true, isAvailable: true, displayOrder: 0 },
              { name: 'Grand Palace Stand (For 2)', price: 1750, isDefault: false, isAvailable: true, displayOrder: 1 },
            ],
            customizationGroups: [
              {
                name: 'Dessert Upgrades',
                isRequired: false,
                minSelections: 0,
                maxSelections: 2,
                options: [
                  { name: 'Sparkling Rose Non-Alcoholic Spritz', additionalPrice: 280, isAvailable: true, displayOrder: 0 },
                  { name: 'Extra Scones with Devonshire Cream', additionalPrice: 220, isAvailable: true, displayOrder: 1 },
                ],
              },
            ],
          },
        ],
      },
      {
        name: 'Savouries & Pastries',
        description: 'Pressed finger sandwiches, flaky tea-time puffs, and patisserie bites.',
        displayOrder: 1,
        items: [
          {
            name: 'Caramelized Onion & Aged Gruyère Tartlet',
            shortDescription: 'Crisp shortcrust pastry filled with slow-cooked sweet onions and thyme.',
            description: 'Served warm alongside green herb aioli and microgreens.',
            cuisineType: 'European Bakery',
            foodType: 'VEGETARIAN',
            imageUrl: FOOD_IMAGES.gruyereTartlet,
            ingredients: ['Pastry Flour', 'Gruyère', 'Red Onion', 'Thyme'],
            allergens: ['Gluten', 'Dairy'],
            preparationTimeMinutes: 12,
            spicyLevel: 'NONE',
            isRecommended: true,
            roomServiceAvailable: true,
            isPublished: true,
            servingOptions: [
              { name: 'Pair (2 pcs)', price: 360, isDefault: true, isAvailable: true, displayOrder: 0 },
              { name: 'Tea Tray (4 pcs)', price: 660, isDefault: false, isAvailable: true, displayOrder: 1 },
            ],
            customizationGroups: [],
          },
        ],
      },
    ],
  },
  {
    section: 'POOLSIDE_DINING',
    categories: [
      {
        name: 'Poolside Bites & Wood-Fired Grill',
        description: 'Crisp flatbreads, gourmet sliders, and sunset lounge platters.',
        displayOrder: 0,
        items: [
          {
            name: 'Wood-Fired Burrata & Basil Pizza',
            shortDescription: 'Hand-stretched sourdough crust, San Marzano tomato sauce & fresh burrata.',
            description: 'Blistered in our stone deck oven with cold-pressed olive oil, heirloom cherry tomatoes, and basil pesto.',
            cuisineType: 'Mediterranean',
            foodType: 'VEGETARIAN',
            imageUrl: FOOD_IMAGES.burrataPizza,
            ingredients: ['Sourdough', 'Burrata', 'San Marzano Tomato', 'Basil'],
            allergens: ['Gluten', 'Dairy'],
            preparationTimeMinutes: 16,
            spicyLevel: 'NONE',
            isChefSpecial: true,
            isRecommended: true,
            roomServiceAvailable: true,
            isPublished: true,
            servingOptions: [
              { name: '9" Personal', price: 540, isDefault: true, isAvailable: true, displayOrder: 0 },
              { name: '12" Sharing', price: 790, isDefault: false, isAvailable: true, displayOrder: 1 },
            ],
            customizationGroups: [
              {
                name: 'Extra Toppings & Sides',
                isRequired: false,
                minSelections: 0,
                maxSelections: 2,
                options: [
                  { name: 'Extra Burrata & Mozzarella', additionalPrice: 140, isAvailable: true, displayOrder: 0 },
                  { name: 'Crisp French Fries', additionalPrice: 120, isAvailable: true, displayOrder: 1 },
                ],
              },
            ],
          },
          {
            name: 'Crispy Lotus Stem & Tamarind Glaze',
            shortDescription: 'Wok-tossed crunchy lotus root with toasted sesame and scallion.',
            description: 'Light poolside nibble glazed in tangy tamarind-chilli reduction.',
            cuisineType: 'Pan-Asian Lounge',
            foodType: 'VEGAN',
            imageUrl: FOOD_IMAGES.lotusStem,
            ingredients: ['Lotus Stem', 'Tamarind', 'Sesame', 'Spring Onion', 'Honey-Chilli'],
            allergens: ['Sesame'],
            preparationTimeMinutes: 12,
            spicyLevel: 'MEDIUM',
            isNewItem: true,
            roomServiceAvailable: true,
            isPublished: true,
            servingOptions: [
              { name: 'Half Plate', price: 320, isDefault: true, isAvailable: true, displayOrder: 0 },
              { name: 'Full Lounge Bowl', price: 520, isDefault: false, isAvailable: true, displayOrder: 1 },
            ],
            customizationGroups: [],
          },
        ],
      },
      {
        name: 'Cooling Mocktails & Sunset Coolers',
        description: 'Fresh-pressed botanical coolers and poolside tropical blends.',
        displayOrder: 1,
        items: [
          {
            name: 'Watermelon Mint & Rose Fizz',
            shortDescription: 'Cold-pressed sweet melon shaken with crushed mint and pink rock salt.',
            description: 'Chilled botanical mocktail topped with sparkling mineral water and garden mint.',
            cuisineType: 'Craft Mocktails',
            foodType: 'VEGAN',
            imageUrl: FOOD_IMAGES.watermelonFizz,
            ingredients: ['Fresh Watermelon', 'Garden Mint', 'Lime', 'Rosewater'],
            allergens: [],
            preparationTimeMinutes: 6,
            spicyLevel: 'NONE',
            isRecommended: true,
            roomServiceAvailable: true,
            isPublished: true,
            servingOptions: [
              { name: 'Tall Glass (350ml)', price: 260, isDefault: true, isAvailable: true, displayOrder: 0 },
              { name: 'Poolside Pitcher (1L)', price: 680, isDefault: false, isAvailable: true, displayOrder: 1 },
            ],
            customizationGroups: [],
          },
        ],
      },
    ],
  },
];

const TABLE_BLUEPRINTS = [
  { section: 'DINING', tableNumber: 'T-01', tableName: 'Maharaja Alcove 1', capacity: 4, locationLabel: 'Main Dining Hall' },
  { section: 'DINING', tableNumber: 'T-02', tableName: 'Maharaja Alcove 2', capacity: 4, locationLabel: 'Main Dining Hall' },
  { section: 'DINING', tableNumber: 'T-03', tableName: 'Royal Courtyard Table', capacity: 6, locationLabel: 'Verandah' },
  { section: 'DINING', tableNumber: 'T-04', tableName: 'Grand Family Salon', capacity: 8, locationLabel: 'Private Dining' },
  { section: 'HIGH_TEA', tableNumber: 'HT-01', tableName: 'Fountain Tea Gazebo', capacity: 4, locationLabel: 'Garden Lawn' },
  { section: 'HIGH_TEA', tableNumber: 'HT-02', tableName: 'Peacock Terrace Table', capacity: 2, locationLabel: 'Upper Terrace' },
  { section: 'HIGH_TEA', tableNumber: 'HT-03', tableName: 'Rose Conservatory', capacity: 6, locationLabel: 'Lounge Atrium' },
  { section: 'POOLSIDE_DINING', tableNumber: 'PS-01', tableName: 'Cabana Deck 1', capacity: 4, locationLabel: 'Infinity Poolside' },
  { section: 'POOLSIDE_DINING', tableNumber: 'PS-02', tableName: 'Cabana Deck 2', capacity: 4, locationLabel: 'Infinity Poolside' },
  { section: 'POOLSIDE_DINING', tableNumber: 'PS-03', tableName: 'Sunset Lounge Table', capacity: 6, locationLabel: 'Waterfront Deck' },
];

export async function seedMenus() {
  const properties = await Property.find({ status: ENTITY_STATUS.ACTIVE }).lean();
  let categoriesCreated = 0;
  let itemsCreated = 0;
  let tablesCreated = 0;

  for (const property of properties) {
    for (const tableSpec of TABLE_BLUEPRINTS) {
      const existingTable = await DiningTable.findOne({
        propertyId: property._id,
        section: tableSpec.section,
        tableNumber: tableSpec.tableNumber,
      }).lean();
      if (!existingTable) {
        await DiningTable.create({
          tenantId: property.tenantId,
          propertyId: property._id,
          ...tableSpec,
          isAvailable: true,
          status: ENTITY_STATUS.ACTIVE,
        });
        tablesCreated += 1;
      }
    }

    for (const sectionSpec of MENU_SEED_BLUEPRINT) {
      for (const catSpec of sectionSpec.categories) {
        let category = await MenuCategory.findOne({
          propertyId: property._id,
          section: sectionSpec.section,
          name: catSpec.name,
          isArchived: false,
        });

        if (!category) {
          category = await MenuCategory.create({
            tenantId: property.tenantId,
            propertyId: property._id,
            section: sectionSpec.section,
            name: catSpec.name,
            description: catSpec.description,
            displayOrder: catSpec.displayOrder,
            status: ENTITY_STATUS.ACTIVE,
          });
          categoriesCreated += 1;
        }

        for (let idx = 0; idx < catSpec.items.length; idx += 1) {
          const itemSpec = catSpec.items[idx];
          const existingItem = await MenuItem.findOne({
            propertyId: property._id,
            section: sectionSpec.section,
            name: itemSpec.name,
            isArchived: false,
          });

          if (!existingItem) {
            await MenuItem.create({
              tenantId: property.tenantId,
              propertyId: property._id,
              section: sectionSpec.section,
              categoryId: category._id,
              name: itemSpec.name,
              shortDescription: itemSpec.shortDescription,
              description: itemSpec.description,
              cuisineType: itemSpec.cuisineType,
              foodType: itemSpec.foodType,
              imageUrl: itemSpec.imageUrl,
              ingredients: itemSpec.ingredients || [],
              allergens: itemSpec.allergens || [],
              preparationTimeMinutes: itemSpec.preparationTimeMinutes ?? 15,
              spicyLevel: itemSpec.spicyLevel || 'NONE',
              isChefSpecial: Boolean(itemSpec.isChefSpecial),
              isRecommended: Boolean(itemSpec.isRecommended),
              isNewItem: Boolean(itemSpec.isNewItem),
              allowSpecialInstructions: true,
              servingOptions: itemSpec.servingOptions,
              customizationGroups: itemSpec.customizationGroups || [],
              isAvailable: true,
              roomServiceAvailable: Boolean(itemSpec.roomServiceAvailable),
              isPublished: itemSpec.isPublished !== false,
              displayOrder: idx,
              status: ENTITY_STATUS.ACTIVE,
            });
            itemsCreated += 1;
          } else if (
            !existingItem.imageUrl ||
            existingItem.imageUrl === LEGACY_DINING_IMAGE ||
            existingItem.imageUrl === LEGACY_SUITE_IMAGE
          ) {
            existingItem.imageUrl = itemSpec.imageUrl;
            await existingItem.save();
          }
        }
      }
    }
  }

  console.log(
    `[SEED] Menus synced across ${properties.length} properties (${categoriesCreated} categories, ${itemsCreated} items, ${tablesCreated} tables created).`
  );
  return { properties: properties.length, categoriesCreated, itemsCreated, tablesCreated };
}

if (process.argv[1] && process.argv[1].endsWith('seedMenus.js')) {
  (async () => {
    try {
      await connectDatabase();
      await seedMenus();
    } finally {
      await disconnectDatabase();
    }
  })().catch((err) => {
    console.error(`[SEED ERROR] ${err.message}`);
    process.exit(1);
  });
}
