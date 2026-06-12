const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const session = require('express-session');
const path = require('path');

const authRoutes      = require('./routes/authRoutes');
const bookRoutes      = require('./routes/bookRoutes');
const borrowRoutes    = require('./routes/borrowRoutes');
const reserveRoutes   = require('./routes/reserveRoutes');
const wishlistRoutes  = require('./routes/wishlistRoutes');
const reviewRoutes    = require('./routes/reviewRoutes');
const fineRoutes      = require('./routes/fineRoutes');
const ownerRoutes     = require('./routes/ownerRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({ origin: true, credentials: true }));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../public')));
app.use(session({
  secret: 'libraryapp_secret_2024',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

app.use('/api/auth',      authRoutes);
app.use('/api/books',     bookRoutes);
app.use('/api/borrows',   borrowRoutes);
app.use('/api/reserves',  reserveRoutes);
app.use('/api/wishlist',  wishlistRoutes);
app.use('/api/reviews',   reviewRoutes);
app.use('/api/fines',     fineRoutes);
app.use('/api/owner',     ownerRoutes);

app.get('/', (req, res) => res.sendFile(path.join(__dirname, '../public/pages/index.html')));
app.use((req, res) => res.status(404).json({ error: 'Not found' }));

app.listen(PORT, () => {
  console.log(`\nLibraryApp running at http://localhost:${PORT}`);
  console.log(`Visit: http://localhost:${PORT}/pages/index.html\n`);
});
