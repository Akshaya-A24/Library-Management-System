const express = require('express');
const router = express.Router();
const db = require('../db');

function auth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please login.' });
  next();
}

// Get fine summary for logged-in member
router.get('/my', auth, (req, res) => {
  db.all(`SELECT br.*, b.title, b.author FROM borrows br JOIN books b ON br.book_id=b.id
    WHERE br.user_id=? AND (br.fine_amount > 0 OR br.status IN ('active','overdue'))
    ORDER BY br.due_date ASC`, [req.session.userId], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed.' });

    let totalFine = 0;
    const updated = rows.map(r => {
      if (r.status === 'active' || r.status === 'overdue') {
        const due   = new Date(r.due_date); due.setHours(0,0,0,0);
        const today = new Date(); today.setHours(0,0,0,0);
        const days  = Math.max(0, Math.floor((today - due)/(1000*60*60*24)));
        r.live_fine = days * r.fine_per_day;
        r.overdue_days = days;
        r.status = days > 0 ? 'overdue' : 'active';
        if (!r.fine_paid) totalFine += r.live_fine;
      } else {
        r.live_fine = r.fine_amount;
        r.overdue_days = 0;
        if (!r.fine_paid) totalFine += r.fine_amount;
      }
      return r;
    });
    res.json({ borrows: updated, total_fine: totalFine });
  });
});

// Fine payment history
router.get('/payments', auth, (req, res) => {
  db.all(`SELECT fp.*, b.title FROM fine_payments fp
    LEFT JOIN borrows br ON fp.borrow_id=br.id LEFT JOIN books b ON br.book_id=b.id
    WHERE fp.user_id=? ORDER BY fp.paid_at DESC`, [req.session.userId], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed.' });
    res.json({ payments: rows });
  });
});

module.exports = router;
