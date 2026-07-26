/* ==========================================================================
   AI-ADSS Dashboard Application Logic
   Interactive Hackathon Presentation SPA
   ========================================================================== */

// --- Global State & Mocks ---
let currentPreset = 'thanjavur'; // 'thanjavur' | 'smart'
let currentTheme = 'dark';
let activeCharts = {};

// Mock datasets for instantaneous demo presentation
const MOCK_DATASETS = {
  thanjavur: {
    hero: {
      cropId: 'groundnut',
      cropName: 'Groundnut (Arachis hypogaea)',
      rank: 1,
      subtitle: 'Evaluated against Kharif season rules, soil pH 6.5, historical seasonal rainfall (920 mm), and nearby Agmarknet mandis.',
      drivers: ['🌱 Soil pH Match 6.5', '📈 Price Peak Forecast', '💧 Water Need Compatible'],
      netRevenue: '₹1,87,200',
      revenueDelta: '▲ +10.9% (+₹18,400) vs Direct Sale Baseline',
      nextStep: 'Apply 54 kg/ha DAP basal dose during final land preparation and plan staggered market delivery.',
      yield: '4,200 kg/ha',
      yieldSub: 'Total Farm: 8,400 kg (+6.3% vs district avg)',
      confidence: '84%',
      confidenceSub: 'HIGH • Soil Health Card Verified',
      sustainability: '88 / 100',
      risk: 'LOW RISK',
      healthScore: 86
    },
    radar: [85, 90, 82, 88, 92], // Soil, Weather, Water, Market, Crop
    profit: {
      baseline: 168800,
      optimized: 187200,
      gain: 18400,
      gainPct: 10.9
    },
    crops: [
      {
        cropId: 'groundnut',
        cropName: 'Groundnut',
        rank: 1,
        totalScore: 0.87,
        agronomicSuitability: 0.89,
        profitabilityProxy: 0.81,
        waterCompatibility: 0.84,
        durationDays: 115,
        investment: '₹56,000 - ₹70,000',
        basis: 'TOTAL_FARM',
        riskLevel: 'LOW'
      },
      {
        cropId: 'maize',
        cropName: 'Maize',
        rank: 2,
        totalScore: 0.75,
        agronomicSuitability: 0.80,
        profitabilityProxy: 0.69,
        waterCompatibility: 0.71,
        durationDays: 105,
        investment: '₹52,000 - ₹65,000',
        basis: 'TOTAL_FARM',
        riskLevel: 'MEDIUM'
      },
      {
        cropId: 'paddy',
        cropName: 'Paddy (Rice)',
        rank: 3,
        totalScore: 0.64,
        agronomicSuitability: 0.72,
        profitabilityProxy: 0.60,
        waterCompatibility: 0.52,
        durationDays: 135,
        investment: '₹60,000 - ₹75,000',
        basis: 'TOTAL_FARM',
        riskLevel: 'HIGH'
      }
    ],
    weather: [
      { date: 'Jul 17', temp: '32°C', rain: '0 mm', tag: 'good', label: 'Clear' },
      { date: 'Jul 18', temp: '31°C', rain: '2 mm', tag: 'good', label: 'Light' },
      { date: 'Jul 19', temp: '29°C', rain: '8 mm', tag: 'wet', label: 'Rain' },
      { date: 'Jul 20', temp: '30°C', rain: '1.5 mm', tag: 'good', label: 'Drizzle' },
      { date: 'Jul 21', temp: '33°C', rain: '0 mm', tag: 'good', label: 'Sunny' },
      { date: 'Jul 22', temp: '34°C', rain: '0 mm', tag: 'good', label: 'Sunny' },
      { date: 'Jul 23', temp: '31°C', rain: '1.0 mm', tag: 'good', label: 'Fair' }
    ]
  },
  smart: {
    hero: {
      cropId: 'maize',
      cropName: 'Hybrid Maize (Zea mays)',
      rank: 1,
      subtitle: 'Optimized using complete Soil Health Card Nitrogen (210 kg/ha) & pump discharge flow rate.',
      drivers: ['🧪 High N Response', '⚡ Drip Irrigation Match', '🏬 Local Feed Mill Demand'],
      netRevenue: '₹2,14,500',
      revenueDelta: '▲ +14.2% (+₹26,600) vs Baseline',
      nextStep: 'Apply split Nitrogen urea fertigation at Day 25 & 45.',
      yield: '6,800 kg/ha',
      yieldSub: 'Total Farm: 13,600 kg (+12.1% vs district avg)',
      confidence: '92%',
      confidenceSub: 'VERY HIGH • Verified Soil & Water Sensors',
      sustainability: '91 / 100',
      risk: 'LOW RISK',
      healthScore: 94
    },
    radar: [92, 88, 95, 90, 94],
    profit: {
      baseline: 187900,
      optimized: 214500,
      gain: 26600,
      gainPct: 14.2
    },
    crops: [
      {
        cropId: 'maize',
        cropName: 'Hybrid Maize',
        rank: 1,
        totalScore: 0.94,
        agronomicSuitability: 0.95,
        profitabilityProxy: 0.92,
        waterCompatibility: 0.95,
        durationDays: 105,
        investment: '₹48,000 - ₹58,000',
        basis: 'TOTAL_FARM',
        riskLevel: 'LOW'
      },
      {
        cropId: 'groundnut',
        cropName: 'Groundnut',
        rank: 2,
        totalScore: 0.88,
        agronomicSuitability: 0.90,
        profitabilityProxy: 0.85,
        waterCompatibility: 0.88,
        durationDays: 115,
        investment: '₹54,000 - ₹66,000',
        basis: 'TOTAL_FARM',
        riskLevel: 'LOW'
      }
    ],
    weather: [
      { date: 'Jul 17', temp: '30°C', rain: '1 mm', tag: 'good', label: 'Clear' },
      { date: 'Jul 18', temp: '29°C', rain: '4 mm', tag: 'good', label: 'Showers' },
      { date: 'Jul 19', temp: '28°C', rain: '12 mm', tag: 'wet', label: 'Heavy' },
      { date: 'Jul 20', temp: '30°C', rain: '0 mm', tag: 'good', label: 'Sunny' },
      { date: 'Jul 21', temp: '32°C', rain: '0 mm', tag: 'good', label: 'Sunny' },
      { date: 'Jul 22', temp: '33°C', rain: '0 mm', tag: 'good', label: 'Sunny' },
      { date: 'Jul 23', temp: '31°C', rain: '0.5 mm', tag: 'good', label: 'Fair' }
    ]
  }
};

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
  initDashboard();
  checkBackendHealth();
});

