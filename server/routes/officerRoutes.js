import express from 'express';
import {
  getOfficerDashboard,
  getOfficerVerifications,
  getLandVerificationDetails,
  verifyLandParcel,
  returnLandForCorrection,
  rejectLandParcel,
  getMandalDeadline,
  setMandalDeadline,
  searchFarmers
} from '../controllers/officerController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

// Guard all officer routes with requireAuth & requireRole('OFFICER')
router.use(requireAuth);
router.use(requireRole('OFFICER'));

router.get('/dashboard', getOfficerDashboard);
router.get('/verifications', getOfficerVerifications);//based on status fetch details

// Land-Centric Verification Endpoints
router.get('/lands/:id', getLandVerificationDetails);
router.put('/lands/:id/verify', verifyLandParcel);
router.put('/lands/:id/return', returnLandForCorrection);
router.put('/lands/:id/reject', rejectLandParcel);

// Deadline management
router.get('/deadline', getMandalDeadline);
router.post('/deadline', setMandalDeadline);

router.get('/farmers/search', searchFarmers);

export default router;
