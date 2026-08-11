import express from "express";
const router = express.Router();
import authRoute from "./auth.routes.js";
import menuRoute from './menu.routes.js';
import tableRoute from './table.routes.js';
import orderRoute from './order.routes.js';
import reportRoute from './report.routes.js';
import reservationRoute from './reservation.routes.js';
import inventoryRoute from './inventory.routes.js';


router.use('/menus', menuRoute)
router.use('/auth', authRoute)
router.use('/tables', tableRoute)
router.use('/orders', orderRoute)
router.use('/reports', reportRoute)
router.use('/reservations', reservationRoute)
router.use('/inventory', inventoryRoute)

export default router;