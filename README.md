# CSCE 614 course website

Source for https://csce-614-sp27.github.io. Pages are Markdown; the theme is [Just the Docs](https://just-the-docs.com). Every push to `main` rebuilds and publishes the site through `.github/workflows/pages.yml`.

Preview locally:

```
bundle install
bundle exec jekyll serve
```

Add a lab page under `project/` or an activity under `studios/`, with `parent:` and `nav_order:` in its front matter.
