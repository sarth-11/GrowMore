const mongoose = require('mongoose');

const STATUSES = ['draft', 'active', 'successful', 'failed', 'cancelled'];

const campaignSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [20, 'Description must be at least 20 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    coverImageUrl: { type: String, default: '', trim: true },
    targetAmount: {
      type: Number,
      required: [true, 'Funding target is required'],
      min: [1, 'Funding target must be at least 1'],
    },
    raisedAmount: {
      type: Number,
      default: 0,
      min: [0, 'Raised amount cannot be negative'],
    },
    backersCount: {
      type: Number,
      default: 0,
      min: [0, 'Backers count cannot be negative'],
    },
    deadline: {
      type: Date,
      required: [true, 'Deadline is required'],
      validate: {
        validator: (value) => value > new Date(),
        message: 'Deadline must be a future date',
      },
    },
    status: {
      type: String,
      enum: { values: STATUSES, message: `Status must be one of: ${STATUSES.join(', ')}` },
      default: 'active',
    },
    // Smallest first pledge the startup accepts. Existing backers can top up
    // with any amount.
    minimumPledge: {
      type: Number,
      default: 1,
      min: [1, 'Minimum investment must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Minimum investment must be a whole number',
      },
    },
    startup: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Startup',
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        delete ret.__v;
        delete ret.id;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

campaignSchema.index({ status: 1, createdAt: -1 });
// Finds a startup's campaigns, and its one live campaign, quickly.
campaignSchema.index({ startup: 1, status: 1, deadline: -1 });

campaignSchema.virtual('percentFunded').get(function getPercentFunded() {
  if (!this.targetAmount) {
    return 0;
  }
  return Math.min(100, Math.round((this.raisedAmount / this.targetAmount) * 100));
});

campaignSchema.virtual('daysLeft').get(function getDaysLeft() {
  const msLeft = this.deadline.getTime() - Date.now();
  return Math.max(0, Math.ceil(msLeft / (24 * 60 * 60 * 1000)));
});

module.exports = mongoose.models.Campaign || mongoose.model('Campaign', campaignSchema);
