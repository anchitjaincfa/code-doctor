import CheckClient from "./check-client";

export default function CheckPage() {
  return (
    <main id="main-content" className="shell page-main">
      <header className="page-intro check-intro">
        <p className="eyebrow">Bounded public-response check</p>
        <h1>Set the boundary before the finding.</h1>
        <p className="lede">
          Analyze text you supply, or inspect the one exact target that consented to live acquisition. Every
          returned claim stays tied to one response, one catalog version, and its evidence.
        </p>
      </header>
      <CheckClient />
    </main>
  );
}
