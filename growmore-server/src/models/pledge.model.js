const mongoose = require('mongoose');

const pledgeSchema = new mongoose.Schema(
  {
    campaign: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      required: true,
    },
    backer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Pledge amount is required'],
      min: [1, 'Pledge amount must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Pledge amount must be a whole number',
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

pledgeSchema.index({ campaign: 1, createdAt: -1 });

module.exports = mongoose.models.Pledge || mongoose.model('Pledge', pledgeSchema);
