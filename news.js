// news.js - loads Google News RSS + Reddit RSS via proxy
async function loadNews(){
  try {
    const [gTxt, rTxt] = await Promise.all([
      fetch(CORS_PROXY + encodeURIComponent(NEWS_GOOGLE)).then(r=>r.text()).catch(()=>null),
      fetch(CORS_PROXY + encodeURIComponent(REDDIT_RSS)).then(r=>r.text()).catch(()=>null)
    ]);
    const parser = new DOMParser();
    let html = '';
    if (gTxt) {
      const gDoc = parser.parseFromString(gTxt, 'text/xml');
      const items = [...gDoc.querySelectorAll('item')].slice(0,6);
      html += '<ul class="small space-y-2">';
      items.forEach(it => {
        const t = it.querySelector('title')?.textContent || ''; const l = it.querySelector('link')?.textContent || '#';
        html += `<li><a href="${l}" target="_blank" class="text-sky-600">${t}</a></li>`;
      });
      html += '</ul><hr/>';
    }
    if (rTxt) {
      const rDoc = parser.parseFromString(rTxt, 'text/xml');
      const items = [...rDoc.querySelectorAll('entry')].slice(0,6);
      html += '<h4 class="small">Reddit (r/coronavirus)</h4><ul class="small">';
      items.forEach(it => {
        const t = it.querySelector('title')?.textContent || ''; const l = it.querySelector('link')?.getAttribute('href') || '#';
        html += `<li><a href="${l}" target="_blank" class="text-sky-600">${t}</a></li>`;
      });
      html += '</ul>';
    }
    qs('news').innerHTML = html || '<div class="small muted">No news available.</div>';
  } catch(err){
    console.error('news error', err);
    qs('news').innerHTML = '<div class="small muted">News unavailable.</div>';
  }
}
