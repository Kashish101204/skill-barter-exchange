const express = require('express');
const router = express.Router();

const {
  register,
  login,
  refresh,
  logout,
  getMe,
} = require('../controllers/auth.controller');
const { registerValidator, loginValidator } = require('../validators/auth.validators');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth.middleware');

router.post('/register', registerValidator, validate, register);
router.post('/login', loginValidator, validate, login);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/me', protect, getMe);

module.exports = router;
