const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../db');

router.post('/register', (req, res) => {
  const { full_name, email, phone, address, password } = req.body;
  if (!full_name || !email || !password) return res.status(400).json({ error: 'Name, email and password required.' });
  const hashed = bcrypt.hashSync(password, 10);
  const expiry = new Date(); expiry.setFullYear(expiry.getFullYear() + 1);
  db.run(`INSERT INTO users (full_name,email,phone,address,password,role,membership_type,membership_expiry)
    VALUES (?,?,?,?,?,'member','standard',?)`,
    [full_name, email, phone||'', address||'', hashed, expiry.toISOString().split('T')[0]],
    function(err) {
      if (err) {
        if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'Email already registered.' });
        return res.status(500).json({ error: 'Registration failed.' });
      }
      res.json({ success: true, message: 'Registration successful! Please login.' });
    }
  );
});

router.post('/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required.' });
  db.get(`SELECT * FROM users WHERE email = ?`, [email], (err, user) => {
    if (err) return res.status(500).json({ error: 'Server error.' });
    if (!user) return res.status(401).json({ error: 'Invalid email or password.' });
    if (!bcrypt.compareSync(password, user.password)) return res.status(401).json({ error: 'Invalid email or password.' });
    req.session.userId = user.id;
    req.session.role   = user.role;
    req.session.name   = user.full_name;
    res.json({ success: true, user: { id: user.id, full_name: user.full_name, email: user.email, role: user.role, fine_balance: user.fine_balance } });
  });
});

router.post('/logout', (req, res) => { req.session.destroy(() => res.json({ success: true })); });

router.get('/me', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not authenticated.' });
  db.get(`SELECT id,full_name,email,phone,address,role,membership_type,membership_expiry,fine_balance,created_at FROM users WHERE id=?`,
    [req.session.userId], (err, u) => {
      if (err || !u) return res.status(404).json({ error: 'Not found.' });
      res.json({ user: u });
    });
});

router.put('/profile', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not authenticated.' });
  const { full_name, phone, address } = req.body;
  db.run(`UPDATE users SET full_name=?,phone=?,address=? WHERE id=?`,
    [full_name, phone, address, req.session.userId], err => {
      if (err) return res.status(500).json({ error: 'Update failed.' });
      req.session.name = full_name;
      res.json({ success: true, message: 'Profile updated.' });
    });
});

module.exports = router;
