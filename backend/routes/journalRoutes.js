const express = require('express');
const router = express.Router();
const journalController = require('../controllers/journalController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

router.post('/', journalController.createEntry);
router.get('/', journalController.listEntries);
router.delete('/:entryId', journalController.deleteEntry);

module.exports = router;
