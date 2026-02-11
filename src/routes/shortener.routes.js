const express = require("express");
const router = express.Router();

const controller = require("../controllers/shortener.controller");

// RESTful endpoints for URL shortener
// Create a short URL or get an existing one
router.post("/links", controller.createShortUrl);

// Get global analytics (following REST conventions)
router.get("/links", controller.getGlobalStats);

// Redirect endpoint for short links (custom format for usability)
router.get("/s/:code", controller.redirectToTarget);

module.exports = router;
