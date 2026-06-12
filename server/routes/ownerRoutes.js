const express = require('express');
const router = express.Router();
const db = require('../db');

function ownerAuth(req, res, next) {
  if (!req.session.userId || req.session.role !== 'owner') return res.status(403).json({ error: 'Owner access required.' });
  next();
}

function calcFine(dueDate, finePerDay) {
  const due = new Date(dueDate); due.setHours(0,0,0,0);
  const today = new Date(); today.setHours(0,0,0,0);
  const days = Math.max(0, Math.floor((today - due)/(1000*60*60*24)));
  return { days, fine: days * finePerDay };
}

// Dashboard stats
router.get('/stats', ownerAuth, (req, res) => {
  const s = {};
  db.get(`SELECT COUNT(*) c FROM books`, [], (e,r) => { s.total_books = r.c;
  db.get(`SELECT SUM(total_copies) c FROM books`, [], (e,r) => { s.total_copies = r.c||0;
  db.get(`SELECT SUM(available_copies) c FROM books`, [], (e,r) => { s.available_copies = r.c||0;
  db.get(`SELECT COUNT(*) c FROM users WHERE role='member'`, [], (e,r) => { s.total_members = r.c;
  db.get(`SELECT COUNT(*) c FROM borrows WHERE status IN ('active','overdue')`, [], (e,r) => { s.active_borrows = r.c;
  db.get(`SELECT COUNT(*) c FROM borrows WHERE status='overdue'`, [], (e,r) => { s.overdue_count = r.c;
  db.get(`SELECT COALESCE(SUM(fine_amount),0) c FROM borrows WHERE fine_paid=1`, [], (e,r) => { s.total_fines_collected = r.c;
  db.get(`SELECT COUNT(*) c FROM reservations WHERE status='active'`, [], (e,r) => { s.active_reservations = r.c;
    res.json({ stats: s });
  }); }); }); }); }); }); }); });
});

// All books (owner)
router.get('/books', ownerAuth, (req, res) => {
  db.all(`SELECT b.*, COALESCE(ROUND(AVG(r.rating),1),0) as avg_rating, COUNT(DISTINCT br.id) as borrow_count
    FROM books b LEFT JOIN reviews r ON r.book_id=b.id
    LEFT JOIN borrows br ON br.book_id=b.id
    GROUP BY b.id ORDER BY b.title`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed.' });
    res.json({ books: rows });
  });
});

