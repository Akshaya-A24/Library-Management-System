const express = require('express');
const router = express.Router();
const db = require('../db');

function auth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please login.' });
  next();
}

router.post('/', auth, (req, res) => {
  const { book_id, rating, review_text } = req.body;
  if (!book_id || !rating) return res.status(400).json({ error: 'Book and rating required.' });
  if (rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating must be 1–5.' });

  // Must have borrowed the book
  db.get(`SELECT id FROM borrows WHERE user_id=? AND book_id=? AND status IN ('returned','active','overdue')`,
    [req.session.userId, book_id], (err, b) => {
      if (!b) return res.status(403).json({ error: 'You can only review books you have borrowed.' });
      db.run(`INSERT OR REPLACE INTO reviews (user_id,book_id,rating,review_text) VALUES (?,?,?,?)`,
        [req.session.userId, book_id, rating, review_text||''], function(err) {
          if (err) return res.status(500).json({ error: 'Review failed.' });
          res.json({ success: true, message: 'Review submitted!' });
        });
    });
});

router.get('/book/:id', (req, res) => {
  db.all(`SELECT rv.*, u.full_name FROM reviews rv JOIN users u ON rv.user_id=u.id
    WHERE rv.book_id=? ORDER BY rv.created_at DESC`, [req.params.id], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed.' });
    res.json({ reviews: rows });
  });
});

module.exports = router;
