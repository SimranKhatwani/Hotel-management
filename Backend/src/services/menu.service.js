import { MenuCategory, MenuItem, MENU_FOOD_TYPES, MENU_SECTIONS, Property, Tenant } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { ENTITY_STATUS } from '../utils/constants.js';
import { emitToProperty } from '../realtime/socket.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../utils/rbacHelpers.js';

function normalizeSection(section) {
  const normalized = String(section || '').trim().toUpperCase();
  if (!['DINING', 'HIGH_TEA', 'POOLSIDE_DINING'].includes(normalized)) {
    throw new ApiError(400, 'Select Dining, High Tea, or Poolside Dining.');
  }
  return normalized;
}

function normalizeStringList(value, fieldName, maxLength = 100) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new ApiError(400, `${fieldName} must be a list.`);
  return value.map((entry) => {
    const text = String(entry || '').trim();
    if (!text || text.length > maxLength) {
      throw new ApiError(400, `${fieldName} entries must be between 1 and ${maxLength} characters.`);
    }
    return text;
  });
}

function normalizeServingOptions(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 20) {
    throw new ApiError(400, 'Add at least one serving size (up to 20).');
  }
  const options = value.map((option, index) => {
    const name = String(option?.name || '').trim();
    const price = Number(option?.price);
    if (!name || name.length > 80 || !Number.isFinite(price) || price < 0) {
      throw new ApiError(400, 'Each serving size needs a name and a valid non-negative price.');
    }
    return {
      ...(option._id ? { _id: option._id } : {}),
      name,
      price: Math.round(price * 100) / 100,
      isDefault: Boolean(option.isDefault),
      isAvailable: option.isAvailable !== false,
      displayOrder: Number.isInteger(Number(option.displayOrder)) && Number(option.displayOrder) >= 0
        ? Number(option.displayOrder)
        : index,
    };
  });
  const defaults = options.filter((option) => option.isDefault);
  if (defaults.length > 1) throw new ApiError(400, 'Only one serving size can be the default.');
  if (defaults.length === 0) options[0].isDefault = true;
  return options;
}

function normalizeCustomizationGroups(value) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length > 30) {
    throw new ApiError(400, 'Customization groups must be a list of up to 30 groups.');
  }
  return value.map((group, groupIndex) => {
    const name = String(group?.name || '').trim();
    const options = Array.isArray(group?.options) ? group.options : [];
    const minSelections = Number(group?.minSelections || 0);
    const maxSelections = Number(group?.maxSelections || 1);
    if (!name || name.length > 100 || options.length > 50) {
      throw new ApiError(400, 'Each customization group needs a name and no more than 50 options.');
    }
    if (
      !Number.isInteger(minSelections)
      || !Number.isInteger(maxSelections)
      || minSelections < 0
      || maxSelections < 1
      || minSelections > maxSelections
      || maxSelections > options.length
      || (group.isRequired && minSelections < 1)
    ) {
      throw new ApiError(400, `Selection limits are invalid for customization group '${name}'.`);
    }
    return {
      ...(group._id ? { _id: group._id } : {}),
      name,
      description: String(group.description || '').trim(),
      isRequired: Boolean(group.isRequired),
      minSelections,
      maxSelections,
      displayOrder: Number.isInteger(Number(group.displayOrder)) && Number(group.displayOrder) >= 0
        ? Number(group.displayOrder)
        : groupIndex,
      options: options.map((option, optionIndex) => {
        const optionName = String(option?.name || '').trim();
        const additionalPrice = Number(option?.additionalPrice || 0);
        if (!optionName || optionName.length > 100 || !Number.isFinite(additionalPrice) || additionalPrice < 0) {
          throw new ApiError(400, `Customization options in '${name}' need a name and valid price.`);
        }
        return {
          ...(option._id ? { _id: option._id } : {}),
          name: optionName,
          description: String(option.description || '').trim(),
          additionalPrice: Math.round(additionalPrice * 100) / 100,
          isAvailable: option.isAvailable !== false,
          displayOrder: Number.isInteger(Number(option.displayOrder)) && Number(option.displayOrder) >= 0
            ? Number(option.displayOrder)
            : optionIndex,
        };
      }),
    };
  });
}

