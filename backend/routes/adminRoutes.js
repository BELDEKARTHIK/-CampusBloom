const express = require('express');
const router = express.Router();
const admin = require('../controllers/adminController');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);

// ---------- Admin-only ----------
router.get('/overview', requireRole('admin'), admin.getPlatformStats);
router.get('/users', requireRole('admin'), admin.listUsers);
router.patch('/users/:userId/active', requireRole('admin'), admin.setUserActive);
router.get('/audit-logs', requireRole('admin'), admin.getAuditLogs);
router.post('/events', requireRole('admin'), admin.createCampusEvent);
router.post('/resources', requireRole('admin'), admin.createResource);

// ---------- Counselor + Admin ----------
router.post('/availability', requireRole('counselor', 'admin'), admin.addAvailability);
router.get('/appointments', requireRole('counselor', 'admin'), admin.myAppointmentsAsCounselor);
router.get('/wellness-trend', requireRole('counselor', 'admin'), admin.getCohortWellnessTrend);

module.exports = router;
