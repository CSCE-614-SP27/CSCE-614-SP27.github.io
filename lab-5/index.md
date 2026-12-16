---
layout: lab
title: "Lab 5 — Final Project: A Research Extension"
lab_number: 5
lab_title: "Final Project: A Research Extension"
course: "CSCE 614 · Computer Architecture"
term: "Spring 2027"
instructor: "David Kebo Houngninou"
released: "Tuesday, April 13, 2027, 9:15 AM CT"
due: "Tuesday, May 4, 2027, 11:59 PM CT"
released_short: "Tue Apr 13, 2027"
due_short: "Tue May 4, 2027, 11:59 PM CT"
published: true
description: "Final project, in pairs: extend one partner's out-of-order core with a microarchitecture idea, measure it against the core without it, and write it up as a short paper."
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

Labs 1 to 4 built a two-wide out-of-order RISC-V core. In this project you
pick one thing that limits that core, design a mechanism that removes or
reduces it, and measure what it buys. The question matters as much as the
answer: an idea that does not speed anything up, measured honestly and
explained, is a good project.

You work **in pairs**. The pair starts from **one partner's Lab 4 core**,
which must pass the whole Lab 4 suite before you change it. The Lab 4
reference core is not released.

### 2.2 Choosing a topic

Choose one of these, or propose your own idea:

| Topic | What it changes |
| --- | --- |
| Early branch recovery | Recover from a misprediction when the branch executes, not when it reaches the head of the reorder buffer, using checkpoints of the rename map |
| A non-blocking data cache | Let loads that hit keep going while a miss is outstanding, with miss status holding registers |
| A better branch predictor | A TAGE-style or tournament predictor, with speculative global history that is repaired after a flush |
| A prefetcher | A next-line or stride prefetcher for the instruction or data cache |
| Memory dependence prediction | Store sets: let a load run before older stores whose addresses are unknown, and learn which loads must not |
| A wider machine | Three-wide fetch, rename and commit, or more issue ports, with the structures sized to match |

Your own idea needs the instructor's approval, given on your proposal. Pick
something you can finish in three weeks: a small mechanism measured well beats
a large one that does not work.

### 2.3 One switch: LAB5_EXT

Every change your extension makes goes inside `` `ifdef LAB5_EXT ``:

```systemverilog
`ifdef LAB5_EXT
  // your extension
`else
  // the Lab 4 behaviour, unchanged
`endif
```

Compiled without `LAB5_EXT` the design is your Lab 4 core, the **baseline**.
Compiled with it, it is your extension. The tools and the grader build both
from the same `rtl/`, so every comparison is against your own core with
nothing else changed.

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

## 3. Environment setup

### 3.1 Prerequisites

The same as Lab 4: Python 3.11 or newer and Icarus Verilog 12, or the dev
container. `make grade` also reads your paper with `pdfinfo` and `pdftotext`
(the `poppler-utils` package, already in the dev container).

### 3.2 Get your repository

