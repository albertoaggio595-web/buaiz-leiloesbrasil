
const ADMIN_EMAIL = 'albertoaggio595@gmail.com';
const ADMIN_PASS = 'Lk91txzp@';

function renderAdmin(){
  const area = document.getElementById('adminArea');
  const email = document.getElementById('adminEmail');
  const pass = document.getElementById('adminPass');
  document.getElementById('adminLogin').onclick = ()=>{ if(email.value===ADMIN_EMAIL && pass.value===ADMIN_PASS){ area.style.display='block'; loadAdminList(); } else alert('Credenciais inválidas'); };
  document.getElementById('createAuction').onclick = ()=>{
    const title = document.getElementById('title').value;
    const starting = Number(document.getElementById('starting').value);
    const minutes = Number(document.getElementById('minutes').value)||60;
    const image = document.getElementById('image').value||'images/prod1.jpg';
    const desc = document.getElementById('desc').value||'';
    if(!title||!starting) return alert('Título e preço inicial obrigatórios');
    const auctions = loadAuctions();
    const id = 'a'+Date.now();
    const newA = { id, title, description: desc, starting_price: starting, current_price: starting, min_increment: Math.max(1, Math.round(starting*0.01)), start_at: new Date().toISOString(), end_at: new Date(Date.now()+minutes*60000).toISOString(), image, bids: [] };
    auctions.push(newA); saveAuctions(auctions); alert('Leilão criado'); loadAdminList();
  };
}

function loadAdminList(){
  const list = document.getElementById('adminList');
  const a = loadAuctions();
  list.innerHTML = a.map(x=>`<div class="card"><strong>${x.title}</strong><div class="small">Atual: R$ ${Number(x.current_price).toLocaleString('pt-BR',{minimumFractionDigits:2})}</div></div>`).join('');
}

window.addEventListener('DOMContentLoaded', renderAdmin);
