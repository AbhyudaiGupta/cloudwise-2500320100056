import Link from 'next/link';
import './globals.css';

export const metadata = {
  title: 'CloudWise — ABES Cloud Service-Model & Cost Advisor',
  description:
    'Recommend IaaS/PaaS/SaaS and deployment models, compare ABES Cloud monthly costs, simulate 24-hour auto-scaling, and analyze break-even horizons.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <div className="header-inner">
            <Link href="/" className="brand">
              <span className="brand-mark">CW</span>
              <span>
                CloudWise
                <span className="brand-sub">ABES Cloud Cost Advisor</span>
              </span>
            </Link>
            <nav className="nav-links">
              <Link href="/" className="nav-link">
                Advisor
              </Link>
              <Link href="/scenarios" className="nav-link">
                Saved Scenarios
              </Link>
              <Link href="/compare" className="nav-link">
                Compare
              </Link>
              <Link href="/how-we-decide" className="nav-link">
                How We Decide
              </Link>
            </nav>
          </div>
        </header>

        <main className="container">{children}</main>

        <footer className="site-footer">
          <div className="footer-inner">
            <span>
              CloudWise · Cloud Hackathon 2026 (Problem 2) · Fundamental Cloud Computing (25VA302)
            </span>
            <span>
              All prices are simulated from the fictional ABES Cloud rate card ·{' '}
              <a href="/health" className="code-inline">
                /health
              </a>
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
