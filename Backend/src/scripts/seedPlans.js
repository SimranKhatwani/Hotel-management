import { fileURLToPath } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { SubscriptionPlan } from '../models/index.js';
import { BILLING_CYCLES, ENTITY_STATUS } from '../utils/constants.js';

export const DEFAULT_PLANS = [
  {
    planName: 'Starter',
    description: 'Ideal for boutique hotels and single-property operators',
    price: 2999,
    billingCycle: BILLING_CYCLES.MONTHLY,
    branchLimit: 2,
    roomLimit: 50,
    staffLimit: 15,
    features: {
      websiteCms: false,
      restaurantPos: false,
      advancedReports: false,
      coupons: true,
      housekeeping: true,
      multiRoleStaff: true,
      apiAccess: false,
    },
    status: ENTITY_STATUS.ACTIVE,
  },
  {
    planName: 'Growth',
    description: 'Built for multi-branch hospitality groups with growing operations',
    price: 7999,
    billingCycle: BILLING_CYCLES.MONTHLY,
    branchLimit: 5,
    roomLimit: 250,
    staffLimit: 60,
    features: {
      websiteCms: true,
      restaurantPos: false,
      advancedReports: true,
      coupons: true,
      housekeeping: true,
      multiRoleStaff: true,
      apiAccess: true,
    },
    status: ENTITY_STATUS.ACTIVE,
  },
  {
    planName: 'Enterprise',
    description: 'Full-scale SaaS tier for large hotel chains and resorts',
    price: 19999,
    billingCycle: BILLING_CYCLES.MONTHLY,
    branchLimit: 25,
    roomLimit: 2000,
    staffLimit: 500,
    features: {
      websiteCms: true,
      restaurantPos: true,
      advancedReports: true,
      coupons: true,
      housekeeping: true,
      multiRoleStaff: true,
      apiAccess: true,
    },
    status: ENTITY_STATUS.ACTIVE,
  },
];

export async function seedPlans() {
  const ops = DEFAULT_PLANS.map((plan) => ({
    updateOne: {
      filter: { planName: plan.planName },
      update: {
        $set: {
          description: plan.description,
          price: plan.price,
          billingCycle: plan.billingCycle,
          branchLimit: plan.branchLimit,
          roomLimit: plan.roomLimit,
          staffLimit: plan.staffLimit,
          features: plan.features,
          status: plan.status,
        },
        $setOnInsert: {
          planName: plan.planName,
        },
      },
      upsert: true,
    },
  }));

  await SubscriptionPlan.bulkWrite(ops);
  const count = await SubscriptionPlan.countDocuments();
  console.log(`[SEED] Subscription plans synchronized. Total plans in DB: ${count}`);
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirectRun) {
  connectDatabase()
    .then(() => seedPlans())
    .then(() => disconnectDatabase())
    .catch(async (err) => {
      console.error(`[SEED ERROR] Failed to seed plans: ${err.message}`);
      await disconnectDatabase();
      process.exit(1);
    });
}