// Add book
router.post('/books', ownerAuth, (req, res) => {
  const { title, author, isbn, genre, publisher, publish_year, total_copies, language, pages, description, cover_url, rack_location } = req.body;
  if (!title || !author) return res.status(400).json({ error: 'Title and author required.' });
  const copies = parseInt(total_copies)||1;
  db.run(`INSERT INTO books (title,author,isbn,genre,publisher,publish_year,total_copies,available_copies,language,pages,description,cover_url,rack_location)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [title,author,isbn||'',genre||'',publisher||'',publish_year||null,copies,copies,language||'English',pages||null,description||'',cover_url||'',rack_location||''],
    function(err) {
      if (err) {
        if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'ISBN already exists.' });
        return res.status(500).json({ error: 'Add failed.' });
      }
      res.json({ success: true, id: this.lastID, message: 'Book added.' });
    });
});

// Update book
router.put('/books/:id', ownerAuth, (req, res) => {
  const { title,author,isbn,genre,publisher,publish_year,total_copies,language,pages,description,cover_url,rack_location,status } = req.body;
  db.get(`SELECT * FROM books WHERE id=?`, [req.params.id], (err, book) => {
    if (!book) return res.status(404).json({ error: 'Not found.' });
    const issued = book.total_copies - book.available_copies;
    const newAvail = Math.max(0, (parseInt(total_copies)||book.total_copies) - issued);
    db.run(`UPDATE books SET title=?,author=?,isbn=?,genre=?,publisher=?,publish_year=?,total_copies=?,available_copies=?,language=?,pages=?,description=?,cover_url=?,rack_location=?,status=? WHERE id=?`,
      [title,author,isbn,genre,publisher,publish_year,total_copies,newAvail,language,pages,description,cover_url,rack_location,status,req.params.id],
      err => {
        if (err) return res.status(500).json({ error: 'Update failed.' });
        res.json({ success: true, message: 'Book updated.' });
      });
  });
});

// Delete book
router.delete('/books/:id', ownerAuth, (req, res) => {
  db.get(`SELECT COUNT(*) c FROM borrows WHERE book_id=? AND status IN ('active','overdue')`, [req.params.id], (err,r) => {
    if (r.c > 0) return res.status(400).json({ error: 'Cannot delete — book is currently issued.' });
    db.run(`DELETE FROM books WHERE id=?`, [req.params.id], err => {
      if (err) return res.status(500).json({ error: 'Delete failed.' });
      res.json({ success: true });
    });
  });
});

// Issue book to member
router.post('/issue', ownerAuth, (req, res) => {
  const { user_id, book_id, due_days } = req.body;
  if (!user_id || !book_id) return res.status(400).json({ error: 'User and book required.' });

  db.get(`SELECT * FROM books WHERE id=?`, [book_id], (err, book) => {
    if (!book) return res.status(404).json({ error: 'Book not found.' });
    if (book.available_copies < 1) return res.status(400).json({ error: 'No copies available.' });

    // Check unpaid fines
    db.get(`SELECT fine_balance FROM users WHERE id=?`, [user_id], (err, user) => {
      if (!user) return res.status(404).json({ error: 'Member not found.' });
      if (user.fine_balance > 0) return res.status(400).json({ error: `Member has unpaid fine of ₹${user.fine_balance}. Please clear fines before issuing.` });

      // Check active borrows limit (max 3)
      db.get(`SELECT COUNT(*) c FROM borrows WHERE user_id=? AND status IN ('active','overdue')`, [user_id], (err, r) => {
        if (r.c >= 3) return res.status(400).json({ error: 'Member has reached the borrowing limit (3 books).' });

        const issueDate = new Date().toISOString().split('T')[0];
        const dueDate   = new Date(); dueDate.setDate(dueDate.getDate() + (parseInt(due_days)||14));
        const dueDateStr = dueDate.toISOString().split('T')[0];

        db.run(`INSERT INTO borrows (user_id,book_id,issue_date,due_date,fine_per_day,status,issued_by)
          VALUES (?,?,?,?,5,'active',?)`, [user_id, book_id, issueDate, dueDateStr, req.session.userId],
          function(err) {
            if (err) return res.status(500).json({ error: 'Issue failed.' });
            db.run(`UPDATE books SET available_copies = available_copies - 1 WHERE id=?`, [book_id]);
            db.run(`UPDATE reservations SET status='fulfilled' WHERE user_id=? AND book_id=? AND status='active'`, [user_id, book_id]);
            db.run(`INSERT INTO notifications (user_id,title,message,type) VALUES (?,?,?,?)`,
              [user_id,'Book Issued',`"${book.title}" issued. Due date: ${dueDateStr}. Fine: ₹5/day after due date.`,'info']);
            res.json({ success: true, borrow_id: this.lastID, due_date: dueDateStr, message: 'Book issued successfully.' });
          });
      });
    });
  });
});

// Return book
router.post('/return', ownerAuth, (req, res) => {
  const { borrow_id, payment_method } = req.body;
  db.get(`SELECT br.*, b.title FROM borrows br JOIN books b ON br.book_id=b.id WHERE br.id=?`, [borrow_id], (err, borrow) => {
    if (err || !borrow) return res.status(404).json({ error: 'Borrow record not found.' });
    if (borrow.status === 'returned') return res.status(400).json({ error: 'Already returned.' });

    const returnDate = new Date().toISOString().split('T')[0];
    const { days, fine } = calcFine(borrow.due_date, borrow.fine_per_day); // uses today as return

    db.run(`UPDATE borrows SET status='returned', return_date=?, fine_amount=?, fine_paid=? WHERE id=?`,
      [returnDate, fine, fine > 0 ? 1 : 0, borrow_id], err => {
        if (err) return res.status(500).json({ error: 'Return failed.' });
        db.run(`UPDATE books SET available_copies = available_copies + 1 WHERE id=?`, [borrow.book_id]);

        if (fine > 0) {
          db.run(`INSERT INTO fine_payments (user_id,borrow_id,amount,payment_method,received_by) VALUES (?,?,?,?,?)`,
            [borrow.user_id, borrow_id, fine, payment_method||'cash', req.session.userId]);
          // Reset balance (simple approach)
          db.run(`UPDATE users SET fine_balance = MAX(0, fine_balance - ?) WHERE id=?`, [fine, borrow.user_id]);
          db.run(`INSERT INTO notifications (user_id,title,message,type) VALUES (?,?,?,?)`,
            [borrow.user_id,'Book Returned — Fine Collected',
             `"${borrow.title}" returned. Overdue: ${days} day(s). Fine paid: ₹${fine}.`,'warning']);
        } else {
          db.run(`INSERT INTO notifications (user_id,title,message,type) VALUES (?,?,?,?)`,
            [borrow.user_id,'Book Returned',`"${borrow.title}" returned on time. Thank you!`,'success']);
        }
        res.json({ success: true, fine_collected: fine, overdue_days: days, message: `Returned. Fine collected: ₹${fine}` });
      });
  });
});

// All borrows
router.get('/borrows', ownerAuth, (req, res) => {
  const { status } = req.query;
  let sql = `SELECT br.*, b.title, b.author, u.full_name, u.email, u.phone FROM borrows br
    JOIN books b ON br.book_id=b.id JOIN users u ON br.user_id=u.id`;
  const params = [];
  if (status && status !== 'all') { sql += ` WHERE br.status=?`; params.push(status); }
  sql += ` ORDER BY br.created_at DESC`;
  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed.' });
    const updated = rows.map(r => {
      if (r.status === 'active' || r.status === 'overdue') {
        const due = new Date(r.due_date); due.setHours(0,0,0,0);
        const today = new Date(); today.setHours(0,0,0,0);
        const days = Math.max(0, Math.floor((today-due)/(1000*60*60*24)));
        r.live_fine = days * r.fine_per_day; r.overdue_days = days;
        r.status = days > 0 ? 'overdue' : 'active';
      } else { r.live_fine = r.fine_amount; r.overdue_days = 0; }
      return r;
    });
    res.json({ borrows: updated });
  });
});

// All members
router.get('/members', ownerAuth, (req, res) => {
  db.all(`SELECT u.id, u.full_name, u.email, u.phone, u.address, u.membership_type, u.membership_expiry,
    u.fine_balance, u.created_at,
    (SELECT COUNT(*) FROM borrows br WHERE br.user_id=u.id AND br.status IN ('active','overdue')) as active_borrows,
    (SELECT COUNT(*) FROM borrows br WHERE br.user_id=u.id) as total_borrows
    FROM users u WHERE u.role='member' ORDER BY u.full_name`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed.' });
    res.json({ members: rows });
  });
});

// Collect fine manually
router.post('/collect-fine', ownerAuth, (req, res) => {
  const { borrow_id, amount, payment_method } = req.body;
  db.get(`SELECT br.*, b.title FROM borrows br JOIN books b ON br.book_id=b.id WHERE br.id=?`, [borrow_id], (err, borrow) => {
    if (!borrow) return res.status(404).json({ error: 'Not found.' });
    db.run(`UPDATE borrows SET fine_paid=1, fine_amount=? WHERE id=?`, [amount, borrow_id]);
    db.run(`UPDATE users SET fine_balance = MAX(0, fine_balance - ?) WHERE id=?`, [amount, borrow.user_id]);
    db.run(`INSERT INTO fine_payments (user_id,borrow_id,amount,payment_method,received_by) VALUES (?,?,?,?,?)`,
      [borrow.user_id, borrow_id, amount, payment_method||'cash', req.session.userId]);
    db.run(`INSERT INTO notifications (user_id,title,message,type) VALUES (?,?,?,?)`,
      [borrow.user_id,'Fine Collected',`Fine of ₹${amount} collected for "${borrow.title}".`,'warning']);
    res.json({ success: true, message: `Fine of ₹${amount} collected.` });
  });
});

// All reservations
router.get('/reservations', ownerAuth, (req, res) => {
  db.all(`SELECT rv.*, b.title, b.author, u.full_name, u.email FROM reservations rv
    JOIN books b ON rv.book_id=b.id JOIN users u ON rv.user_id=u.id
    WHERE rv.status='active' ORDER BY rv.reserved_at ASC`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed.' });
    res.json({ reservations: rows });
  });
});

// Send notification to member
router.post('/notify', ownerAuth, (req, res) => {
  const { user_id, title, message } = req.body;
  db.run(`INSERT INTO notifications (user_id,title,message,type) VALUES (?,?,?,'info')`,
    [user_id, title, message], err => {
      if (err) return res.status(500).json({ error: 'Failed.' });
      res.json({ success: true });
    });
});

module.exports = router;
