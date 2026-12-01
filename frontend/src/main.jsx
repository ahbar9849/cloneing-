import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Search, ShoppingBag, UserRound, Menu, X, ArrowRight, Plus, Minus, Trash2, Package, MapPin, ReceiptText, LogOut, ChevronDown, SlidersHorizontal, Check, AlertCircle, Sparkles, Heart, ShieldCheck, Truck, RotateCcw } from 'lucide-react';
import './styles.css';

// By default, use Vite's /api proxy so the existing FastAPI backend needs no CORS changes.
const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const money = (v) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(v || 0));
const art = ['art-sand','art-blue','art-lilac','art-green','art-peach','art-ink'];

async function request(path, { token, ...options } = {}) {
  const headers = { ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, { ...options, headers });
  const raw = await res.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!res.ok) throw new Error(data?.detail || data?.message || `Request failed (${res.status})`);
  return data;
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('forma_token') || '');
  const [user, setUser] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [cart, setCart] = useState({ items: [], total: 0 });
  const [orders, setOrders] = useState([]);
  const [bills, setBills] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('featured');
  const [page, setPage] = useState('shop');
  const [drawer, setDrawer] = useState('');
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name:'', email:'', password:'', phone:'' });
  const [addressForm, setAddressForm] = useState({ address_line_1:'', address_line_2:'', city:'', state:'', postal_code:'' });
  const [selectedAddress, setSelectedAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');
  const [mobileNav, setMobileNav] = useState(false);

  const notify = (msg) => { setToast(msg); window.clearTimeout(notify.timer); notify.timer = window.setTimeout(() => setToast(''), 3200); };
  const loadCatalog = useCallback(async () => {
    try {
      const [p,c] = await Promise.all([request('/api/v1/products/?limit=100&sort_by=name&order=asc'), request('/api/v1/categories/')]);
      setProducts(Array.isArray(p) ? p : []); setCategories(Array.isArray(c) ? c : []);
    } catch (e) { notify(`Couldn't load products: ${e.message}`); }
  }, []);
  const loadPrivate = useCallback(async (t) => {
    try {
      const [u, ca, o, a, b] = await Promise.all([
        request('/api/v1/users/me', {token:t}), request('/api/v1/cart', {token:t}), request('/api/v1/orders', {token:t}), request('/api/v1/address/', {token:t}), request('/api/v1/bills', {token:t})
      ]);
      setUser(u); setCart(ca || {items:[],total:0}); setOrders(o || []); setAddresses(a || []); setBills(b || []);
      if (a?.length) setSelectedAddress(String(a[0].id));
    } catch (e) { if (/token|credential|user not found/i.test(e.message)) logout(false); else notify(e.message); }
  }, []);
  useEffect(() => { loadCatalog(); }, [loadCatalog]);
  useEffect(() => { if (token) loadPrivate(token); else { setUser(null); setCart({items:[],total:0}); } }, [token, loadPrivate]);

  const logout = (show=true) => { localStorage.removeItem('forma_token'); setToken(''); setUser(null); setCart({items:[],total:0}); setOrders([]); setAddresses([]); setBills([]); setDrawer(''); if(show) notify('You have been signed out'); };
  const refreshCart = async () => { if (token) setCart(await request('/api/v1/cart', {token})); };
  const filtered = useMemo(() => {
    let list = products.filter(p => p.is_active && (category === 'all' || String(p.category_id) === String(category)) && `${p.name} ${p.description || ''} ${p.sku}`.toLowerCase().includes(query.toLowerCase()));
    if (sort === 'low') list = [...list].sort((a,b)=>a.price-b.price);
    if (sort === 'high') list = [...list].sort((a,b)=>b.price-a.price);
    if (sort === 'name') list = [...list].sort((a,b)=>a.name.localeCompare(b.name));
    return list;
  }, [products, category, query, sort]);

  const addToCart = async (product) => {
    if (!token) { setAuthMode('login'); setDrawer('auth'); notify('Sign in to add items to your bag'); return; }
    try { await request('/api/v1/cart/items', {token, method:'POST', body:JSON.stringify({product_id:product.id, quantity:1})}); await refreshCart(); notify(`${product.name} added to your bag`); }
    catch(e) { notify(e.message); }
  };
  const updateQty = async (item, quantity) => {
    try {
      if (quantity < 1) await request(`/api/v1/cart/items/${item.id}`, {token, method:'DELETE'});
      else await request(`/api/v1/cart/items/${item.id}`, {token, method:'PATCH', body:JSON.stringify({quantity})});
      await refreshCart();
    } catch(e) { notify(e.message); }
  };
  const submitAuth = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      if (authMode === 'register') {
        await request('/api/v1/auth/register', {method:'POST', body:JSON.stringify(authForm)});
      }
      const form = new URLSearchParams(); form.set('username', authForm.email); form.set('password', authForm.password);
      const data = await request('/api/v1/auth/login', {method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body:form});
      localStorage.setItem('forma_token', data.access_token); setToken(data.access_token); setDrawer(''); notify(authMode === 'register' ? 'Welcome to Forma — your account is ready' : 'Welcome back');
    } catch(e) { notify(e.message); } finally { setLoading(false); }
  };
  const saveAddress = async (e) => {
    e.preventDefault();
    try { const a = await request('/api/v1/address/', {token, method:'POST', body:JSON.stringify(addressForm)}); setAddresses(v=>[...v,a]); setSelectedAddress(String(a.id)); setAddressForm({address_line_1:'',address_line_2:'',city:'',state:'',postal_code:''}); notify('Delivery address saved'); }
    catch(e) { notify(e.message); }
  };
  const placeOrder = async () => {
    if (!selectedAddress) { notify('Add a delivery address first'); return; }
    setLoading(true);
    try { const order = await request('/api/v1/orders', {token, method:'POST', body:JSON.stringify({address_id:Number(selectedAddress)})}); await Promise.all([refreshCart(), loadPrivate(token)]); setDrawer(''); setPage('orders'); notify(`Order #${order.id} placed successfully`); }
    catch(e) { notify(e.message); } finally { setLoading(false); }
  };
  const cancelOrder = async (id) => { try { await request(`/api/v1/orders/${id}/cancel`, {token, method:'POST'}); await loadPrivate(token); notify(`Order #${id} cancelled`); } catch(e) { notify(e.message); } };

  const cartCount = cart.items?.reduce((n,i)=>n+i.quantity,0) || 0;
  const openAuth = () => { setAuthMode('login'); setDrawer('auth'); };
  const nav = [{id:'shop',label:'Shop'},{id:'orders',label:'My orders'},{id:'bills',label:'Invoices'}];

  return <div className="app-shell">
    <div className="announcement"><Sparkles size={13}/> Thoughtful finds for everyday living <span>·</span> Free shipping on orders over ₹2,000</div>
    <header className="header">
      <button className="icon-btn mobile-menu" onClick={()=>setMobileNav(v=>!v)} aria-label="Open menu">{mobileNav?<X/>:<Menu/>}</button>
      <button className="brand" onClick={()=>{setPage('shop');setCategory('all')}}><span className="brand-mark">f.</span><span>forma<span className="brand-dot">.</span></span></button>
      <nav className={`main-nav ${mobileNav?'nav-open':''}`}>
        {nav.map(n=><button key={n.id} className={page===n.id?'nav-active':''} onClick={()=>{setPage(n.id);setMobileNav(false)}}>{n.label}</button>)}
      </nav>
      <div className="header-actions">
        <button className="icon-btn search-trigger" onClick={()=>document.getElementById('product-search')?.focus()} aria-label="Search"><Search/></button>
        <button className="icon-btn account-trigger" onClick={()=>token?setDrawer('account'):openAuth()} aria-label="Account"><UserRound/></button>
        <button className="bag-btn" onClick={()=>token?setDrawer('cart'):openAuth()}><ShoppingBag size={18}/><span>Bag</span><b>{cartCount}</b></button>
      </div>
    </header>

    {page==='shop' && <main>
      <section className="hero">
        <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-line"/> THE EVERYDAY EDIT</div><h1>Make room for<br/><em>good things.</em></h1><p>Well-made essentials, considered details, and little upgrades that make every day feel a bit better.</p><button className="primary-btn" onClick={()=>document.getElementById('collection')?.scrollIntoView({behavior:'smooth'})}>Explore collection <ArrowRight size={17}/></button><div className="hero-note"><span className="avatar-stack"><i>F</i><i>+</i><i>Y</i></span><span>Loved by everyday explorers</span></div></div>
        <div className="hero-art"><div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/><div className="hero-sun"/><div className="hero-object object-one"><span>FORMA<br/>STUDIO</span></div><div className="hero-object object-two"/><div className="hero-object object-three"/><div className="hero-sticker">THE<br/>GOOD<br/>STUFF <ArrowRight size={18}/></div><div className="hero-caption">Objects for a life well lived. <span>01 / 04</span></div></div>
      </section>
      <section className="benefits"><div><Truck/><span><b>Easy delivery</b><small>To your doorstep</small></span></div><div><ShieldCheck/><span><b>Secure checkout</b><small>Your details stay safe</small></span></div><div><RotateCcw/><span><b>Made to last</b><small>Quality comes first</small></span></div></section>
      <section className="collection" id="collection">
        <div className="section-heading"><div><div className="eyebrow">A LITTLE BIT OF EVERYTHING</div><h2>Find your <em>favourite.</em></h2></div><span className="result-count">{filtered.length} PRODUCTS</span></div>
        <div className="shop-toolbar"><div className="category-pills"><button className={category==='all'?'pill-active':''} onClick={()=>setCategory('all')}>All products</button>{categories.map(c=><button key={c.id} className={String(category)===String(c.id)?'pill-active':''} onClick={()=>setCategory(String(c.id))}>{c.name}</button>)}</div><div className="toolbar-right"><label className="search-box"><Search size={16}/><input id="product-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search products"/><kbd>⌘ K</kbd></label><label className="sort-box"><SlidersHorizontal size={15}/><select value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name</option></select><ChevronDown size={14}/></label></div></div>
        {filtered.length ? <div className="product-grid">{filtered.map((p,i)=><article className="product-card" key={p.id}><div className={`product-art ${art[i%art.length]}`}><span className="product-number">{String(i+1).padStart(2,'0')}</span><div className={`product-shape shape-${i%6}`}><span>{p.name.split(' ').slice(0,2).join('\n').toUpperCase()}</span></div><button className="quick-add" onClick={()=>addToCart(p)} aria-label={`Add ${p.name} to bag`}><Plus size={19}/></button>{p.stock<=5&&<span className="stock-tag">Only {p.stock} left</span>}</div><div className="product-meta"><div><h3>{p.name}</h3><p>{p.description || `A considered ${p.name.toLowerCase()} for everyday use.`}</p></div><strong>{money(p.price)}</strong></div><div className="product-foot"><span>SKU · {p.sku}</span><span>{p.stock>0?'In stock':'Out of stock'}</span></div></article>)}</div> : <div className="empty-state"><Package size={32}/><h3>No products found</h3><p>Try another search or choose a different category.</p><button className="text-btn" onClick={()=>{setQuery('');setCategory('all')}}>Clear filters <ArrowRight size={15}/></button></div>}
      </section>
      <section className="closing-banner"><div><span className="eyebrow">THE FORMA PROMISE</span><h2>Less, but <em>better.</em></h2><p>We believe the things you use every day deserve a little more thought.</p></div><div className="banner-stamp">F<br/><span>FORM & FUNCTION</span></div></section>
    </main>}

    {page==='orders' && <main className="account-page"><div className="page-kicker">YOUR ACCOUNT / ORDERS</div><div className="page-title-row"><div><h1>Your <em>orders.</em></h1><p>All the good things you've ordered, in one place.</p></div><button className="outline-btn" onClick={()=>setPage('shop')}>Continue shopping <ArrowRight size={16}/></button></div>{!token?<SignInPrompt onClick={openAuth}/>:orders.length?<div className="orders-list">{orders.map(o=><article className="order-card" key={o.id}><div className="order-top"><div><span className="muted-label">ORDER NO.</span><b>#{o.id}</b></div><span className={`status ${o.status}`}>{o.status}</span><span className="order-date">{new Date(o.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</span><strong>{money(o.total)}</strong></div><div className="order-items">{o.items?.map(it=><div key={it.id}><span>{it.product_name_snapshot}</span><small>Qty {it.quantity} × {money(it.unit_price)}</small></div>)}</div><div className="order-bottom"><span><MapPin size={14}/> {o.shipping_address_snapshot?.city}, {o.shipping_address_snapshot?.state}</span><div>{o.status==='pending'&&<button className="cancel-btn" onClick={()=>cancelOrder(o.id)}>Cancel order</button>}<button className="text-btn" onClick={async()=>{try{const b=await request(`/api/v1/orders/${o.id}/bill`,{token});notify(`Invoice ${b.bill_number} · ${money(b.final_total)}`)}catch(e){notify(e.message)}}}>View invoice <ArrowRight size={14}/></button></div></div></article>)}</div>:<EmptyPage icon={<Package/>} title="No orders yet" text="Your next favourite thing is waiting to be found." action="Explore the collection" onAction={()=>setPage('shop')}/>}</main>}

    {page==='bills' && <main className="account-page"><div className="page-kicker">YOUR ACCOUNT / INVOICES</div><div className="page-title-row"><div><h1>Your <em>invoices.</em></h1><p>A tidy record of every purchase.</p></div></div>{!token?<SignInPrompt onClick={openAuth}/>:bills.length?<div className="bill-list">{bills.map(b=><div className="bill-row" key={b.id}><div className="bill-icon"><ReceiptText/></div><div className="bill-info"><b>{b.bill_number}</b><span>Order #{b.order_id} · {new Date(b.created_at).toLocaleDateString('en-IN')}</span></div><strong>{money(b.final_total)}</strong><span className="paid-pill"><Check size={13}/> Generated</span></div>)}</div>:<EmptyPage icon={<ReceiptText/>} title="No invoices yet" text="Invoices for your orders will show up here." action="Start shopping" onAction={()=>setPage('shop')}/>}</main>}

    <footer className="footer"><div className="footer-top"><div className="footer-brand"><span className="brand-mark">f.</span><div><b>forma.</b><p>Everyday, considered.</p></div></div><div className="footer-links"><span>EXPLORE</span><button onClick={()=>setPage('shop')}>Shop all</button><button onClick={()=>setPage('orders')}>My orders</button><button onClick={()=>setPage('bills')}>Invoices</button></div><div className="footer-note">Good things, thoughtfully chosen.<br/><span>© 2025 Forma Studio</span></div></div><div className="footer-bottom"><span>MADE FOR THE EVERYDAY.</span><span>DESIGNED WITH INTENTION · BUILT TO LAST</span></div></footer>

    {drawer && <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setDrawer('')}}><aside className={`drawer ${drawer==='auth'?'auth-drawer':''}`}>
      <div className="drawer-head"><div><span className="eyebrow">{drawer==='cart'?'YOUR SELECTION':drawer==='auth'?'WELCOME TO FORMA':'YOUR SPACE'}</span><h2>{drawer==='cart'?'Your bag.':drawer==='auth'?(authMode==='login'?'Welcome back.':'Join the good side.'):'Hello there.'}</h2></div><button className="icon-btn" onClick={()=>setDrawer('')}><X/></button></div>
      {drawer==='cart' && <>{cart.items?.length?<><div className="cart-items">{cart.items.map(item=><div className="cart-item" key={item.id}><div className={`cart-thumb ${art[item.product_id%art.length]}`}><span>{item.product?.name?.slice(0,2).toUpperCase()}</span></div><div className="cart-item-info"><b>{item.product?.name}</b><span>{money(item.product?.price)}</span><div className="qty-control"><button onClick={()=>updateQty(item,item.quantity-1)}><Minus size={13}/></button><span>{item.quantity}</span><button onClick={()=>updateQty(item,item.quantity+1)}><Plus size={13}/></button></div></div><div className="cart-item-end"><b>{money(item.subtotal)}</b><button className="remove-btn" onClick={()=>updateQty(item,0)}><Trash2 size={15}/></button></div></div>)}</div><div className="cart-summary"><div><span>Subtotal</span><b>{money(cart.total)}</b></div><p>Delivery fee is calculated at checkout.</p><button className="primary-btn full-btn" onClick={()=>{setDrawer('checkout');if(!addresses.length)notify('Add a delivery address to continue')}}>Continue to checkout <ArrowRight size={17}/></button><button className="continue-btn" onClick={()=>setDrawer('')}>Continue shopping</button></div></>:<div className="drawer-empty"><ShoppingBag size={34}/><h3>Your bag is taking a little break.</h3><p>Find something you love and add it here.</p><button className="primary-btn" onClick={()=>{setDrawer('');setPage('shop')}}>Explore products <ArrowRight size={16}/></button></div>}</>}
      {drawer==='auth' && <form className="auth-form" onSubmit={submitAuth}>{authMode==='register'&&<label>Full name<input required value={authForm.name} onChange={e=>setAuthForm({...authForm,name:e.target.value})} placeholder="Your name"/></label>}<label>Email address<input type="email" required value={authForm.email} onChange={e=>setAuthForm({...authForm,email:e.target.value})} placeholder="you@example.com"/></label>{authMode==='register'&&<label>Phone (optional)<input value={authForm.phone} onChange={e=>setAuthForm({...authForm,phone:e.target.value})} placeholder="Phone number"/></label>}<label>Password<input type="password" required minLength="8" value={authForm.password} onChange={e=>setAuthForm({...authForm,password:e.target.value})} placeholder="At least 8 characters"/></label><button className="primary-btn full-btn" disabled={loading}>{loading?'Please wait…':authMode==='login'?'Sign in':'Create account'} <ArrowRight size={17}/></button><p className="auth-switch">{authMode==='login'?"New around here?":"Already have an account?"} <button type="button" onClick={()=>setAuthMode(authMode==='login'?'register':'login')}>{authMode==='login'?'Create an account':'Sign in'}</button></p><p className="auth-legal">By continuing, you agree to our terms and privacy policy.</p></form>}
      {drawer==='account' && <div className="account-drawer"><div className="profile-avatar">{user?.name?.[0]?.toUpperCase()||'F'}</div><h3>{user?.name||'Your account'}</h3><p>{user?.email}</p><div className="account-menu"><button onClick={()=>{setPage('orders');setDrawer('')}}><Package/> My orders <ArrowRight/></button><button onClick={()=>{setPage('bills');setDrawer('')}}><ReceiptText/> Invoices <ArrowRight/></button><button onClick={()=>{setDrawer('addresses')}}><MapPin/> Delivery addresses <ArrowRight/></button><button onClick={()=>logout()}><LogOut/> Sign out <ArrowRight/></button></div></div>}
      {drawer==='checkout' && <div className="checkout-content"><div className="checkout-total"><span>Order subtotal</span><b>{money(cart.total)}</b></div><h3>Delivery address</h3>{addresses.map(a=><label className={`address-option ${selectedAddress===String(a.id)?'selected':''}`} key={a.id}><input type="radio" name="address" checked={selectedAddress===String(a.id)} onChange={()=>setSelectedAddress(String(a.id))}/><span><b>{a.address_line_1}</b><small>{a.address_line_2} {a.city}, {a.state} — {a.postal_code}</small></span><MapPin size={17}/></label>)}<button className="add-address-link" onClick={()=>setDrawer('new-address')}><Plus size={15}/> Add a new address</button><div className="checkout-foot"><p>Delivery fee is included in your final total as configured by the store.</p><button className="primary-btn full-btn" disabled={loading||!cart.items?.length} onClick={placeOrder}>{loading?'Placing order…':'Place order'} <ArrowRight size={17}/></button></div></div>}
      {drawer==='new-address' && <form className="auth-form" onSubmit={async e=>{await saveAddress(e);setDrawer('checkout')}}><h3>Where should we send it?</h3><label>Address line 1<input required value={addressForm.address_line_1} onChange={e=>setAddressForm({...addressForm,address_line_1:e.target.value})}/></label><label>Address line 2<input value={addressForm.address_line_2} onChange={e=>setAddressForm({...addressForm,address_line_2:e.target.value})}/></label><div className="form-row"><label>City<input required value={addressForm.city} onChange={e=>setAddressForm({...addressForm,city:e.target.value})}/></label><label>State<input required value={addressForm.state} onChange={e=>setAddressForm({...addressForm,state:e.target.value})}/></label></div><label>Postal code<input required value={addressForm.postal_code} onChange={e=>setAddressForm({...addressForm,postal_code:e.target.value})}/></label><button className="primary-btn full-btn">Save address <ArrowRight size={16}/></button></form>}
      {drawer==='addresses' && <div className="address-list">{addresses.map(a=><div className="saved-address" key={a.id}><MapPin/><div><b>{a.address_line_1}</b><span>{a.address_line_2} {a.city}, {a.state} {a.postal_code}</span></div></div>)}<button className="outline-btn" onClick={()=>setDrawer('new-address')}><Plus size={15}/> Add address</button></div>}
    </aside></div>}
    {toast && <div className="toast"><span className="toast-icon"><Check size={15}/></span>{toast}<button onClick={()=>setToast('')}><X size={14}/></button></div>}
  </div>;
}
function SignInPrompt({onClick}) { return <div className="signin-prompt"><UserRound size={28}/><h3>Sign in to see your details</h3><p>Your orders and invoices are saved to your account.</p><button className="primary-btn" onClick={onClick}>Sign in <ArrowRight size={16}/></button></div>; }
function EmptyPage({icon,title,text,action,onAction}) { return <div className="empty-state page-empty">{icon}<h3>{title}</h3><p>{text}</p><button className="text-btn" onClick={onAction}>{action} <ArrowRight size={15}/></button></div>; }

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
