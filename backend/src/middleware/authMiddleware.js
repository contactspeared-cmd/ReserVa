import jwt from 'jsonwebtoken';

/**
 * Verifies the JWT Bearer token from the Authorization header.
 * Attaches decoded user payload ({ id, name, email, role }) to req.user.
 */
export const requireAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing or invalid token' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'reserva_jwt_secret_dev_key_change_in_production'
    );
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Unauthorized: Token is invalid or expired' });
  }
};

/**
 * Role middleware: requireRole("admin")
 * Returns 401 without authenticated user, 403 for wrong role.
 */
export const requireRole = (role) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized: Authentication required' });
    }
    if (req.user.role !== role) {
      return res.status(403).json({ error: `Forbidden: ${role} access required` });
    }
    next();
  };
};

export const requireAdmin = requireRole('admin');
