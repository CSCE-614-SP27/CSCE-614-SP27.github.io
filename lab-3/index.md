---
layout: lab
title: "Lab 3 — Caches and Branch Prediction"
lab_number: 3
lab_title: "Caches and Branch Prediction"
course: "CSCE 614 · Computer Architecture"
term: "Spring 2027"
instructor: "David Kebo Houngninou"
released: "Tuesday, February 16, 2027, 9:15 AM CT"
due: "Monday, March 1, 2027, 11:59 PM CT"
released_short: "Tue Feb 16, 2027"
due_short: "Mon Mar 1, 2027, 11:59 PM CT"
published: true
description: "Team lab: put an instruction cache, a write-back data cache and a branch predictor in front of the pipelined core, keep it correct in lockstep with the golden model, and measure what each one buys."
---

<nav class="toc" aria-labelledby="toc-heading" markdown="1">
## On this page
{: #toc-heading .toc__heading .no_toc}

1. TOC
{:toc}
</nav>

## 1. Objectives

By the end of this lab you will be able to:

1. Build a direct-mapped instruction cache and a set-associative, write-back data cache, and connect them to a pipeline that must wait for memory.
2. Build a branch predictor with a branch target buffer and 2-bit counters, and recover from its mispredictions.
3. Keep a processor correct when instructions can wait at any stage: stalls that start and end in the middle of a hazard.
4. Make self-modifying code work with separate instruction and data caches.
5. Measure miss rates, misprediction rates and CPI, and explain each with the memory and branch behaviour of the workload.

## 2. Background

### 2.1 What changes from Lab 2

In Lab 2, memory answered in the same cycle. In this lab, main memory takes
**20 cycles** to return a 16-byte line, which is still optimistic for a real
system. Without caches, every instruction would wait for memory. Without a
predictor, every taken branch would still cost 2 cycles. You add both.

The new processor has a top module, `cpu`, which is given. It connects your
core, your two caches and the performance counters. The testbench
instantiates `cpu` and provides main memory.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 1, the Lab 3 processor (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 250" role="img" aria-labelledby="fig1-title fig1-desc">
    <title id="fig1-title">The Lab 3 processor: core, predictor, caches and main memory</title>
    <desc id="fig1-desc">A large box labelled cpu contains three boxes. The core box sits at the top and contains a smaller box, bpred, beside its fetch stage. Below the core are two boxes side by side: icache on the left, connected to the core's fetch stage, and dcache on the right, connected to the core's memory stage. Each cache has its own arrow down, out of cpu, to one shared box at the bottom labelled main memory, 20-cycle latency, 16-byte lines. A separate arrow from dcache, labelled io, goes right to a box labelled console, for addresses outside RAM.</desc>
    <defs>
      <marker id="fig1-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <rect class="mod" x="20" y="10" width="520" height="160" rx="8"/>
    <text class="mod-name" x="36" y="32">cpu</text>
    <rect class="mod" x="60" y="40" width="440" height="50" rx="6"/>
    <text class="mod-name" x="280" y="70" text-anchor="middle">core</text>
    <rect class="field f-tag" x="72" y="50" width="80" height="30"/>
    <text class="port" x="112" y="70" text-anchor="middle">bpred</text>
    <text class="sub" x="200" y="84">IF</text>
    <text class="sub" x="440" y="84">MEM</text>
    <rect class="mod" x="120" y="115" width="140" height="40" rx="6"/>
    <text class="mod-name" x="190" y="140" text-anchor="middle">icache</text>
    <rect class="mod" x="360" y="115" width="140" height="40" rx="6"/>
    <text class="mod-name" x="430" y="140" text-anchor="middle">dcache</text>
    <path class="wire" d="M190,90 V115" marker-start="url(#fig1-arrow)" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M430,90 V115" marker-start="url(#fig1-arrow)" marker-end="url(#fig1-arrow)"/>
    <rect class="mod" x="120" y="196" width="380" height="48" rx="6"/>
    <text class="mod-name" x="310" y="216" text-anchor="middle">main memory</text>
    <text class="sub" x="310" y="235" text-anchor="middle">20-cycle latency, 16-byte lines</text>
    <path class="wire" d="M190,155 V196" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M430,155 V196" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M500,135 H590" marker-end="url(#fig1-arrow)"/>
    <text class="note" x="565" y="128" text-anchor="middle">io</text>
    <rect class="mod" x="590" y="115" width="110" height="40" rx="6"/>
    <text class="mod-name" x="645" y="140" text-anchor="middle">console</text>
  </svg>
  </div>
  <figcaption>Figure 1 — The two caches never talk to each other, so a store that changes code is not seen by the I-cache until FENCE.I writes the D-cache back and empties the I-cache.</figcaption>
</figure>

### 2.2 The specification

The sizes and policies are fixed, because the grader checks your counters
against a model of exactly this design.

| Part | Specification |
| --- | --- |
| I-cache | 4 KiB, direct mapped, 16-byte lines (256 lines), read only |
| D-cache | 4 KiB, 2-way set associative, 16-byte lines (128 sets), write-back, write-allocate, LRU |
| D-cache victim | an invalid way (way 0 before way 1), otherwise the least recently used way |
| Uncached | any address outside RAM (0x80000000 to 0x80FFFFFF) goes to the `io` port |
| Main memory | one request at a time per cache; the ack comes 20 cycles after the request |
| BTB | 64 entries, direct mapped, index `pc[7:2]`, tag `pc[31:8]` |
| Counters | 256 two-bit counters, index `pc[9:2]`, reset to 1 (weakly not taken) |
| Prediction | taken when the BTB holds the PC and the entry is a jump or its counter is 2 or 3 |
| FENCE.I | waits in ID like a CSR, then in EX while the D-cache writes back every dirty line; the I-cache is then emptied and fetch restarts at pc+4 |

The comment at the top of each file in `rtl/` gives the full specification of
that module: its ports, its timing, and the order in which it does things.
`tools/dcache_model.py` is the D-cache specification written as a program; run
it on any program to see the miss and write-back counts your counters must show.

### 2.3 What is given and what is yours

| Part | File | Status |
| --- | --- | --- |
| Top level and performance counters | `rtl/cpu.sv` | Given |
| The Lab 2 core, ALU, register file and multiply/divide unit | `rtl/core.sv`, `rtl/alu.sv`, `rtl/regfile.sv`, `rtl/muldiv.sv` | Given, the Lab 2 reference |
| Predicted fetch | `rtl/core.sv` | **Yours** |
| Misprediction redirect and predictor training | `rtl/core.sv` | **Yours** |
| Memory stall | `rtl/core.sv` | **Yours** |
| Operands of an instruction held in EX | `rtl/core.sv` | **Yours** |
| Instruction cache | `rtl/icache.sv` | **Yours** |
| Data cache | `rtl/dcache.sv` | **Yours** |
| Branch predictor | `rtl/bpred.sv` | **Yours** |

As in Lab 2, each part is a `TODO(Lab 3)` block whose opening comment is its
specification. The core in `rtl/core.sv` is the Lab 2 reference. If your team
prefers its own Lab 2 core, you may use it instead, as long as it keeps the
ports `cpu` expects.

## 3. Environment setup

### 3.1 Prerequisites

The same as Lab 2: Python 3.11 or newer and Icarus Verilog 12, or the dev
container. The RISC-V cross compiler is needed only to generate new programs.

### 3.2 Get your repository

Lab 3 is a team lab, with the same team as Lab 2. One member accepts the
assignment and creates the team; the others join it when they accept:
[accept Lab 3 on Classroom 50](https://classroom50.org/CSCE-614-SP27/csce-614-sp27/assignments/lab-3/accept).

### 3.3 Repository layout

| Path | What it is |
| --- | --- |
| `rtl/cpu.sv` | The top module. Given. |
| `rtl/core.sv` | The pipeline. You complete its `TODO(Lab 3)` blocks. |
| `rtl/icache.sv`, `rtl/dcache.sv`, `rtl/bpred.sv` | The caches and the predictor. You write them. |
| `tb/tb_top.sv` | Testbench: main memory with a 20-cycle latency, console, `tohost`, commit trace, counters |
| `tools/rtlsim.py` | Builds the processor and runs programs in lockstep; prints the counters |
| `tools/dcache_model.py` | The D-cache specification as a program |
| `tools/gen_pipeline.py` | Generates random hazard and cache programs |
| `tests/cache/` | 10 random programs that sweep a 16 KiB buffer, with their assembly source |
| `tests/isa/`, `tests/hazard/`, `tests/bench/` | As in Lab 2 |
| `docs/` | Your report, `docs/lab3-report.pdf` |

## 4. Walkthrough

### Part 1 — Run the starter

```bash
make test
```

The starter compiles and every program fails at its first instruction: the
I-cache placeholder never hits and returns 0, which the core decodes as an
illegal instruction (`trap=2`). Each line of output ends with the reason, as in
Lab 2. A passing program also prints its counters:

```text
PASS  qsort.elf   cycles 196787  instret 134386  CPI 1.464  imiss 77  dmiss 359  dwb 93  ctrl 30800  mispredict 7776
```

### Part 2 — A suggested order

1. **The I-cache, and predicted fetch with the predictor's outputs tied to 0.** Fetch now waits for misses. Programs without loads and stores pass.
2. **The memory stall and a D-cache.** Start with a D-cache that is correct but does not care about the counts: make every access miss through to memory one line at a time. Then build the real 2-way cache and check `perf_dmiss` and `perf_dwb` against `make dcache`.
3. **Operands of a held instruction.** The hazard programs and the cache programs find the bug this block fixes; read its comment to see why it exists.
4. **The predictor and the misprediction redirect.** Correctness first: a predictor that is always wrong is still correct, just slow. Then compare `mispredict` with the reference numbers in section 5.
5. **FENCE.I.** `rv32ui-p-fence_i` writes instructions with stores and then runs them.

## 5. To-do

### Task 1 — Complete the processor

Complete every `TODO(Lab 3)` block. `make test` must report **75 of 75 programs
passed**: the 51 riscv-tests, 10 hazard programs, 10 cache programs and 4
benchmarks. The grader also runs 30 hidden cache programs.

### Task 2 — Follow the specification exactly

For every program that passes, `perf_dmiss` and `perf_dwb` must equal the
counts that `tools/dcache_model.py` gives. Your cycles on each benchmark must be
within 15% of the reference below, and your mispredictions at most 15% above
it. The reference was measured at a 20-cycle memory latency.

| Benchmark | Reference cycles | Reference mispredictions |
| --- | --- | --- |
| coremark | 713,982 | 7,534 |
| crc32 | 381,165 | 4,413 |
| matmul | 1,300,814 | 1,295 |
| qsort | 196,787 | 7,776 |

### Task 3 — Measure the processor

Write a report of at most two pages, `docs/lab3-report.pdf`, that:

1. Gives, for each benchmark, CPI, I-cache and D-cache miss rates (misses per 1,000 instructions), write-backs, and the misprediction rate, in one table.
2. Measures the same four benchmarks with the predictor turned off (always predict not taken) and with memory at a latency of 1 cycle (`python3 tools/rtlsim.py --latency 1`). Report the CPI of each, and use those numbers to say how much of the CPI is due to memory and how much to branches.
3. Explains why matmul gains so little from either the caches or the predictor, using your counters.
4. Compares the results with your Lab 2 measurements and Lab 1 predictions.

### Task 4 — AI log

As in Lab 2: record each substantial use of an AI tool in `AI_LOG.md`. Every
team member must be able to explain any line of the caches and the predictor
without a device.

### Grading

| Points | For |
| --- | --- |
| 15 | Task 1, riscv-tests in lockstep (proportional) |
| 10 | Task 1, the four benchmarks in lockstep |
| 15 | Task 1, hidden cache programs in lockstep (proportional) |
| 10 | Task 2, D-cache misses and write-backs equal the specification (proportional) |
| 15 | Task 2, each passing benchmark within 15% of the reference cycles |
| 10 | Task 2, each passing benchmark within 15% of the reference mispredictions |
| 15 | Task 3, the report |
| 10 | Task 4, the AI log |

The autograder scores 75 of these points on every push, with its own testbench
and its own copies of the programs. The other 25 points are graded by hand.
`make grade` runs the parts of the autograder that need no hidden files.

## 6. Deliverables

Commit and push all of your changes to your team repository. It must contain:

| # | Path | Description |
| --- | --- | --- |
| 1 | `rtl/core.sv` | The core with the Lab 3 changes |
| 2 | `rtl/icache.sv`, `rtl/dcache.sv`, `rtl/bpred.sv` | The caches and the predictor |
| 3 | `docs/lab3-report.pdf` | The report |
| 4 | `AI_LOG.md` | Your AI log |

**File names are graded literally.** A file with the right contents under the
wrong name receives no credit.

## 7. Getting help

- **Public questions** — post on the course Discord server. Most setup problems
  have already been answered there.
- **Private questions** — email the TA or the instructor.
- **Office hours and help sessions** — see the syllabus for times.

You may discuss this lab conceptually with other teams. The design you submit
must be your team's own work. See the syllabus for the full collaboration and
academic integrity policy.

## 8. In-class checks

During the two weeks of this lab there will be two or three unannounced in-class
activities on it, each done individually and without AI tools. They ask about
your own team's caches and predictor, for example which accesses of a short
program miss, or what your predictor predicts on its third iteration of a loop.

Your Lab 3 grade is your lab score multiplied by min(1, A ÷ 70%), where A is
your average score on this lab's in-class activities. With an average of 70% or
more you keep your full lab score.
