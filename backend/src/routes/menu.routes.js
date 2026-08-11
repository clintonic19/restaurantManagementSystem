import express from "express";
import { createMenuItem, deleteMenuItem, getMenu, 
    getMenuItem, setIngredients, updateMenuItem } from "../controllers/menu.controller.js";
import { authenticate, authorize } from "../middlewares/auth.middleware.js";
const router = express.Router();

//Public
router.get('/',  getMenu)
router.get('/:id', getMenuItem)

//Admin/staff only:
router.post('/create', authenticate, authorize('admin'), createMenuItem)
router.put('/update/:id', authenticate, authorize('admin'), updateMenuItem)
router.delete('/remove/:id', authenticate, authorize('admin'), deleteMenuItem)
router.put('/:id/ingredients', authenticate, authorize('admin'), setIngredients)

export default router;