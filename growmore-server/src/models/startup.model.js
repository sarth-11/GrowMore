const mongoose = require('mongoose');
const { INDUSTRIES } = require('../constants/industries');

const MEMBER_ROLES = ['owner'];

// "  nashik " and "Nashik" must count as one city in the market insights, so
// every write goes through the same tidy-up.
const normaliseLocation = (value) => {
  if (typeof value !== 'string') {
    return value;
  }

  return value
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/(^|[\s-])([a-z])/g, (match, prefix, letter) => prefix + letter.toUpperCase());
};

const memberSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: {
      type: String,
      enum: { values: MEMBER_ROLES, message: `Member role must be one of: ${MEMBER_ROLES.join(', ')}` },
      required: true,
    },
  },
  { _id: false }
);

const startupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    tagline: {
      type: String,
      required: [true, 'Tagline is required'],
      trim: true,
      minlength: [5, 'Tagline must be at least 5 characters'],
      maxlength: [140, 'Tagline cannot exceed 140 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [20, 'Description must be at least 20 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    industry: {
      type: String,
      required: [true, 'Industry is required'],
      enum: {
        values: INDUSTRIES,
        message: `Industry must be one of: ${INDUSTRIES.join(', ')}`,
      },
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      set: normaliseLocation,
      minlength: [2, 'Location must be at least 2 characters'],
      maxlength: [60, 'Location cannot exceed 60 characters'],
    },
    // A list from day one so co-founders can be added later without a migration.
    // For now every startup has exactly one member: its owner.
    members: {
      type: [memberSchema],
      validate: {
        validator: (members) => members.filter((member) => member.role === 'owner').length === 1,
        message: 'A startup must have exactly one owner',
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

startupSchema.index({ 'members.user': 1 });

startupSchema.methods.hasMember = function hasMember(userId, role) {
  return this.members.some(
    (member) => member.user.toString() === userId.toString() && (!role || member.role === role)
  );
};

module.exports = mongoose.models.Startup || mongoose.model('Startup', startupSchema);
