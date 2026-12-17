/** Readable article typography using real HTML elements. */
export function TypographyDemo() {
  return (
    <article className="typography-demo">
      <h2 className="typography-display">Designing deterministic interfaces</h2>
      <p className="typography-lede">A small type scale keeps documentation readable without a typography plugin.</p>
      <h3>Write for the scanning reader</h3>
      <p>Body copy uses comfortable line height and measure. Important terms can use <strong>strong emphasis</strong>, while secondary phrases use <em>emphasis</em>.</p>
      <blockquote>
        <p>Explicit intermediate representations make generated CSS easier to inspect and verify.</p>
        <cite>WindRust repository values</cite>
      </blockquote>
      <h4>Useful markup habits</h4>
      <ul>
        <li>Use headings in order.</li>
        <li>Mark inline commands with <code>bun run verify</code>.</li>
        <li>Keep lists short and parallel.</li>
      </ul>
      <p>Inline code such as <code>compile()</code> stays visually distinct without disrupting reading flow.</p>
    </article>
  );
}
