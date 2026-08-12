const bcrypt = require('bcrypt');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../utils/jwt');
const userModel = require('../models/user.model');
const refreshTokenModel = require('../models/refreshToken.model');

const SALT_ROUNDS = 12;

// Refresh token is delivered as an httpOnly cookie so client-side JS
// (and therefore XSS) can never read it. The access token, by contrast,
// is short-lived and handed back in the JSON body for the SPA to keep
// in memory and attach as a Bearer header.
const REFRESH_COOKIE_NAME = 'refreshToken';
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function refreshCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production', // HTTPS only in prod
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: REFRESH_COOKIE_MAX_AGE_MS,
    path: '/api/auth', // only sent to auth endpoints
  };
}

async function issueTokensForUser(user, req, res) {
  const accessToken = signAccessToken({ sub: user.id, role: user.role });
  const refreshToken = signRefreshToken({ sub: user.id });

  await refreshTokenModel.storeRefreshToken({
    userId: user.id,
    token: refreshToken,
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip,
    expiresAt: new Date(Date.now() + REFRESH_COOKIE_MAX_AGE_MS),
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, refreshCookieOptions());
  return accessToken;
}

/**
 * POST /api/auth/register
 */
const register = asyncHandler(async (req, res) => {
  const { fullName, email, password } = req.body;

  const existing = await userModel.findUserByEmail(email);
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await userModel.createUser({ fullName, email, passwordHash });

  const accessToken = await issueTokensForUser(user, req, res);

  res.status(201).json({
    success: true,
    message: 'Account created successfully',
    data: {
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        role: user.role,
      },
      accessToken,
    },
  });
});

/**
 * POST /api/auth/login
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await userModel.findUserByEmail(email);
  // Same generic message whether the email doesn't exist or the
  // password is wrong - avoids leaking which emails are registered.
  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (!user.is_active) {
    throw new ApiError(403, 'This account has been deactivated');
  }

  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const accessToken = await issueTokensForUser(user, req, res);

  res.status(200).json({
    success: true,
    message: 'Logged in successfully',
    data: {
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        role: user.role,
      },
      accessToken,
    },
  });
});

/**
 * POST /api/auth/refresh
 * Reads the httpOnly refresh cookie, validates it against the DB
 * (so a revoked/logged-out token can never mint a new access token),
 * and issues a fresh access token. Called silently by the frontend
 * whenever an access token expires.
 */
const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!token) {
    throw new ApiError(401, 'No refresh token provided');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(token);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const stored = await refreshTokenModel.findValidRefreshToken(token);
  if (!stored) {
    throw new ApiError(401, 'Refresh token has been revoked or expired');
  }

  const user = await userModel.findUserById(decoded.sub);
  if (!user || !user.is_active) {
    throw new ApiError(401, 'User no longer exists or is inactive');
  }

  const accessToken = signAccessToken({ sub: user.id, role: user.role });

  res.status(200).json({
    success: true,
    data: { accessToken },
  });
});

/**
 * POST /api/auth/logout
 */
const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  if (token) {
    await refreshTokenModel.revokeRefreshToken(token);
  }
  res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
  res.status(200).json({ success: true, message: 'Logged out successfully' });
});

/**
 * GET /api/auth/me
 * Protected route - proves the `protect` middleware + access token flow works end-to-end.
 */
const getMe = asyncHandler(async (req, res) => {
  const user = await userModel.findUserById(req.user.id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  res.status(200).json({ success: true, data: { user } });
});

module.exports = { register, login, refresh, logout, getMe };
