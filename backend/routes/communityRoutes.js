const express = require('express');
const router = express.Router();
const communityController = require('../controllers/communityController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

router.get('/feed', communityController.getFeed);
router.post('/feed', communityController.createPost);
router.post('/feed/:postId/react', communityController.reactToPost);
router.post('/compliments', communityController.sendCompliment);
router.get('/compliments/mine', communityController.getMyCompliments);

module.exports = router;
