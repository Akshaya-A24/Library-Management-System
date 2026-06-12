const express = require('express');
const router = express.Router();
const db = require('../db');

function auth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please login.' });
  next();
}

router.post('/', auth, (req, res) => {
  const { book_id } = req.body;
  db.run(`INSERT OR IGNORE INTO wishlist (user_id,book_id) VALUES (?,?)`,
    [req.session.userId, book_id], function(err) {
      if (err) return res.status(500).json({ error: 'Failed.' });
      if (this.changes === 0) return res.status(409).json({ error: 'Already in wishlist.' });
      res.json({ success: true, message: 'Added to wishlist.' });
    });
});

router.get('/my', auth, (req, res) => {
  db.all(`SELECT w.*, b.title, b.author, b.cover_url, b.genre, b.available_copies,
    COALESCE(ROUND(AVG(r.rating),1),0) as avg_rating
    FROM wishlist w JOIN books b ON w.book_id=b.id
    LEFT JOIN reviews r ON r.book_id=b.id
    WHERE w.user_id=? GROUP BY w.id ORDER BY w.added_at DESC`,
    [req.session.userId], (err, rows) => {
      if (err) return res.status(500).json({ error: 'Failed.' });
      res.json({ wishlist: rows });
    });
});

router.delete('/:book_id', auth, (req, res) => {
  db.run(`DELETE FROM wishlist WHERE user_id=? AND book_id=?`,
    [req.session.userId, req.params.book_id], function(err) {
      if (err) return res.status(500).json({ error: 'Failed.' });
      res.json({ success: true });
    });
});

// Check if book is in wishlist
router.get('/check/:book_id', auth, (req, res) => {
  db.get(`SELECT id FROM wishlist WHERE user_id=? AND book_id=?`,
    [req.session.userId, req.params.book_id], (err, row) => {
      res.json({ inWishlist: !!row });
    });
});

module.exports = router;
