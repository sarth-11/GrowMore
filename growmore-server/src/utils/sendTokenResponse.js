const jwt = require('jsonwebtoken');
const env = require('../config/env');

const DAY_IN_MS = 24 * 60 * 60 * 1000;

const signToken = (user) =>
  jwt.sign({ sub: user._id.toString() }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

const cookieOptions = () => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.isProduction ? 'none' : 'lax',
  maxAge: env.jwtCookieExpiresDays * DAY_IN_MS,
  path: '/',
});

const sendTokenResponse = (res, user, statusCode, message) => {
  const token = signToken(user);

  res.cookie('token', token, cookieOptions());

  return res.status(statusCode).json({
    success: true,
    message,
    data: { user: user.toJSON(), token },
  });
};

const clearTokenCookie = (res) => {
  res.clearCookie('token', { ...cookieOptions(), maxAge: 0 });
};

module.exports = { sendTokenResponse, clearTokenCookie };