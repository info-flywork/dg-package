const express = require('express');
const router = express.Router();
const multer = require('multer');
const packingController = require('../controllers/packingController');

const upload = multer({ storage: multer.memoryStorage() });

router.post('/convert', upload.single('file'), packingController.convertPackingList);

module.exports = router;
