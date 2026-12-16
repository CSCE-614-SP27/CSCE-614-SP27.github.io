---
layout: lab
title: "Lab 4 — An Out-of-Order Core"
lab_number: 4
lab_title: "An Out-of-Order Core"
course: "CSCE 614 · Computer Architecture"
term: "Spring 2027"
instructor: "David Kebo Houngninou"
released: "Tuesday, March 2, 2027, 9:15 AM CT"
due: "Monday, April 12, 2027, 11:59 PM CT"
released_short: "Tue Mar 2, 2027"
due_short: "Mon Apr 12, 2027, 11:59 PM CT"
published: true
description: "Individual lab: turn the cached, predicted core into a two-wide out-of-order core by writing its register renaming, reorder buffer, issue queue and load/store queue, in three checkpoints."
---

<nav class="toc" aria-labelledby="toc-heading" markdown="1">
## On this page
{: #toc-heading .toc__heading .no_toc}

1. TOC
{:toc}
</nav>

## 1. Objectives

By the end of this lab you will be able to:

1. Rename registers with a map table, a committed map and a free list of physical registers, and undo the speculative map after a misprediction.
2. Keep instructions in program order in a reorder buffer while they execute out of order, and commit them in order.
3. Wake up and select ready instructions from an issue queue, oldest first.
4. Order loads and stores in a load/store queue, including store-to-load forwarding, so that memory behaves as if every instruction ran in order.
5. Measure how much instruction-level parallelism an out-of-order core finds, and explain what limits it.

## 2. Background

### 2.1 What changes from Lab 3

The Lab 3 core runs one instruction per cycle at best, and stops behind any
instruction that waits: a load that misses holds every younger instruction,
even ones that do not need its value. In this lab the core fetches, renames
and commits **two instructions per cycle**, and executes them **out of order**:
an instruction runs as soon as its operands are ready, whatever is still
waiting ahead of it.

Instructions still leave the core in program order. The reorder buffer holds
every instruction from rename to commit, so a trap or a mispredicted branch is
handled when it reaches the head, and the golden model sees the same sequence
of retired instructions as before. The caches, the predictor and the memory
latency are those of Lab 3.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 1, the Lab 4 core (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 740 215" role="img" aria-labelledby="fig1-title fig1-desc">
    <title id="fig1-title">The Lab 4 core: five stages around four structures you write</title>
    <desc id="fig1-desc">Five stage boxes in a row from left to right: F fetch, D rename, S select, X execute, C commit, joined by arrows. An arrow labelled flush and redirect at commit goes from C back over the top to F. Under D is a shaded box labelled rename, checkpoint 1. Under S is a shaded box labelled issue queue, 16 entries, checkpoint 2. Under X is a shaded box labelled load/store queue, 16 entries, final, with a two-way arrow to a box on its right labelled D-cache. Along the bottom, from under D to under C, is a long shaded box labelled reorder buffer, 32 entries, checkpoint 2, with an arrow up into C.</desc>
    <defs>
      <marker id="fig1-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <rect class="mod" x="20" y="40" width="100" height="44" rx="6"/>
    <text class="mod-name" x="70" y="67" text-anchor="middle">F fetch</text>
    <rect class="mod" x="160" y="40" width="110" height="44" rx="6"/>
    <text class="mod-name" x="215" y="67" text-anchor="middle">D rename</text>
    <rect class="mod" x="310" y="40" width="100" height="44" rx="6"/>
    <text class="mod-name" x="360" y="67" text-anchor="middle">S select</text>
    <rect class="mod" x="450" y="40" width="100" height="44" rx="6"/>
    <text class="mod-name" x="500" y="67" text-anchor="middle">X execute</text>
    <rect class="mod" x="590" y="40" width="130" height="44" rx="6"/>
    <text class="mod-name" x="655" y="67" text-anchor="middle">C commit</text>
    <path class="wire" d="M120,62 H160" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M270,62 H310" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M410,62 H450" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M550,62 H590" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M655,40 V18 H70 V40" marker-end="url(#fig1-arrow)"/>
    <text class="note" x="362" y="13" text-anchor="middle">flush and redirect at commit</text>
    <rect class="field f-tag" x="160" y="100" width="110" height="48"/>
    <text class="port" x="215" y="120" text-anchor="middle">rename</text>
    <text class="sub" x="215" y="138" text-anchor="middle">checkpoint 1</text>
    <rect class="field f-tag" x="290" y="100" width="140" height="48"/>
    <text class="port" x="360" y="120" text-anchor="middle">issue queue</text>
    <text class="sub" x="360" y="138" text-anchor="middle">16 entries, checkpoint 2</text>
    <rect class="field f-tag" x="440" y="100" width="130" height="48"/>
    <text class="port" x="505" y="120" text-anchor="middle">load/store queue</text>
    <text class="sub" x="505" y="138" text-anchor="middle">16 entries, final</text>
    <rect class="mod" x="600" y="104" width="78" height="40" rx="6"/>
    <text class="mod-name" x="639" y="129" text-anchor="middle">D-cache</text>
    <path class="wire" d="M570,124 H600" marker-start="url(#fig1-arrow)" marker-end="url(#fig1-arrow)"/>
    <rect class="field f-tag" x="160" y="164" width="560" height="40"/>
    <text class="port" x="440" y="181" text-anchor="middle">reorder buffer</text>
    <text class="sub" x="440" y="197" text-anchor="middle">32 entries, checkpoint 2</text>
    <path class="wire" d="M700,164 V84" marker-end="url(#fig1-arrow)"/>
  </svg>
  </div>
  <figcaption>Figure 1 — Only the four shaded structures are yours; everything they connect to is given. Instructions enter the reorder buffer in order at D and leave it in order at C, whatever order they execute in between.</figcaption>
</figure>

### 2.2 The specification

| Part | Specification |
| --- | --- |
| Width | fetch, rename, dispatch and commit two instructions per cycle |
| Physical registers | 64; p0 is the constant zero; the free list is a first-in first-out queue |
| Reorder buffer | 32 entries; commits up to two complete instructions per cycle from the head |
| Issue queue | 16 entries, unified; each cycle selects the two oldest ready ALU instructions, the oldest ready multiply/divide (when the unit is free) and the oldest ready load or store |
| Load/store queue | 16 entries in program order; stores write the D-cache only after they commit |
| Recovery | at commit: a mispredicted branch or jump, a trap, MRET or FENCE.I flushes every younger instruction and restores the map from the committed map |
| System instructions | CSR accesses, ECALL, EBREAK, MRET, FENCE.I: dispatched alone into an empty reorder buffer and executed at commit |
| Caches, predictor, memory | as in Lab 3 (the I-cache now returns two instructions per cycle) |

The comment at the top of each file in `rtl/` is the full specification of
that module: its ports, its timing and the order in which it does things.
`rtl/core.sv` shows how the four modules are used.

### 2.3 What is given and what is yours

| Part | File | Status |
| --- | --- | --- |
| The core: fetch, decode, select, execute, commit, recovery | `rtl/core.sv` | Given |
| Top level, counters, ALU, multiply/divide | `rtl/cpu.sv`, `rtl/alu.sv`, `rtl/muldiv.sv` | Given |
| Caches and predictor | `rtl/icache.sv`, `rtl/dcache.sv`, `rtl/bpred.sv` | Given, the Lab 3 reference with a second fetch port |
| Register renaming | `rtl/rename.sv` | **Yours**, checkpoint 1 |
| Reorder buffer | `rtl/rob.sv` | **Yours**, checkpoint 2 |
| Issue queue | `rtl/issueq.sv` | **Yours**, checkpoint 2 |
| Load/store queue | `rtl/lsq.sv` | **Yours**, final |

`rtl/lsq.sv` starts as a **working but slow stub**: one memory access at a
time, from the oldest entry only, a load only once it is the oldest
instruction in the reorder buffer, and no forwarding. Whole programs run with
it, so you can finish checkpoint 2 before you touch the load/store queue.
Replace it for the final submission.

## 3. Environment setup

### 3.1 Prerequisites

The same as Lab 3: Python 3.11 or newer and Icarus Verilog 12, or the dev
container. The RISC-V cross compiler is needed only to generate new programs.

This core takes Icarus about 10 times longer to simulate than the Lab 3 core:
`make test` takes about **8 minutes**, most of it coremark. Use `make rename` and `make quick`
while you work, and the whole suite before you push.

### 3.2 Get your repository

Lab 4 is an individual lab: accept the assignment to get your own repository.
[Accept Lab 4 on Classroom 50](https://classroom50.org/CSCE-614-SP27/csce-614-sp27/assignments/lab-4/accept).

### 3.3 Repository layout

| Path | What it is |
| --- | --- |
| `rtl/rename.sv`, `rtl/rob.sv`, `rtl/issueq.sv`, `rtl/lsq.sv` | Yours: each has one `TODO(Lab 4)` block |
| `rtl/core.sv`, `rtl/cpu.sv` and the rest of `rtl/` | Given |
| `tb/tb_top.sv` | Testbench: main memory with a 20-cycle latency, console, `tohost`, commit trace, counters |
| `tb/tb_rename.sv`, `tools/rename_test.py` | The rename unit test (checkpoint 1) |
| `tools/rtlsim.py` | Builds the processor and runs programs in lockstep; prints the counters |
| `tools/gen_pipeline.py` | Generates random programs; `--memorder` makes loads and stores that overlap |
| `tests/rename/` | 4 rename tests: a stimulus and the expected outputs on every line |
| `tests/memorder/` | 10 random programs whose loads and stores overlap, some with late addresses |
| `tests/lsq/` | 2 load kernels, with their assembly source: many independent loads, and loads right after stores to the same bytes |
| `tests/isa/`, `tests/hazard/`, `tests/cache/`, `tests/bench/` | As in Lab 3 |
| `docs/` | Your report, `docs/lab4-report.pdf` |

## 4. Walkthrough

### Part 1 — Run the starter

```bash
make rename
make quick
```

The starter compiles. Every rename test fails at cycle 0, and every program
fails at once: the placeholder reorder buffer never has space, so nothing is
ever dispatched and the testbench stops the run when nothing retires.

### Part 2 — Checkpoint 1: rename (Monday, March 22)

Write `rtl/rename.sv`. `make rename` applies each test's stimulus to your
module one cycle at a time and stops at the first output that differs from the
specification, printing the cycle, the output, and the stimulus of that cycle.
The order of the free list is part of the specification, because the tests
check which physical register each instruction gets.

### Part 3 — Checkpoint 2: the reorder buffer and the issue queue (Monday, April 5)

Write `rtl/rob.sv` and `rtl/issueq.sv`. With the given load/store stub, the
whole suite must pass in lockstep. A suggested order:

1. A reorder buffer that commits one instruction per cycle, and an issue queue that selects one ALU instruction per cycle. Programs without loads, stores or multiplies pass.
2. The memory and multiply/divide selections. Every riscv-test passes.
3. Two commits and two ALU selections per cycle, oldest first. Compare your CPI with the stub numbers in section 5.

When a program fails, `make run P=...` keeps its commit trace in `build/run/`.
The first instruction that differs from the golden model is usually not the
one that went wrong; ask which earlier instruction produced the wrong value.

### Part 4 — Final: the load/store queue (Monday, April 12)

Replace the stub in `rtl/lsq.sv` with the queue its specification describes:
a load goes to memory as soon as its address is known and the address of every
older store is known; it takes its bytes from the youngest older store that
covers it; it waits for a store that covers only part of it. `make memorder`
generates new random programs of the kind that find load/store bugs. The two
load kernels in `tests/lsq/` measure whether your queue is fast: loads that go
before older instructions commit, and loads that take their bytes from a store
that has not reached the D-cache yet.

The stub orders memory correctly, so it passes the memory-ordering programs.
That row therefore counts in proportion to how many load kernels your queue
runs within 15% of the reference: a correct but slow queue does not earn it.

## 5. To-do

### Task 1 — Complete the processor

Complete every `TODO(Lab 4)` block. `make rename` must pass 4 of 4 tests and
`make test` must report **87 of 87 programs passed**: the 51 riscv-tests,
10 hazard programs, 10 cache programs, 10 memory-ordering programs, 2 load
kernels and 4 benchmarks. The grader also runs 10 hidden rename tests, 20 hidden random
programs and 20 hidden memory-ordering programs.

### Task 2 — Performance

Your cycles on each graded benchmark and each load kernel must be within 15%
of the reference below, measured at a 20-cycle memory latency. The benchmarks
are smaller than in Lab 3 (256 elements for qsort, 512 bytes for crc32, 8×8 for
matmul) so that the grader finishes in Classroom 50's time limit; coremark is
not graded, but you measure it in Task 3. The benchmarks gain
less than you might expect from going out of order, and even the given stub
is close on most of them: the blocking D-cache, recovery at commit and the
system instructions all limit them, and Task 3 asks you to find out which.
The two load kernels in `tests/lsq/` are where the load/store queue shows.

| Program | Reference cycles | With the given LSQ stub | Lab 3 reference |
| --- | --- | --- | --- |
| crc32 | 44,231 | 45,555 | 65,566 |
| matmul | 60,139 | 64,155 | 63,763 |
| qsort | 38,641 | 42,862 | 45,206 |
| coremark (not graded) | 626,373 | 696,879 | 713,982 |
| `tests/lsq/ldsum` (independent loads) | 21,968 | 58,739 | — |
| `tests/lsq/spill` (a store, then a load of the same bytes) | 12,445 | 22,678 | — |

### Task 3 — Measure the processor

Write a report of at most two pages, `docs/lab4-report.pdf`, that:

1. Gives, for each benchmark, CPI, the fraction of cycles in which zero, one and two instructions commit, and the misprediction rate, in one table. Add the counters you need to the testbench or to `rtl/cpu.sv` for your own measurements, and say what you added.
2. Compares the CPI of your core with the Lab 3 core, and with your core using the load/store stub. Explain the difference for each benchmark.
3. Finds, for one benchmark, the structure that most often stops dispatch (reorder buffer, issue queue, load/store queue or physical registers), and argues with numbers what doubling it would buy.

### Task 4 — AI log

As in Lab 3: record each substantial use of an AI tool in `AI_LOG.md`. You
must be able to explain any line of the four modules without a
device.

### Grading

| Points | For | Checkpoint |
| --- | --- | --- |
| 15 | Task 1, rename unit tests (proportional) | 1 |
| 10 | Task 1, riscv-tests in lockstep (proportional) | 2 |
| 10 | Task 1, the three graded benchmarks in lockstep | 2 |
| 10 | Task 1, hidden random programs in lockstep (proportional) | 2 |
| 10 | Task 2, each load kernel within 15% of the reference cycles | final |
| 10 | Task 1, memory-ordering programs in lockstep (proportional), scaled by the fraction of load kernels within 15% | final |
| 10 | Task 2, each passing benchmark within 15% of the reference cycles | final |
| 15 | Task 3, the report | final |
| 10 | Task 4, the AI log | final |

The autograder scores 75 of these points on every push, with its own
testbenches and its own copies of the programs. The other 25 points are graded
by hand. `make grade` runs the parts of the autograder that need no hidden
files.

Lab 4 has three grades, 12% of the course in total:

| Grade | Weight | Deadline | What counts |
| --- | --- | --- | --- |
| Checkpoint 1 | 2% | Monday, March 22, 11:59 PM CT | the rename row (15 points) |
| Checkpoint 2 | 2% | Monday, April 5, 11:59 PM CT | the riscv-tests and benchmark rows (20 points) |
| Final | 8% | Monday, April 12, 11:59 PM CT | the whole table above (100 points) |

Each checkpoint grade comes from your **last push at or before that
checkpoint's deadline**; there is nothing to tag or submit separately. The
hidden-program row is not part of checkpoint 2, because the hidden programs
are only scored after the final deadline. Checkpoint rows count again in the
final grade, so finishing rename late still earns its points on April 12, but
not the checkpoint grade.

## 6. Deliverables

Commit and push all of your changes to your repository. It must contain:

| # | Path | Description |
| --- | --- | --- |
| 1 | `rtl/rename.sv` | Register renaming |
| 2 | `rtl/rob.sv`, `rtl/issueq.sv` | The reorder buffer and the issue queue |
| 3 | `rtl/lsq.sv` | The load/store queue |
| 4 | `docs/lab4-report.pdf` | The report |
| 5 | `AI_LOG.md` | Your AI log |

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

## 8. In-class checks

During the six weeks of this lab there will be two or three unannounced
in-class activities on it, each done individually and without AI tools. They
ask about your own design, for example which physical registers your
rename unit hands out for a short sequence, or which loads of a short program
take their value from a store.

Your Lab 4 grade is your lab score multiplied by min(1, A ÷ 70%), where A is
your average score on this lab's in-class activities. With an average of 70% or
more you keep your full lab score.
