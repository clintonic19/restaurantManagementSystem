// const jwt = require('jsonwebtoken');
import jwt from "jsonwebtoken"
import ApiError from "../utils/ApiError.utils.js"

/**
 * Verifies the Bearer token and attaches the decoded payload to req.user.
 */
export const authenticate = (req, res, next) => {

  const header = req.headers.authorization || '';

  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return next(new ApiError(401, 'Authentication token missing'));
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload; // { id, username, role }
    next();
  } catch (err) {
    next(new ApiError(401, 'Invalid or expired token'));
  }
}

/**
 * Restricts access to specific roles. Use after `authenticate`.
 */
export const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to perform this action'));
    }
    next();
  };
}


//update
// export const authMiddleware = (req, res, next)=>{
//     try {
//         // Check if the request has an Authorization header
//     const authHeader = req.headers.authorization || req.headers.Authorization || req.cookies.jwt;
//     if (!authHeader || !authHeader?.startsWith('Bearer ')) {
//         return res.status(401).json({
//             status: "false",
//             message: "Unauthorized access, no token provided"
//         });
//     } 

//     // Extract the token from the Authorization header
//     const token = authHeader?.split(' ')[1];
//     if (!token) {
//     return next(new ApiError(401, 'Authentication token missing'));
//   }

//     // Verify the token
//     const decoded = jwt.verify(token, process.env.JWT_SECRET);
//     if (!decoded) {
//         return res.status(401).json({
//             status: "false",
//             message: "Unauthorized access, invalid token"
//         });
//     }

//     // Attach the user information to the request object
//     // req.user = decoded; // Assuming the token contains user information
//     req.user = {
//         userId: decoded.userId // Attach userId to the request body
//     }
//     // console.log("Authentication successful, user ID:", decoded.userId);
//     //  console.log("User fetched successfully:", user);

//     next(); // Call the next middleware or route handler
//     } catch (error) {
//        next(new ApiError(401, 'Unauthorized access or expired token'));
        
//     }
// }


export default { authenticate, authorize };