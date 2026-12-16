# CSCE 614 handout site

Source for https://csce-614-sp27.github.io: lab handouts, in-class activities and exam instructions. The syllabus and course policies live in Canvas, not here.

Same format as the CSCE 616 site: plain Jekyll, no remote theme; layouts in `_layouts/`, the design system in `assets/css/main.css`.

- A lab is `lab-N/index.md` (copy `LAB-TEMPLATE.md`); it appears in `/labs/` from its front matter (`lab_number`, `released_short`, `due_short`).
- In-class activities are not kept here before they are given: on the day, the staff release step adds `activity-<name>-<4 random letters>/index.md` with `listed: false`.
- Run `python3 tools/audit.py` before pushing; GitHub Pages builds the site on push.

## Accessibility

Every page must meet WCAG 2.1 AA (Texas A&M and ADA Title II). Two checks, both before pushing:

- `python3 tools/audit.py` checks the Markdown: one H1, no skipped heading levels, alt text and captions, link text that names its destination, tables that can be named.
- `node tools/a11y.js <built site>` runs axe-core on every built page in light and dark mode at 1280 and 375 px, and checks reflow at 320 px. Setup is in the comment at the top of the file.

`assets/js/enhance.js` names every table after its caption or the heading above it, and makes any table, code block or diagram that scrolls sideways reachable by keyboard. The checklist for writing a new lab or activity page is in the course build playbook.
