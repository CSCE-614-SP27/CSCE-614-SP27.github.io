---
layout: lab
title: "Lab 4 — Instruction and Data Caches"
lab_number: 4
lab_title: "Instruction and Data Caches"
course: "CSCE 614 · Computer Architecture"
term: "Spring 2027"
instructor: "David Kebo Houngninou"
released: "Tuesday, February 16, 2027, 9:15 AM CT"
due: "Monday, February 22, 2027, 11:59 PM CT"
released_short: "Tue Feb 16, 2027"
due_short: "Mon Feb 22, 2027, 11:59 PM CT"
published: true
listed: false
description: "Individual lab: put an instruction cache and a write-back data cache in front of the pipelined core, keep it correct in lockstep with the golden model, and direct a coding agent to write programs that catch cache bugs."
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
2. Keep a processor correct when instructions can wait at any stage: stalls that start and end in the middle of a hazard.
3. Make self-modifying code work with separate instruction and data caches.
4. Follow a cache specification exactly enough that its miss and write-back counts match a model.
5. Direct a coding agent to write programs that reach specific cache cases (conflicts, dirty evictions, crossing accesses, FENCE.I), and check that each one does.

## 2. Background

### 2.1 What changes from Lab 3

In Lab 3, memory answered in the same cycle. In this lab, main memory takes
**20 cycles** to return a 16-byte line, which is still optimistic for a real
system. Without caches, every instruction would wait for memory. You add an
instruction cache and a data cache.

