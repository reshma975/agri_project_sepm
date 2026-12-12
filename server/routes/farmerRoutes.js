import express from 'express';
import {
  getFarmerProfile,
  getFarmerDeadline,
  getFarmerLands,
  createLand,
  getFarmerCrops,
  getCropById,
  registerCrop,
  updateCrop,
  uploadDocument,
  submitMandalRegistration
} from '../controllers/farmerController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

// Protected for authenticated users / Farmers

router.get('/profile', requireAuth, getFarmerProfile);//dashboard like no of crop,land entries,no of verified crops ,resubmission needed crops,
//mandal deadlines,land view ,table view,documents status,profile
router.get('/deadline', requireAuth, getFarmerDeadline);//get all distinct mandal deadlines that belongs to farmer
router.get('/lands', requireAuth, getFarmerLands);//list of land details again (each land contains +crop details+verification issues)
router.post('/lands', requireAuth, requireRole('FARMER'), createLand);//
router.get('/crops', requireAuth, getFarmerCrops);//list of all crops of a farmer
router.get('/crops/:id', requireAuth, getCropById);//individual crop details based on the crop registration id 
router.post('/crops', requireAuth, requireRole('FARMER'), registerCrop);//rn not used anywhere
router.put('/crops/:id', requireAuth, requireRole('FARMER'), updateCrop);//seperate for diff cases
router.post('/upload-document', requireAuth, requireRole('FARMER'), uploadDocument);//to store documents to the farmer profile
router.post('/submit-mandal-registration', requireAuth, requireRole('FARMER'), submitMandalRegistration);

export default router;
