import mongoose from 'mongoose';

const bookingRoomSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    propertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
      index: true,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      index: true,
    },
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RoomCategory',
      required: true,
      index: true,
    },
    pricePerNight: {
      type: Number,
      required: true,
      min: 0,
    },
    mealPlan: {
      type: String,
      trim: true,
      default: 'ROOM_ONLY',
    },
    numberOfNights: {
      type: Number,
      required: true,
      min: 1,
    },
    lineTotal: {
      type: Number,
      required: true,
      min: 0,
    },
    nightlyBreakdown: {
      type: [
        {
          date: String,
          rate: Number,
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

bookingRoomSchema.index({ roomId: 1, bookingId: 1 });

export const BookingRoom = mongoose.model('BookingRoom', bookingRoomSchema);
