const { body } = require('express-validator');

const createCampaignRules = [
  body('title')
    .trim()
    .notEmpty().withMessage('Title is required')
    .isLength({ min: 5, max: 120 }).withMessage('Title must be between 5 and 120 characters'),
  body('description')
    .trim()
    .notEmpty().withMessage('Description is required')
    .isLength({ min: 20, max: 2000 })
    .withMessage('Description must be between 20 and 2000 characters'),
  body('targetAmount')
    .notEmpty().withMessage('Funding target is required')
    .isFloat({ min: 1 }).withMessage('Funding target must be a number of at least 1')
    .toFloat(),
  body('minimumPledge')
    .optional()
    .isInt({ min: 1 }).withMessage('Minimum investment must be a whole number of at least 1')
    .bail()
    .custom((value, { req }) => Number(value) <= Number(req.body.targetAmount))
    .withMessage('Minimum investment cannot be more than the funding target')
    .toInt(),
  body('deadline')
    .notEmpty().withMessage('Deadline is required')
    .isISO8601().withMessage('Deadline must be a valid date')
    .custom((value) => new Date(value) > new Date())
    .withMessage('Deadline must be a future date')
    .toDate(),
  body('coverImageUrl')
    .optional({ values: 'falsy' })
    .trim()
    .isURL({ require_protocol: true }).withMessage('Cover image must be a valid URL'),
];

module.exports = { createCampaignRules };
