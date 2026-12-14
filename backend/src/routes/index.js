const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const auth = require('../controllers/authController');
const admin = require('../controllers/adminController');
const stores = require('../controllers/storeController');
const ratings = require('../controllers/ratingController');
const owner = require('../controllers/ownerController');

const router = Router();

const anyUser = [authenticate];
const normalUser = [authenticate, authorize('user')];
const administrator = [authenticate, authorize('admin')];
const storeOwner = [authenticate, authorize('owner')];

// Authentication (public register/login; the rest need a session)
router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);
router.get('/auth/me', ...anyUser, auth.me);
router.put('/auth/password', ...anyUser, auth.updatePassword);

// Normal user
router.get('/stores', ...normalUser, stores.listStoresForUser);
router.post('/ratings', ...normalUser, ratings.submitRating);
router.put('/ratings/:storeId', ...normalUser, ratings.updateRating);

// System administrator
router.get('/admin/dashboard', ...administrator, admin.getDashboard);
router.route('/admin/users')
  .get(...administrator, admin.listUsers)
  .post(...administrator, admin.createUser);
router.get('/admin/users/:id', ...administrator, admin.getUser);
router.route('/admin/stores')
  .get(...administrator, admin.listStores)
  .post(...administrator, admin.createStore);
router.get('/admin/stores/:id/ratings', ...administrator, admin.getStoreRatings);

// Store owner
router.get('/owner/dashboard', ...storeOwner, owner.getDashboard);

module.exports = router;
