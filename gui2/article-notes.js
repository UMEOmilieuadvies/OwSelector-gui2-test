'use strict';

(() => {
  const params = new URLSearchParams(location.search);
  const regulation = String(params.get('regeling') || '').toUpperCase();
  const article = String(params.get('artikel') || '').trim();
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
  const cleanLines = value => String(value || '').split(/\n+/).map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const heading = /^Artikel\s+[0-9]+(?:\.[0-9]+)*[a-z]?\b/i;
  const member = /^(?:Eerste|Tweede|Derde|Vierde|Vijfde|Zesde|Zevende|Achtste|Negende|Tiende) lid$/;

  function marker(line) {
    let found = line.match(/^(\d+°\.)\s+(.+)$/);
    if (found) return { label: found[1], text: found[2], level: 2 };
    found = line.match(/^(\d+\.)\s+(.+)$/);
    if (found) return { label: found[1], text: found[2], level: 0 };
    found = line.match(/^([a-z]\.)\s+(.+)$/i);
    return found ? { label: found[1], text: found[2], level: 1 } : null;
  }
  function formatted(lines, sourceHeadings) {
    const known = new Set((sourceHeadings || []).map(value => String(value).replace(/\s+/g, ' ').trim()));
    const isHeading = line => known.size ? known.has(line) : heading.test(line) || member.test(line);
    const output = []; let current = null;
    const flush = () => { if (current?.text) output.push(current); current = null; };
    lines.forEach(line => {
      const item = marker(line);
      if (isHeading(line)) { flush(); output.push({ kind: 'heading', text: line }); return; }
      if (item) { flush(); current = { kind: 'item', ...item }; return; }
      if (!current) current = { kind: 'paragraph', text: line };
      else current.text += ` ${line}`;
      if (current.kind === 'paragraph' && /[.;:]$/.test(line)) flush();
    });
    flush();
    return output.map(block => {
      if (block.kind === 'heading') return `<h4>${esc(block.text)}</h4>`;
      if (block.kind === 'item') return `<div class="notesItem level${block.level}"><span>${esc(block.label)}</span><span>${esc(block.text)}</span></div>`;
      return `<p>${esc(block.text)}</p>`;
    }).join('');
  }
  function split(text, headings) {
    const lines = cleanLines(text), known = new Set((headings || []).map(value => String(value).replace(/\s+/g, ' ').trim()));
    const isHeading = line => known.size ? known.has(line) : heading.test(line) || member.test(line);
    const first = lines.findIndex(isHeading);
    const second = first < 0 ? -1 : lines.findIndex((line, index) => index > first && isHeading(line));
    return second < 0 ? { excerpt: [], explanation: lines } : { excerpt: lines.slice(first, second), explanation: lines.slice(second + 1) };
  }
  function sourceCard(note) {
    const parts = split(note.text, note.source_headings);
    const exact = note.source_location_status === 'exact' && note.source_anchor;
    const link = note.url ? `<a href="${esc(note.url)}" target="_blank" rel="noopener">${exact ? 'Open de officiële vindplaats' : 'Open de officiële publicatie'}</a>` : '';
    const shared = Array.isArray(note.shared_for) && note.shared_for.length ? `<p class="notesMeta">Deze toelichting geldt ook voor: ${note.shared_for.map(esc).join(', ')}.</p>` : '';
    const excerpt = parts.excerpt.length ? `<section class="notesExcerpt"><h3>Wettekst waarop de toelichting ziet</h3>${formatted(parts.excerpt, note.source_headings)}</section>` : '';
    return `<section class="notesSource"><div class="notesSourceHead"><h2>${esc(note.source)}</h2>${link}</div>${shared}${excerpt}<section class="notesText"><h3>${excerpt ? 'Artikelsgewijze toelichting' : 'Officiële artikelsgewijze toelichting'}</h3>${formatted(parts.explanation, note.source_headings)}</section></section>`;
  }
  async function load() {
    if (!regulation || !article) throw new Error('Geen artikel gekozen.');
    const response = await fetch('data/article_notes.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('NvT-cache ontbreekt.');
    const data = await response.json();
    const record = data.regulations?.[regulation]?.[article];
    if (!record) throw new Error('Dit artikel ontbreekt in de GUI2-NvT-cache.');
    $('notesTitle').textContent = `Nota van toelichting bij ${record.label}`;
    $('notesIntro').textContent = `${record.paragraph || regulation} · actuele ontstaansbron: ${record.source || 'onbekend'}`;
    if (!record.notes?.length) {
      $('notesContent').innerHTML = `<section class="notesEmpty"><h2>Geen afzonderlijke toelichting opgenomen</h2><p>In de geraadpleegde officiële nota’s is geen afzonderlijke artikelsgewijze toelichting gevonden voor ${esc(record.label)}.</p><p>Algemene of paragraafgewijze toelichting wordt niet als toelichting bij dit afzonderlijke artikel gepresenteerd.</p></section>`;
      return;
    }
    $('notesContent').innerHTML = `<section class="notesSummary"><h2>Artikelsgewijze toelichting</h2><p>Hieronder staat uitsluitend officiële toelichting die rechtstreeks aan dit artikel, of aan het aanwijzende artikel, is gekoppeld.</p></section>${record.notes.map(sourceCard).join('')}`;
  }
  load().catch(error => {
    $('notesIntro').textContent = 'De toelichtingsgegevens konden niet worden geladen.';
    $('notesContent').innerHTML = `<section class="notesEmpty"><h2>Nu niet beschikbaar</h2><p>${esc(error.message)}</p></section>`;
  });
})();
