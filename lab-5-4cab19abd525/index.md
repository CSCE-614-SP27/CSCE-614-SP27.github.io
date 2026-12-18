---
layout: lab
title: "Lab 5 — Branch Prediction"
lab_number: 5
lab_title: "Branch Prediction"
course: "CSCE 614 · Computer Architecture"
term: "Spring 2027"
instructor: "David Kebo Houngninou"
released: "Tuesday, February 23, 2027, 9:15 AM CT"
due: "Monday, March 1, 2027, 11:59 PM CT"
released_short: "Tue Feb 23, 2027"
due_short: "Mon Mar 1, 2027, 11:59 PM CT"
published: true
listed: false
description: "Individual lab: replace the not-taken placeholder with a branch target buffer and 2-bit counters, measure what it saves on real benchmarks, and direct a coding agent to write model-based tests that catch predictor bugs."
---

<nav class="toc" aria-labelledby="toc-heading" markdown="1">
## On this page
{: #toc-heading .toc__heading .no_toc}

1. TOC
{:toc}
</nav>

## 1. Objectives

By the end of this lab you will be able to:

1. Build a branch target buffer (BTB) and a table of 2-bit saturating counters, and explain what each one predicts.
2. Follow a predictor specification exactly enough that its misprediction counts on real programs match a reference.
3. Measure what branch prediction saves on a pipelined processor with caches, and explain where the remaining mispredictions come from.
4. Check a design against a model: write, with a coding agent, a small Python model of a specification and cocotb tests that compare the design with it cycle by cycle.
5. Check the model itself against the specification, because a test is only as right as the model behind it.

## 2. Background

### 2.1 What changes from Lab 4

In Lab 4 the predictor, `rtl/bpred.sv`, was a placeholder that never
predicted taken. Every taken branch and every jump paid the 2-cycle redirect
from EX. On the four benchmarks that is between 18,858 (qsort) and 44,407
(crc32) taken branches and jumps each.

The core already uses the predictor. In IF it gives the fetch address to
`bpred`, and if `pred_taken` is 1 the next fetch comes from `pred_target`
instead of pc+4. In EX it resolves the branch or jump, and redirects fetch
only when the prediction was wrong: the direction, or the target. Every branch
and jump that leaves EX also trains the predictor through the `upd_*` port.

In this lab you write the predictor. Nothing else in the processor changes:
`rtl/core.sv`, the caches and the rest are the Lab 4 reference.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 1, where the predictor sits in the pipeline (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 230" role="img" aria-labelledby="l5a-title l5a-desc">
    <title id="l5a-title">The predictor is looked up in IF and trained from EX</title>
    <desc id="l5a-desc">Five pipeline stages in a row: IF, ID, EX, MEM, WB. Above IF, a box bpred.sv. An arrow labelled fetch pc goes from IF up to bpred, and an arrow labelled pred_taken, pred_target comes back down into IF. From EX, an arrow labelled upd_* goes up and back to bpred: every branch and jump trains it. A second arrow from EX back to IF is labelled redirect, only on a misprediction.</desc>
    <defs>
      <marker id="l5a-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <rect class="mod" x="60" y="20" width="200" height="56" rx="6"/>
    <text class="mod-name" x="160.0" y="45.0" text-anchor="middle">bpred.sv</text>
    <text class="sub" x="160.0" y="63.0" text-anchor="middle">lookup and update</text>
    <rect class="mod" x="90" y="140" width="90" height="50" rx="6"/>
    <text class="mod-name" x="135.0" y="170.0" text-anchor="middle">IF</text>
    <rect class="mod" x="215" y="140" width="90" height="50" rx="6"/>
    <text class="mod-name" x="260.0" y="170.0" text-anchor="middle">ID</text>
    <path class="wire" d="M180,165 H215" marker-end="url(#l5a-arrow)"/>
    <rect class="mod" x="340" y="140" width="90" height="50" rx="6"/>
    <text class="mod-name" x="385.0" y="170.0" text-anchor="middle">EX</text>
    <path class="wire" d="M305,165 H340" marker-end="url(#l5a-arrow)"/>
    <rect class="mod" x="465" y="140" width="90" height="50" rx="6"/>
    <text class="mod-name" x="510.0" y="170.0" text-anchor="middle">MEM</text>
    <path class="wire" d="M430,165 H465" marker-end="url(#l5a-arrow)"/>
    <rect class="mod" x="590" y="140" width="90" height="50" rx="6"/>
    <text class="mod-name" x="635.0" y="170.0" text-anchor="middle">WB</text>
    <path class="wire" d="M555,165 H590" marker-end="url(#l5a-arrow)"/>
    <path class="wire" d="M110,140 V76" marker-end="url(#l5a-arrow)"/>
    <text class="wlabel" x="104" y="112" text-anchor="end">fetch pc</text>
    <path class="wire" d="M160,76 V140" marker-end="url(#l5a-arrow)"/>
    <text class="wlabel" x="166" y="112" text-anchor="start">pred_taken, pred_target</text>
    <path class="wire" d="M385,140 V48 H260" marker-end="url(#l5a-arrow)"/>
    <text class="wlabel" x="395" y="60" text-anchor="start">upd_*: every branch and jump</text>
    <path class="wire" d="M385,190 V215 H135 V190" marker-end="url(#l5a-arrow)"/>
    <text class="note" x="260" y="210" text-anchor="middle">redirect, only on a misprediction</text>
  </svg>
  </div>
  <figcaption>Figure 1 — The prediction is made in IF, before the instruction is decoded, so it can only use the pc. EX knows the real outcome: it trains the predictor on every branch and jump and redirects fetch only when the prediction was wrong.</figcaption>
</figure>

### 2.2 Two tables

The predictor has to answer two questions about the instruction being
fetched, before it has even been decoded.

1. **Is it a taken control transfer, and where does it go?** A branch target
   buffer remembers, for each branch or jump that was taken, its address (the
   tag) and its target. If the fetch address hits in the BTB, the instruction
   is a known branch or jump, and the BTB gives its target.
2. **Will this branch be taken this time?** A table of 2-bit saturating
   counters, indexed by the fetch address, gives the direction. A counter
   counts up when its branch is taken and down when it is not, and stops at 0
   and 3. Values 2 and 3 predict taken. Two outcomes in a row are needed to
   change the prediction of a branch that was strongly biased, so the single
   not-taken outcome at the end of a loop does not flip it.

A jump (JAL or JALR) is always taken, so a BTB hit on a jump predicts taken
whatever its counter says.

Both tables are indexed by a few bits of the pc, so two branches can share a
counter or fight over a BTB entry. Sharing a counter is **aliasing**: the two
branches train the same counter. The BTB tag stops a branch from using
another branch's target, but the counters have no tag.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 2, the BTB and the counter table (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 330" role="img" aria-labelledby="l5b-title l5b-desc">
    <title id="l5b-title">The two tables: a 64-entry BTB and 256 two-bit counters</title>
    <desc id="l5b-desc">The fetch pc at the top. Bits 7 to 2 index the BTB, 64 entries, each holding valid, tag (pc bits 31 to 8), target and a jump bit. Bits 9 to 2 index 256 two-bit counters, with no tag. The BTB entry&#x27;s tag is compared with pc bits 31 to 8; together with valid that gives BTB hit. pred_taken is BTB hit and (jump or counter at 2 or 3). pred_target is the entry&#x27;s target.</desc>
    <defs>
      <marker id="l5b-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <text class="name" x="360" y="22" text-anchor="middle">fetch pc</text>
    <text class="note" x="20" y="22" text-anchor="start">BTB: 64 entries, direct mapped</text>
    <text class="note" x="700" y="22" text-anchor="end">256 counters, reset to 1, no tag</text>
    <text class="port" x="175" y="52" text-anchor="middle">index pc[7:2]</text>
    <text class="port" x="540" y="52" text-anchor="middle">index pc[9:2]</text>
    <path class="wire" d="M175,60 V80" marker-end="url(#l5b-arrow)"/>
    <path class="wire" d="M540,60 V80" marker-end="url(#l5b-arrow)"/>
    <rect class="mod" x="20" y="80" width="30" height="34" rx="0"/>
    <text class="port" x="35.0" y="102" text-anchor="middle">V</text>
    <rect class="mod" x="50" y="80" width="120" height="34" rx="0"/>
    <text class="port" x="110.0" y="102" text-anchor="middle">tag [31:8]</text>
    <rect class="mod" x="170" y="80" width="110" height="34" rx="0"/>
    <text class="port" x="225.0" y="102" text-anchor="middle">target</text>
    <rect class="mod" x="280" y="80" width="50" height="34" rx="0"/>
    <text class="port" x="305.0" y="102" text-anchor="middle">jump</text>
    <rect class="mod" x="470" y="80" width="140" height="34" rx="0"/>
    <text class="port" x="540" y="102" text-anchor="middle">2-bit counter</text>
    <path class="wire" d="M225,114 V146" marker-end="url(#l5b-arrow)"/>
    <text class="port" x="225" y="164" text-anchor="middle">pred_target</text>
    <rect class="mod" x="30" y="190" width="160" height="50" rx="6"/>
    <text class="port" x="110.0" y="212.0" text-anchor="middle">tag = pc[31:8]?</text>
    <text class="sub" x="110.0" y="230.0" text-anchor="middle">and V = 1</text>
    <path class="wire" d="M110,114 V190" marker-end="url(#l5b-arrow)"/>
    <rect class="mod" x="470" y="190" width="140" height="50" rx="6"/>
    <text class="port" x="540.0" y="220.0" text-anchor="middle">counter ≥ 2?</text>
    <path class="wire" d="M540,114 V190" marker-end="url(#l5b-arrow)"/>
    <rect class="field f-tag" x="260" y="260" width="270" height="50" rx="6"/>
    <text class="port" x="395.0" y="282.0" text-anchor="middle">pred_taken</text>
    <text class="sub" x="395.0" y="300.0" text-anchor="middle">BTB hit and (jump or counter ≥ 2)</text>
    <path class="wire" d="M110,240 V285 H260" marker-end="url(#l5b-arrow)"/>
    <path class="wire" d="M540,240 V285 H530" marker-end="url(#l5b-arrow)"/>
    <path class="wire" d="M305,114 V260" marker-end="url(#l5b-arrow)"/>
    <text class="wlabel" x="311" y="160" text-anchor="start">jump</text>
  </svg>
  </div>
  <figcaption>Figure 2 — The BTB says whether the pc is a known taken branch or jump and where it goes; the counter says whether a branch will be taken this time. The counters have no tag, so two branches whose pc bits 9 to 2 match share one: that is aliasing.</figcaption>
</figure>

### 2.3 The specification

The sizes and the update rules are fixed, because the grader compares your
misprediction counts with the reference on four benchmarks.

| Part | Specification |
| --- | --- |
| BTB | 64 entries, direct mapped, index `pc[7:2]`, tag `pc[31:8]`; each entry holds valid, tag, target and a jump bit |
| Counters | 256 two-bit counters, index `pc[9:2]`, all reset to 1 (weakly not taken), no tag |
| Lookup (combinational, IF) | taken = the BTB holds `pc` and (the entry is a jump, or the counter is 2 or 3); target = the entry's target |
| Update (clock edge, from EX) | a conditional branch moves its counter one step toward its outcome, saturating at 0 and 3; a taken branch or a jump writes its BTB entry; a not-taken branch neither allocates nor removes a BTB entry |

The header of `rtl/bpred.sv` gives the same specification next to the ports.
A lookup and an update in the same cycle are independent: the lookup sees the
tables as they were before the clock edge.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 3, the 2-bit saturating counter (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 200" role="img" aria-labelledby="l5c-title l5c-desc">
    <title id="l5c-title">The 2-bit saturating counter</title>
    <desc id="l5c-desc">Four states in a row, 0, 1, 2, 3, labelled strongly not taken, weakly not taken (the reset state), weakly taken, strongly taken. Arrows labelled T go one state to the right; arrows labelled N go one state to the left. State 3 loops on T and state 0 loops on N. States 2 and 3 are shaded: they predict taken.</desc>
    <defs>
      <marker id="l5c-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <rect class="mod" x="40" y="70" width="120" height="56" rx="28"/>
    <text class="mod-name" x="100" y="96" text-anchor="middle">0</text>
    <text class="sub" x="100" y="114" text-anchor="middle">strongly not taken</text>
    <path class="wire" d="M160,88 H210" marker-end="url(#l5c-arrow)"/>
    <text class="port" x="185" y="82" text-anchor="middle">T</text>
    <path class="wire" d="M210,110 H160" marker-end="url(#l5c-arrow)"/>
    <text class="port" x="185" y="126" text-anchor="middle">N</text>
    <rect class="mod" x="210" y="70" width="120" height="56" rx="28"/>
    <text class="mod-name" x="270" y="96" text-anchor="middle">1</text>
    <text class="sub" x="270" y="114" text-anchor="middle">weakly not taken</text>
    <path class="wire" d="M330,88 H380" marker-end="url(#l5c-arrow)"/>
    <text class="port" x="355" y="82" text-anchor="middle">T</text>
    <path class="wire" d="M380,110 H330" marker-end="url(#l5c-arrow)"/>
    <text class="port" x="355" y="126" text-anchor="middle">N</text>
    <rect class="field f-tag" x="380" y="70" width="120" height="56" rx="28"/>
    <text class="mod-name" x="440" y="96" text-anchor="middle">2</text>
    <text class="sub" x="440" y="114" text-anchor="middle">weakly taken</text>
    <path class="wire" d="M500,88 H550" marker-end="url(#l5c-arrow)"/>
    <text class="port" x="525" y="82" text-anchor="middle">T</text>
    <path class="wire" d="M550,110 H500" marker-end="url(#l5c-arrow)"/>
    <text class="port" x="525" y="126" text-anchor="middle">N</text>
    <rect class="field f-tag" x="550" y="70" width="120" height="56" rx="28"/>
    <text class="mod-name" x="610" y="96" text-anchor="middle">3</text>
    <text class="sub" x="610" y="114" text-anchor="middle">strongly taken</text>
    <text class="note" x="270" y="152" text-anchor="middle">reset</text>
    <path class="wire" d="M270,140 V126" marker-end="url(#l5c-arrow)"/>
    <path class="wire" d="M100,70 V50 H70 V70" marker-end="url(#l5c-arrow)"/>
    <text class="port" x="85" y="42" text-anchor="middle">N</text>
    <path class="wire" d="M650,70 V50 H620 V70" marker-end="url(#l5c-arrow)"/>
    <text class="port" x="635" y="42" text-anchor="middle">T</text>
    <text class="note" x="360" y="180" text-anchor="middle">states 2 and 3 predict taken; a jump that hits in the BTB is taken whatever its counter says</text>
  </svg>
  </div>
  <figcaption>Figure 3 — A taken outcome moves the counter right and a not-taken one moves it left, stopping at 0 and 3. A branch that has been taken many times sits at 3, so the single not-taken exit of a loop moves it only to 2, which still predicts taken.</figcaption>
</figure>

### 2.4 What is given and what is yours

| Part | File | Status |
| --- | --- | --- |
| The processor: top level, core, caches, ALU, register file, multiply/divide | `rtl/cpu.sv`, `rtl/core.sv`, `rtl/icache.sv`, `rtl/dcache.sv`, `rtl/alu.sv`, `rtl/regfile.sv`, `rtl/muldiv.sv` | Given, the Lab 4 reference |
| The branch predictor | `rtl/bpred.sv` | **Yours** |
| The predictor's tests | `verif/test_bpred.py` | **Yours**, with a coding agent |

### 2.5 The agentic part

In this lab the agent writes **tests of a unit**, as in Lab 2, not programs.
`verif/test_bpred.py` is a cocotb test file that drives `bpred` directly. The
strongest tests compare the design with a model: a Python class of a few dozen
lines that holds the two tables, answers a lookup and applies an update. Drive
random streams of lookups and updates into both, and compare `pred_taken`
(and `pred_target` whenever `pred_taken` is 1) every cycle.

An agent writes such a model quickly, and gets it subtly wrong just as quickly:
counters that reset to 0, a not-taken branch that allocates a BTB entry, an
index taken from the wrong bits. When the model and the design disagree, decide
from the specification which one is wrong before you change either. Random
streams also need pcs chosen so that the interesting cases happen at all: two
branches that share a counter, or two that share a BTB index with different
tags. Directed tests are still the clearest way to check one rule at a time.

After the deadline the grader runs your tests on a correct predictor, where
every test must pass, and on 10 predictors that each contain one bug, where at
least one test must fail.

## 3. Environment setup

### 3.1 Prerequisites

Python 3.11 or newer with cocotb (`pip install -r requirements.txt`), and
Icarus Verilog 12, or the dev container. The RISC-V cross compiler is needed
only to rebuild the benchmarks.

### 3.2 Get your repository

Lab 5 is an individual lab: accept the assignment to get your own repository.
[Accept Lab 5 on Classroom 50](https://classroom50.org/CSCE-614-SP27/csce-614-sp27/assignments/lab-5/accept).

### 3.3 Repository layout

| Path | What it is |
| --- | --- |
| `rtl/bpred.sv` | The predictor. You write it. |
| `rtl/cpu.sv`, `rtl/core.sv` and the other modules | The Lab 4 processor. Given. |
| `tb/test_bpred.py`, `tb/run.py` | The grader's four public predictor tests, and the script that runs a cocotb test file |
| `tb/tb_top.sv` | Processor testbench: main memory with a 20-cycle latency, console, `tohost`, commit trace, counters |
| `tools/rtlsim.py` | Builds the processor and runs programs in lockstep; prints the counters, including `mispredict` |
| `tests/isa/`, `tests/hazard/`, `tests/cache/`, `tests/bench/` | As in Lab 4 |
| `verif/test_bpred.py` | Your agent-written predictor tests |
| `docs/agent-review.md` | What the agent got wrong, and how you found it |

## 4. Walkthrough

### Part 1 — Run the starter

```bash
make bpred
make bench
```

The starter's predictor is the Lab 4 placeholder, so `make bpred` fails all
four public tests: none of them can pass while nothing is predicted taken.
`make bench` runs the four benchmarks in lockstep, and every one passes,
because a predictor that is always wrong about taken branches is slow, not
incorrect: EX catches every misprediction. The last field on each line is the
number of mispredictions, for example:

```text
PASS  qsort.elf   cycles 218955  instret 134386  CPI 1.629  imiss 77  dmiss 359  dwb 93  ctrl 30800  mispredict 18858
```

`ctrl` counts the branches and jumps that left EX; `mispredict` counts those
for which fetch had gone the wrong way.

### Part 2 — A suggested order

1. **The BTB alone, for jumps.** Predict taken on every BTB hit whose entry is
   a jump. `jump_hits_after_one_update` and `tag_must_match` pass.
2. **The counters.** Add the 256 counters and the full lookup rule. All four
   public tests pass.
3. **The benchmarks.** `make bench` must still pass every program, now with
   the misprediction counts of section 5.
4. **The agent's tests**, alongside steps 1 and 2: the model is a second,
   independent reading of the same specification.

## 5. To-do

### Task 1 — Build the predictor

Complete the `TODO(Lab 5)` block in `rtl/bpred.sv`. `make bpred` must pass
**4 of 4** tests, and `make bench` must pass all four benchmarks with no more
than 2% above these misprediction counts, which the specification fixes:

| Benchmark | Mispredictions | Cycles | Cycles in Lab 4 |
| --- | --- | --- | --- |
| coremark | 7,534 | 713,982 | 781,490 |
| crc32 | 4,413 | 381,165 | 461,155 |
| matmul | 1,295 | 1,300,814 | 1,360,626 |
| qsort | 7,776 | 196,787 | 218,955 |

The grader also runs five tests of its own that compare your predictor with
the specification on random streams of lookups and updates.

### Task 2 — Direct an agent to test the predictor

1. **Tests.** Have a coding agent write cocotb tests in `verif/test_bpred.py`,
   starting from the example in it: a model of the specification and random
   streams compared against it, and directed tests of single rules (section
   2.5). Run them with `make verif`.
2. **Check them.** Read the agent's model against section 2.3 line by line.
   The surest check of a test is to break the rule it tests in a copy of your
   predictor and see the test fail.
3. **Review.** In `docs/agent-review.md`, describe one thing the agent got
   wrong: what it produced, how you found it, and what you changed. Each of the
   three answers needs at least 15 words.
4. **Log.** Record each substantial use of an AI tool in `AI_LOG.md`, at least
   two entries besides the example.

Your tests must not read the grader's files or the reference design; check
against the specification. You must be able to explain any line of your
predictor without a device.

### Grading

| Points | For |
| --- | --- |
| 15 | Task 1, the four public predictor tests (proportional) |
| 30 | Task 1, the grader's five random tests against the specification (proportional) |
| 30 | Task 1, each benchmark in lockstep with no more than 2% above the misprediction count above (proportional) |
| 5 | Task 2, your tests pass on a correct predictor and catch at least one buggy one |
| 10 | Task 2, your tests catch each of the 10 buggy predictors (proportional) |
| 5 | Task 2, `docs/agent-review.md` describes an agent error |
| 5 | Task 2, `AI_LOG.md` has at least two entries besides the example |

The autograder scores all 100 points. It takes only `rtl/bpred.sv` from your
repository for the predictor and benchmark rows, and builds it into its own
copy of the Lab 4 processor. The random tests and the agent-test rows are
scored after the deadline, when every submission is regraded. Staff review
every submission and may adjust a score that does not reflect the work.

## 6. Deliverables

Commit and push all of your changes to your repository. It must contain:

| # | Path | Description |
| --- | --- | --- |
| 1 | `rtl/bpred.sv` | The branch predictor |
| 2 | `verif/test_bpred.py` | Your agent-written predictor tests |
| 3 | `docs/agent-review.md` | The agent error you found |
| 4 | `AI_LOG.md` | Your AI log |

**File names are graded literally.** A file with the right contents under the
wrong name receives no credit.

## 7. Getting help

- **Public questions** — post on the course Discord server. Most setup problems
  have already been answered there.
- **Private questions** — email the TA or the instructor.
- **Office hours and help sessions** — see the syllabus for times.

You may discuss this lab conceptually with other students. The design you
submit must be your own work. See the syllabus for the full collaboration and
academic integrity policy.

