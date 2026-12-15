const express = require('express')
const router = express.Router()
const { applyToJob, getMyApplications } = require('../controllers/applicationController')
const { protect } = require('../middleware/authMiddleware')
const { requireRole } = require('../middleware/roleMiddleware')

// Students apply and see their own applications here. Companies review and
// change application status only through /api/company, which checks that the
// job belongs to them. The old unchecked GET /company and PATCH /:id routes
// were removed.
router.post('/', protect, requireRole('student'), applyToJob)
router.get('/my', protect, getMyApplications)

module.exports = router
