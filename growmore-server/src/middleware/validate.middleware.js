const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

const validate = (rules) => [
  ...rules,
  (req, res, next) => {
    const result = validationResult(req);

    if (result.isEmpty()) {
      return next();
    }

    const details = result.array({ onlyFirstError: true }).map((e) => ({
      field: e.path,
      message: e.msg,
    }));

    return next(ApiError.badRequest('Validation failed', details));
  },
];

module.exports = validate;