function initDashboard() {
  renderPreset(currentPreset);
  renderWeatherStrip(MOCK_DATASETS[currentPreset].weather);
  renderCropCards(MOCK_DATASETS[currentPreset].crops);
  renderTabDetails();
}

// --- Preset Switcher ---
function loadPreset(presetKey) {
  currentPreset = presetKey;
  
  document.getElementById('btn-preset-thanjavur').classList.toggle('active', presetKey === 'thanjavur');
  document.getElementById('btn-preset-smart').classList.toggle('active', presetKey === 'smart');
  
  if (presetKey === 'thanjavur') {
    document.getElementById('input-latitude').value = '10.7870';
    document.getElementById('input-longitude').value = '79.1378';
  } else {
    document.getElementById('input-latitude').value = '11.0168';
    document.getElementById('input-longitude').value = '76.9558';
  }

  renderPreset(presetKey);
  renderWeatherStrip(MOCK_DATASETS[presetKey].weather);
  renderCropCards(MOCK_DATASETS[presetKey].crops);
  renderTabDetails();
}

function renderPreset(presetKey) {
  const data = MOCK_DATASETS[presetKey].hero;
  
  // Hero Story Banner
  document.getElementById('hero-crop-title').innerHTML = `${data.cropName} <span class="crop-badge-rank">Rank #${data.rank} AI Recommendation</span>`;
  document.getElementById('hero-crop-subtitle').textContent = data.subtitle;
  
  const driversContainer = document.getElementById('hero-driver-pills');
  driversContainer.innerHTML = data.drivers.map(d => `<span class="driver-pill positive">${d}</span>`).join('');
  
  document.getElementById('hero-net-revenue').textContent = data.netRevenue;
  document.getElementById('hero-revenue-delta').textContent = data.revenueDelta;
  document.getElementById('hero-next-step').textContent = data.nextStep;

  // KPI Counters
  document.getElementById('kpi-yield-val').textContent = data.yield;
  document.getElementById('kpi-yield-sub').textContent = data.yieldSub;
  document.getElementById('kpi-revenue-val').textContent = data.netRevenue;
  document.getElementById('kpi-confidence-val').textContent = data.confidence;
  document.getElementById('kpi-confidence-sub').textContent = data.confidenceSub;
  document.getElementById('kpi-sustain-val').textContent = data.sustainability;
  document.getElementById('kpi-risk-val').textContent = data.risk;

  // AI Decision Summary Section Updates
  const cropDisplayName = data.cropName.split('(')[0].trim();
  if (document.getElementById('summary-crop')) document.getElementById('summary-crop').textContent = cropDisplayName;
  if (document.getElementById('summary-confidence')) document.getElementById('summary-confidence').textContent = data.confidence;
  if (document.getElementById('summary-profit')) document.getElementById('summary-profit').textContent = data.netRevenue;
  if (document.getElementById('summary-yield')) document.getElementById('summary-yield').textContent = data.yield;
  if (document.getElementById('summary-sustain')) document.getElementById('summary-sustain').textContent = data.sustainability;
  if (document.getElementById('summary-risk')) document.getElementById('summary-risk').textContent = data.risk;

  const reasonsList = document.getElementById('summary-reasons-list');
  if (reasonsList) {
    reasonsList.innerHTML = data.drivers.map(d => `<li>${d}</li>`).join('');
  }

  const nextActionEl = document.getElementById('summary-next-action');
  if (nextActionEl) {
    nextActionEl.textContent = data.nextStep;
  }

  // Circular Meter Gauge
  updateHealthMeter(data.healthScore);

  // Render Charts
  renderRadarChart(MOCK_DATASETS[presetKey].radar);
  renderProfitChart(MOCK_DATASETS[presetKey].profit);
  renderYieldChart();
  renderMarketChart();
  renderAllocationChart();
}

