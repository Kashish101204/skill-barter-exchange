/**
 * Rate limiting is a security control, not a performance one: it caps
 * how fast a single IP can hammer sensitive endpoints, which is the
 * standard mitigation for credential-stuffing and brute-force login
 * attempts that bcrypt's cost factor alone doesn't stop (bcrypt makes
 * each guess slow; rate limiting makes guessing at scale slow too).
 */
const rateLimit = require('express-rate-limit');

// Registration/login: tight limit, because a legitimate user rarely
// needs more than a handful of attempts in 15 minutes, but a credential
// - stuffing script needs thousands.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again in a few minutes.' },
});

// Everything else: generous enough for normal browsing/use, but still
// stops a runaway script or scraper from overwhelming the API.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please slow down.' },
});

module.exports = { authLimiter, apiLimiter };
