import express from "express";
const router = express.Router();

import { authenticate, authorize } from "../middlewares/auth.middleware.js";
import { adjust, createInventoryItem, deleteInventoryItem, getInventory, getInventoryItem, getTransactions, restock, updateInventoryItem } from "../controllers/inventory.controller.js";

router.use(authenticate, authorize('admin', 'staff'));

router.get('/', getInventory);
router.get('/:id', getInventoryItem);
router.get('/:id/transactions', getTransactions);
router.post('/create', createInventoryItem);
router.put('/update/:id', updateInventoryItem);
router.post('/:id/restock', restock);
router.post('/:id/adjust', adjust);

//Admin only
router.delete('/delete/:id', authorize('admin'), deleteInventoryItem);


export default router;