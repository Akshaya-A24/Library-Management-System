# LibraryApp — Library Management System

A full-stack Library Management System built with Node.js, Express.js, and SQLite. Features separate logins for library owners and members, automatic overdue fine calculation, reservations, wishlist, reviews, and a complete owner control panel.

---

## Tech Stack

| Layer    | Technology                        |
|----------|-----------------------------------|
| Frontend | HTML5, CSS3, Vanilla JavaScript   |
| Backend  | Node.js + Express.js              |
| Database | SQLite (sqlite3 npm package)      |
| Auth     | Express-session + bcryptjs        |

---

## Project Structure

```
library-management/
├── public/
│   ├── css/style.css            Global stylesheet (warm mahogany theme)
│   ├── js/script.js             Shared JS utilities
│   └── pages/
│       ├── index.html           Homepage
│       ├── login.html           Member login
│       ├── register.html        Member registration
│       ├── owner-login.html     Owner / Librarian login
│       ├── catalogue.html       Book browsing with detail modal
│       ├── dashboard.html       Member dashboard
│       ├── my-borrows.html      Borrow history, fines, reservations, reviews
│       ├── wishlist.html        Member wishlist
│       └── owner-dashboard.html Full owner control panel
├── server/
│   ├── db.js                    SQLite connection
│   ├── initDB.js                Schema + 30 seed books
│   ├── server.js                Express entry point
│   └── routes/
│       ├── authRoutes.js        Register, login, profile
│       ├── bookRoutes.js        Public catalogue browsing
│       ├── borrowRoutes.js      Member borrow history
│       ├── reserveRoutes.js     Book reservations
│       ├── wishlistRoutes.js    Wishlist management
│       ├── reviewRoutes.js      Ratings and reviews
│       ├── fineRoutes.js        Fine summary for member
│       └── ownerRoutes.js       Full owner management APIs
├── package.json
└── README.md
```

---

## Steps to Run in VS Code

### Step 1 — Install Dependencies
```bash
npm install
```

### Step 2 — Initialize Database
```bash
npm run init
```

You will see:
```
✓ users ✓ books ✓ borrows ✓ reservations ✓ wishlist ✓ reviews ✓ notifications ✓ fine_payments
✓ Owner: owner@library.com / owner123
✓ Member: arjun@example.com / member123
✓ 30 Books seeded
```

### Step 3 — Start Server
```bash
npm start
```

### Step 4 — Open in Browser
```
http://localhost:3000/pages/index.html
```

> ⚠️ Always open via http://localhost:3000 — do NOT open HTML files directly by double-clicking.

---

## Default Login Credentials

| Role   | Email                  | Password    | Portal              |
|--------|------------------------|-------------|---------------------|
| Owner  | owner@library.com      | owner123    | /pages/owner-login.html    |
| Member | arjun@example.com      | member123   | /pages/login.html   |

---

## Fine System

| Rule                  | Details                                |
|-----------------------|----------------------------------------|
| Fine Rate             | ₹5 per overdue day                    |
| Max Active Borrows    | 3 books per member                    |
| Default Borrow Period | 14 days (configurable per issue)      |
| Fine Block            | Members with unpaid fines cannot borrow |
| Fine Calculation      | Automatic — runs on every page load   |
| Fine Collection       | Owner processes fine at return        |
| Notification          | Member notified on fine + return      |

---

## Module Descriptions

### Member Module
Registration, login, profile management. Each member gets a standard membership valid for 1 year. Members can borrow up to 3 books simultaneously. Members with outstanding fines are blocked from new borrows.

### Book Catalogue
Browse all 30 books with search (title/author/ISBN), genre filter, and availability filter. Click any book to see full details, cover image, publisher info, rack location, average rating, and reader reviews. Members can reserve or add to wishlist directly from the detail modal.

### Borrow Management
Owner issues books to members with a configurable due date. The system prevents issuing when: member has 3 active borrows, member has unpaid fines, or no copies are available. Returns are processed by the owner with automatic fine calculation.

### Fine System
Fines are calculated automatically at ₹5 per overdue day. The calculation runs live every time a borrow record is displayed. Fines are collected when the owner processes a return. Members can view their fine status at any time.

### Reservation System
Members can reserve unavailable books. Reservations expire in 3 days. The owner sees active reservations in the dashboard. When a book is returned, the reservation is fulfilled automatically.

