const router = require('express').Router();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const auth = require('../middleware/auth');
const rateLimit = require('../utils/rateLimit');
const { sendMail } = require('../utils/mailer');

const googleClient = new OAuth2Client();
const sign = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email });
const normEmail = (e) => String(e || '').toLowerCase().trim();

const CODE_MINUTES = 10;
const MAX_CODE_TRIES = 5;
const hashCode = (user, code) =>
  crypto.createHash('sha256').update(`${code}:${user._id}:${process.env.JWT_SECRET}`).digest('hex');
const sameHash = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

const limitLogin = rateLimit('login', 20, 10 * 60 * 1000);
const limitRegister = rateLimit('register', 15, 10 * 60 * 1000);
const limitGoogle = rateLimit('google', 30, 10 * 60 * 1000);
const limitForgot = rateLimit('forgot', 8, 10 * 60 * 1000);
const limitReset = rateLimit('reset', 20, 10 * 60 * 1000);

// Lets the browser know whether Google sign-in is set up
router.get('/config', (req, res) => res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || '' }));

router.post('/register', limitRegister, async (req, res) => {
  try {
    const { name, email, password, confirmPassword } = req.body;
    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' });
    }
    if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match' });
    }
    const exists = await User.findOne({ email: normEmail(email) });
    if (exists) {
      return res.status(409).json({
        message: exists.password
          ? 'An account with this email already exists. Please log in.'
          : 'This email already has an account that uses Google. Use "Continue with Google", or "Forgot password" to add a password.',
      });
    }
    const hash = await bcrypt.hash(password, 10);
    const user = await User.create({ name: name.trim(), email, password: hash });
    res.status(201).json({ token: sign(user._id), user: publicUser(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not create your account. Please try again' });
  }
});

router.post('/login', limitLogin, async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: normEmail(email) });
    if (user && !user.password) {
      return res.status(401).json({
        message: 'This account uses Google sign-in. Click "Continue with Google", or use "Forgot password" to set a password.',
      });
    }
    if (!user || !(await bcrypt.compare(password || '', user.password))) {
      return res.status(401).json({ message: 'Incorrect email or password' });
    }
    res.json({ token: sign(user._id), user: publicUser(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not log you in. Please try again' });
  }
});

// ---------- Continue with Google ----------
router.post('/google', limitGoogle, async (req, res) => {
  try {
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(503).json({ message: 'Google sign-in is not set up on this server yet' });
    }
    const { credential } = req.body;
    if (!credential) return res.status(400).json({ message: 'Missing Google credential' });

    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: process.env.GOOGLE_CLIENT_ID });
    const p = ticket.getPayload();
    if (!p?.email || !p.email_verified) {
      return res.status(401).json({ message: 'Your Google email address is not verified' });
    }
    const email = normEmail(p.email);

    let user = await User.findOne({ $or: [{ googleId: p.sub }, { email }] });
    if (!user) {
      user = await User.create({ name: p.name || email.split('@')[0], email, googleId: p.sub });
    } else if (!user.googleId) {
      user.googleId = p.sub; // same verified email: link Google to the existing account
      await user.save();
    }
    res.json({ token: sign(user._id), user: publicUser(user) });
  } catch (err) {
    console.error('Google sign-in error:', err.message);
    res.status(401).json({ message: 'Google sign-in failed. Please try again' });
  }
});

// ---------- Forgot password: email -> 6-digit code -> new password ----------
router.post('/forgot-password', limitForgot, async (req, res) => {
  const reply = { message: 'If an account exists for that email, a 6-digit code has been sent.' };
  try {
    const email = normEmail(req.body.email);
    if (!email) return res.status(400).json({ message: 'Please enter your email address' });

    const user = await User.findOne({ email });
    if (user) {
      const tooSoon = user.resetRequestedAt && Date.now() - user.resetRequestedAt.getTime() < 60 * 1000;
      if (!tooSoon) {
        const code = String(crypto.randomInt(100000, 1000000));
        user.resetTokenHash = hashCode(user, code); // only a hash of the code is stored
        user.resetTokenExpires = new Date(Date.now() + CODE_MINUTES * 60 * 1000);
        user.resetRequestedAt = new Date();
        user.resetAttempts = 0;
        await user.save();

        try {
          await sendMail({
            to: user.email,
            subject: `Your QuizMaster password reset code: ${code}`,
            text: `Your QuizMaster password reset code is ${code}. It works for ${CODE_MINUTES} minutes.`,
            html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#25393c">
              <h2>Reset your password</h2>
              <p>Use this code to set a new QuizMaster password:</p>
              <p style="font-size:34px;letter-spacing:8px;font-weight:bold;background:#f0eee8;padding:16px;border-radius:10px;text-align:center">${code}</p>
              <p style="font-size:13px;color:#666">The code works for ${CODE_MINUTES} minutes. Didn't ask for this? Ignore this email and your password stays the same.</p>
            </div>`,
          });
        } catch (mailErr) {
          console.error('Could not send reset email:', mailErr.message);
        }
        // Local testing only: show the code on screen when email isn't set up (never enable this on the live site)
        if (process.env.ALLOW_DEV_RESET_CODE === 'true') reply.devCode = code;
      }
    }
    res.json(reply);
  } catch (err) {
    console.error('Forgot-password error:', err.message);
    res.json(reply);
  }
});

router.post('/reset-password', limitReset, async (req, res) => {
  try {
    const { email, code, password, confirmPassword } = req.body;
    if (!email || !code || !password) {
      return res.status(400).json({ message: 'Enter the 6-digit code and your new password' });
    }
    if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match' });
    }

    const bad = { message: 'That code is incorrect or has expired. Check it, or request a new code.' };
    const user = await User.findOne({ email: normEmail(email) });
    if (!user || !user.resetTokenHash || !user.resetTokenExpires || user.resetTokenExpires < new Date()) {
      return res.status(400).json(bad);
    }
    if (user.resetAttempts >= MAX_CODE_TRIES) {
      return res.status(400).json({ message: 'Too many wrong codes. Please request a new code.' });
    }
    if (!sameHash(user.resetTokenHash, hashCode(user, String(code).trim()))) {
      user.resetAttempts += 1;
      await user.save();
      return res.status(400).json(bad);
    }

    user.password = await bcrypt.hash(password, 10);
    user.resetTokenHash = undefined;
    user.resetTokenExpires = undefined;
    user.resetRequestedAt = undefined;
    user.resetAttempts = 0;
    await user.save();
    res.json({ message: 'Password updated. You can now log in.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not reset your password. Please try again' });
  }
});

router.get('/me', auth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(401).json({ message: 'Account not found' });
  res.json({ user: publicUser(user) });
});

// ---------- Direct password reset (no 6-digit code, works logged out) ----------
router.post('/reset-password-direct', limitReset, async (req, res) => {
  try {
    const { email, password, confirmPassword } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and new password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match' });
    }

    const user = await User.findOne({ email: normEmail(email) });
    if (!user) {
      return res.status(404).json({ message: 'No account found with that email' });
    }

    user.password = await bcrypt.hash(password, 10);
    user.resetTokenHash = undefined;
    user.resetTokenExpires = undefined;
    user.resetRequestedAt = undefined;
    user.resetAttempts = 0;
    await user.save();

    res.json({ message: 'Password updated. You can now log in.' });
  } catch (err) {
    console.error('Direct reset error:', err.message);
    res.status(500).json({ message: 'Could not reset your password. Please try again' });
  }
});
module.exports = router;

