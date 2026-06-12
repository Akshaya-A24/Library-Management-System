const express = require('express');
const router = express.Router();
const db = require('../db');

function auth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please login.' });
  next();
}

// Calculate fine for a borrow record
function calcFine(dueDate, returnDate, finePerDay) {
  const due    = new Date(dueDate);
  const ret    = returnDate ? new Date(returnDate) : new Date();
  const today  = new Date(); today.setHours(0,0,0,0);
  due.setHours(0,0,0,0);
  const check  = returnDate ? ret : today;
  check.setHours(0,0,0,0);
  const days   = Math.max(0, Math.floor((check - due) / (1000*60*60*24)));
  return { days, fine: days * finePerDay };
}

// My borrows
router.get('/my', auth, (req, res) => {
  db.all(`SELECT br.*, b.title, b.author, b.cover_url, b.genre
    FROM borrows br JOIN books b ON br.book_id=b.id
    WHERE br.user_id=? ORDER BY br.created_at DESC`,
    [req.session.userId], (err, rows) => {
      if (err) return res.status(500).json({ error: 'Failed.' });
      // Recalc live fines
      const updated = rows.map(r => {
        if (r.status === 'active' || r.status === 'overdue') {
          const { days, fine } = calcFine(r.due_date, null, r.fine_per_day);
          r.live_fine = fine;
          r.overdue_days = days;
          r.status = days > 0 ? 'overdue' : 'active';
        } else { r.live_fine = r.fine_amount; r.overdue_days = 0; }
        return r;
      });
      res.json({ borrows: updated });
    });
});

// Get single borrow detail
router.get('/:id', auth, (req, res) => {
  db.get(`SELECT br.*, b.title, b.author, b.cover_url, u.full_name, u.email
    FROM borrows br JOIN books b ON br.book_id=b.id JOIN users u ON br.user_id=u.id
    WHERE br.id=? AND br.user_id=?`, [req.params.id, req.session.userId], (err, row) => {
    if (err || !row) return res.status(404).json({ error: 'Not found.' });
    if (row.status === 'active' || row.status === 'overdue') {
      const { days, fine } = calcFine(row.due_date, null, row.fine_per_day);
      row.live_fine = fine; row.overdue_days = days;
    }
    res.json({ borrow: row });
  });
});

module.exports = router;
