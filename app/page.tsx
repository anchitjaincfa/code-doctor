export default function Home() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "2rem" }}>
      <section style={{ maxWidth: 720 }}>
        <p style={{ letterSpacing: "0.12em", textTransform: "uppercase" }}>Code Doctor</p>
        <h1>See what your software hands to anyone who visits it.</h1>
        <p>
          We are building a bounded, evidence-first inspection. Every result will say what was observed,
          what remained unknown, and when the observation expires.
        </p>
      </section>
    </main>
  );
}
