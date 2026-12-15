import Link from "next/link";

const plannedProducts = [
  { name: "NOVARA Intelligent", description: "An AI workspace for thinking, creating, and getting work done.", status: "First planned commercial product" },
  { name: "NOVARA Drive", description: "A future home for files, projects, and shared work.", status: "Planned" },
  { name: "NOVARA Business", description: "A future workspace for teams and business operations.", status: "Planned" },
];

export default function HomePage() {
  return (
    <main className="shell">
      <header className="topbar">
        <Link className="wordmark" href="/" aria-label="NOVARA home">NOVARA<span>.</span></Link>
        <div className="topbar-actions">
          <span className="platform-label">PLATFORM FOUNDATION</span>
          <Link className="header-link" href="/login">Sign in</Link>
        </div>
      </header>
      <section className="hero" aria-labelledby="hero-title">
        <p className="eyebrow">ONE CONNECTED ECOSYSTEM</p>
        <h1 id="hero-title">Useful technology.<br /><span>Connected by design.</span></h1>
        <p className="hero-copy">NOVARA is building a connected collection of digital services for individuals, creators, professionals, and organisations.</p>
        <div className="hero-actions">
          <Link className="primary-button" href="/signup">Create your account</Link>
          <Link className="secondary-button" href="/login">Sign in</Link>
        </div>
        <div className="hero-note"><span className="status-dot" aria-hidden="true" />Engineering foundation in progress</div>
      </section>
      <section className="products" aria-labelledby="products-title">
        <div className="section-heading">
          <div><p className="eyebrow">THE ECOSYSTEM</p><h2 id="products-title">Designed to work together.</h2></div>
          <p className="section-copy">These are product directions, not claims of currently available services.</p>
        </div>
        <div className="product-grid">
          {plannedProducts.map((product, index) => (
            <article className="product-card" key={product.name}>
              <span className="product-index">0{index + 1}</span><h3>{product.name}</h3><p>{product.description}</p><span className="product-status">{product.status}</span>
            </article>
          ))}
        </div>
      </section>
      <footer className="footer"><span>© {new Date().getFullYear()} NOVARA</span><span>Building the foundation, one layer at a time.</span></footer>
    </main>
  );
}
