const express = require('express');
const router = express.Router();
const db = require('../db');

// Get all books with filters
router.get('/', (req, res) => {
  const { genre, search, available } = req.query;
  let sql = `SELECT b.*,
    COALESCE(ROUND(AVG(r.rating),1),0) as avg_rating,
    COUNT(r.id) as review_count
    FROM books b LEFT JOIN reviews r ON r.book_id = b.id`;
  const params = [];
  const wheres = [];
  if (genre && genre !== 'all') { wheres.push(`b.genre = ?`); params.push(genre); }
  if (available === '1') { wheres.push(`b.available_copies > 0`); }
  if (search) {
    wheres.push(`(b.title LIKE ? OR b.author LIKE ? OR b.isbn LIKE ? OR b.genre LIKE ?)`);
    params.push(`%${search}%`,`%${search}%`,`%${search}%`,`%${search}%`);
  }
  if (wheres.length) sql += ` WHERE ` + wheres.join(' AND ');
  sql += ` GROUP BY b.id ORDER BY b.title`;
  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch books.' });
    res.json({ books: rows });
  });
});

// Get single book
router.get('/:id', (req, res) => {
  db.get(`SELECT b.*,
    COALESCE(ROUND(AVG(r.rating),1),0) as avg_rating,
    COUNT(r.id) as review_count
    FROM books b LEFT JOIN reviews r ON r.book_id=b.id
    WHERE b.id=? GROUP BY b.id`, [req.params.id], (err, row) => {
    if (err || !row) return res.status(404).json({ error: 'Book not found.' });
    res.json({ book: row });
  });
});

// Get distinct genres
router.get('/meta/genres', (req, res) => {
  db.all(`SELECT DISTINCT genre FROM books WHERE genre IS NOT NULL ORDER BY genre`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Failed.' });
    res.json({ genres: rows.map(r => r.genre) });
  });
});

module.exports = router;
