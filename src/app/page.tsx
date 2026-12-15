import Link from "next/link";
import { hubApplications } from "../lib/hub-applications";

export default function HomePage() {
  return (
    <main className="shell">
      <header className="topbar">
        <Link className="wordmark" href="/" aria-label="NOVARA home">NOVARA<span>.</span></Link>
        <div className="topbar-actions">
          <span className="platform-label">CONNECTED DIGITAL ECOSYSTEM</span>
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
        <div className="hero-note"><span className="status-dot" aria-hidden="true" />Platform foundation in progress</div>
      </section>
      <section className="products" aria-labelledby="products-title">
        <div className="section-heading">
          <div><p className="eyebrow">THE NOVARA ECOSYSTEM</p><h2 id="products-title">A product for every kind of work.</h2></div>
          <p className="section-copy">A connected portfolio for personal productivity, creative work, learning, and business operations. Products will launch as they are ready.</p>
        </div>
        <div className="product-grid">
          {hubApplications.map((product, index) => {
            const cardContent = (
              <>
                <div className="product-card-top">
                  <span className="product-mark" aria-hidden="true">{product.mark}</span>
                  <span className="product-category">{product.category}</span>
                </div>
                <h3>{product.name}</h3>
                <p>{product.description}</p>
                <div className="product-card-footer">
                  <span className={product.featured ? "product-status product-status-featured" : "product-status"}>{product.stage}</span>
                  {product.featured ? <span className="product-card-action">Open private preview <span aria-hidden="true">→</span></span> : <span className="product-index">0{index + 1}</span>}
                </div>
              </>
            );

            return product.featured ? (
              <Link
                className="product-card product-card-featured product-card-link"
                href="/login?next=%2Fapp%2Fintelligent"
                aria-label="Open NOVARA Intelligent private preview"
                key={product.name}
              >
                {cardContent}
              </Link>
            ) : (
              <article className="product-card" key={product.name}>
                {cardContent}
              </article>
            );
          })}
        </div>
        <p className="product-disclaimer">NOVARA Intelligent is accessible as a private development preview. All other products are planned and are not currently available.</p>
      </section>
      <footer className="footer"><span>© {new Date().getFullYear()} NOVARA</span><span>Building the foundation, one layer at a time.</span></footer>
    </main>
  );
}
