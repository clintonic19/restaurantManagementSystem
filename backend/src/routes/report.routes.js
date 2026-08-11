import express from "express";
const router = express.Router();
import { authenticate, authorize } from "../middlewares/auth.middleware.js";
import { dailySales, dashboard, salesRange, stockAlerts } from "../controllers/report.controller.js";

// All reporting is admin/staff only
router.use(authenticate, authorize('admin', 'staff'));

router.get('/dashboard', dashboard);
router.get('/sales/daily', dailySales);
router.get('/sales/range', salesRange);
router.get('/stock-alerts', stockAlerts);

export default router;