async function assertCategoryInScope({ categoryId, tenantId, propertyId, section }) {
  if (!isValidObjectId(categoryId)) throw new ApiError(400, 'Select a valid menu category.');
  const category = await MenuCategory.findOne({
    _id: categoryId,
    tenantId,
    propertyId,
    section,
    status: ENTITY_STATUS.ACTIVE,
    isArchived: false,
  }).lean();
  if (!category) throw new ApiError(400, 'The selected category is not active in this menu section.');
  return category;
}

export async function listMenuCategories({ tenantId, callerUser, callerRole, membership, query }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId, isArchived: false };
  const branchFilter = await getAccessibleBranchFilter({
    tenantId,
    callerUser,
    callerRole,
    membership,
    requestedPropertyId: query.propertyId || null,
  });
  if (branchFilter !== null) filter.propertyId = branchFilter;
  if (query.section) filter.section = normalizeSection(query.section);
  if (query.status && query.status.toUpperCase() !== 'ALL') filter.status = query.status.toUpperCase();

  const [categories, total] = await Promise.all([
    MenuCategory.find(filter).sort({ section: 1, displayOrder: 1, name: 1 }).skip(skip).limit(limit).lean(),
    MenuCategory.countDocuments(filter),
  ]);
  return { categories, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 } };
}

export async function createMenuCategory({ tenantId, propertyId, payload }) {
  const section = normalizeSection(payload.section);
  const name = String(payload.name || '').trim();
  if (!name || name.length > 100) throw new ApiError(400, 'Menu category name is required and must be 100 characters or fewer.');
  const duplicate = await MenuCategory.findOne({
    tenantId,
    propertyId,
    section,
    name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    isArchived: false,
  }).lean();
  if (duplicate) throw new ApiError(409, `A category named '${name}' already exists in this menu.`);

  const category = await MenuCategory.create({
    tenantId,
    propertyId,
    section,
    name,
    description: String(payload.description || '').trim(),
    displayOrder: Number(payload.displayOrder || 0),
  });
  emitToProperty({ tenantId, propertyId }, 'menu:updated', { categoryId: category._id, section });
  return { category: category.toJSON() };
}

export async function updateMenuCategory({
  categoryId,
  tenantId,
  payload,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(categoryId)) throw new ApiError(400, 'Invalid menu category ID.');
  const category = await MenuCategory.findOne({ _id: categoryId, tenantId, isArchived: false });
  if (!category) throw new ApiError(404, 'Menu category not found.');
  await assertPropertyAccess({ propertyId: category.propertyId, tenantId, callerUser, callerRole, membership });

  if (payload.name !== undefined) {
    const name = String(payload.name).trim();
    if (!name || name.length > 100) throw new ApiError(400, 'Menu category name is required and must be 100 characters or fewer.');
    const duplicate = await MenuCategory.findOne({
      _id: { $ne: category._id },
      tenantId,
      propertyId: category.propertyId,
      section: category.section,
      name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
      isArchived: false,
    }).lean();
    if (duplicate) throw new ApiError(409, `A category named '${name}' already exists in this menu.`);
    category.name = name;
  }
  if (payload.description !== undefined) category.description = String(payload.description).trim();
  if (payload.displayOrder !== undefined) category.displayOrder = Number(payload.displayOrder);
  if (payload.status !== undefined) category.status = String(payload.status).toUpperCase();
  await category.save();
  emitToProperty(
    { tenantId: category.tenantId, propertyId: category.propertyId },
    'menu:updated',
    { categoryId: category._id, section: category.section }
  );
  return { category: category.toJSON() };
}

