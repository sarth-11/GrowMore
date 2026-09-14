const Startup = require('../models/startup.model');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const loadStartup = asyncHandler(async (req, res, next) => {
  const startup = await Startup.findById(req.params.id);

  if (!startup) {
    throw ApiError.notFound('Startup not found');
  }

  req.startup = startup;
  return next();
});

// Permissions come from the caller's membership of this startup, not from a
// role stored on their account. Must run after `protect` and `loadStartup`.
const requireStartupRole = (...roles) => (req, res, next) => {
  const allowed = roles.some((role) => req.startup.hasMember(req.user._id, role));

  if (!allowed) {
    return next(ApiError.forbidden('You do not have permission to manage this startup'));
  }

  return next();
};

module.exports = { loadStartup, requireStartupRole };
