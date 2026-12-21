// Tiny in-memory rate limiter (per IP) for sensitive routes. No extra package needed.
const hits = new Map();

module.exports = function rateLimit(name, max, windowMs) {
  return (req, res, next) => {
    const key = `${name}:${req.ip}`;
    const now = Date.now();
    let h = hits.get(key);
    if (!h || h.reset < now) {
      h = { count: 0, reset: now + windowMs };
      hits.set(key, h);
    }
    h.count++;
    if (h.count > max) {
      const secs = Math.ceil((h.reset - now) / 1000);
      res.set('Retry-After', String(secs));
      return res.status(429).json({ message: `Too many attempts. Please try again in ${Math.ceil(secs / 60)} minute(s).` });
    }
    next();
  };
};

setInterval(() => {
  const now = Date.now();
  for (const [k, h] of hits) if (h.reset < now) hits.delete(k);
}, 10 * 60 * 1000).unref();
