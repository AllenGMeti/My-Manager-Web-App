// Verifies the JWT in the Authorization header and attaches the payload to req.user
const jwt = require('jsonwebtoken')

function authMiddleware(req, res, next) {
  const header = req.header('Authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : header
  if (!token) return res.status(401).json({ message: 'No token, access denied' })
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET)
    next()
  } catch {
    res.status(401).json({ message: 'Invalid token' })
  }
}

module.exports = authMiddleware