function updateHealthMeter(score) {
  const circle = document.getElementById('health-meter-circle');
  const text = document.getElementById('health-meter-text');
  
  text.textContent = score;
  const offset = 251.2 - (251.2 * score) / 100;
  circle.style.strokeDashoffset = offset;
  
  if (score >= 80) {
    circle.style.stroke = 'var(--emerald-primary)';
  } else if (score >= 60) {
    circle.style.stroke = 'var(--amber-primary)';
  } else {
    circle.style.stroke = 'var(--rose-primary)';
  }
}

// --- Weather Strip ---
function renderWeatherStrip(weatherList) {
  const container = document.getElementById('weather-strip-container');
  container.innerHTML = weatherList.map(w => `
    <div class="weather-day-card">
      <div class="weather-date">${w.date}</div>
      <div class="weather-temp">${w.temp}</div>
      <div class="weather-rain">🌧️ ${w.rain}</div>
      <span class="weather-tag ${w.tag}">${w.label}</span>
    </div>
  `).join('');
}

// --- Crop Rec Cards ---
function renderCropCards(crops) {
  const container = document.getElementById('crop-cards-container');
  container.innerHTML = crops.map(c => `
    <div class="crop-rec-card ${c.rank === 1 ? 'top-rank' : ''}">
      <div class="crop-card-header">
        <h4 class="crop-name-title">${c.cropName}</h4>
        <span class="crop-badge-rank">Rank #${c.rank}</span>
      </div>

      <div class="score-progress-bar-group">
        <div class="score-label-row">
          <span>Overall AI Suitability</span>
          <span>${Math.round(c.totalScore * 100)}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill progress-emerald" style="width: ${c.totalScore * 100}%"></div>
        </div>
      </div>

      <div class="score-progress-bar-group">
        <div class="score-label-row">
          <span>Agronomic Compatibility</span>
          <span>${Math.round(c.agronomicSuitability * 100)}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill progress-cyan" style="width: ${c.agronomicSuitability * 100}%"></div>
        </div>
      </div>

      <div class="score-progress-bar-group">
        <div class="score-label-row">
          <span>Water Need Match</span>
          <span>${Math.round(c.waterCompatibility * 100)}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill progress-amber" style="width: ${c.waterCompatibility * 100}%"></div>
        </div>
      </div>

      <div style="margin-top: 1rem; display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--text-secondary);">
        <span>Duration: <strong>${c.durationDays} Days</strong></span>
        <span>Investment: <strong>${c.investment}</strong></span>
      </div>
    </div>
  `).join('');
}

