import express from "express";
import { createTable, deleteTable, findAvailable, getTable, getTables, updateTable } from "../controllers/table.controller.js";
import { authenticate, authorize } from "../middlewares/auth.middleware.js";
const router = express.Router();

//Public
router.get('/available', findAvailable);
router.get('/', getTables);
router.get('/:id', getTable);

//Admin/staff only:
router.post('/create', authenticate, authorize('admin', 'staff'), createTable);
router.put('/update/:id', authenticate, authorize('admin', 'staff'), updateTable);
router.delete('/delete/:id', authenticate, authorize('admin'), deleteTable);


export default router;