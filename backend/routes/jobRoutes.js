const express = require('express')
const router = express.Router()
const { getAllJobs } = require('../controllers/jobController')
const { protect } = require('../middleware/authMiddleware')

// Jobs are posted only through POST /api/company/jobs (company accounts).
// The old POST /api/jobs, which let any account post and created a
// "My Company" record for it, was removed.
router.get('/', protect, getAllJobs)

module.exports = router