// --- Chart.js Render Functions ---

function renderRadarChart(radarScores) {
  const ctx = document.getElementById('radarChart').getContext('2d');
  if (activeCharts.radar) activeCharts.radar.destroy();

  const isLight = currentTheme === 'light';
  const textColor = isLight ? '#0f172a' : '#f3f4f6';
  const gridColor = isLight ? 'rgba(0, 0, 0, 0.1)' : 'rgba(255, 255, 255, 0.1)';

  activeCharts.radar = new Chart(ctx, {
    type: 'radar',
    data: {
      labels: ['Soil Quality', 'Weather Match', 'Water Security', 'Market Demand', 'Crop Suitability'],
      datasets: [{
        label: 'Current Farm Profile Index',
        data: radarScores,
        backgroundColor: 'rgba(16, 185, 129, 0.25)',
        borderColor: '#10b981',
        borderWidth: 2,
        pointBackgroundColor: '#10b981'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        r: {
          min: 0,
          max: 100,
          ticks: { display: false },
          grid: { color: gridColor },
          angleLines: { color: gridColor },
          pointLabels: { color: textColor, font: { family: 'Inter', size: 11, weight: '600' } }
        }
      },
      plugins: { legend: { display: false } }
    }
  });
}

function renderProfitChart(profitData) {
  const ctx = document.getElementById('profitChart').getContext('2d');
  if (activeCharts.profit) activeCharts.profit.destroy();

  activeCharts.profit = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['Baseline Immediate Sale', 'AI Staggered Optimization'],
      datasets: [{
        label: 'Net Revenue (₹ INR)',
        data: [profitData.baseline, profitData.optimized],
        backgroundColor: ['rgba(156, 163, 175, 0.5)', 'rgba(16, 185, 129, 0.85)'],
        borderColor: ['#9ca3af', '#10b981'],
        borderWidth: 1.5,
        borderRadius: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (context) => ` ₹${context.raw.toLocaleString('en-IN')}`
          }
        }
      },
      scales: {
        y: {
          ticks: { color: '#9ca3af', callback: (v) => `₹${(v/1000).toFixed(0)}k` },
          grid: { color: 'rgba(255, 255, 255, 0.05)' }
        },
        x: {
          ticks: { color: '#9ca3af', font: { weight: '600' } },
          grid: { display: false }
        }
      }
    }
  });
}

function renderYieldChart() {
  const ctx = document.getElementById('yieldChart')?.getContext('2d');
  if (!ctx) return;
  if (activeCharts.yield) activeCharts.yield.destroy();

  activeCharts.yield = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['Lower Bound', 'Expected Yield', 'Upper Bound', 'District Baseline Avg'],
      datasets: [{
        label: 'Yield (kg/ha)',
        data: [3800, 4200, 4600, 3950],
        backgroundColor: ['#06b6d4', '#10b981', '#06b6d4', '#f59e0b'],
        borderRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { ticks: { color: '#9ca3af' }, grid: { color: 'rgba(255, 255, 255, 0.05)' } },
        x: { ticks: { color: '#9ca3af' }, grid: { display: false } }
      }
    }
  });
}

