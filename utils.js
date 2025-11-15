// utilities, constants, global state
const API_COUNTRIES = 'https://disease.sh/v3/covid-19/countries';
const API_GLOBAL = 'https://disease.sh/v3/covid-19/all';
const API_HISTORY = 'https://disease.sh/v3/covid-19/historical'; // /{country}?lastdays=30
const API_VACCINES = 'https://disease.sh/v3/covid-19/vaccine/coverage/countries?lastdays=1&fullData=false';
const NEWS_GOOGLE = 'https://news.google.com/rss/search?q=COVID-19';
const REDDIT_RSS = 'https://www.reddit.com/r/coronavirus/.rss';
const CORS_PROXY = 'https://api.allorigins.win/raw?url='; // simple no-key proxy for RSS

let countriesCache = [];
let autoRefreshTimer = null;
let animationsEnabled = true;

// DOM helpers
function qs(id){ return document.getElementById(id); }
function showLoader(on=true){ qs('loader').style.display = on ? 'flex' : 'none'; }
function num(x){ return x==null ? '—' : x.toLocaleString(); }

// fetch wrapper
async function safeFetch(url){
  const r = await fetch(url);
  if(!r.ok) throw new Error('Network error '+r.status);
  return r.json();
}

// simple card fade
function fadeInCards(){ if(!animationsEnabled) return; document.querySelectorAll('.card').forEach((c,i)=> setTimeout(()=> c.classList.add('show'), i*80)); }
function fadeOutCards(){ document.querySelectorAll('.card').forEach(c=> c.classList.remove('show')); }

// auto-refresh control
function startAutoRefresh(){
  stopAutoRefresh();
  if (!qs('autoRefresh').checked) return;
  const interval = parseInt(qs('refreshInterval').value,10) || 30000;
  autoRefreshTimer = setInterval(async ()=> {
    await loadAllData();
    await loadNews();
  }, interval);
}
function stopAutoRefresh(){ if (autoRefreshTimer) { clearInterval(autoRefreshTimer); autoRefreshTimer = null; } }

// tolerant country lookup
function findCountryByName(q){
  if (!q) return null;
  q = q.trim().toLowerCase();
  return countriesCache.find(c => c.country.toLowerCase() === q || (c.countryInfo?.iso2 && c.countryInfo.iso2.toLowerCase() === q) || (c.countryInfo?.iso3 && c.countryInfo.iso3.toLowerCase() === q));
}

function updateLastUpdated(){ qs('lastUpdated').innerText = new Date().toLocaleString(); }

// CSV download (snapshot of countriesCache)
function downloadCSV(){
  if (!countriesCache.length) return alert('No data to download');
  const header = ['country','cases','todayCases','deaths','todayDeaths','recovered','active','population','casesPerOneMillion','vaccinated'];
  const rows = countriesCache.map(c => header.map(h => {
    if (h === 'vaccinated') return c.vaccinated ?? '';
    return (c[h] == null) ? '' : `"${String(c[h]).replace(/"/g,'""')}"`;
  }).join(','));
  const csv = [header.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'covid_countries_snapshot.csv'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}
