// app.js - main wiring, data loading and event handlers
// NOTE: utils.js, news.js, map.js, charts.js must be loaded first

async function loadAllData(){
  showLoader(true);
  try {
    const [countries, global, vaccines] = await Promise.all([
      safeFetch(API_COUNTRIES).catch(()=>null),
      safeFetch(API_GLOBAL).catch(()=>null),
      safeFetch(API_VACCINES).catch(()=>null)
    ]);
    if (!countries) throw new Error('Countries fetch failed');

    // attach vaccine values
    const vmap = {};
    if (Array.isArray(vaccines)) vaccines.forEach(v => vmap[v.country] = v.timeline ? Object.values(v.timeline)[0] : null);
    countries.forEach(c => c.vaccinated = vmap[c.country] ?? null);

    countriesCache = countries;
    renderGlobal(global || {});
    renderMarkers(countries);
    populateSelectors(countries);
    renderTop10(countries);
    updateLastUpdated();
    fadeInCards();
  } catch(err){
    console.error('loadAllData err', err);
    alert('Failed to load data. See console.');
  } finally {
    showLoader(false);
  }
}

function renderGlobal(g){
  if (!g) return;
  qs('globalCases').innerText = num(g.cases);
  qs('globalRecovered').innerText = num(g.recovered);
  qs('globalDeaths').innerText = num(g.deaths);
  qs('globalVax').innerText = num(g.vaccinated ?? null);
}

function populateSelectors(list){
  const names = [...list].map(c=>c.country).sort((a,b)=>a.localeCompare(b));
  const datalist = qs('countryOptions');
  datalist.innerHTML = '';
  const sel = qs('countrySelect');
  const compareA = qs('compareA');
  const compareB = qs('compareB');

  sel.innerHTML = '';
  compareA.innerHTML = ''; compareB.innerHTML = '';

  names.forEach(name=>{
    const opt = document.createElement('option'); opt.value = name; datalist.appendChild(opt);
    sel.insertAdjacentHTML('beforeend', `<option value="${name}">${name}</option>`);
    compareA.insertAdjacentHTML('beforeend', `<option value="${name}">${name}</option>`);
    compareB.insertAdjacentHTML('beforeend', `<option value="${name}">${name}</option>`);
  });
}

// country details
function showCountryDetails(name){
  const country = countriesCache.find(c=> c.country.toLowerCase() === name.toLowerCase());
  if (!country) return alert('Country not found');
  qs('countryTitle').innerText = country.country;
  qs('countryStats').innerText = `Confirmed: ${num(country.cases)} · Active: ${num(country.active)} · Recovered: ${num(country.recovered)} · Deaths: ${num(country.deaths)} · Vax(est): ${num(country.vaccinated)}`;
  if (country.countryInfo?.flag) { qs('countryFlag').src = country.countryInfo.flag; qs('countryFlag').style.display = 'inline-block'; } else qs('countryFlag').style.display='none';
  renderCountryPie(country);
}

// history & predict
async function showHistory(country){
  showLoader(true);
  try {
    const r = await safeFetch(`${API_HISTORY}/${encodeURIComponent(country)}?lastdays=30`).catch(()=>null);
    if (!r) { alert('History not available for ' + country); return; }
    const timeline = r.timeline || r;
    const labels = Object.keys(timeline.cases);
    const cases = Object.values(timeline.cases);
    const deaths = Object.values(timeline.deaths);
    const recovered = Object.values(timeline.recovered || timeline.cases.map(()=>0));

    renderHistoryChart(labels, [
      { label:'Cases', data:cases, borderColor:'#ef4444', fill:false, tension:0.2 },
      { label:'Deaths', data:deaths, borderColor:'#374151', fill:false, tension:0.2 },
      { label:'Recovered', data:recovered, borderColor:'#10b981', fill:false, tension:0.2 }
    ]);
  } catch(err){
    console.error('history error', err);
    alert('Could not load history');
  } finally { showLoader(false); }
}

function predictNext(values, out=7, trainLen=14){
  // same linear regression logic kept
  const nTrain = Math.min(trainLen, values.length);
  const train = values.slice(-nTrain);
  const xs = train.map((_,i)=>i+1);
  const ys = train;
  const xMean = xs.reduce((a,b)=>a+b,0)/xs.length;
  const yMean = ys.reduce((a,b)=>a+b,0)/ys.length;
  const num = xs.reduce((s,xi,i)=> s + (xi - xMean)*(ys[i] - yMean), 0);
  const den = xs.reduce((s,xi)=> s + (xi - xMean)*(xi - xMean), 0) || 1;
  const slope = num/den;
  const intercept = yMean - slope*xMean;
  const lastX = xs[xs.length-1];
  const preds = [];
  for(let d=1; d<=out; d++){
    preds.push(Math.max(0, Math.round(intercept + slope*(lastX + d))));
  }
  return preds;
}

