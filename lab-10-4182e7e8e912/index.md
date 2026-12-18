---
layout: lab
title: "Lab 10 — Final Project: A Research Extension"
lab_number: 10
lab_title: "Final Project: A Research Extension"
course: "CSCE 614 · Computer Architecture"
term: "Spring 2027"
instructor: "David Kebo Houngninou"
released: "Tuesday, April 13, 2027, 9:15 AM CT"
due: "Monday, May 3, 2027, 11:59 PM CT"
released_short: "Tue Apr 13, 2027"
due_short: "Mon May 3, 2027, 11:59 PM CT"
published: true
listed: false
description: "Final project, in pairs: extend the out-of-order core with a microarchitecture idea, measure it against the core without it, and write it up as a short paper."
---

<nav class="toc" aria-labelledby="toc-heading" markdown="1">
## On this page
{: #toc-heading .toc__heading .no_toc}

1. TOC
{:toc}
</nav>

## 1. Objectives

By the end of this project you will be able to:

1. Pose a microarchitecture question about a real core, and state a hypothesis that a measurement can confirm or refute.
2. Add one mechanism to an out-of-order core without breaking it, keeping the original design available for comparison.
3. Measure the mechanism's effect fairly, against the same core without it, and explain every number you report.
4. Write the work up as a short research paper.

## 2. Background

### 2.1 What the project is

Labs 1 to 8 built a two-wide out-of-order RISC-V core. In this project you
pick one thing that limits that core, design a mechanism that removes or
reduces it, and measure what it buys. The question matters as much as the
answer: an idea that does not speed anything up, measured honestly and
explained, is a good project.

You work **in pairs**. Your repository starts with the **Lab 8 reference
core** in `rtl/`: the whole out-of-order core with its load/store queue,
complete and passing every program. You may replace it with one partner's
own Lab 8 core instead, as long as that core passes every program before
you change it.

### 2.2 Choosing a topic

Choose one topic from this menu:

| Topic | What it changes |
| --- | --- |
| Early branch recovery | Recover from a misprediction when the branch executes, not when it reaches the head of the reorder buffer, using checkpoints of the rename map |
| A non-blocking data cache | Let loads that hit keep going while a miss is outstanding, with miss status holding registers |
| A better branch predictor | A TAGE-style or tournament predictor, with speculative global history that is repaired after a flush |
| A prefetcher | A next-line or stride prefetcher for the instruction or data cache |
| Memory dependence prediction | Store sets: let a load run before older stores whose addresses are unknown, and learn which loads must not |
| A wider machine | Three-wide fetch, rename and commit, or more issue ports and functional units, with the structures sized to match |

**Speedup points count only for a topic from this menu.** Write the topic's
name, as it appears in the table, on the first line under the Topic heading of
`docs/proposal.md`, for example `A prefetcher for the data cache`. The grader
reads that line. Staff review checks that `rtl/` really implements the topic,
and remove the speedup points if it does not. A change outside the menu, such
as making the existing multiplier itself faster, earns no speedup points.

Pick something you can finish in three weeks: a small mechanism measured well
beats a large one that does not work.

### 2.3 One switch: LAB10_EXT

Every change your extension makes goes inside `` `ifdef LAB10_EXT ``:

```systemverilog
`ifdef LAB10_EXT
  // your extension
`else
  // the Lab 8 behaviour, unchanged
`endif
```

Compiled without `LAB10_EXT` the design is the Lab 8 core, the **baseline**.
Compiled with it, it is your extension. The tools and the grader build both
from the same `rtl/`, so every comparison is against the same core with
nothing else changed.

Because the template already holds a complete core, the grader scores the
build, correctness and results rows only once your extension changes the
cycle count of at least one workload. A repository with no extension scores
nothing for code it did not write.

### 2.4 The workloads

Speedup is measured on five workloads, at a 20-cycle memory latency:

| Workload | Path | What it stresses |
| --- | --- | --- |
| crc32 | `tests/bench/crc32.elf` | Data-dependent branches and shifts over 512 bytes |
| matmul | `tests/bench/matmul.elf` | Multiplies and loads in an 8-by-8 matrix product |
| qsort | `tests/bench/qsort.elf` | Hard-to-predict branches, recursion |
| ldsum | `tests/lsq/ldsum.elf` | Many independent loads |
| spill | `tests/lsq/spill.elf` | Loads right after stores to the same bytes |

The speedup of a workload is its baseline cycles divided by its extension
cycles. Your headline number is the **geometric mean** of the five. A
mechanism that helps one workload a lot and the others not at all is normal;
say so in the paper.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 1, the baseline and extension builds (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 700 260" role="img" aria-labelledby="l10a-title l10a-desc">
    <title id="l10a-title">How the baseline and the extension are built and compared</title>
    <desc id="l10a-desc">One box labelled rtl/ feeds two builds. Compiled without LAB10_EXT it is the baseline, the Lab 8 core; compiled with LAB10_EXT it is the extension. Both run the same five workloads, crc32, matmul, qsort, ldsum and spill, and report cycles. For each workload the speedup is baseline cycles divided by extension cycles, and the headline number is the geometric mean of the five speedups.</desc>
    <defs>
      <marker id="l10a-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <rect class="mod" x="20" y="95" width="120" height="60" rx="6"/>
    <text class="mod-name" x="80.0" y="130.0" text-anchor="middle">rtl/</text>
    <path class="wire" d="M140,115 H180 V55 H220" marker-end="url(#l10a-arrow)"/>
    <path class="wire" d="M140,135 H180 V195 H220" marker-end="url(#l10a-arrow)"/>
    <rect class="mod" x="220" y="25" width="190" height="60" rx="6"/>
    <text class="mod-name" x="315.0" y="52.0" text-anchor="middle">baseline</text>
    <text class="sub" x="315.0" y="70.0" text-anchor="middle">without LAB10_EXT</text>
    <rect class="field f-index" x="220" y="165" width="190" height="60" rx="6"/>
    <text class="mod-name" x="315.0" y="192.0" text-anchor="middle">extension</text>
    <text class="sub" x="315.0" y="210.0" text-anchor="middle">with LAB10_EXT</text>
    <rect class="mod" x="470" y="40" width="130" height="150" rx="6"/>
    <text class="port" x="535" y="64" text-anchor="middle">five workloads</text>
    <text class="eq" x="535" y="90" text-anchor="middle">crc32</text>
    <text class="eq" x="535" y="110" text-anchor="middle">matmul</text>
    <text class="eq" x="535" y="130" text-anchor="middle">qsort</text>
    <text class="eq" x="535" y="150" text-anchor="middle">ldsum</text>
    <text class="eq" x="535" y="170" text-anchor="middle">spill</text>
    <path class="wire" d="M410,55 H440 V80 H470" marker-end="url(#l10a-arrow)"/>
    <path class="wire" d="M410,195 H440 V170 H470" marker-end="url(#l10a-arrow)"/>
    <path class="wire" d="M600,115 H630" marker-end="url(#l10a-arrow)"/>
    <text class="port" x="636" y="119" text-anchor="start">speedup</text>
    <text class="note" x="410" y="250" text-anchor="middle">speedup = baseline cycles ÷ extension cycles; headline = geometric mean of the five</text>
  </svg>
  </div>
  <figcaption>Figure 1 — Because both cores come from the same source with one switch between them, any difference in cycles is caused by the extension and nothing else; a speedup below 1 on some workload is a result to report, not to hide.</figcaption>
</figure>

## 3. Environment setup

### 3.1 Prerequisites

The same as Lab 8: Python 3.11 or newer and Icarus Verilog 12, or the dev
container. `make grade` also reads your paper with `pdfinfo` and `pdftotext`
(the `poppler-utils` package, already in the dev container).

### 3.2 Get your repository

Lab 10 is done in pairs, with one repository per pair. One partner accepts
the assignment and creates the team; the other joins the same team.
[Accept Lab 10 on Classroom 50](https://classroom50.org/CSCE-614-SP27/csce-614-sp27/assignments/lab-10/accept).

Run `make base`: with the given core every program passes. If you would
rather start from one partner's own Lab 8 core, copy that partner's `rtl/`
over the given one, commit it, and run `make base` again. Every program must
pass before you start: the grader holds the baseline to the same test.

### 3.3 Repository layout

| Path | What it is |
| --- | --- |
| `rtl/` | The Lab 8 core (or one partner's), with your extension inside `` `ifdef LAB10_EXT `` |
| `tb/tb_top.sv` | Testbench: main memory with a 20-cycle latency, console, `tohost`, commit trace, counters |
| `tools/rtlsim.py` | Builds the processor and runs programs in lockstep; `--base` builds it without `LAB10_EXT` |
| `tools/results.py` | Runs the five workloads with the extension off and on, and writes `docs/results.json` |
| `tools/gen_pipeline.py` | Generates random programs to test with |
| `tests/` | The Lab 8 programs: riscv-tests, hazard, cache, memory-ordering, load kernels, benchmarks |
| `docs/proposal.md` | Your proposal |
| `docs/agent-review.md` | Your review of an agent error (Task 4) |
| `docs/lab10-paper.tex` | A paper template with the required sections (optional to use) |
| `AI_LOG.md` | Your AI log, for both partners |

The make targets:

| Command | What it does | Time |
| --- | --- | --- |
| `make base` | Every program, extension **off** | About 8 minutes |
| `make quick` | riscv-tests, hazard and memory-ordering programs, extension on | A few minutes |
| `make test` | Every program, extension on | About 8 minutes |
| `make results` | The five workloads, off and on; writes `docs/results.json` | A few minutes |
| `make grade` | The autograder's local checks | A few minutes |

## 4. Walkthrough

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 2, the project timeline (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 700 120" role="img" aria-labelledby="l10b-title l10b-desc">
    <title id="l10b-title">The project&#x27;s three milestones on a timeline</title>
    <desc id="l10b-desc">A horizontal timeline from Tuesday April 13, when the project is released, to Monday May 3, when it is due. Marks at Friday April 16, baseline set up and passing, and Tuesday April 20, proposal pushed. The stretch from April 20 to May 3 is labelled build and measure.</desc>
    <defs>
      <marker id="l10b-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <path class="wire" d="M40,50 L660,50"/>
    <rect class="field f-index" x="257.0" y="44" width="403.0" height="12" rx="2"/>
    <text class="sub" x="458.5" y="102" text-anchor="middle">build and measure</text>
    <path class="tick" d="M40.0,40 L40.0,60"/>
    <text class="bit" x="40.0" y="32" text-anchor="middle">Tue Apr 13</text>
    <text class="note" x="40.0" y="78" text-anchor="start">released</text>
    <path class="tick" d="M133.0,40 L133.0,60"/>
    <text class="bit" x="133.0" y="32" text-anchor="middle">Fri Apr 16</text>
    <text class="note" x="133.0" y="102" text-anchor="middle">baseline passes</text>
    <path class="tick" d="M257.0,40 L257.0,60"/>
    <text class="bit" x="257.0" y="32" text-anchor="middle">Tue Apr 20</text>
    <text class="note" x="257.0" y="78" text-anchor="middle">proposal</text>
    <path class="tick" d="M660.0,40 L660.0,60"/>
    <text class="bit" x="660.0" y="32" text-anchor="middle">Mon May 3</text>
    <text class="note" x="660.0" y="78" text-anchor="end">due, 11:59 PM</text>
  </svg>
  </div>
  <figcaption>Figure 2 — Most of the three weeks is for building and measuring; the first week is for picking a topic and finding where the baseline&#x27;s cycles actually go, which is what the proposal has to argue from.</figcaption>
</figure>

### Part 1 — Set up the baseline (by Friday, April 16)

Keep the given core, or copy one partner's Lab 8 `rtl/` over it, and run
`make base` and `make test`. With no extension yet, both build the same core, so both must
pass every program, and `make results` must report a speedup of exactly
1.000 on every workload. Commit and push.

### Part 2 — Proposal (Tuesday, April 20)

Fill in `docs/proposal.md` and push it by Tuesday, April 20, 11:59 PM CT.
Keep its four headings: Topic, Hypothesis, Design and Evaluation plan, each
with at least 30 words. The first line under Topic names your topic from the
menu in section 2.2. Before you write the proposal, measure the baseline:
run `make run P=tests/bench/qsort.elf` and read the counters to find where
the cycles go. The instructor confirms each topic or suggests a change
within a few days.

### Part 3 — Build and measure (Monday, May 3)

Build the extension inside `` `ifdef LAB10_EXT ``. Run `make quick` often and
`make test` before every push. Generate fresh random programs with
`make random SEED=n`: the grader runs hidden programs of the same kinds.
When the design is final, run `make results`, commit `docs/results.json`,
and write the paper from those numbers.

## 5. To-do

### Task 1 — The extension

Build your extension inside `` `ifdef LAB10_EXT ``. With the extension on,
the core must still retire every instruction exactly as the golden model
does, on every program. With it off, the core must still be the Lab 8 core.

### Task 2 — Results

Run `make results` after your last change to `rtl/` and commit
`docs/results.json`. The grader measures the same ten cycle counts and
checks that yours agree within 1%. Cycle counts in this simulator are exact
and repeatable, so they will agree as long as the file is up to date.

### Task 3 — The paper

Write a paper of **4 to 6 pages and at least 1,500 words** and commit it as
`docs/lab10-paper.pdf`. Use any tool; `docs/lab10-paper.tex` is a template.
It must have a heading line for each of these sections:
Abstract, Introduction, Design (or Implementation), Methodology (or
Evaluation), Results, Conclusion, and References. Numbered headings such as
"3. Methodology" are fine.

The Results section reports the numbers in `docs/results.json`, in a table,
and explains each of them, including the ones that did not go your way.

### Task 4 — Review an agent's work

As in the earlier labs, use an AI coding agent for part of the work and check what
it gives you. In `docs/agent-review.md`, describe one thing the agent got
wrong during the project: what you asked it, what it produced, how you found
the error (a failing program, a commit-trace diff, a cycle count that made no
sense), and what you changed. Fill in the three fields of its `## Agent error`
section, with at least 15 words in each. A mistake that only a measurement or a lockstep
failure revealed makes the best review.

### Task 5 — AI log

As in the earlier labs: record each substantial use of an AI tool in
`AI_LOG.md`, with at least three entries over the project. Both partners
log their own use, and say who in the Who column. Each partner must be able
to explain every line the pair changed, without a device.

### Grading

All 100 points are scored by the autograder on every push. Staff then review
every submission, and may change a score that does not reflect the work: for
example, a paper that does not describe the design, or an extension that
does nothing outside the graded workloads.

| Points | For |
| --- | --- |
| 5 | The core builds with `LAB10_EXT` and without it |
| 10 | Extension on: riscv-tests in lockstep (proportional) |
| 10 | Extension on: memory-ordering programs in lockstep (proportional) |
| 5 | Extension on: the five workloads in lockstep |
| 15 | Extension on: hidden random programs in lockstep (proportional) |
| 5 | Extension off: the baseline runs the five workloads in lockstep |
| 5 | The extension changes the cycle count of at least one workload |
| 15 | Speedup: 0 points at 1.00, full points at a geometric mean of 1.10 or more, linear in between; scaled by the fraction of the correctness programs that pass; only for a topic from the menu (section 2.2) |
| 5 | `docs/results.json` agrees with the cycles the grader measures |
| 5 | `docs/proposal.md` has its four sections, each at least 30 words |
| 10 | `docs/lab10-paper.pdf`: 4 to 6 pages (2), the seven sections (8); at most 5 if under 1,500 words |
| 5 | `docs/agent-review.md` describes one agent error, each field at least 15 words |
| 5 | `AI_LOG.md` has at least three entries besides the example |

The speedup points are scaled by correctness: a core that is faster but gets
the wrong answer keeps only the fraction of those points that matches the
fraction of programs it passes. The build, correctness and results rows
count only once the extension changes the cycle count of a workload
(section 2.3). Hidden programs are scored after the deadline, so a push
before then shows at most 85.

## 6. Deliverables

Commit and push all of your changes to your pair's repository. It must contain:

| # | Path | Description |
| --- | --- | --- |
| 1 | `rtl/` | The core with your extension inside `` `ifdef LAB10_EXT `` |
| 2 | `docs/proposal.md` | The proposal |
| 3 | `docs/results.json` | From `make results`, after your last change to `rtl/` |
| 4 | `docs/lab10-paper.pdf` | The paper |
| 5 | `docs/agent-review.md` | Your review of an agent error |
| 6 | `AI_LOG.md` | Your AI log |

**File names are graded literally.** A file with the right contents under the
wrong name receives no credit.

## 7. Getting help

- **Public questions** — post on the course Discord server. Most setup problems
  have already been answered there.
- **Private questions** — email the TA or the instructor.
- **Office hours and help sessions** — see the syllabus for times.

You may discuss ideas with other pairs. The design and the paper you submit
must be your pair's own work. See the syllabus for the full collaboration
and academic integrity policy.

