import Scene from "@/components/Scene";

// Each <section> grows its own clearing in the paddies. To add one, give it an id and a matching tab.
// Clearings pick their own spot; add data-x="0.7" to a section to centre it 70% of the way across instead.
export default function Home() {
  return (
    <Scene>
      <h1 className="sr-only">grainlabs</h1>
      <nav className="tabs" data-part="tabs" aria-label="Main">
        <a href="#about"><span>About</span></a>
        <a href="#daisy"><span>DAISY</span></a>
      </nav>

      <div className="hero" data-part="hero" />
      <main>
        <section id="about" data-part="section">
          <article>
            <h2>About</h2>
            <p>We are a developing AI Safety lab based in Dallas.</p>
            <p>To us, ensuring AI safety is the most important objective in today's society.</p>
          </article>
        </section>

        <section id="daisy" data-part="section" data-x="0.7">
          <article>
            <h2>DAISY</h2>
            <p>The <b>D</b>allas <b>AI</b> <b>S</b>afet<b>Y</b> (DAISY) community is one centered on fostering relevant AI Safety discussion.</p>
            <p>Want to join?</p>
            <a href="https://tally.so/r/Eq0eal"><span>Sign-up</span></a>
          </article>
        </section>
      </main>
      <div className="foot" data-part="foot" />
    </Scene>
  );
}
