const { body } = require('express-validator');

const MAX_PLEDGE = 10000000;

const createPledgeRules = [
  body('amount')
    .notEmpty().withMessage('Pledge amount is required')
    .isInt({ min: 1, max: MAX_PLEDGE })
    .withMessage('Pledge amount must be a whole number between ₹1 and ₹1,00,00,000')
    .toInt(),
];

module.exports = { createPledgeRules };
