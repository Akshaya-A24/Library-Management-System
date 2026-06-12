/* ============================================================
   LibraryApp — Shared JS Utilities
   ============================================================ */
const API = 'http://localhost:3000/api';

/* ── TOAST ────────────────────────────────────────────────── */
function showToast(msg, type='info', dur=3500) {
  let box = document.querySelector('.toast-container');
  if (!box) { box = document.createElement('div'); box.className='toast-container'; document.body.appendChild(box); }
  const icons = { success:'✅', error:'❌', info:'ℹ️', warning:'⚠️' };
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `<span>${icons[type]||'ℹ️'}</span><span>${msg}</span>`;
  box.appendChild(t);
  setTimeout(() => { t.style.animation='fadeOut .3s ease forwards'; setTimeout(()=>t.remove(),300); }, dur);
}

/* ── AUTH ─────────────────────────────────────────────────── */
async function getMe() {
  try { const r = await fetch(`${API}/auth/me`,{credentials:'include'}); if(!r.ok) return null; return (await r.json()).user; }
  catch { return null; }
}
async function requireAuth(to='/pages/login.html') { const u=await getMe(); if(!u){window.location.href=to;return null;} return u; }
async function requireOwner(to='/pages/owner-login.html') { const u=await getMe(); if(!u||u.role!=='owner'){window.location.href=to;return null;} return u; }
async function logout() { await fetch(`${API}/auth/logout`,{method:'POST',credentials:'include'}); window.location.href='/pages/index.html'; }

/* ── FORMAT ───────────────────────────────────────────────── */
function formatCurrency(n) { return '₹' + Number(n).toLocaleString('en-IN'); }
function formatDate(d) { if(!d) return '—'; return new Date(d).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}); }
function capitalize(s) { return s ? s.charAt(0).toUpperCase()+s.slice(1) : ''; }
function daysFromNow(dateStr) { if(!dateStr) return 0; const d=new Date(dateStr); d.setHours(0,0,0,0); const t=new Date(); t.setHours(0,0,0,0); return Math.floor((d-t)/(1000*60*60*24)); }

function statusBadge(status) {
  const m = { active:'badge-active', returned:'badge-returned', overdue:'badge-overdue', cancelled:'badge-muted', active_reservation:'badge-warning', fulfilled:'badge-success' };
  const labels = { active_reservation:'Reserved' };
  return `<span class="badge ${m[status]||'badge-muted'}">${labels[status]||capitalize(status)}</span>`;
}

function renderStars(rating, max=5) {
  let h=''; for(let i=1;i<=max;i++) h += i<=Math.round(rating) ? '★' : '☆'; return h;
}

/* ── API HELPER ───────────────────────────────────────────── */
async function apiFetch(url, opts={}) {
  const res = await fetch(API+url, {
    credentials:'include', headers:{'Content-Type':'application/json',...(opts.headers||{})}, ...opts
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error||'Request failed');
  return data;
}

/* ── BOOK CARD ────────────────────────────────────────────── */
function buildBookCard(b, extra='') {
  const avail = b.available_copies > 0;
  return `
    <div class="book-card" onclick="openBook(${b.id})">
      <div class="book-cover-wrap">
        <img src="${b.cover_url||'https://via.placeholder.com/200x280?text=📚'}" alt="${b.title}" class="book-cover"
          onerror="this.src='https://via.placeholder.com/200x280/4a1c0a/ffffff?text=📚'">
        <span class="book-avail-badge ${avail?'avail-yes':'avail-no'}">${avail?'Available':'Issued'}</span>
      </div>
      <div class="book-info">
        <div class="book-title">${b.title}</div>
        <div class="book-author">by ${b.author}</div>
        <span class="book-genre">${b.genre||'General'}</span>
        ${b.avg_rating > 0 ? `<div class="book-rating">${renderStars(b.avg_rating)} <small>${parseFloat(b.avg_rating).toFixed(1)} (${b.review_count||0})</small></div>` : ''}
      </div>
      <div class="book-card-footer">${extra}</div>
    </div>`;
}

/* ── NAVBAR ───────────────────────────────────────────────── */
function initNavbar() {
  const nb = document.querySelector('.navbar');
  if(nb) window.addEventListener('scroll', ()=>nb.classList.toggle('scrolled', window.scrollY>20));
  const ham=document.querySelector('.hamburger'); const links=document.querySelector('.nav-links');
  if(ham&&links) ham.addEventListener('click',()=>links.classList.toggle('open'));
}

async function initNavUser() {
  const area = document.querySelector('.nav-user-area');
  if(!area) return;
  const user = await getMe();
  if(user) {
    const dash = user.role==='owner' ? '/pages/owner-dashboard.html' : '/pages/dashboard.html';
    area.innerHTML = `<a href="${dash}">Dashboard</a><a href="#" class="nav-btn btn" onclick="logout();return false;">Logout</a>`;
  } else {
    area.innerHTML = `<a href="/pages/login.html">Member Login</a><a href="/pages/owner-login.html">Owner Login</a><a href="/pages/register.html" class="nav-btn btn">Join Library</a>`;
  }
}

document.addEventListener('DOMContentLoaded', ()=>{ initNavbar(); initNavUser(); });