export async function archiveMenuCategory({
  categoryId,
  tenantId,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(categoryId)) throw new ApiError(400, 'Invalid menu category ID.');
  const category = await MenuCategory.findOne({ _id: categoryId, tenantId, isArchived: false });
  if (!category) throw new ApiError(404, 'Menu category not found.');
  await assertPropertyAccess({ propertyId: category.propertyId, tenantId, callerUser, callerRole, membership });
  const activeItems = await MenuItem.countDocuments({
    tenantId,
    propertyId: category.propertyId,
    categoryId: category._id,
    status: ENTITY_STATUS.ACTIVE,
    isArchived: false,
  });
  if (activeItems > 0) {
    throw new ApiError(409, 'Move or archive the active menu items before archiving this category.');
  }
  category.status = ENTITY_STATUS.INACTIVE;
  category.isArchived = true;
  await category.save();
  emitToProperty(
    { tenantId: category.tenantId, propertyId: category.propertyId },
    'menu:updated',
    { categoryId: category._id, section: category.section }
  );
  return { category: category.toJSON() };
}

export async function listMenuItems({ tenantId, callerUser, callerRole, membership, query }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId };
  const branchFilter = await getAccessibleBranchFilter({
    tenantId,
    callerUser,
    callerRole,
    membership,
    requestedPropertyId: query.propertyId || null,
  });
  if (branchFilter !== null) filter.propertyId = branchFilter;
  if (query.section) filter.section = normalizeSection(query.section);
  if (query.categoryId) {
    if (!isValidObjectId(query.categoryId)) throw new ApiError(400, 'Invalid menu category filter.');
    filter.categoryId = query.categoryId;
  }
  if (query.status && query.status.toUpperCase() !== 'ALL') filter.status = query.status.toUpperCase();
  if (query.isPublished !== undefined) filter.isPublished = query.isPublished === 'true';
  if (query.includeArchived !== 'true') filter.isArchived = false;
  if (query.search) {
    const search = String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.name = { $regex: search, $options: 'i' };
  }
  const [items, total] = await Promise.all([
    MenuItem.find(filter)
      .populate({ path: 'categoryId', select: 'name section displayOrder' })
      .sort({ section: 1, displayOrder: 1, name: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    MenuItem.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 } };
}

export async function createMenuItem({ tenantId, propertyId, payload }) {
  const section = normalizeSection(payload.section);
  await assertCategoryInScope({ categoryId: payload.categoryId, tenantId, propertyId, section });
  const name = String(payload.name || '').trim();
  if (!name || name.length > 160) throw new ApiError(400, 'Dish name is required and must be 160 characters or fewer.');
  const duplicate = await MenuItem.findOne({
    tenantId,
    propertyId,
    section,
    name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    isArchived: false,
  }).lean();
  if (duplicate) throw new ApiError(409, `A dish named '${name}' already exists in this menu.`);

  const servingOptions = normalizeServingOptions(payload.servingOptions);
  const foodType = String(payload.foodType || 'VEGETARIAN').toUpperCase();
  if (!MENU_FOOD_TYPES.includes(foodType)) throw new ApiError(400, 'Select a valid food type.');
  const item = await MenuItem.create({
    tenantId,
    propertyId,
    section,
    categoryId: payload.categoryId,
    name,
    shortDescription: String(payload.shortDescription || '').trim(),
    description: String(payload.description || '').trim(),
    cuisineType: String(payload.cuisineType || '').trim(),
    foodType,
    imageUrl: String(payload.imageUrl || '').trim(),
    ingredients: normalizeStringList(payload.ingredients || [], 'Ingredients'),
    allergens: normalizeStringList(payload.allergens || [], 'Allergens'),
    preparationTimeMinutes: payload.preparationTimeMinutes === '' || payload.preparationTimeMinutes == null
      ? null
      : Number(payload.preparationTimeMinutes),
    spicyLevel: String(payload.spicyLevel || 'NONE').toUpperCase(),
    isChefSpecial: Boolean(payload.isChefSpecial),
    isRecommended: Boolean(payload.isRecommended),
    isNewItem: Boolean(payload.isNewItem),
    allowSpecialInstructions: payload.allowSpecialInstructions !== false,
    servingOptions,
    customizationGroups: normalizeCustomizationGroups(payload.customizationGroups || []),
    isAvailable: payload.isAvailable !== false,
    roomServiceAvailable: Boolean(payload.roomServiceAvailable),
    mealPeriod: payload.mealPeriod ? String(payload.mealPeriod).toUpperCase() : 'ALL_DAY',
    availableFrom: String(payload.availableFrom || '').trim(),
    availableTo: String(payload.availableTo || '').trim(),
    isPublished: Boolean(payload.isPublished),
    displayOrder: Number(payload.displayOrder || 0),
    status: payload.status ? String(payload.status).toUpperCase() : ENTITY_STATUS.ACTIVE,
  });
  emitToProperty({ tenantId, propertyId }, 'menu:updated', { itemId: item._id, section });
  return { item: item.toJSON() };
}

export async function updateMenuItem({
  itemId,
  tenantId,
  payload,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(itemId)) throw new ApiError(400, 'Invalid menu item ID.');
  const item = await MenuItem.findOne({ _id: itemId, tenantId, isArchived: false });
  if (!item) throw new ApiError(404, 'Menu item not found.');
  await assertPropertyAccess({ propertyId: item.propertyId, tenantId, callerUser, callerRole, membership });

  const section = payload.section === undefined ? item.section : normalizeSection(payload.section);
  const categoryId = payload.categoryId === undefined ? item.categoryId : payload.categoryId;
  if (payload.section !== undefined || payload.categoryId !== undefined) {
    await assertCategoryInScope({ categoryId, tenantId, propertyId: item.propertyId, section });
  }
  if (payload.name !== undefined) {
    const name = String(payload.name).trim();
    if (!name || name.length > 160) throw new ApiError(400, 'Dish name is required and must be 160 characters or fewer.');
    const duplicate = await MenuItem.findOne({
      _id: { $ne: item._id },
      tenantId,
      propertyId: item.propertyId,
      section,
      name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
      isArchived: false,
    }).lean();
    if (duplicate) throw new ApiError(409, `A dish named '${name}' already exists in this menu.`);
    item.name = name;
  }
  item.section = section;
  item.categoryId = categoryId;
  for (const field of [
    'shortDescription',
    'description',
    'cuisineType',
    'imageUrl',
    'availableFrom',
    'availableTo',
  ]) {
    if (payload[field] !== undefined) item[field] = String(payload[field] || '').trim();
  }
  if (payload.mealPeriod !== undefined) {
    item.mealPeriod = String(payload.mealPeriod || 'ALL_DAY').toUpperCase();
  }
  if (payload.foodType !== undefined) item.foodType = String(payload.foodType).toUpperCase();
  if (payload.ingredients !== undefined) item.ingredients = normalizeStringList(payload.ingredients, 'Ingredients');
  if (payload.allergens !== undefined) item.allergens = normalizeStringList(payload.allergens, 'Allergens');
  if (payload.preparationTimeMinutes !== undefined) {
    item.preparationTimeMinutes = payload.preparationTimeMinutes === '' || payload.preparationTimeMinutes == null
      ? null
      : Number(payload.preparationTimeMinutes);
  }
  if (payload.spicyLevel !== undefined) item.spicyLevel = String(payload.spicyLevel).toUpperCase();
  for (const field of [
    'isChefSpecial',
    'isRecommended',
    'isNewItem',
    'allowSpecialInstructions',
    'isAvailable',
    'roomServiceAvailable',
    'isPublished',
  ]) {
    if (payload[field] !== undefined) item[field] = Boolean(payload[field]);
  }
  if (payload.servingOptions !== undefined) item.servingOptions = normalizeServingOptions(payload.servingOptions);
  if (payload.customizationGroups !== undefined) {
    item.customizationGroups = normalizeCustomizationGroups(payload.customizationGroups);
  }
  if (payload.displayOrder !== undefined) item.displayOrder = Number(payload.displayOrder);
  if (payload.status !== undefined) item.status = String(payload.status).toUpperCase();
  await item.save();
  await item.populate({ path: 'categoryId', select: 'name section displayOrder' });
  emitToProperty(
    { tenantId: item.tenantId, propertyId: item.propertyId },
    'menu:updated',
    { itemId: item._id, section: item.section }
  );
  return { item: item.toJSON() };
}

export async function archiveMenuItem({
  itemId,
  tenantId,
  callerUser,
  callerRole,
  membership,
  restore = false,
}) {
  if (!isValidObjectId(itemId)) throw new ApiError(400, 'Invalid menu item ID.');
  const item = await MenuItem.findOne({ _id: itemId, tenantId });
  if (!item) throw new ApiError(404, 'Menu item not found.');
  await assertPropertyAccess({ propertyId: item.propertyId, tenantId, callerUser, callerRole, membership });
  if (restore) {
    const category = await MenuCategory.findOne({
      _id: item.categoryId,
      tenantId,
      propertyId: item.propertyId,
      section: item.section,
      status: ENTITY_STATUS.ACTIVE,
      isArchived: false,
    }).lean();
    if (!category) throw new ApiError(409, 'Restore or select an active category before restoring this dish.');
  }
  item.isArchived = !restore;
  if (restore) item.status = ENTITY_STATUS.ACTIVE;
  else {
    item.status = ENTITY_STATUS.INACTIVE;
    item.isPublished = false;
  }
  await item.save();
  emitToProperty(
    { tenantId: item.tenantId, propertyId: item.propertyId },
    'menu:updated',
    { itemId: item._id, section: item.section }
  );
  return { item: item.toJSON() };
}

/**
 * Public published menu reader for Customer Website and Customer Mobile App.
 * Filters strictly to active, published, available categories and items, plus
 * optional roomServiceOnly gating. Never leaks archived or unpublished menu entries.
 */
export async function listPublicMenus({ propertyId, section = null, roomServiceOnly = false }) {
  if (!isValidObjectId(propertyId)) {
    throw new ApiError(400, 'Invalid propertyId format.');
  }

  const property = await Property.findOne({
    _id: propertyId,
    status: ENTITY_STATUS.ACTIVE,
    isPublished: true,
  })
    .select('_id tenantId name hotelName')
    .lean();
  if (!property) {
    throw new ApiError(404, 'Published hotel property not found.');
  }

  const tenant = await Tenant.findOne({
    _id: property.tenantId,
    status: ENTITY_STATUS.ACTIVE,
  })
    .select('_id')
    .lean();
  if (!tenant) {
    throw new ApiError(404, 'Published hotel property not found.');
  }

  const normalizedSection = section ? normalizeSection(section) : null;
  const catFilter = {
    tenantId: property.tenantId,
    propertyId: property._id,
    status: ENTITY_STATUS.ACTIVE,
    isArchived: false,
    ...(normalizedSection ? { section: normalizedSection } : {}),
  };

  const categories = await MenuCategory.find(catFilter)
    .sort({ section: 1, displayOrder: 1, name: 1 })
    .lean();

  const activeCategoryIds = categories.map((c) => c._id);
  const itemFilter = {
    tenantId: property.tenantId,
    propertyId: property._id,
    categoryId: { $in: activeCategoryIds },
    status: ENTITY_STATUS.ACTIVE,
    isArchived: false,
    isPublished: true,
    isAvailable: true,
    ...(normalizedSection ? { section: normalizedSection } : {}),
    ...(roomServiceOnly ? { roomServiceAvailable: true } : {}),
  };

  const rawItems = activeCategoryIds.length
    ? await MenuItem.find(itemFilter)
        .populate({ path: 'categoryId', select: 'name section displayOrder' })
        .sort({ section: 1, displayOrder: 1, name: 1 })
        .lean()
    : [];

  const items = rawItems
    .map((item) => ({
      ...item,
      servingOptions: (item.servingOptions || []).filter((opt) => opt.isAvailable !== false),
      customizationGroups: (item.customizationGroups || [])
        .map((grp) => ({
          ...grp,
          options: (grp.options || []).filter((opt) => opt.isAvailable !== false),
        }))
        .filter((grp) => grp.options.length > 0),
    }))
    .filter((item) => item.servingOptions.length > 0);

  return {
    property,
    sections: MENU_SECTIONS,
    categories,
    items,
  };
}
