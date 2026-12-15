import express from 'express';
import {
  getShops,
  getShopLocations,
  getMyShops,
  getShopById,
  createShop,
  updateShop,
  deleteShop,
  addShopReview,
} from '../controllers/shopController.js';
import { addProductToShop } from '../controllers/productController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public & Farmer routes
router.get('/', getShops);
router.get('/locations', getShopLocations);
router.get('/my-shops', requireAuth, requireRole('SHOPKEEPER'), getMyShops);//fetches all the list of shops that shopkeeper holds
router.get('/:id', getShopById);//get individual shop details
router.post('/:id/reviews', requireAuth, addShopReview);//add review for a shop by farmer

// Shopkeeper management routes
router.post('/', requireAuth, requireRole('SHOPKEEPER'), createShop);//create shop
router.put('/:id', requireAuth, requireRole('SHOPKEEPER'), updateShop);//update details of the shop
router.delete('/:id', requireAuth, requireRole('SHOPKEEPER'), deleteShop);//delete shop 

// Add product to this shop
router.post('/:shopId/products', requireAuth, requireRole('SHOPKEEPER'), addProductToShop);

export default router;
