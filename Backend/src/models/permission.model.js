import mongoose from 'mongoose';

const permissionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Permission name is required'],
      trim: true,
    },
    code: {
      type: String,
      required: [true, 'Permission code is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    module: {
      type: String,
      required: [true, 'Permission module is required'],
      lowercase: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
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

export const Permission = mongoose.model('Permission', permissionSchema);
