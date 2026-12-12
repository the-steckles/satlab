// The text card's labelled parts. write fills each paragraph, usually suite.text so references and terms render.
export function writeParts(container, parts, write) {
  container.replaceChildren(...parts.filter((x) => x.text).map(({ label, text, see = false }) => {
    const box = document.createElement('div'), tag = document.createElement('div'), p = document.createElement('p');
    box.className = see ? 'tcard-part see' : 'tcard-part';
    tag.className = 'tcard-tag';
    tag.textContent = label;
    box.append(tag, p);
    write(p, text);
    return box;
  }));
}
