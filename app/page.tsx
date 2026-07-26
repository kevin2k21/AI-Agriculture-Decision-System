const modules = [
  {
    number: "01",
    title: "Crop Recommendation",
    description: "Match crops to soil, season, climate, and farm conditions.",
    status: "Available",
  },
  {
    number: "02",
    title: "Yield Prediction",
    description: "Estimate harvest outcomes with farm-specific context.",
    status: "Model ready",
  },
  {
    number: "03",
    title: "Market Intelligence",
    description: "Compare demand signals and expected market value.",
    status: "Connected",
  },
  {
    number: "04",
    title: "Irrigation Advisory",
    description: "Plan water usage around crop needs and local conditions.",
    status: "Available",
  },
];

export default function Home() {
  return (
    <main>
      <nav className="nav">
        <a className="brand" href="#" aria-label="AgriSense home">
          <span className="brand-mark" aria-hidden="true">
            A
          </span>
          <span>AgriSense</span>
        </a>
        <div className="nav-links">
          <a href="#platform">Platform</a>
          <a href="#modules">Modules</a>
          <a href="#about">About</a>
        </div>
        <a className="nav-cta" href="#modules">
          Open dashboard
        </a>
      </nav>

      <section className="hero" id="platform">
        <div className="eyebrow">
          <span className="pulse" />
          Decision intelligence for agriculture
        </div>
        <h1>
          Better farm decisions,
          <br />
          <em>rooted in data.</em>
        </h1>
        <p className="hero-copy">
          Turn location, soil, weather, and market signals into clear,
          practical recommendations for every growing season.
        </p>
        <div className="hero-actions">
          <a className="primary-button" href="#modules">
            Explore recommendations
            <span aria-hidden="true">↗</span>
          </a>
          <a className="text-button" href="#about">
            How it works <span aria-hidden="true">→</span>
          </a>
        </div>

        <div className="field-card" aria-label="Farm intelligence summary">
          <div className="field-card-top">
            <div>
              <span className="label">Active farm profile</span>
              <strong>Thanjavur, Tamil Nadu</strong>
            </div>
            <span className="live-badge">Live data</span>
          </div>
          <div className="metrics">
            <div>
              <span className="metric-value">
                92<small>%</small>
              </span>
              <span className="metric-label">Profile confidence</span>
            </div>
            <div>
              <span className="metric-value">3</span>
              <span className="metric-label">Recommended crops</span>
            </div>
            <div>
              <span className="metric-value">
                7.4<small>t</small>
              </span>
              <span className="metric-label">Estimated yield</span>
            </div>
            <div>
              <span className="metric-value positive">+18%</span>
              <span className="metric-label">Projected value</span>
            </div>
          </div>
        </div>
      </section>

      <section className="modules-section" id="modules">
        <div className="section-heading">
          <div>
            <span className="section-kicker">One connected platform</span>
            <h2>From farm data to confident action.</h2>
          </div>
          <p>
            Each module shares one canonical farm profile, so every
            recommendation is consistent, explainable, and ready to use.
          </p>
        </div>

        <div className="module-grid">
          {modules.map((module) => (
            <article className="module-card" key={module.number}>
              <div className="module-meta">
                <span>{module.number}</span>
                <span className="module-status">{module.status}</span>
              </div>
              <div>
                <h3>{module.title}</h3>
                <p>{module.description}</p>
              </div>
              <span className="card-arrow" aria-hidden="true">
                ↗
              </span>
            </article>
          ))}
        </div>
      </section>

      <section className="about-section" id="about">
        <span className="section-kicker">Built for real-world farming</span>
        <h2>One profile. Seven decision engines. Clear next steps.</h2>
        <p>
          AgriSense combines farmer input with location-derived intelligence,
          then passes that shared context through specialized crop, yield,
          market, allocation, irrigation, fertilizer, and explainability
          modules.
        </p>
      </section>

      <footer>
        <a className="brand" href="#">
          <span className="brand-mark" aria-hidden="true">
            A
          </span>
          <span>AgriSense</span>
        </a>
        <span>AI Agricultural Decision Support System</span>
      </footer>
    </main>
  );
}
