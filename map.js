// map.js - map initialization and marker rendering
let map, markersLayer, heatLayer;

function initMap(){
  map = L.map('map', { worldCopyJump:true }).setView([20,0], 2);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{ maxZoom:18 }).addTo(map);
  markersLayer = L.layerGroup().addTo(map);
  heatLayer = null;
}

function renderMarkers(list){
  markersLayer.clearLayers();
  const heatPoints = [];
  for(const c of list){
    const lat = c.countryInfo?.lat, lon = c.countryInfo?.long;
    if (lat == null || lon == null) continue;
    const radius = Math.max(5, Math.log10(Math.max(c.cases,10)) * 6);
    const color = c.casesPerOneMillion > 20000 ? '#7f1720' : (c.casesPerOneMillion > 5000 ? '#f29b0f' : '#2b7cff');

    const marker = L.circleMarker([lat,lon], {
      radius, fillColor: color, color:'#111', weight:0.4, fillOpacity:0.6
    }).bindPopup(`<b>${c.country}</b><br>Cases: ${num(c.cases)}<br>Active: ${num(c.active)}<br>Recovered: ${num(c.recovered)}<br>Deaths: ${num(c.deaths)}<br>Vax(est): ${num(c.vaccinated)}`);
    markersLayer.addLayer(marker);

    heatPoints.push([lat,lon, Math.log10(Math.max(c.cases,10))]);
  }

  if (qs('heatToggle').checked) {
    if (heatLayer) map.removeLayer(heatLayer);
    heatLayer = L.heatLayer(heatPoints, { radius: 25, blur: 30, maxZoom: 6 }).addTo(map);
  } else {
    if (heatLayer) { map.removeLayer(heatLayer); heatLayer = null; }
  }
}
