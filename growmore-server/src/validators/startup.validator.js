const { body } = require('express-validator');
const { INDUSTRIES } = require('../constants/industries');

const textField = (name, label, min, max, { optional = false } = {}) => {
  const chain = optional ? body(name).optional() : body(name);

  return chain
    .trim()
    .notEmpty().withMessage(`${label} is required`)
    .isLength({ min, max }).withMessage(`${label} must be between ${min} and ${max} characters`);
};

const industryField = ({ optional = false } = {}) => {
  const chain = optional ? body('industry').optional() : body('industry');

  return chain
    .trim()
    .notEmpty().withMessage('Industry is required')
    .isIn(INDUSTRIES).withMessage(`Industry must be one of: ${INDUSTRIES.join(', ')}`);
};

const createStartupRules = [
  textField('name', 'Name', 2, 80),
  textField('tagline', 'Tagline', 5, 140),
  textField('description', 'Description', 20, 2000),
  industryField(),
  textField('location', 'Location', 2, 60),
];

const updateStartupRules = [
  textField('name', 'Name', 2, 80, { optional: true }),
  textField('tagline', 'Tagline', 5, 140, { optional: true }),
  textField('description', 'Description', 20, 2000, { optional: true }),
  industryField({ optional: true }),
  textField('location', 'Location', 2, 60, { optional: true }),
];

module.exports = { createStartupRules, updateStartupRules };
