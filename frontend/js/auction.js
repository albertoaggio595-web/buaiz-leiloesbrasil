
function getParam(k){ return new URLSearchParams(location.search).get(k); }
function formatMoney(n){ return n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}); }
async function renderDetail(){
  let id = getParam('id');
  const a0 = findAuction(id);
  const d = document.getElementById('detail');
  if(!a0){ d.innerHTML='<p>Leilão não encontrado</p>'; return; }
  let a = a0;
  d.innerHTML = `<div class="auction-detail card"><div><img src="${a.image}" style="width:100%;border-radius:6px"><h2>${a.title}</h2><p>${a.description}</p></div>
  <div class="card"><h3>Detalhes</h3><p>Atual: R$ <span id="curPrice">${formatMoney(a.current_price)}</span></p><p>Termina em: <span id="endsAt">${new Date(a.end_at).toLocaleString()}</span></p>
  <input id="bidVal" type="number" placeholder="Seu lance"><button id="bidBtn" class="btn">Dar Lance</button>
  <h4>Histórico</h4><ul id="history"></ul></div></div>`;
  renderHistory(a);
  startCountdown(a);
  document.getElementById('bidBtn').onclick = ()=>{ const v = Number(document.getElementById('bidVal').value); placeBid(a.id, v); };
}

function renderHistory(a){
  const h = document.getElementById('history');
  h.innerHTML = (a.bids||[]).slice().reverse().map(b=>`<li>${new Date(b.time).toLocaleString()} - R$ ${b.amount.toLocaleString('pt-BR',{minimumFractionDigits:2})} - ${b.bidder}</li>`).join('') || '<li>Sem lances</li>';
}

function placeBid(id, amount){
  const auctions = loadAuctions();
  const a = auctions.find(x=>x.id===id);
  if(!a) return alert('Leilão não encontrado');
  const minNext = Number(a.current_price) + Number(a.min_increment || 1);
  if(Number(amount) < minNext) return alert('Valor menor que o mínimo necessário: R$ '+minNext.toLocaleString('pt-BR'));
  a.current_price = Number(amount);
  a.bids = a.bids || [];
  a.bids.push({ bidder: 'Usuário (demo)', amount: Number(amount), time: new Date().toISOString() });
  const now = new Date();
  const secondsLeft = (new Date(a.end_at) - now)/1000;
  if(secondsLeft <= 60){ a.end_at = new Date(new Date(a.end_at).getTime() + 60*1000).toISOString(); alert('Tempo estendido por 60s'); }
  saveAuctions(auctions);
  document.getElementById('curPrice').textContent = Number(a.current_price).toLocaleString('pt-BR',{minimumFractionDigits:2});
  renderHistory(a);
}

function startCountdown(a){
  const el = document.getElementById('endsAt');
  function tick(){
    const fresh = findAuction(a.id);
    if(!fresh) return;
    const left = new Date(fresh.end_at) - new Date();
    if(left <=0){ el.textContent = 'Finalizado'; clearInterval(int); return; }
    const m = Math.floor(left/60000); const s = Math.floor((left%60000)/1000);
    el.textContent = m+'m '+s+'s';
  }
  tick();
  const int = setInterval(tick,1000);
}

window.addEventListener('DOMContentLoaded', renderDetail);