### Wishlist
Members save books to a personal wishlist. Available books can be reserved directly from the wishlist. Books can be removed individually.

### Reviews & Ratings
Members can rate and review books they have borrowed. Ratings (1–5 stars) contribute to the book's average rating displayed on all cards and in the catalogue.

### Owner Dashboard
The complete management panel with:
- Live stats (books, members, borrows, fines)
- Issue book to member (with conflict checks)
- Return book processing with fine collection
- All borrows with status filter
- Full book CRUD (add, edit, delete)
- Member registry with fine balances
- Active reservations list
- Fine collection modal

---

## API Endpoints Summary

### Auth `/api/auth`
| Method | Endpoint   | Description        |
|--------|------------|--------------------|
| POST   | /register  | Register member    |
| POST   | /login     | Login              |
| POST   | /logout    | Logout             |
| GET    | /me        | Current session    |
| PUT    | /profile   | Update profile     |

### Books `/api/books`
| Method | Endpoint        | Description            |
|--------|-----------------|------------------------|
| GET    | /               | List all books         |
| GET    | /:id            | Single book detail     |
| GET    | /meta/genres    | All genre names        |

### Borrows `/api/borrows`
| Method | Endpoint | Description             |
|--------|----------|-------------------------|
| GET    | /my      | Member's borrow history |
| GET    | /:id     | Single borrow detail    |

### Reserves `/api/reserves`
| Method | Endpoint | Description        |
|--------|----------|--------------------|
| POST   | /        | Create reservation |
| GET    | /my      | My reservations    |
| DELETE | /:id     | Cancel reservation |

### Wishlist `/api/wishlist`
| Method | Endpoint       | Description      |
|--------|----------------|------------------|
| POST   | /              | Add to wishlist  |
| GET    | /my            | My wishlist      |
| DELETE | /:book_id      | Remove           |
| GET    | /check/:book_id| Check if saved   |

### Reviews `/api/reviews`
| Method | Endpoint      | Description       |
|--------|---------------|-------------------|
| POST   | /             | Submit review     |
| GET    | /book/:id     | Book reviews      |

### Owner `/api/owner`
| Method | Endpoint          | Description            |
|--------|-------------------|------------------------|
| GET    | /stats            | Dashboard statistics   |
| GET    | /books            | All books              |
| POST   | /books            | Add book               |
| PUT    | /books/:id        | Edit book              |
| DELETE | /books/:id        | Delete book            |
| POST   | /issue            | Issue book to member   |
| POST   | /return           | Process return + fine  |
| GET    | /borrows          | All borrow records     |
| GET    | /members          | All members            |
| POST   | /collect-fine     | Collect fine payment   |
| GET    | /reservations     | Active reservations    |
| POST   | /notify           | Notify a member        |

---

## Database Tables

| Table          | Purpose                                  |
|----------------|------------------------------------------|
| users          | Members and owner accounts               |
| books          | Book catalogue with copy tracking        |
| borrows        | Issue/return records with fine data      |
| reservations   | Book reservations with expiry            |
| wishlist       | Member saved books                       |
| reviews        | Star ratings and text reviews            |
| notifications  | In-app notification system               |
| fine_payments  | Fine payment transaction history         |

---

## Extra Features Built

1. **Wishlist** — Save books for later reading
2. **Reservations** — Reserve unavailable books with 3-day pickup window
3. **Star Ratings & Reviews** — Members review borrowed books
4. **Automatic Fine Calculation** — Live ₹5/day overdue fine
5. **Fine Block** — Prevents borrowing when fine is unpaid
6. **Borrow Limit** — Max 3 books per member enforced
7. **Notifications** — In-app alerts for issues, returns, fines
8. **Rack Location Tracking** — Physical shelf location per book
9. **Copy Management** — Total vs available copies tracked
10. **Owner Notify** — Send custom messages to members

---

## Future Enhancements

1. PDF receipts for issue/return transactions
2. Email reminders for due dates
3. QR code scanning for book check-in/check-out
4. Advanced analytics with charts
5. Multiple library branch support
6. Online fine payment integration
7. Book request system for unavailable titles
8. Barcode ISBN lookup for auto-fill
9. Membership renewal management
10. Export reports to Excel/CSV

---

*Developed as a DBMS Mini Project — Department of Computer Science*
#   D B M S  
 