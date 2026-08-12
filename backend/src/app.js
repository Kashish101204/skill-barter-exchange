/**
 * app.js builds and configures the Express application but does NOT
 * start listening on a port - that's server.js's job. Splitting them
 * lets test files `require('./app')` and spin it up with supertest
 * without binding a real port.
 */
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const cookieParser = require('cookie-parser');

const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const skillRoutes = require('./routes/skill.routes');
const barterRequestRoutes = require('./routes/barterRequest.routes');
const reviewRoutes = require('./routes/review.routes');
const notificationRoutes = require('./routes/notification.routes');
const errorHandler = require('./middleware/errorHandler');
const ApiError = require('./utils/ApiError');
const { authLimiter, apiLimiter } = require('./middleware/rateLimiters');

const app = express();

// Railway/most PaaS providers sit behind a reverse proxy; without this,
// express-rate-limit and req.ip would see the proxy's IP for every
// request instead of the real client IP, making per-IP limiting useless.
app.set('trust proxy', 1);

app.use(helmet());
app.use(compression());
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  credentials: true, // required so the browser sends/receives the refresh-token cookie
}));
// 10kb cap: every real payload in this API (skill descriptions, review
// comments, request messages) is capped well under this by validators;
// a large body is either a mistake or an attempted DoS via huge payloads.
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

app.get('/health', (req, res) => {
  res.status(200).json({ success: true, message: 'API is healthy' });
});

app.use('/api/auth/register', authLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api', apiLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/skills', skillRoutes);
app.use('/api/barter-requests', barterRequestRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/notifications', notificationRoutes);

// Anything that falls through to here didn't match a route.
app.use((req, res, next) => {
  next(new ApiError(404, `Route ${req.method} ${req.originalUrl} not found`));
});

// Must be registered last - Express identifies error middleware by arity (4 args).
app.use(errorHandler);

module.exports = app;
