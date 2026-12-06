/* lab/gen/boot.js: a generated lab's { spec, text } onto the page. The one code path for
 * run.html (which fetches lab/gen/<name>/) and a lab stored as one page by the builder
 * (api/_lab-builder.js toPage, the JSON inline), so the two cannot drift.
 *
 * The page has already loaded lab/page.js in its head and holds <div id="app">.
 *   boot({ spec, text, name })   name: the fallback title
 *   inlined()                    { spec, text } from <script type="application/json" id="lab-spec" | "lab-text">
 *
 * schema.js turns the JSON into lab/spec.js's spec; the text goes where page.js would have put
 * a text.js. spec.substitutes is for the lab's author: the builder shows it beside the app,
 * never in it. */
import { toSpec, inventions } from './schema.js';

export function inlined() {
  const read = (id) => {
    const n = document.getElementById(id);
    if (!n) throw new Error(`no #${id} in the page`);
    return JSON.parse(n.textContent);
  };
  return { spec: read('lab-spec'), text: read('lab-text') };
}

export async function boot({ spec, text, name = '' }) {
  LabText.add('en', text);
  if (spec.theme) document.documentElement.dataset.labTheme = spec.theme;
  document.title = text.title || name;
  LabPage.chrome();
  const { runLab } = await import('../spec.js');
  runLab(toSpec(spec));
  // what the lab declared for itself: shown as student-defined, since nothing in the library checks it
  const made = inventions(spec), names = [...(spec.substances || []).filter((d) => made.substances.includes(d.id)).map((d) => d.name || d.id), ...made.rules];
  if (names.length) {
    const note = document.createElement('div');
    note.className = 'lab-invented';
    note.title = 'Declared by this lab, not checked by the library';
    note.innerHTML = '<i class="ph ph-pencil-simple-line"></i> Student-defined: ';
    note.append(names.join(', '));
    document.body.append(note);
  }
}
