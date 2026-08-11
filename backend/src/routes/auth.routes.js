import express from "express";
const router = express.Router();
import {login, register, logout, getUsers, updateUser, deleteUser} from "../controllers/auth.controller.js";
import {authenticate, authorize} from '../middlewares/auth.middleware.js';


router.post('/register', authenticate, authorize('admin'), register);
router.post('/login', login);
router.post("/logout", logout);

// User / staff management (admin only)
router.get('/users', authenticate, authorize('admin'), getUsers);
router.put('/users/:id', authenticate, authorize('admin'), updateUser);
router.delete('/users/:id', authenticate, authorize('admin'), deleteUser);

export default router;