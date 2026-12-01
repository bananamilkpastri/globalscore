const LEAGUES = [
  { id: 'eng.1', name: 'Premier League' },
  { id: 'esp.1', name: 'La Liga' },
  { id: 'ita.1', name: 'Serie A' },
  { id: 'ger.1', name: 'Bundesliga' },
  { id: 'uefa.champions', name: 'Champions League' }
];

let selectedLeague = 'all';
let searchQuery = '';
let allMatches = [];
let allNews = [];

function initDateAndTheme() {
  document.getElementById('current-date').textContent = new Date().toLocaleDateString('en-US', {
    weekday: 'long', month: 'short', day: 'numeric', year: 'numeric'
  });
  document.getElementById('year-now').textContent = new Date().getFullYear();

  const btn = document.getElementById('theme-toggle');
  if (localStorage.getItem('gs_theme') === 'light') {
    document.body.classList.add('light');
    btn.textContent = '🌙 Dark';
  }
  btn.addEventListener('click', () => {
    document.body.classList.toggle('light');
    const isLight = document.body.classList.contains('light');
    localStorage.setItem('gs_theme', isLight ? 'light' : 'dark');
    btn.textContent = isLight ? '🌙 Dark' : '☀️ Light';
  });
}

async function fetchScores() {
  const statusEl = document.getElementById('score-status');
  statusEl.textContent = 'Updating...';

  const targets = selectedLeague === 'all'
    ? LEAGUES
    : LEAGUES.filter((l) => l.id === selectedLeague);

  try {
    const results = await Promise.all(
      targets.map(async (league) => {
        const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${league.id}/scoreboard`;
        const res = await fetch(url);
        if (!res.ok) return [];
        const data = await res.json();
        return (data.events || []).map((ev) => {
          const comp = ev.competitions?.[0];
          const home = comp?.competitors?.find((c) => c.homeAway === 'home');
          const away = comp?.competitors?.find((c) => c.homeAway === 'away');
          const state = ev.status?.type?.state || 'pre';
          return {
            id: ev.id,
            league: league.name,
            statusText: ev.status?.type?.shortDetail || 'Scheduled',
            state,
            homeName: home?.team?.shortDisplayName || 'Home',
            homeLogo: home?.team?.logo || '',
            homeScore: home?.score ?? '-',
            awayName: away?.team?.shortDisplayName || 'Away',
            awayLogo: away?.team?.logo || '',
            awayScore: away?.score ?? '-'
          };
        });
      })
    );

    allMatches = results.flat();
    statusEl.textContent = `Updated ${new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
    renderScores();
  } catch (err) {
    statusEl.textContent = 'Failed to update';
    console.warn('Score fetch error:', err);
  }
}

function renderScores() {
  const grid = document.getElementById('scoreboard-grid');
  const q = searchQuery.toLowerCase();
  const filtered = allMatches.filter((m) =>
    !q || m.homeName.toLowerCase().includes(q) || m.awayName.toLowerCase().includes(q) || m.league.toLowerCase().includes(q)
  );

  if (!filtered.length) {
    grid.innerHTML = '<div class="loading-box">No matches found for this selection today.</div>';
    return;
  }

  grid.innerHTML = filtered.slice(0, 18).map((m) => {
    const pillClass = m.state === 'in' ? 'status-live' : m.state === 'post' ? 'status-ft' : 'status-pre';
    return `
      <div class="match-card">
        <div class="match-top">
          <span>${m.league}</span>
          <span class="status-pill ${pillClass}">${m.statusText}</span>
        </div>
        <div class="team-row">
          <div class="team-info">
            ${m.homeLogo ? `<img class="team-logo" src="${m.homeLogo}" alt="${m.homeName}" loading="lazy" />` : ''}
            <span>${m.homeName}</span>
          </div>
          <span class="team-score">${m.state === 'pre' ? '-' : m.homeScore}</span>
        </div>
        <div class="team-row">
          <div class="team-info">
            ${m.awayLogo ? `<img class="team-logo" src="${m.awayLogo}" alt="${m.awayName}" loading="lazy" />` : ''}
            <span>${m.awayName}</span>
          </div>
          <span class="team-score">${m.state === 'pre' ? '-' : m.awayScore}</span>
        </div>
      </div>
    `;
  }).join('');
}

async function loadNews() {
  try {
    const res = await fetch('data/news.json');
    if (res.ok) {
      const data = await res.json();
      allNews = data.articles || [];
      renderNews();
    }
  } catch (err) {
    console.warn('News load error:', err);
  }
}

function renderNews() {
  const grid = document.getElementById('news-grid');
  const q = searchQuery.toLowerCase();
  const filtered = allNews.filter((a) => !q || a.title.toLowerCase().includes(q) || a.excerpt.toLowerCase().includes(q));
  document.getElementById('news-count').textContent = `${filtered.length} articles`;

  if (!filtered.length) {
    grid.innerHTML = '<div class="loading-box">No news articles found.</div>';
    return;
  }

  grid.innerHTML = filtered.map((art) => `
    <a href="${art.link}" target="_blank" rel="noopener" class="news-card">
      <img src="${art.image}" alt="${art.title}" loading="lazy" />
      <div class="news-body">
        <span class="news-cat">${art.source} • ${art.category}</span>
        <h3 class="news-title">${art.title}</h3>
        <p class="news-excerpt">${art.excerpt}</p>
      </div>
    </a>
  `).join('');
}

window.selectLeague = function (leagueId) {
  selectedLeague = leagueId;
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.league === leagueId));
  fetchScores();
};

document.addEventListener('DOMContentLoaded', () => {
  initDateAndTheme();
  fetchScores();
  loadNews();

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => selectLeague(btn.dataset.league));
  });

  document.getElementById('search-input').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderScores();
    renderNews();
  });

  document.getElementById('refresh-scores-btn').addEventListener('click', fetchScores);
  setInterval(fetchScores, 60000); // Auto-refresh setiap 60 detik
});
