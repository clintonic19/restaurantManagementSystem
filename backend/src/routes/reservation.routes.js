import express from "express";
const router = express.Router();
import { createReservation, deleteReservation, getReservation, getReservations, updateReservationStatus } from "../controllers/reservation.controller.js";
import { authenticate, authorize } from "../middlewares/auth.middleware.js";

//Public
router.get('/', getReservations);
router.get('/:id', getReservation);
router.post('/create', createReservation);

//Admin/staff only:
router.put('/:id/status', authenticate, authorize('admin', 'staff'), updateReservationStatus);
router.delete('/delete/:id', authenticate, authorize('admin', 'staff'), deleteReservation);

export default router;