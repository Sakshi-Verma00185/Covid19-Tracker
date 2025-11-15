// charts.js - Chart rendering utilities
let topChart, historyChart, countryPieChart, compareChart;

function renderTop10(list){
  const sorted = [...list].sort((a,b)=> b.cases - a.cases).slice(0,10);
  const labels = sorted.map(s=>s.country);
  const data = sorted.map(s=>s.cases);
  const ctx = qs('topChart').getContext('2d');
  if (topChart) topChart.destroy();
  topChart = new Chart(ctx, {
    type:'bar',
    data: { labels, datasets:[{ label:'Confirmed', data, backgroundColor: labels.map(()=> 'rgba(59,130,246,0.8)') }]},
    options: { responsive:true, maintainAspectRatio:false, animation: { duration: 800 } }
  });
}

function renderCountryPie(country){
  const ctx = qs('countryPie').getContext('2d');
  if (countryPieChart) countryPieChart.destroy();
  countryPieChart = new Chart(ctx, {
    type:'doughnut',
    data: {
      labels:['Active','Recovered','Deaths','Vaccinated(est)'],
      datasets:[{ data:[country.active||0, country.recovered||0, country.deaths||0, country.vaccinated||0], backgroundColor:['#f59e0b','#10b981','#ef4444','#3b82f6'] }]
    },
    options:{ responsive:true, maintainAspectRatio:false, animation:{ duration:800 } }
  });
}

function renderHistoryChart(labels, datasets){
  const ctx = qs('historyChart').getContext('2d');
  if (historyChart) historyChart.destroy();
  historyChart = new Chart(ctx, { type:'line', data:{ labels, datasets }, options:{ responsive:true, maintainAspectRatio:false, animation:{ duration:900 } }});
}

function renderCompareChart(labels, datasets){
  const ctx = qs('compareChart').getContext('2d');
  if (compareChart) compareChart.destroy();
  compareChart = new Chart(ctx, { type:'line', data:{ labels, datasets }, options:{ responsive:true, maintainAspectRatio:false, animation:{ duration:800 } }});
}
