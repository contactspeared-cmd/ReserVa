/**
 * Role-based access control middleware:
 * Enforces strict separation between admin and user operations.
 */

export function requireUser(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }
  if (req.user.role === 'admin') {
    return res.status(403).json({ message: 'Forbidden: Admins cannot access user operations' });
  }
  if (req.user.role !== 'user') {
    return res.status(403).json({ message: 'Forbidden: User access required' });
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Forbidden: Admin access required' });
  }
  next();
}
