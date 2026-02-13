function normalizeRole(r){
  if(!r) return '';
  return String(r).toLowerCase().replace(/[^a-z]/g,'');
}

module.exports = (roles) => (req, res, next) => {
  const allowed = (Array.isArray(roles) ? roles : [roles]).map(normalizeRole);
  if (!req.user) return res.status(403).json({ msg: 'Forbidden' });

  const userRole = normalizeRole(req.user.role);
  if (!allowed.includes(userRole)) {
    console.warn('Role check failed:', { incomingRole: req.user.role, normalizedUserRole: userRole, allowed });
    return res.status(403).json({ msg: 'Forbidden' });
  }
  next();
};
