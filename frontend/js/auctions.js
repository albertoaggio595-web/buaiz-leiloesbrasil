
function formatMoney(n){ return n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}); }
function renderList(){
  const data = loadAuctions();
  const list = document.getElementById('list');
  list.innerHTML='';
  data.forEach(a=>{
    const el = document.createElement('div'); el.className='card';
    el.innerHTML = `<img src="${a.image}"><h3>${a.title}</h3><p class="small">${a.description}</p><p>Termina: ${new Date(a.end_at).toLocaleString()}</p><p class="price">R$ ${formatMoney(a.current_price)}</p><a class="btn" href="auction.html?id=${a.id}">Ver</a>`;
    list.appendChild(el);
  });
}
window.addEventListener('DOMContentLoaded', renderList);
