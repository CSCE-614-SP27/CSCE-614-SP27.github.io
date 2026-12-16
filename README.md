# CSCE 614 handout site

Source for https://csce-614-sp27.github.io: lab handouts, in-class activities and exam instructions. The syllabus and course policies live in Canvas, not here.

Same format as the CSCE 616 site: plain Jekyll, no remote theme; layouts in `_layouts/`, the design system in `assets/css/main.css`.

- A lab is `lab-N/index.md` (copy `LAB-TEMPLATE.md`); it appears in `/labs/` from its front matter (`lab_number`, `released_short`, `due_short`).
- An activity is `activity-<name>-<4 random letters>/index.md` with `listed: false`, so students reach it only by the link given in class.
- Run `python3 tools/audit.py` before pushing; GitHub Pages builds the site on push.
