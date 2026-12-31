const express = require('express');
const ctrl = require('../controllers/notificationController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);
router.get('/', ctrl.listNotifications);
router.post('/read-all', ctrl.readAll);
router.patch('/:id/read', ctrl.readOne);

module.exports = router;
