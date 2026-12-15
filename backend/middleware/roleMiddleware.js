// Allow the request only if the logged-in user's role is one of `roles`.
// Use after `protect`, which sets req.user from the token.
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'You do not have access to this.' })
  }
  next()
}

module.exports = { requireRole }
