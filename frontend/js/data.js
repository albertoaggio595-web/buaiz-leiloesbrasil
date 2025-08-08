
// sample data and helpers (stored in localStorage for demo)
const STORAGE_KEY = 'buaiz_auctions_v1';

function sampleAuctions() {
  return [
    { id: 'a1', title: 'Trator Massey Ferguson', description: 'Trator em ótimo estado.', starting_price: 85000, current_price: 85000, min_increment: 500, start_at: new Date().toISOString(), end_at: new Date(Date.now()+1000*60*60).toISOString(), image: 'images/prod1.jpg', bids: [] },
    { id: 'a2', title: 'Caminhão Mercedes-Benz', description: 'Caminhão ano 2012, carroceria nova.', starting_price: 120000, current_price: 120000, min_increment: 1000, start_at: new Date().toISOString(), end_at: new Date(Date.now()+1000*60*120).toISOString(), image: 'images/prod2.jpg', bids: [] }
  ];
}

function loadAuctions(){ const raw = localStorage.getItem(STORAGE_KEY); if(raw) return JSON.parse(raw); const s = sampleAuctions(); localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); return s; }
function saveAuctions(arr){ localStorage.setItem(STORAGE_KEY, JSON.stringify(arr)); }

function findAuction(id){ return loadAuctions().find(a=>a.id===id); }