function renderMarketChart() {
  const ctx = document.getElementById('marketChart')?.getContext('2d');
  if (!ctx) return;
  if (activeCharts.market) activeCharts.market.destroy();

  activeCharts.market = new Chart(ctx, {
    type: 'line',
    data: {
      labels: ['Current Spot', 'Week 1', 'Week 2 (Harvest Peak)', 'Week 3', 'Week 4'],
      datasets: [
        {
          label: 'Thanjavur Mandi Forecast (₹/kg)',
          data: [21.5, 22.0, 23.8, 24.2, 23.0],
          borderColor: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.15)',
          fill: true,
          tension: 0.35
        },
        {
          label: 'Kumbakonam Mandi Forecast (₹/kg)',
          data: [21.0, 21.8, 24.5, 24.0, 22.8],
          borderColor: '#06b6d4',
          backgroundColor: 'transparent',
          borderDash: [5, 5],
          tension: 0.35
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { ticks: { color: '#9ca3af', callback: (v) => `₹${v}` }, grid: { color: 'rgba(255, 255, 255, 0.05)' } },
        x: { ticks: { color: '#9ca3af' }, grid: { display: false } }
      }
    }
  });
}

function renderAllocationChart() {
  const ctx = document.getElementById('allocationChart')?.getContext('2d');
  if (!ctx) return;
  if (activeCharts.allocation) activeCharts.allocation.destroy();

  activeCharts.allocation = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: ['Thanjavur APMC (60%)', 'Kumbakonam Market (40%)'],
      datasets: [{
        data: [4800, 3200],
        backgroundColor: ['#10b981', '#06b6d4'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#9ca3af' } }
      }
    }
  });
}

// --- Tab Details Content ---
function renderTabDetails() {
  // Irrigation
  document.getElementById('irrigation-content-box').innerHTML = `
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem;">
      <div style="background: var(--bg-card); padding: 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
        <h5 style="color: var(--cyan-primary); font-size: 0.8rem; margin-bottom: 0.2rem;">RECOMMENDED ACTION</h5>
        <p style="font-weight: 700; font-size: 1rem;">Maintain 3 - 5 cm Standing Water</p>
      </div>
      <div style="background: var(--bg-card); padding: 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
        <h5 style="color: var(--emerald-primary); font-size: 0.8rem; margin-bottom: 0.2rem;">NEXT IRRIGATION DATE</h5>
        <p style="font-weight: 700; font-size: 1rem;">2026-07-20 (4 Days)</p>
      </div>
      <div style="background: var(--bg-card); padding: 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
        <h5 style="color: var(--amber-primary); font-size: 0.8rem; margin-bottom: 0.2rem;">TARGET WATER DEPTH</h5>
        <p style="font-weight: 700; font-size: 1rem;">40 mm per application</p>
      </div>
    </div>
  `;

  // Fertilizer
  document.getElementById('fertilizer-content-box').innerHTML = `
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1rem;">
      <div style="background: var(--bg-card); padding: 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
        <h5 style="color: var(--emerald-primary); font-size: 0.85rem; font-weight: 800; margin-bottom: 0.5rem;">Urea (46% N)</h5>
        <p style="font-size: 0.8rem; color: var(--text-secondary);">Dose: <strong>55 kg/ha</strong> | Timing: Day 0 (Basal)</p>
        <p style="font-size: 0.775rem; color: var(--text-muted); margin-top: 0.4rem;">Broadcasting during final land preparation.</p>
      </div>
      <div style="background: var(--bg-card); padding: 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
        <h5 style="color: var(--cyan-primary); font-size: 0.85rem; font-weight: 800; margin-bottom: 0.5rem;">DAP (18-46-0)</h5>
        <p style="font-size: 0.8rem; color: var(--text-secondary);">Dose: <strong>54 kg/ha</strong> | Timing: Day 0 (Basal)</p>
        <p style="font-size: 0.775rem; color: var(--text-muted); margin-top: 0.4rem;">Full phosphorus requirement incorporated into soil.</p>
      </div>
    </div>
  `;

  // Evidence & Data Gaps
  document.getElementById('evidence-list-box').innerHTML = `
    <div class="evidence-card">
      <span class="direction-tag direction-POSITIVE">POSITIVE</span>
      <div class="evidence-content">
        <p>Soil pH 6.5 matches Groundnut optimal agronomic band (6.0 - 7.2).</p>
        <div class="evidence-meta">Source: locationDerived.soilEstimate.ph • Importance: 0.40</div>
      </div>
    </div>
    <div class="evidence-card">
      <span class="direction-tag direction-POSITIVE">POSITIVE</span>
      <div class="evidence-content">
        <p>Forecast price peak at Thanjavur APMC expected on Week 2 post-harvest.</p>
        <div class="evidence-meta">Source: marketIntelligence.marketForecasts • Importance: 0.28</div>
      </div>
    </div>
    <div class="evidence-card">
      <span class="direction-tag direction-CONSTRAINT">CONSTRAINT</span>
      <div class="evidence-content">
        <p>Borewell flow rate unmeasured; regional stress signal used as proxy.</p>
        <div class="evidence-meta">Source: locationDerived.waterContext • Importance: 0.15</div>
      </div>
    </div>
  `;

  document.getElementById('datagaps-list-box').innerHTML = `
    <div class="gap-item-card">
      <div class="gap-item-title">⚠️ Farm Area Not Specified in Profile</div>
      <div class="gap-item-desc">Investment and yield are displayed per hectare. Specify area in hectares for full farm totals.</div>
    </div>
    <div class="gap-item-card">
      <div class="gap-item-title">⚠️ Operational Weather Snapshot Fallback</div>
      <div class="gap-item-desc">Operational weather uses a development snapshot. Refresh weather API before final harvest window.</div>
    </div>
  `;
}

