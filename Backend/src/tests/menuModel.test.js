import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MenuCategory, MenuItem } from '../models/index.js';

const tenantId = new mongoose.Types.ObjectId();
const propertyId = new mongoose.Types.ObjectId();
const categoryId = new mongoose.Types.ObjectId();

function createMenuItem(overrides = {}) {
  return new MenuItem({
    tenantId,
    propertyId,
    categoryId,
    section: 'DINING',
    name: 'Paneer Tikka',
    servingOptions: [
      { name: 'Half Plate', price: 350, isDefault: true },
      { name: 'Full Plate', price: 600 },
    ],
    ...overrides,
  });
}

test('menu item accepts multiple priced serving sizes with one default', async () => {
  await createMenuItem().validate();
});

test('menu item rejects serving sizes without exactly one default', async () => {
  const item = createMenuItem({
    servingOptions: [
      { name: 'Half Plate', price: 350 },
      { name: 'Full Plate', price: 600 },
    ],
  });
  await assert.rejects(item.validate(), (error) => Boolean(error.errors.servingOptions));
});

test('menu item rejects an unsupported section', async () => {
  const item = createMenuItem({ section: 'BREAKFAST' });
  await assert.rejects(item.validate(), (error) => Boolean(error.errors.section));
});

test('menu category is scoped to one supported section', async () => {
  const category = new MenuCategory({
    tenantId,
    propertyId,
    section: 'HIGH_TEA',
    name: 'Savouries',
  });
  await category.validate();
  category.section = 'ROOM_SERVICE';
  await assert.rejects(category.validate(), (error) => Boolean(error.errors.section));
});
