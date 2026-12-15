import Link from "next/link";
import { ApplicationDirectory } from "@/app/app/application-directory";

export default function ApplicationsPage() {
  return (
    <div className="dashboard-content">
      <header className="page-heading">
        <div>
          <p className="eyebrow">THE NOVARA ECOSYSTEM</p>
          <h1>Applications</h1>
          <p className="page-description">Explore the products in the NOVARA ecosystem and see what is available today.</p>
        </div>
      </header>
      <ApplicationDirectory />
      <p className="page-back-link"><Link href="/home">Back to Hub overview</Link></p>
    </div>
  );
}