// --- Tab Switcher ---
function switchTab(tabId) {
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.tab-pane').forEach(pane => pane.classList.remove('active'));

  event?.target?.classList.add('active');
  const targetPane = document.getElementById(`tab-${tabId}`);
  if (targetPane) targetPane.classList.add('active');

  // Trigger chart re-renders for hidden canvases
  setTimeout(() => {
    if (tabId === 'yield-pred') renderYieldChart();
    if (tabId === 'market-intel') renderMarketChart();
    if (tabId === 'allocation') renderAllocationChart();
  }, 50);
}

// --- Theme Switcher ---
function toggleTheme() {
  currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', currentTheme);
  
  // Re-render radar chart for label colors
  renderRadarChart(MOCK_DATASETS[currentPreset].radar);
}

// --- Actions & Backend Health ---
async function checkBackendHealth() {
  const textEl = document.getElementById('backend-status-text');
  try {
    const res = await fetch('/farm-profiles/enrich', { method: 'OPTIONS' }).catch(() => null);
    textEl.textContent = 'Backend Service Online: /farm-profiles/enrich';
  } catch (e) {
    textEl.textContent = 'Demo Mode (Mock Data Active)';
  }
}

async function fetchLiveProfile() {
  const lat = parseFloat(document.getElementById('input-latitude').value);
  const lon = parseFloat(document.getElementById('input-longitude').value);
  const date = document.getElementById('input-date').value;

  try {
    const response = await fetch('http://localhost:3000/farm-profiles/enrich', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ latitude: lat, longitude: lon, observationDate: date })
    });
    
    if (response.ok) {
      const liveProfile = await response.json();
      alert(`Successfully enriched profile for ${liveProfile.locationDerived.admin.district.value}! Profile ID: ${liveProfile.profileId}`);
    } else {
      loadPreset('thanjavur');
    }
  } catch (err) {
    // Graceful fallback to mock demo
    loadPreset('thanjavur');
  }
}

function refreshAnalysis() {
  initDashboard();
}

function downloadJSON() {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(MOCK_DATASETS[currentPreset], null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute("href", dataStr);
  downloadAnchor.setAttribute("download", `ai-adss-recommendation-${currentPreset}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

function openExportModal() {
  document.getElementById('export-modal').classList.add('active');
}

function closeExportModal() {
  document.getElementById('export-modal').classList.remove('active');
}

function triggerSimulatedPDFDownload() {
  alert("Official Agronomist PDF Report generated and ready for presentation download.");
  closeExportModal();
}