// compare
async function compareCountries(a,b){
  if (!a && !b) { alert('Choose at least one country'); return; }
  showLoader(true);
  try {
    const tasks = [];
    if (a) tasks.push(safeFetch(`${API_HISTORY}/${encodeURIComponent(a)}?lastdays=30`).catch(()=>null));
    if (b) tasks.push(safeFetch(`${API_HISTORY}/${encodeURIComponent(b)}?lastdays=30`).catch(()=>null));
    const res = await Promise.all(tasks);

    let labels = [];
    for(const r of res){ if (!r) continue; const tl = r.timeline || r; if (tl && tl.cases) { labels = Object.keys(tl.cases); break; } }
    if (labels.length === 0) { alert('No historical data available for selected country(s).'); return; }

    const datasets = [];
    const colors = ['#ef4444','#3b82f6','#10b981','#f59e0b'];
    let colorIndex = 0;
    const names = [a,b].filter(Boolean);
    for(let i=0;i<res.length;i++){
      const r = res[i]; if (!r) continue;
      const tl = r.timeline || r; const vals = Object.values(tl.cases || {});
      datasets.push({ label: names[i] || `Country ${i+1}`, data: vals, borderColor: colors[colorIndex++], fill:false, tension:0.2 });
    }

    renderCompareChart(labels, datasets);
  } catch(err){
    console.error('compare error', err);
    alert('Comparison failed. Check console.');
  } finally { showLoader(false); }
}

// UI bindings & bootstrap
document.addEventListener('DOMContentLoaded', async ()=> {
  initMap();
  showLoader(true);
  try {
    // initial empty charts so canvases reserve space
    const tctx = qs('topChart').getContext('2d'); topChart = new Chart(tctx, { type:'bar', data:{ labels:[], datasets:[{ data:[] }]}, options:{ maintainAspectRatio:false }});
    const hctx = qs('historyChart').getContext('2d'); historyChart = new Chart(hctx, { type:'line', data:{ labels:[], datasets:[]}, options:{ maintainAspectRatio:false }});
    const pctx = qs('countryPie').getContext('2d'); countryPieChart = new Chart(pctx, { type:'doughnut', data:{ labels:[], datasets:[]}, options:{ maintainAspectRatio:false }});
    const cctx = qs('compareChart').getContext('2d'); compareChart = new Chart(cctx, { type:'line', data:{ labels:[], datasets:[]}, options:{ maintainAspectRatio:false }});

    await loadAllData();
    await loadNews();
    startAutoRefresh();
    fadeInCards();
  } catch(e){
    console.error('bootstrap error', e);
  } finally {
    showLoader(false);
  }

  // Events
  qs('searchBtn').onclick = ()=> {
    const q = qs('searchBox').value.trim();
    const c = findCountryByName(q);
    if (!c) return alert('Country not found — try picking from suggestions');
    map.setView([c.countryInfo.lat, c.countryInfo.long], 5);
    L.popup().setLatLng([c.countryInfo.lat, c.countryInfo.long]).setContent(`<b>${c.country}</b><br>Cases: ${num(c.cases)}`).openOn(map);
  };

  qs('fitMap').onclick = ()=> {
    const latlngs = countriesCache.filter(c=> c.countryInfo && c.countryInfo.lat).map(c => [c.countryInfo.lat, c.countryInfo.long]);
    if (latlngs.length) map.fitBounds(latlngs);
  };

  qs('detailBtn').onclick = ()=> {
    const name = qs('countrySelect').value; if (!name) return alert('Select a country'); showCountryDetails(name);
  };
  qs('historyBtn').onclick = ()=> {
    const name = qs('countrySelect').value || qs('searchBox').value; if (!name) return alert('Select or search a country'); showHistory(name);
  };

  qs('predictBtn').onclick = async ()=> {
    const name = qs('countrySelect').value || qs('searchBox').value; if (!name) return alert('Select or search a country');
    showLoader(true);
    try {
      const r = await safeFetch(`${API_HISTORY}/${encodeURIComponent(name)}?lastdays=30`);
      const tl = r.timeline || r;
      const labels = Object.keys(tl.cases);
      const cases = Object.values(tl.cases);
      const preds = predictNext(cases,7,14);
      const futureDates = [];
      const last = new Date(labels[labels.length-1]);
      for(let i=1;i<=7;i++){ const d = new Date(last); d.setDate(d.getDate()+i); futureDates.push(d.toISOString().split('T')[0]); }
      const allLabels = [...labels, ...futureDates];
      const allData = [...cases, ...preds];
      renderHistoryChart(allLabels, [{ label:'Cases + prediction', data:allData, borderColor:'#ef4444', fill:false }]);
    } catch(err){ console.error(err); alert('Prediction failed'); } finally { showLoader(false); }
  };

  qs('compareBtn').onclick = ()=> {
    const a = qs('compareA').value || null; const b = qs('compareB').value || null;
    compareCountries(a,b);
  };

  qs('downloadBtn').onclick = downloadCSV;
  qs('downloadCSV').onclick = downloadCSV;
  qs('refreshBtn').onclick = async ()=> { await loadAllData(); await loadNews(); };
  qs('autoRefresh').onchange = ()=> { if (qs('autoRefresh').checked) startAutoRefresh(); else stopAutoRefresh(); };
  qs('refreshInterval').onchange = ()=> { if (qs('autoRefresh').checked) startAutoRefresh(); };
  qs('themeToggle').onclick = ()=> document.documentElement.classList.toggle('dark');
  qs('autoCenter').onclick = ()=> {
    const name = qs('countrySelect').value || qs('searchBox').value; const c = findCountryByName(name);
    if (!c) return alert('Select a country'); map.setView([c.countryInfo.lat, c.countryInfo.long], 5);
  };
});
