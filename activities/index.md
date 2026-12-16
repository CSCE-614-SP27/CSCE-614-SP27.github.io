---
layout: home
title: Activities
heading: "Activities"
description: "Activities for CSCE 614, Spring 2027."
---

{% assign acts = site.pages | where_exp: "p", "p.activity_id" | where_exp: "p", "p.listed != false" %}
{% if acts.size > 0 %}
| Activity | Title | Builds on | Time |
| --- | --- | --- | --- |
{% for a in acts -%}
| [Activity {{ a.activity_id }}]({{ a.url | relative_url }}) | {{ a.activity_title }} | {{ a.relates_to }} | {{ a.duration }} |
{% endfor %}
{% endif %}
