const db = require('./db');
const bcrypt = require('bcryptjs');

console.log('\nInitializing Library Management Database...\n');

db.serialize(() => {

  // USERS
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    address TEXT,
    password TEXT NOT NULL,
    role TEXT DEFAULT 'member',
    membership_type TEXT DEFAULT 'standard',
    membership_expiry TEXT,
    fine_balance REAL DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`, err => { if(err) console.error('users:', err.message); else console.log('✓ users'); });

  // BOOKS
  db.run(`CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    isbn TEXT UNIQUE,
    genre TEXT,
    publisher TEXT,
    publish_year INTEGER,
    total_copies INTEGER DEFAULT 1,
    available_copies INTEGER DEFAULT 1,
    language TEXT DEFAULT 'English',
    pages INTEGER,
    description TEXT,
    cover_url TEXT,
    rack_location TEXT,
    status TEXT DEFAULT 'available',
    added_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`, err => { if(err) console.error('books:', err.message); else console.log('✓ books'); });

  // BORROWS
  db.run(`CREATE TABLE IF NOT EXISTS borrows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    book_id INTEGER NOT NULL,
    issue_date TEXT NOT NULL,
    due_date TEXT NOT NULL,
    return_date TEXT,
    fine_per_day REAL DEFAULT 5,
    fine_amount REAL DEFAULT 0,
    fine_paid INTEGER DEFAULT 0,
    status TEXT DEFAULT 'active',
    notes TEXT,
    issued_by INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(book_id) REFERENCES books(id)
  )`, err => { if(err) console.error('borrows:', err.message); else console.log('✓ borrows'); });

  // RESERVATIONS
  db.run(`CREATE TABLE IF NOT EXISTS reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    book_id INTEGER NOT NULL,
    reserved_at TEXT DEFAULT CURRENT_TIMESTAMP,
    expires_at TEXT,
    status TEXT DEFAULT 'active',
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(book_id) REFERENCES books(id),
    UNIQUE(user_id, book_id)
  )`, err => { if(err) console.error('reservations:', err.message); else console.log('✓ reservations'); });

  // WISHLIST
  db.run(`CREATE TABLE IF NOT EXISTS wishlist (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    book_id INTEGER NOT NULL,
    added_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(book_id) REFERENCES books(id),
    UNIQUE(user_id, book_id)
  )`, err => { if(err) console.error('wishlist:', err.message); else console.log('✓ wishlist'); });

  // REVIEWS
  db.run(`CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    book_id INTEGER NOT NULL,
    rating INTEGER NOT NULL,
    review_text TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(book_id) REFERENCES books(id),
    UNIQUE(user_id, book_id)
  )`, err => { if(err) console.error('reviews:', err.message); else console.log('✓ reviews'); });

  // NOTIFICATIONS
  db.run(`CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT DEFAULT 'info',
    is_read INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`, err => { if(err) console.error('notifications:', err.message); else console.log('✓ notifications'); });

  // FINE PAYMENTS
  db.run(`CREATE TABLE IF NOT EXISTS fine_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    borrow_id INTEGER,
    amount REAL NOT NULL,
    payment_method TEXT DEFAULT 'cash',
    paid_at TEXT DEFAULT CURRENT_TIMESTAMP,
    received_by INTEGER,
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`, err => { if(err) console.error('fine_payments:', err.message); else console.log('✓ fine_payments'); });

  // ── SEED: OWNER / LIBRARIAN ─────────────────────────────────────
  const ownerPwd = bcrypt.hashSync('owner123', 10);
  db.run(`INSERT OR IGNORE INTO users (full_name,email,phone,password,role,membership_type)
    VALUES (?,?,?,?,?,?)`,
    ['Library Owner','owner@library.com','9000000001',ownerPwd,'owner','staff'],
    err => { if(!err) console.log('✓ Owner: owner@library.com / owner123'); }
  );

  // ── SEED: DEMO MEMBER ──────────────────────────────────────────
  const memberPwd = bcrypt.hashSync('member123', 10);
  db.run(`INSERT OR IGNORE INTO users (full_name,email,phone,address,password,role,membership_type,membership_expiry)
    VALUES (?,?,?,?,?,?,?,?)`,
    ['Arjun Kumar','arjun@example.com','9876543210','42, Anna Nagar, Chennai',memberPwd,'member','standard','2025-12-31'],
    function(err) {
      if(!err) {
        console.log('✓ Member: arjun@example.com / member123');
        // Add a slightly overdue borrow so fine is visible
        const uid = this.lastID;
        if(uid) {
          setTimeout(()=>{
            db.get(`SELECT id FROM books WHERE id=1`, [], (e,book)=>{
              if(book){
                const issue = '2024-11-01';
                const due   = '2024-11-15';
                const days  = Math.max(0, Math.floor((new Date() - new Date(due))/(1000*60*60*24)));
                const fine  = days * 5;
                db.run(`INSERT OR IGNORE INTO borrows (user_id,book_id,issue_date,due_date,fine_per_day,fine_amount,status)
                  VALUES (?,?,?,?,5,?,?)`,
                  [uid,1,issue,due,fine,'overdue'],
                  ()=> { if(fine>0) db.run(`UPDATE users SET fine_balance=? WHERE id=?`,[fine,uid]); }
                );
              }
            });
          },500);
        }
      }
    }
  );

  // ── SEED: BOOKS ────────────────────────────────────────────────
  const books = [
    ['The Great Gatsby','F. Scott Fitzgerald','9780743273565','Classic Fiction','Scribner',1925,3,3,'English',180,'A story of wealth, love, and the American Dream in the 1920s.','https://covers.openlibrary.org/b/id/8232182-L.jpg','A-01'],
    ['To Kill a Mockingbird','Harper Lee','9780061935466','Classic Fiction','Harper Perennial',1960,2,2,'English',336,'A gripping tale of racial injustice and childhood in the American South.','https://covers.openlibrary.org/b/id/8228691-L.jpg','A-02'],
    ['1984','George Orwell','9780451524935','Dystopian Fiction','Signet Classic',1949,4,4,'English',328,'A chilling vision of a totalitarian future where Big Brother watches everything.','https://covers.openlibrary.org/b/id/8575708-L.jpg','A-03'],
    ['Harry Potter and the Sorcerer\'s Stone','J.K. Rowling','9780439708180','Fantasy','Scholastic',1997,5,5,'English',309,'The magical beginning of Harry Potter\'s journey at Hogwarts School of Witchcraft.','https://covers.openlibrary.org/b/id/10110415-L.jpg','B-01'],
    ['The Alchemist','Paulo Coelho','9780062315007','Philosophical Fiction','HarperOne',1988,3,3,'English',197,'A young shepherd\'s journey to find treasure and his personal legend.','https://covers.openlibrary.org/b/id/8479576-L.jpg','B-02'],
    ['Sapiens: A Brief History of Humankind','Yuval Noah Harari','9780062316097','History / Non-fiction','Harper',2011,2,2,'English',443,'A bold exploration of humanity\'s past, present, and future.','https://covers.openlibrary.org/b/id/8621845-L.jpg','C-01'],
    ['Atomic Habits','James Clear','9780735211292','Self-Help','Avery',2018,3,3,'English',320,'Tiny changes, remarkable results — a proven framework for building good habits.','https://covers.openlibrary.org/b/id/10527828-L.jpg','C-02'],
    ['The Hitchhiker\'s Guide to the Galaxy','Douglas Adams','9780345391803','Science Fiction','Del Rey',1979,2,2,'English',224,'An absurd, hilarious journey through the universe after Earth is demolished.','https://covers.openlibrary.org/b/id/8739161-L.jpg','D-01'],
    ['Pride and Prejudice','Jane Austen','9780141439518','Classic Romance','Penguin Classics',1813,3,3,'English',432,'The witty story of Elizabeth Bennet and the proud Mr. Darcy.','https://covers.openlibrary.org/b/id/8231856-L.jpg','A-04'],
    ['The Catcher in the Rye','J.D. Salinger','9780316769174','Literary Fiction','Back Bay Books',1951,2,2,'English',277,'A teenager\'s alienation and loss of innocence in 1950s New York.','https://covers.openlibrary.org/b/id/8231990-L.jpg','A-05'],
    ['Thinking, Fast and Slow','Daniel Kahneman','9780374533557','Psychology','Farrar Straus Giroux',2011,2,2,'English',499,'How two systems of thinking shape our judgments and decisions.','https://covers.openlibrary.org/b/id/10046081-L.jpg','C-03'],
    ['The Da Vinci Code','Dan Brown','9780307474278','Thriller','Anchor',2003,4,4,'English',454,'A murder in the Louvre leads to a centuries-old conspiracy.','https://covers.openlibrary.org/b/id/8226197-L.jpg','D-02'],
    ['Brave New World','Aldous Huxley','9780060850524','Dystopian Fiction','Harper Perennial',1932,2,2,'English',311,'A future where humans are engineered and conditioned for a stable society.','https://covers.openlibrary.org/b/id/8739332-L.jpg','A-06'],
    ['The Lean Startup','Eric Ries','9780307887894','Business','Crown Business',2011,2,2,'English',336,'How entrepreneurs use continuous innovation to build successful businesses.','https://covers.openlibrary.org/b/id/10295083-L.jpg','C-04'],
    ['Dune','Frank Herbert','9780441013593','Science Fiction','Ace',1965,3,3,'English',896,'An epic tale of politics, religion, and ecology on a desert planet.','https://covers.openlibrary.org/b/id/8231515-L.jpg','D-03'],
    ['Deep Work','Cal Newport','9781455586691','Self-Help','Grand Central Publishing',2016,2,2,'English',304,'Rules for focused success in a distracted world.','https://covers.openlibrary.org/b/id/10295084-L.jpg','C-05'],
    ['The Pragmatic Programmer','David Thomas','9780135957059','Technology','Addison-Wesley',2019,2,2,'English',352,'Timeless lessons for software developers on writing clean, maintainable code.','https://covers.openlibrary.org/b/id/10527829-L.jpg','E-01'],
    ['Clean Code','Robert C. Martin','9780132350884','Technology','Prentice Hall',2008,2,2,'English',431,'A handbook of agile software craftsmanship — the gold standard for developers.','https://covers.openlibrary.org/b/id/8739160-L.jpg','E-02'],
    ['The Midnight Library','Matt Haig','9780525559474','Contemporary Fiction','Viking',2020,3,3,'English',304,'A library between life and death where every book is a different life.','https://covers.openlibrary.org/b/id/10527830-L.jpg','B-03'],
    ['Educated','Tara Westover','9780399590504','Memoir','Random House',2018,2,2,'English',352,'A remarkable memoir about growing up in a survivalist family and pursuing education.','https://covers.openlibrary.org/b/id/10046082-L.jpg','F-01'],
    ['The Subtle Art of Not Giving a F*ck','Mark Manson','9780062457714','Self-Help','HarperOne',2016,3,3,'English',224,'A counterintuitive approach to living a good life.','https://covers.openlibrary.org/b/id/10110416-L.jpg','C-06'],
    ['Gone Girl','Gillian Flynn','9780307588371','Thriller','Crown',2012,2,2,'English',422,'On a wedding anniversary, a wife goes missing — nothing is as it seems.','https://covers.openlibrary.org/b/id/10527831-L.jpg','D-04'],
    ['The Power of Now','Eckhart Tolle','9781577314806','Spirituality','New World Library',1997,2,2,'English',236,'A guide to spiritual enlightenment and living in the present moment.','https://covers.openlibrary.org/b/id/8479577-L.jpg','F-02'],
    ['Rich Dad Poor Dad','Robert Kiyosaki','9781612680194','Personal Finance','Plata Publishing',1997,3,3,'English',207,'What the rich teach their kids about money that the poor and middle class do not.','https://covers.openlibrary.org/b/id/8226198-L.jpg','C-07'],
    ['The Lord of the Rings','J.R.R. Tolkien','9780544003415','Fantasy','Houghton Mifflin',1954,2,2,'English',1178,'The definitive high-fantasy epic following the quest to destroy the One Ring.','https://covers.openlibrary.org/b/id/8231859-L.jpg','B-04'],
    ['Wings of Fire','A.P.J. Abdul Kalam','9788173711466','Autobiography','Universities Press',1999,4,4,'English',196,'The inspiring autobiography of India\'s Missile Man and former President.','https://covers.openlibrary.org/b/id/8575709-L.jpg','F-03'],
    ['Introduction to Algorithms','Thomas Cormen','9780262033848','Technology','MIT Press',2009,2,2,'English',1292,'The definitive textbook on algorithms — comprehensive and rigorous.','https://covers.openlibrary.org/b/id/8739333-L.jpg','E-03'],
    ['The Monk Who Sold His Ferrari','Robin Sharma','9780061977497','Self-Help','HarperOne',1997,3,3,'English',198,'A fable about fulfilling your dreams and reaching your destiny.','https://covers.openlibrary.org/b/id/8479578-L.jpg','C-08'],
    ['Zero to One','Peter Thiel','9780804139021','Business','Crown Business',2014,2,2,'English',224,'Notes on startups, or how to build the future.','https://covers.openlibrary.org/b/id/10295085-L.jpg','C-09'],
    ['Crime and Punishment','Fyodor Dostoevsky','9780143107637','Classic Fiction','Penguin Classics',1866,2,2,'English',551,'A psychological thriller about a student who commits a murder.','https://covers.openlibrary.org/b/id/8231860-L.jpg','A-07']
  ];

  books.forEach(b => {
    db.run(`INSERT OR IGNORE INTO books
      (title,author,isbn,genre,publisher,publish_year,total_copies,available_copies,language,pages,description,cover_url,rack_location)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`, b,
      err => { if(err) console.error('Book seed:', b[0], err.message); }
    );
  });

  console.log('✓ 30 Books seeded');
  console.log('\n═══════════════════════════════════════════════');
  console.log('  Library Management System — DB Ready!');
  console.log('  Owner:  owner@library.com / owner123');
  console.log('  Member: arjun@example.com / member123');
  console.log('  Fine rate: ₹5 per overdue day');
  console.log('═══════════════════════════════════════════════\n');
});

setTimeout(() => db.close(), 3000);
