require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const http = require('http');
const { Server } = require('socket.io');

const stripeLib = process.env.STRIPE_SECRET_KEY ? require('stripe')(process.env.STRIPE_SECRET_KEY) : null;

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());
app.use(express.static('frontend'));

const pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/auctions_db' });

async function ensureSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (id SERIAL PRIMARY KEY, name TEXT, email TEXT UNIQUE, password_hash TEXT, role TEXT DEFAULT 'buyer', created_at TIMESTAMP DEFAULT now());
    CREATE TABLE IF NOT EXISTS auctions (id SERIAL PRIMARY KEY, seller_id INTEGER REFERENCES users(id), title TEXT, description TEXT, starting_price NUMERIC(12,2), current_price NUMERIC(12,2), min_increment NUMERIC(12,2) DEFAULT 1, start_at TIMESTAMP, end_at TIMESTAMP, status TEXT DEFAULT 'active', image TEXT, created_at TIMESTAMP DEFAULT now());
    CREATE TABLE IF NOT EXISTS bids (id SERIAL PRIMARY KEY, auction_id INTEGER REFERENCES auctions(id) ON DELETE CASCADE, bidder_id INTEGER REFERENCES users(id), amount NUMERIC(12,2), created_at TIMESTAMP DEFAULT now());
    CREATE TABLE IF NOT EXISTS payments (id SERIAL PRIMARY KEY, auction_id INTEGER REFERENCES auctions(id), payer_id INTEGER REFERENCES users(id), amount NUMERIC(12,2), status TEXT DEFAULT 'pending', external_id TEXT, created_at TIMESTAMP DEFAULT now());
  `);
}
ensureSchema().catch(console.error);

const JWT_SECRET = process.env.JWT_SECRET || 'dev_jwt_secret';
function signToken(user){ return jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' }); }

async function createAdminIfNeeded() {
  try {
    const adminEmailEnv = process.env.PRECREATE_ADMIN_EMAIL;
    const adminPassEnv = process.env.PRECREATE_ADMIN_PASS;
    if(!adminEmailEnv || !adminPassEnv) return;
    const r = await pool.query('SELECT id FROM users WHERE email=$1', [adminEmailEnv]);
    if(r.rows.length > 0) return; // already exists
    const hash = await bcrypt.hash(adminPassEnv, 10);
    await pool.query('INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,$4)', ['Admin', adminEmailEnv, hash, 'admin']);
    console.log('Admin user created:', adminEmailEnv);
  } catch(e) { console.error('Error creating admin', e); }
}
createAdminIfNeeded();

// Auth routes
app.post('/api/auth/register', async (req,res)=>{ const { name, email, password } = req.body; if(!email||!password) return res.status(400).json({ error: 'Email e senha obrigatórios' }); const hash = await bcrypt.hash(password, 10); try{ const r = await pool.query('INSERT INTO users (name,email,password_hash) VALUES ($1,$2,$3) RETURNING id,name,email,role',[name,email,hash]); const user = r.rows[0]; const token = signToken(user); res.json({ user, token }); }catch(e){ res.status(400).json({ error: 'Email já cadastrado' }); } });

app.post('/api/auth/login', async (req,res)=>{ const { email, password } = req.body; const r = await pool.query('SELECT * FROM users WHERE email=$1', [email]); const user = r.rows[0]; if(!user) return res.status(400).json({ error: 'Usuário não encontrado' }); const ok = await bcrypt.compare(password, user.password_hash); if(!ok) return res.status(400).json({ error: 'Senha inválida' }); const token = signToken(user); res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } }); });

// Auctions endpoints
app.get('/api/auctions', async (req,res)=>{ const r = await pool.query('SELECT * FROM auctions WHERE status=$1 ORDER BY end_at ASC', ['active']); res.json(r.rows); });
app.get('/api/auctions/:id', async (req,res)=>{ const id = req.params.id; const a = (await pool.query('SELECT * FROM auctions WHERE id=$1', [id])).rows[0]; if(!a) return res.status(404).json({ error: 'Not found' }); const bids = (await pool.query('SELECT b.*, u.name as bidder_name FROM bids b LEFT JOIN users u ON u.id=b.bidder_id WHERE b.auction_id=$1 ORDER BY created_at DESC LIMIT 100', [id])).rows; res.json({ auction: a, bids }); });

async function authMiddleware(req,res,next){ const auth = req.headers.authorization; if(!auth) return res.status(401).json({ error: 'No token' }); const token = auth.split(' ')[1]; try{ const data = jwt.verify(token, JWT_SECRET); const r = await pool.query('SELECT id,name,email,role FROM users WHERE id=$1', [data.id]); if(!r.rows[0]) return res.status(401).json({ error: 'Invalid token' }); req.user = r.rows[0]; next(); }catch(e){ return res.status(401).json({ error: 'Invalid token' }); } }

app.post('/api/auctions', authMiddleware, async (req,res)=>{ const { title, description, starting_price, min_increment, minutes, image } = req.body; const start_at = new Date(); const end_at = new Date(Date.now() + (Number(minutes)||60)*60000); const r = await pool.query('INSERT INTO auctions (seller_id,title,description,starting_price,current_price,min_increment,start_at,end_at,image) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *', [req.user.id, title, description, starting_price, starting_price, min_increment||1, start_at, end_at, image||null]); res.json(r.rows[0]); });

app.post('/api/auctions/:id/bids', authMiddleware, async (req,res)=>{ const auctionId = req.params.id; const { amount } = req.body; try{ await pool.query('BEGIN'); const a = (await pool.query('SELECT * FROM auctions WHERE id=$1 FOR UPDATE', [auctionId])).rows[0]; if(!a){ await pool.query('ROLLBACK'); return res.status(404).json({ error: 'Auction not found' }); } if(new Date(a.end_at) <= new Date()){ await pool.query('ROLLBACK'); return res.status(400).json({ error: 'Auction ended' }); } const minNext = Number(a.current_price || a.starting_price) + Number(a.min_increment || 1); if(Number(amount) < minNext){ await pool.query('ROLLBACK'); return res.status(400).json({ error: 'Amount too low', minNext }); } const bidRes = await pool.query('INSERT INTO bids (auction_id,bidder_id,amount) VALUES ($1,$2,$3) RETURNING *', [auctionId, req.user.id, amount]); await pool.query('UPDATE auctions SET current_price=$1 WHERE id=$2', [amount, auctionId]); const now = new Date(); const secondsLeft = (new Date(a.end_at) - now) / 1000; if(secondsLeft <= 60){ const newEnd = new Date(new Date(a.end_at).getTime() + 60*1000); await pool.query('UPDATE auctions SET end_at=$1 WHERE id=$2', [newEnd, auctionId]); io.to('auction_'+auctionId).emit('auction_extended', { auctionId, end_at: newEnd }); } await pool.query('COMMIT'); const bid = bidRes.rows[0]; io.to('auction_'+auctionId).emit('new_bid', { auctionId, bid, bidder: req.user.name }); res.json({ success:true, bid }); }catch(e){ await pool.query('ROLLBACK'); console.error(e); res.status(500).json({ error: 'Internal error' }); } });

app.post('/api/payments/create-checkout-session', authMiddleware, async (req,res)=>{ if(!stripeLib) return res.status(500).json({ error: 'Stripe não configurado' }); const { auctionId, success_url, cancel_url } = req.body; try{ const ares = await pool.query('SELECT * FROM auctions WHERE id=$1', [auctionId]); const auction = ares.rows[0]; if(!auction) return res.status(404).json({ error: 'Leilão não encontrado' }); const session = await stripeLib.checkout.sessions.create({ payment_method_types: ['card'], mode: 'payment', line_items: [{ price_data: { currency: 'brl', product_data: { name: auction.title, description: auction.description || '' }, unit_amount: Math.round(Number(auction.current_price) * 100) }, quantity: 1 }], success_url: success_url || (req.headers.origin + '/success.html'), cancel_url: cancel_url || (req.headers.origin + '/auction.html?id=' + auctionId), metadata: { auction_id: String(auctionId), user_id: String(req.user.id) } }); res.json({ sessionId: session.id, url: session.url }); }catch(e){ console.error(e); res.status(500).json({ error: 'Erro ao criar sessão Stripe' }); } });

app.post('/webhooks/stripe', express.raw({ type: 'application/json' }), async (req,res)=>{ if(!stripeLib) return res.status(500).send('Stripe não configurado'); const sig = req.headers['stripe-signature']; const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET; let event; try{ if(webhookSecret) event = stripeLib.webhooks.constructEvent(req.body, sig, webhookSecret); else event = JSON.parse(req.body.toString()); }catch(err){ console.error('Webhook signature verification failed.', err.message); return res.status(400).send(`Webhook Error: ${err.message}`); } if(event.type === 'checkout.session.completed'){ const session = event.data.object; const auctionId = session.metadata ? session.metadata.auction_id : null; const userId = session.metadata ? session.metadata.user_id : null; const amount_total = session.amount_total ? session.amount_total / 100.0 : null; try{ await pool.query('INSERT INTO payments (auction_id,payer_id,amount,status,external_id) VALUES ($1,$2,$3,$4,$5)', [auctionId ? Number(auctionId) : null, userId ? Number(userId) : null, amount_total || 0, 'succeeded', session.id]); console.log('Payment recorded for session', session.id); }catch(e){ console.error('Error recording payment', e); } } res.json({ received: true }); });

io.on('connection', socket => { socket.on('join_auction', ({ auctionId }) => { socket.join('auction_'+auctionId); }); });

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log('Server running on port', PORT));
