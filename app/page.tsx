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
        <section id="about" data-part="section" data-x="0.3">
          <article>
            <h2>About</h2>
            <p>We are practitioners who want to engage in AI Safety.</p>
            <p>Our focus is on applied AI safety that go beyond models and extend to the grains of the entire AI ecosystem: agents, harnesses, skills, and more</p>
            <p>Our scope is more focused on practical interpretability and pragmatic evaluations at a smaller scope. Hence the name: Grain Labs</p>
            <p>The name also carries through to our design, with contours inspired by the rice terraces of India.</p>
            {/* <p>As such, by looking at grains of the ecosystem, we are grain labs. Ins</p> */}
            {/* <p>To us, ensuring AI safety is the most important objective in today's society.</p> */}
          </article>
        </section>

        <section id="daisy" data-part="section" data-x="0.7">
          <article>
            <h2>DAISY</h2>
            <p>The <b>D</b>allas <b>AI</b> <b>S</b>afet<b>Y</b> (DAISY) community brings together people interested in AI safety in the Dallas area.</p>
            <p>We hope to create an open space for conversations, meaningful connections, and collaborative research around AI safety.</p>
            <a href="https://tally.so/r/Eq0eal"><span>Join the community</span></a>
          </article>
        </section>
      </main>
      <div className="foot" data-part="foot" />
    </Scene>
  );
}
