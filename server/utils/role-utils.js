function normalizeRoleName(rawRole) {
  const value = String(rawRole || '').trim().toLowerCase().replace(/[^a-z]/g, '');
  if (value === 'superadmin') return 'SuperAdmin';
  if (value === 'admin') return 'Admin';
  if (value === 'user' || value === 'member') return 'User';
  return 'User';
}

module.exports = { normalizeRoleName };
