function authMiddleware(req, res, next) {
  const token = process.env.AUTH_TOKEN;
  if (!token) return next();

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }

  const provided = authHeader.slice(7);
  if (provided !== token) {
    return res.status(403).json({ error: 'Invalid token' });
  }

  next();
}

module.exports = { authMiddleware };
