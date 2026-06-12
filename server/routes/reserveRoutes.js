const express = require('express');
const router = express.Router();
const db = require('../db');

function auth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please login.' });
  next();
}

// Reserve a book
router.post('/', auth, (req, res) => {
  const { book_id } = req.body;
  if (!book_id) return res.status(400).json({ error: 'Book ID required.' });

  db.get(`SELECT * FROM books WHERE id=?`, [book_id], (err, book) => {
    if (err || !book) return res.status(404).json({ error: 'Book not found.' });

    // Check if user already borrowed (active)
    db.get(`SELECT id FROM borrows WHERE user_id=? AND book_id=? AND status IN ('active','overdue')`,
      [req.session.userId, book_id], (err, existing) => {
        if (existing) return res.status(409).json({ error: 'You already have this book issued.' });

        const expires = new Date(); expires.setDate(expires.getDate() + 3);
        db.run(`INSERT OR REPLACE INTO reservations (user_id,book_id,expires_at,status)
          VALUES (?,?,?,'active')`,
          [req.session.userId, book_id, expires.toISOString().split('T')[0]],
          function(err) {
            if (err) {
              if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'Already reserved.' });
              return res.status(500).json({ error: 'Reservation failed.' });
            }
            // Notify
            db.run(`INSERT INTO notifications (user_id,title,message,type) VALUES (?,?,?,?)`,
              [req.session.userId,'Reservation Confirmed',
               `"${book.title}" has been reserved for you. Please collect within 3 days.`,'success']);
            res.json({ success: true, message: 'Book reserved! Please collect within 3 days.' });
          }
        );
      });
  });
});

// My reservations
router.get('/my', auth, (req, res) => {
  db.all(`SELECT rv.*, b.title, b.author, b.cover_url, b.available_copies
    FROM reservations rv JOIN books b ON rv.book_id=b.id
    WHERE rv.user_id=? ORDER BY rv.reserved_at DESC`,
    [req.session.userId], (err, rows) => {
      if (err) return res.status(500).json({ error: 'Failed.' });
      res.json({ reservations: rows });
    });
});

// Cancel reservation
router.delete('/:id', auth, (req, res) => {
  db.get(`SELECT * FROM reservations WHERE id=? AND user_id=?`, [req.params.id, req.session.userId], (err, rv) => {
    if (err || !rv) return res.status(404).json({ error: 'Reservation not found.' });
    db.run(`UPDATE reservations SET status='cancelled' WHERE id=?`, [req.params.id], err => {
      if (err) return res.status(500).json({ error: 'Cancel failed.' });
      res.json({ success: true, message: 'Reservation cancelled.' });
    });
  });
});

module.exports = router;
