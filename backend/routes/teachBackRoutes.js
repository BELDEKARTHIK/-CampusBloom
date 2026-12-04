const express = require('express');
const multer = require('multer');
const router = express.Router();
const teachBack = require('../controllers/teachBackController');
const { requireAuth } = require('../middleware/auth');

// Images are analysed in-memory and never written to disk — kept only long
// enough to send to the AI tutor and store the resulting text analysis.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }, // 8MB
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files are allowed.'));
    }
    cb(null, true);
  },
});

router.use(requireAuth);

router.post('/analyze', upload.single('image'), teachBack.analyze);
router.get('/status', teachBack.status);
router.get('/history', teachBack.history);
router.get('/:id', teachBack.getSession);

module.exports = router;
