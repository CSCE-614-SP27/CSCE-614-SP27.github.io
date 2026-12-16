/* Progressive enhancement. The page is fully readable and navigable without
   this file; everything here only improves keyboard and screen-reader access.

   1. Wide tables become horizontally scrollable regions. WCAG 2.1.1 requires a
      scrollable area to be reachable by keyboard, so an overflowing wrapper
      gets tabindex="0" plus a role and accessible name. A table that fits gets
      neither - an untabbable stop is noise for keyboard users.
   2. Table header cells get an explicit scope. Kramdown emits bare <th>, and
      while browsers infer column scope inside <thead>, screen readers are more
      reliable when it is stated.
   3. Every table gets an accessible name: its caption, or else the heading
      above it. Long code blocks get the same scroll-region treatment.
   4. Section headings get a permalink so students can cite "section 5, task 3"
      with an actual URL.
*/
(function () {
  'use strict';

  // The nearest heading before `el` (walking up through wrappers), or null.
  function headingBefore(el) {
    var node = el;
    while (node && !(node.classList && node.classList.contains('prose'))) {
      var prev = node.previousElementSibling;
      while (prev) {
        if (/^H[1-6]$/.test(prev.tagName)) return prev;
        prev = prev.previousElementSibling;
      }
      node = node.parentElement;
    }
    return null;
  }

  // Must run BEFORE the table is moved into its wrapper: inside the wrapper the
  // table has no siblings, and every region used to be named "Table N".
  function labelFor(table, index) {
    var caption = table.querySelector('caption');
    if (caption && caption.textContent.trim()) return caption.textContent.trim();

    var h = headingBefore(table);
    if (h) return headingText(h) + ' table';
    return 'Table ' + (index + 1);
  }

  // Heading text without the permalink "#" that setupHeadingAnchors appends.
  function headingText(h) {
    var clone = h.cloneNode(true);
    Array.prototype.forEach.call(clone.querySelectorAll('.heading-anchor'),
      function (a) { a.parentNode.removeChild(a); });
    return clone.textContent.trim();
  }

  // Keyboard access for anything that scrolls sideways (WCAG 2.1.1): only an
  // element that actually overflows becomes a named, focusable region.
  function makeScrollable(el, name) {
    var sync = function () {
      if (el.scrollWidth > el.clientWidth + 1) {
        el.setAttribute('role', 'region');
        el.setAttribute('aria-label', name + ' (scrollable)');
        el.setAttribute('tabindex', '0');
      } else {
        el.removeAttribute('role');
        el.removeAttribute('aria-label');
        el.removeAttribute('tabindex');
      }
    };
    sync();
    if ('ResizeObserver' in window) new ResizeObserver(sync).observe(el);
    else window.addEventListener('resize', sync);
  }

  function setupTables() {
    var tables = document.querySelectorAll('.prose table');

    Array.prototype.forEach.call(tables, function (table, i) {
      if (table.parentNode.classList.contains('table-scroll')) return;

      Array.prototype.forEach.call(
        table.querySelectorAll('thead th'),
        function (th) { if (!th.hasAttribute('scope')) th.setAttribute('scope', 'col'); }
      );

      // Every table gets an accessible name (WCAG 1.3.1). Kramdown cannot emit
      // <caption>, so a table without one is named by the heading above it.
      var name = labelFor(table, i);
      if (!table.querySelector('caption') && !table.hasAttribute('aria-label') &&
          !table.hasAttribute('aria-labelledby')) {
        var h = headingBefore(table);
        if (h && h.id) table.setAttribute('aria-labelledby', h.id);
        else table.setAttribute('aria-label', name);
      }

      var wrap = document.createElement('div');
      wrap.className = 'table-scroll';
      table.parentNode.insertBefore(wrap, table);
      wrap.appendChild(table);

      makeScrollable(wrap, name);
    });
  }

  // Long command lines and logs scroll sideways on a phone; without a tab stop
  // a keyboard user can never read the end of the line.
  function setupCode() {
    Array.prototype.forEach.call(document.querySelectorAll('.prose pre'), function (pre) {
      var h = headingBefore(pre);
      makeScrollable(pre, 'Code' + (h ? ': ' + headingText(h) : ''));
    });
  }

  // Same scroll-region treatment as tables, for diagrams that have a min-width.
  function setupDiagrams() {
    var wraps = document.querySelectorAll('.diagram-scroll');

    Array.prototype.forEach.call(wraps, function (wrap) {
      var svg = wrap.querySelector('svg');
      var name = 'Diagram';
      if (svg) {
        var t = svg.querySelector('title');
        if (t && t.textContent.trim()) name = t.textContent.trim();
      }
      makeScrollable(wrap, name);
    });
  }

  function setupHeadingAnchors() {
    var headings = document.querySelectorAll('.prose h2[id], .prose h3[id]');

    Array.prototype.forEach.call(headings, function (h) {
      if (h.classList.contains('toc__heading')) return;
      if (h.classList.contains('callout__title')) return;

      var a = document.createElement('a');
      a.className = 'heading-anchor';
      a.href = '#' + h.id;
      a.textContent = '#';
      // A link inside a heading becomes part of the heading's name, so screen
      // readers announced "1. Objectives, Link to this section: 1. Objectives".
      // The table of contents already links every section, so the permalink is
      // a mouse convenience: hidden from assistive tech and out of the tab order.
      a.setAttribute('aria-hidden', 'true');
      a.setAttribute('tabindex', '-1');
      h.appendChild(a);
    });
  }

  function init() {
    setupTables();
    setupCode();
    setupDiagrams();
    setupHeadingAnchors();
    // Only now is every table inside a real scroll container, so the no-JS
    // fallback in main.css can stand down.
    document.documentElement.classList.remove('no-js');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}());
