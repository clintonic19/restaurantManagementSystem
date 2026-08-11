import express from "express";
const router = express.Router();
import { authenticate, authorize } from "../middlewares/auth.middleware.js";
import { createOrder, deleteOrder, getOrder, getOrders, updateOrderStatus } from "../controllers/order.controller.js";

router.get('/', authenticate, getOrders);
router.get('/:id', authenticate, getOrder);

router.post('/create', createOrder); // customers/waitstaff can place orders without login

//Admin/staff only:
router.put('/:id/status', authenticate, authorize('admin', 'staff'), updateOrderStatus);
router.delete('/delete/:id', authenticate, authorize('admin'), deleteOrder);



export default router;