The new processor has a top module, `cpu`, which is given. It connects the
core, your two caches and the performance counters. It also connects a branch
predictor, `rtl/bpred.sv`, which in this lab is a given placeholder that never
predicts taken: every taken branch still costs the 2-cycle redirect of Lab 3.
You replace it in Lab 5. The testbench
instantiates `cpu` and provides main memory.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 1, the Lab 4 processor (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 250" role="img" aria-labelledby="fig1-title fig1-desc">
    <title id="fig1-title">The Lab 4 processor: core, predictor placeholder, caches and main memory</title>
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
| Branch predictor | the given placeholder: never predicts taken |
| FENCE.I | waits in ID like a CSR, then in EX while the D-cache writes back every dirty line; the I-cache is then emptied and fetch restarts at pc+4 |

The comment at the top of each file in `rtl/` gives the full specification of
that module: its ports, its timing, and the order in which it does things.
`tools/dcache_model.py` is the D-cache specification written as a program; run
it on any program to see the miss and write-back counts your counters must show.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 2, the address split of each cache (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 190" role="img" aria-labelledby="l4b-title l4b-desc">
    <title id="l4b-title">How each cache splits an address into tag, index and offset</title>
    <desc id="l4b-desc">Two 32-bit addresses drawn with bit 31 on the left. I-cache: tag in bits 31 to 12, index in bits 11 to 4 selecting one of 256 lines, offset in bits 3 to 0 selecting a byte in the 16-byte line. D-cache: tag in bits 31 to 11, index in bits 10 to 4 selecting one of 128 sets, offset in bits 3 to 0.</desc>
    <defs>
      <marker id="l4b-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <text class="name" x="70" y="52" text-anchor="end">I-cache</text>
    <rect class="field f-tag" x="90" y="32" width="380" height="32" rx="0"/>
    <text class="port" x="280.0" y="52.0" text-anchor="middle">tag  [31:12]</text>
    <text class="bit" x="92" y="28" text-anchor="start">31</text>
    <text class="bit" x="468" y="28" text-anchor="end">12</text>
    <rect class="field f-index" x="470" y="32" width="152" height="32" rx="0"/>
    <text class="port" x="546.0" y="52.0" text-anchor="middle">index [11:4]</text>
    <text class="bit" x="472" y="28" text-anchor="start">11</text>
    <text class="bit" x="620" y="28" text-anchor="end">4</text>
    <rect class="field f-offset" x="622" y="32" width="76" height="32" rx="0"/>
    <text class="port" x="660.0" y="52.0" text-anchor="middle">offset</text>
    <text class="bit" x="624" y="28" text-anchor="start">3</text>
    <text class="bit" x="696" y="28" text-anchor="end">0</text>
    <text class="note" x="546" y="82" text-anchor="middle">256 lines</text>
    <text class="name" x="70" y="132" text-anchor="end">D-cache</text>
    <rect class="field f-tag" x="90" y="112" width="399" height="32" rx="0"/>
    <text class="port" x="289.5" y="132.0" text-anchor="middle">tag  [31:11]</text>
    <text class="bit" x="92" y="108" text-anchor="start">31</text>
    <text class="bit" x="487" y="108" text-anchor="end">11</text>
    <rect class="field f-index" x="489" y="112" width="133" height="32" rx="0"/>
    <text class="port" x="555.5" y="132.0" text-anchor="middle">index [10:4]</text>
    <text class="bit" x="491" y="108" text-anchor="start">10</text>
    <text class="bit" x="620" y="108" text-anchor="end">4</text>
    <rect class="field f-offset" x="622" y="112" width="76" height="32" rx="0"/>
    <text class="port" x="660.0" y="132.0" text-anchor="middle">offset</text>
    <text class="bit" x="624" y="108" text-anchor="start">3</text>
    <text class="bit" x="696" y="108" text-anchor="end">0</text>
    <text class="note" x="555.5" y="162" text-anchor="middle">128 sets</text>
    <text class="note" x="660" y="162" text-anchor="middle">byte in line</text>
  </svg>
  </div>
  <figcaption>Figure 2 — Both caches have 16-byte lines, so the low four bits are the offset in both. The D-cache has half as many sets as the I-cache has lines, because each set holds two ways, so its index is one bit shorter and its tag one bit longer. Field shading is decorative: every field is named.</figcaption>
</figure>

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 3, one D-cache set and the hit check (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 310" role="img" aria-labelledby="l4c-title l4c-desc">
    <title id="l4c-title">Inside the D-cache: one set of two ways and the hit check</title>
    <desc id="l4c-desc">The address&#x27;s index selects one of 128 sets. The set is drawn as two rows, way 0 and way 1, each with a valid bit V, a dirty bit D, a tag and 16 bytes of data, plus one LRU bit for the set. The address&#x27;s tag goes to two comparators, one per way; each comparator&#x27;s output is ANDed with that way&#x27;s valid bit to give hit 0 and hit 1. A hit in either way returns the data; a miss in both starts the miss sequence.</desc>
    <defs>
      <marker id="l4c-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <text class="note" x="20" y="30" text-anchor="start">index [10:4] selects one of 128 sets</text>
    <path class="wire" d="M90,40 V70" marker-end="url(#l4c-arrow)"/>
    <text class="eq" x="70" y="95" text-anchor="end">way 0</text>
    <rect class="mod" x="80" y="70" width="30" height="40" rx="0"/>
    <text class="port" x="95.0" y="95" text-anchor="middle">V</text>
    <rect class="mod" x="110" y="70" width="30" height="40" rx="0"/>
    <text class="port" x="125.0" y="95" text-anchor="middle">D</text>
    <rect class="mod" x="140" y="70" width="160" height="40" rx="0"/>
    <text class="port" x="220.0" y="95" text-anchor="middle">tag [31:11]</text>
    <rect class="mod" x="300" y="70" width="220" height="40" rx="0"/>
    <text class="port" x="410.0" y="95" text-anchor="middle">data: 16 bytes</text>
    <text class="eq" x="70" y="141" text-anchor="end">way 1</text>
    <rect class="mod" x="80" y="116" width="30" height="40" rx="0"/>
    <text class="port" x="95.0" y="141" text-anchor="middle">V</text>
    <rect class="mod" x="110" y="116" width="30" height="40" rx="0"/>
    <text class="port" x="125.0" y="141" text-anchor="middle">D</text>
    <rect class="mod" x="140" y="116" width="160" height="40" rx="0"/>
    <text class="port" x="220.0" y="141" text-anchor="middle">tag [31:11]</text>
    <rect class="mod" x="300" y="116" width="220" height="40" rx="0"/>
    <text class="port" x="410.0" y="141" text-anchor="middle">data: 16 bytes</text>
    <rect class="field f-offset" x="530" y="70" width="60" height="86" rx="0"/>
    <text class="port" x="560" y="108" text-anchor="middle">LRU</text>
    <text class="sub" x="560" y="126" text-anchor="middle">1 bit</text>
    <rect class="mod" x="130" y="190" width="200" height="50" rx="6"/>
    <text class="port" x="230.0" y="212.0" text-anchor="middle">way 0 tag = ?</text>
    <text class="sub" x="230.0" y="230.0" text-anchor="middle">and way 0 V = 1</text>
    <path class="wire" d="M230,240 V258" marker-end="url(#l4c-arrow)"/>
    <text class="port" x="230" y="274" text-anchor="middle">hit 0</text>
    <rect class="mod" x="410" y="190" width="200" height="50" rx="6"/>
    <text class="port" x="510.0" y="212.0" text-anchor="middle">way 1 tag = ?</text>
    <text class="sub" x="510.0" y="230.0" text-anchor="middle">and way 1 V = 1</text>
    <path class="wire" d="M510,240 V258" marker-end="url(#l4c-arrow)"/>
    <text class="port" x="510" y="274" text-anchor="middle">hit 1</text>
    <text class="note" x="370" y="172" text-anchor="middle">address tag</text>
    <path class="wire" d="M370,180 V215 H330" marker-end="url(#l4c-arrow)"/>
    <path class="wire" d="M370,215 H410" marker-end="url(#l4c-arrow)"/>
    <text class="note" x="370" y="300" text-anchor="middle">a miss in both ways starts the miss sequence</text>
  </svg>
  </div>
  <figcaption>Figure 3 — A hit needs a valid way whose tag matches. Each way carries a dirty bit because the cache is write-back: a store only marks the line, and memory is updated when the line is evicted. The LRU bit names the way to evict when both are valid.</figcaption>
</figure>

### 2.3 What is given and what is yours

| Part | File | Status |
| --- | --- | --- |
| Top level and performance counters | `rtl/cpu.sv` | Given |
| The Lab 3 core, ALU, register file and multiply/divide unit | `rtl/core.sv`, `rtl/alu.sv`, `rtl/regfile.sv`, `rtl/muldiv.sv` | Given, the Lab 3 reference |
| Branch predictor placeholder | `rtl/bpred.sv` | Given |
| Memory stall | `rtl/core.sv` | **Yours** |
| Operands of an instruction held in EX | `rtl/core.sv` | **Yours** |
| Instruction cache | `rtl/icache.sv` | **Yours** |
| Data cache | `rtl/dcache.sv` | **Yours** |

As in Lab 3, each part is a `TODO(Lab 4)` block whose opening comment is its
specification. The core in `rtl/core.sv` is the Lab 3 reference, already
adapted to fetch through the I-cache and to the predictor ports. If you prefer
your own Lab 3 core, you may adapt it instead, as long as it keeps the ports
`cpu` expects.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 4, the D-cache miss sequence (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 230" role="img" aria-labelledby="l4d-title l4d-desc">
    <title id="l4d-title">What the D-cache does on a miss</title>
    <desc id="l4d-desc">A flow from left to right. Lookup: if a valid way&#x27;s tag matches, ready in the same cycle. If not, choose the victim: an invalid way, way 0 before way 1, otherwise the LRU way. If the victim is dirty, write it back, which takes 20 cycles until mem_ack. Then read the missing line, 20 cycles. Then retry the access, which now hits. An access that crosses into a second line repeats the miss steps for that line.</desc>
    <defs>
      <marker id="l4d-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <rect class="mod" x="10" y="70" width="124" height="70" rx="6"/>
    <text class="port" x="72.0" y="102.0" text-anchor="middle">lookup</text>
    <text class="sub" x="72.0" y="120.0" text-anchor="middle">tag check</text>
    <rect class="mod" x="152" y="70" width="124" height="70" rx="6"/>
    <text class="port" x="214.0" y="102.0" text-anchor="middle">victim</text>
    <text class="sub" x="214.0" y="120.0" text-anchor="middle">invalid way,</text>
    <text class="sub" x="214.0" y="134.0" text-anchor="middle">else LRU way</text>
    <path class="wire" d="M134,105 H152" marker-end="url(#l4d-arrow)"/>
    <rect class="mod" x="294" y="70" width="124" height="70" rx="6"/>
    <text class="port" x="356.0" y="102.0" text-anchor="middle">write back</text>
    <text class="sub" x="356.0" y="120.0" text-anchor="middle">only if dirty</text>
    <text class="sub" x="356.0" y="134.0" text-anchor="middle">20 cycles</text>
    <path class="wire" d="M276,105 H294" marker-end="url(#l4d-arrow)"/>
    <rect class="mod" x="436" y="70" width="124" height="70" rx="6"/>
    <text class="port" x="498.0" y="102.0" text-anchor="middle">read line</text>
    <text class="sub" x="498.0" y="120.0" text-anchor="middle">20 cycles</text>
    <path class="wire" d="M418,105 H436" marker-end="url(#l4d-arrow)"/>
    <rect class="mod" x="578" y="70" width="124" height="70" rx="6"/>
    <text class="port" x="640.0" y="102.0" text-anchor="middle">access</text>
    <text class="sub" x="640.0" y="120.0" text-anchor="middle">hits, ready</text>
    <path class="wire" d="M560,105 H578" marker-end="url(#l4d-arrow)"/>
    <path class="wire" d="M72,140 V190 H638 V140" marker-end="url(#l4d-arrow)"/>
    <text class="note" x="355" y="184" text-anchor="middle">hit: ready in the same cycle</text>
    <text class="note" x="152" y="98" text-anchor="middle">miss</text>
    <path class="wire" d="M497,70 V40 H213 V70" marker-end="url(#l4d-arrow)"/>
    <text class="note" x="355" y="32" text-anchor="middle">an access that crosses into a second line repeats for it</text>
  </svg>
  </div>
  <figcaption>Figure 4 — A clean miss costs one memory round trip; a dirty one costs two, because the victim is written back before the missing line is read. Memory serves one request at a time, so the two never overlap.</figcaption>
</figure>

### 2.4 The agentic part

As in Lab 3, a coding agent writes test programs in `verif/agent/` (at most 6,
each retiring at most 3,000 instructions) that run in lockstep with the golden
model. In this lab they must reach cache cases: lines that conflict in one set,
a dirty line that is evicted and read back, an access that crosses into a line
not yet cached, a store that misses, and code that rewrites itself before a
FENCE.I. Agents get the address arithmetic wrong: lines "that conflict" in
different sets, or a buffer that is not aligned the way the program assumes.
`make dcache` shows the misses and write-backs a program really causes; use it
to check each program does what it claims.

After the deadline the grader runs your programs on a correct processor, where
every one must pass, and on 10 processors that each contain one cache or stall
bug, where at least one program must fall out of lockstep.

## 3. Environment setup

### 3.1 Prerequisites

The same as Lab 3: Python 3.11 or newer, Icarus Verilog 12 and the RISC-V cross
compiler, or the dev container.

### 3.2 Get your repository

Lab 4 is an individual lab: accept the assignment to get your own repository.
[Accept Lab 4 on Classroom 50](https://classroom50.org/CSCE-614-SP27/csce-614-sp27/assignments/lab-4/accept).

### 3.3 Repository layout

| Path | What it is |
| --- | --- |
| `rtl/cpu.sv` | The top module. Given. |
| `rtl/core.sv` | The pipeline. You complete its `TODO(Lab 4)` blocks. |
| `rtl/icache.sv`, `rtl/dcache.sv` | The caches. You write them. |
| `rtl/bpred.sv` | The predictor placeholder. Given. |
| `tb/tb_top.sv` | Testbench: main memory with a 20-cycle latency, console, `tohost`, commit trace, counters |
| `tools/rtlsim.py` | Builds the processor and runs programs in lockstep; prints the counters |
| `tools/dcache_model.py` | The D-cache specification as a program |
| `tools/gen_pipeline.py` | Generates random hazard and cache programs |
| `tests/cache/` | 10 random programs that sweep a 16 KiB buffer, with their assembly source |
| `tests/isa/`, `tests/hazard/`, `tests/bench/` | As in Lab 3 |
| `verif/agent/` | Your agent-written test programs: each `.S` and the `.elf` that `make agent` builds from it |
| `docs/agent-review.md` | What the agent got wrong, and how you found it |

## 4. Walkthrough

### Part 1 — Run the starter

```bash
make test
```

The starter compiles and every program fails at its first instruction: the
I-cache placeholder never hits and returns 0, which the core decodes as an
illegal instruction (`trap=2`). Each line of output ends with the reason, as in
Lab 3. A passing program also prints its counters:

```text
PASS  qsort.elf   cycles 218955  instret 134386  CPI 1.629  imiss 77  dmiss 359  dwb 93  ctrl 30800  mispredict 18858
```

### Part 2 — A suggested order

1. **The I-cache.** Fetch now waits for misses. Programs without loads and stores pass.
2. **The memory stall and a D-cache.** Start with a D-cache that is correct but does not care about the counts: make every access miss through to memory one line at a time. Then build the real 2-way cache and check `perf_dmiss` and `perf_dwb` against `make dcache`.
3. **Operands of a held instruction.** The hazard programs and the cache programs find the bug this block fixes; read its comment to see why it exists.
4. **FENCE.I.** `rv32ui-p-fence_i` writes instructions with stores and then runs them.
5. **The agent's programs**, alongside steps 2 to 4: each one is a check of a case you have just built.

## 5. To-do

### Task 1 — Complete the processor

Complete every `TODO(Lab 4)` block. `make test` must report **75 of 75 programs
passed**: the 51 riscv-tests, 10 hazard programs, 10 cache programs and 4
benchmarks. The grader also runs 30 hidden cache programs.

### Task 2 — Follow the specification exactly

For every program that passes, `perf_dmiss` and `perf_dwb` must equal the
counts that `tools/dcache_model.py` gives. Your cycles on each benchmark must be
within 15% of the reference below, measured with the placeholder predictor at a
20-cycle memory latency.

| Benchmark | Reference cycles |
| --- | --- |
| coremark | 781,490 |
| crc32 | 461,155 |
| matmul | 1,360,626 |
| qsort | 218,955 |

### Task 3 — Direct an agent to test the caches

1. **Programs.** Have a coding agent write test programs in `verif/agent/`:
   at most 6 `.S` files, each retiring at most 3,000 instructions, built from
   `verif/agent/example.S`. Aim them at the cases in section 2.4. Run
   `make agent`, which assembles each program and runs it in lockstep, and
   commit both the `.S` and the `.elf` files.
2. **Check them.** Use `make dcache` and the counters printed by `make agent`
   to confirm that each program causes the misses, write-backs and refills it
   is meant to. The surest check is to break that case in a copy of your
   caches and see the program fail.
3. **Review.** In `docs/agent-review.md`, describe one thing the agent got
   wrong: what it produced, how you found it, and what you changed. Each of the
   three answers needs at least 15 words.
4. **Log.** Record each substantial use of an AI tool in `AI_LOG.md`, at least
   two entries besides the example.

You must be able to explain any line of the caches without a device.

### Grading

| Points | For |
| --- | --- |
| 20 | Task 1, riscv-tests in lockstep (proportional) |
| 15 | Task 1, the four benchmarks in lockstep |
| 15 | Task 1, hidden cache programs in lockstep (proportional) |
| 10 | Task 2, D-cache misses and write-backs equal the specification (proportional) |
| 15 | Task 2, each passing benchmark within 15% of the reference cycles |
| 5 | Task 3, your programs pass on a correct processor and catch at least one buggy one |
| 10 | Task 3, your programs catch each of the 10 buggy processors (proportional) |
| 5 | Task 3, `docs/agent-review.md` describes an agent error |
| 5 | Task 3, `AI_LOG.md` has at least two entries besides the example |

The autograder scores all 100 points, with its own testbench and its own copies
of the programs. The hidden programs and the agent-program rows are scored
after the deadline, when every submission is regraded. Staff review every
submission and may adjust a score that does not reflect the work.

## 6. Deliverables

Commit and push all of your changes to your repository. It must contain:

| # | Path | Description |
| --- | --- | --- |
| 1 | `rtl/core.sv` | The core with the Lab 4 changes |
| 2 | `rtl/icache.sv`, `rtl/dcache.sv` | The caches |
| 3 | `verif/agent/*.S`, `verif/agent/*.elf` | Your agent-written test programs |
| 4 | `docs/agent-review.md` | The agent error you found |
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

