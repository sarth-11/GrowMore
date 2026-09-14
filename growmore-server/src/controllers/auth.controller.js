const User = require('../models/user.model');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendTokenResponse, clearTokenCookie } = require('../utils/sendTokenResponse');

const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() }).lean();

  if (existing) {
    throw ApiError.conflict('An account with that email already exists');
  }

  const user = await User.create({ name, email, password });

  return sendTokenResponse(res, user, 201, 'Account created successfully');
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findByEmailWithPassword(email);

  if (!user || !(await user.comparePassword(password))) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  if (!user.isActive) {
    throw ApiError.forbidden('This account has been deactivated');
  }

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  user.password = undefined;

  return sendTokenResponse(res, user, 200, 'Logged in successfully');
});

const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate(
    'backedCampaigns',
    'title status targetAmount raisedAmount deadline'
  );

  return res.status(200).json({
    success: true,
    message: 'Profile retrieved successfully',
    data: { user },
  });
});

const updateMe = asyncHandler(async (req, res) => {
  const updates = {};

  if (typeof req.body.name === 'string') {
    updates.name = req.body.name;
  }

  if (typeof req.body.avatarUrl === 'string') {
    updates.avatarUrl = req.body.avatarUrl;
  }

  if (Object.keys(updates).length === 0) {
    throw ApiError.badRequest('No updatable fields were provided');
  }

  const user = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true,
  });

  return res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: { user },
  });
});

const logout = asyncHandler(async (req, res) => {
  clearTokenCookie(res);

  return res.status(200).json({
    success: true,
    message: 'Logged out successfully',
    data: null,
  });
});

module.exports = { register, login, getMe, updateMe, logout };