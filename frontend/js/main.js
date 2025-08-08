
function formatMoney(n){ return n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}); }
function renderFeatured(){
  const data = loadAuctions();
  const cont = document.getElementById('featured');
  cont.innerHTML='';
  data.slice(0,6).forEach(a=>{
    const div = document.createElement('div'); div.className='card';
    div.innerHTML = `<img src="${a.image}"><h3>${a.title}</h3><p class="small">${a.description}</p><p class="price">R$ ${formatMoney(a.current_price)}</p><div class="list-inline"><a class="btn" href="auction.html?id=${a.id}">Ver Leilão</a></div>`;
    cont.appendChild(div);
  });
}
window.addEventListener('DOMContentLoaded', renderFeatured);