Lab 5 is done in pairs, with one repository per pair. One partner accepts
the assignment and creates the team; the other joins the same team.
[Accept Lab 5 on Classroom 50](https://classroom50.org/CSCE-614-SP27/csce-614-sp27/assignments/lab-5/accept).

Then copy the `rtl/` directory of one partner's Lab 4 repository into
`rtl/`, commit it, and run `make base`. Every program must pass before you
start: the grader holds the baseline to the same test.

### 3.3 Repository layout

| Path | What it is |
| --- | --- |
| `rtl/` | Your core: one partner's Lab 4 `rtl/`, with your extension inside `` `ifdef LAB5_EXT `` |
| `tb/tb_top.sv` | Testbench: main memory with a 20-cycle latency, console, `tohost`, commit trace, counters |
| `tools/rtlsim.py` | Builds the processor and runs programs in lockstep; `--base` builds it without `LAB5_EXT` |
| `tools/results.py` | Runs the five workloads with the extension off and on, and writes `docs/results.json` |
| `tools/gen_pipeline.py` | Generates random programs to test with |
| `tests/` | The Lab 4 programs: riscv-tests, hazard, cache, memory-ordering, load kernels, benchmarks |
| `docs/proposal.md` | Your proposal |
| `docs/lab5-paper.tex` | A paper template with the required sections (optional to use) |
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

### Part 1 — Set up the baseline (by Friday, April 16)

Copy one partner's Lab 4 `rtl/` into the repository and run `make base` and
`make test`. With no extension yet, both build the same core, so both must
pass every program, and `make results` must report a speedup of exactly
1.000 on every workload. Commit and push.

### Part 2 — Proposal (Tuesday, April 20)

Fill in `docs/proposal.md` and push it by Tuesday, April 20, 11:59 PM CT.
Keep its four headings: Topic, Hypothesis, Design and Evaluation plan, each
with at least 30 words. Before you write the proposal, measure the baseline:
run `make run P=tests/bench/qsort.elf` and read the counters to find where
the cycles go. The instructor approves each topic or suggests a change
within a few days.

### Part 3 — Build and measure (Tuesday, May 4)

Build the extension inside `` `ifdef LAB5_EXT ``. Run `make quick` often and
`make test` before every push. Generate fresh random programs with
`make random SEED=n`: the grader runs hidden programs of the same kinds.
When the design is final, run `make results`, commit `docs/results.json`,
and write the paper from those numbers.

## 5. To-do

### Task 1 — The extension

Build your extension inside `` `ifdef LAB5_EXT ``. With the extension on,
the core must still retire every instruction exactly as the golden model
does, on every program. With it off, the core must still be your Lab 4 core.

### Task 2 — Results

Run `make results` after your last change to `rtl/` and commit
`docs/results.json`. The grader measures the same ten cycle counts and
checks that yours agree within 1%. Cycle counts in this simulator are exact
and repeatable, so they will agree as long as the file is up to date.

### Task 3 — The paper

Write a paper of **4 to 6 pages and at least 1,500 words** and commit it as
`docs/lab5-paper.pdf`. Use any tool; `docs/lab5-paper.tex` is a template.
It must have a heading line for each of these sections:
Abstract, Introduction, Design (or Implementation), Methodology (or
Evaluation), Results, Conclusion, and References. Numbered headings such as
"3. Methodology" are fine.

The Results section reports the numbers in `docs/results.json`, in a table,
and explains each of them, including the ones that did not go your way.

### Task 4 — AI log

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
| 5 | The core builds with `LAB5_EXT` and without it |
| 10 | Extension on: riscv-tests in lockstep (proportional) |
| 10 | Extension on: memory-ordering programs in lockstep (proportional) |
| 5 | Extension on: the five workloads in lockstep |
| 15 | Extension on: hidden random programs in lockstep (proportional) |
| 5 | Extension off: the baseline runs the five workloads in lockstep |
| 5 | The extension changes the cycle count of at least one workload |
| 15 | Speedup: 0 points at 1.00, full points at a geometric mean of 1.10 or more, linear in between; scaled by the fraction of the correctness programs that pass |
| 10 | `docs/results.json` agrees with the cycles the grader measures |
| 5 | `docs/proposal.md` has its four sections, each at least 30 words |
| 10 | `docs/lab5-paper.pdf`: 4 to 6 pages (2), the seven sections (8); at most 5 if under 1,500 words |
| 5 | `AI_LOG.md` has at least three entries besides the example |

The speedup points are scaled by correctness: a core that is faster but gets
the wrong answer keeps only the fraction of those points that matches the
fraction of programs it passes. Hidden programs are scored after the
deadline, so a push before then shows at most 85.

## 6. Deliverables

Commit and push all of your changes to your pair's repository. It must contain:

| # | Path | Description |
| --- | --- | --- |
| 1 | `rtl/` | Your core with the extension inside `` `ifdef LAB5_EXT `` |
| 2 | `docs/proposal.md` | The proposal |
| 3 | `docs/results.json` | From `make results`, after your last change to `rtl/` |
| 4 | `docs/lab5-paper.pdf` | The paper |
| 5 | `AI_LOG.md` | Your AI log |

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

## 8. In-class checks

During the project there will be two unannounced in-class activities on it,
each done **individually** and without AI tools. They ask about your pair's
own extension, for example what it does on a short instruction sequence, or
why one of your workloads did not speed up. Both partners must be able to
answer.

Your Lab 5 grade is your project score multiplied by min(1, A ÷ 70%), where A
is your own average on this project's in-class activities. With an average of
70% or more you keep the full project score.
