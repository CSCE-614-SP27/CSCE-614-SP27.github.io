---
layout: lab
title: "Lab 8 — The Load/Store Queue"
lab_number: 8
lab_title: "The Load/Store Queue"
course: "CSCE 614 · Computer Architecture"
term: "Spring 2027"
instructor: "David Kebo Houngninou"
released: "Tuesday, March 30, 2027, 9:15 AM CT"
due: "Monday, April 5, 2027, 11:59 PM CT"
released_short: "Tue Mar 30, 2027"
due_short: "Mon Apr 5, 2027, 11:59 PM CT"
published: true
listed: false
description: "Individual lab: write the load/store queue of the out-of-order core, with early loads and store-to-load forwarding, and direct a coding agent to write test programs that catch memory-ordering bugs."
---

<nav class="toc" aria-labelledby="toc-heading" markdown="1">
## On this page
{: #toc-heading .toc__heading .no_toc}

1. TOC
{:toc}
</nav>

## 1. Objectives

By the end of this lab you will be able to:

1. Keep loads and stores in program order in a load/store queue while the rest of the core executes out of order.
2. Let a load go to memory before older instructions commit, as soon as it is safe, and say exactly when it is safe.
3. Forward a store's bytes to a younger load of any size and offset, and recognise when a store covers only part of a load.
4. Keep memory correct across a flush: drop what was speculative, and keep the stores that have already committed.
5. Direct a coding agent to write test programs that reach memory-ordering corner cases, and check that they do.

## 2. Background

### 2.1 What changes from Lab 7

In Lab 7 the load/store queue was a given placeholder: only the oldest entry
ever touched memory, a load waited until it was the oldest instruction in the
whole core, and nothing was forwarded. Programs ran correctly, but every load
paid for every older instruction. In this lab you write the real queue. The
reorder buffer, the issue queue and the rest of the core are given: they are
the Lab 7 reference.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 1, the out-of-order core, Lab 8 (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 740 215" role="img" aria-labelledby="fig1-title fig1-desc">
    <title id="fig1-title">The out-of-order core: five stages around the load/store queue you write</title>
    <desc id="fig1-desc">Five stage boxes in a row from left to right: F fetch, D rename, S select, X execute, C commit, joined by arrows. An arrow labelled flush and redirect at commit goes from C back over the top to F. Under D is a plain box labelled rename, given. Under S is a plain box labelled issue queue, given. Under X is a shaded box labelled load/store queue, 16 entries, yours, with a two-way arrow to a box on its right labelled D-cache. Along the bottom, from under D to under C, is a long plain box labelled reorder buffer, given, with an arrow up into C.</desc>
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
    <rect class="mod" x="160" y="100" width="110" height="48" rx="6"/>
    <text class="port" x="215" y="120" text-anchor="middle">rename</text>
    <text class="sub" x="215" y="138" text-anchor="middle">given (Lab 6)</text>
    <rect class="mod" x="290" y="100" width="140" height="48" rx="6"/>
    <text class="port" x="360" y="120" text-anchor="middle">issue queue</text>
    <text class="sub" x="360" y="138" text-anchor="middle">given (Lab 7)</text>
    <rect class="field f-tag" x="440" y="100" width="130" height="48"/>
    <text class="port" x="505" y="120" text-anchor="middle">load/store queue</text>
    <text class="sub" x="505" y="138" text-anchor="middle">16 entries, yours</text>
    <rect class="mod" x="600" y="104" width="78" height="40" rx="6"/>
    <text class="mod-name" x="639" y="129" text-anchor="middle">D-cache</text>
    <path class="wire" d="M570,124 H600" marker-start="url(#fig1-arrow)" marker-end="url(#fig1-arrow)"/>
    <rect class="mod" x="160" y="164" width="560" height="40" rx="6"/>
    <text class="port" x="440" y="181" text-anchor="middle">reorder buffer</text>
    <text class="sub" x="440" y="197" text-anchor="middle">32 entries, given (Lab 7)</text>
    <path class="wire" d="M700,164 V84" marker-end="url(#fig1-arrow)"/>
  </svg>
  </div>
  <figcaption>Figure 1 — The shaded structure is yours; everything they connect to is given. Instructions enter the reorder buffer in order at D and leave it in order at C, whatever order they execute in between.</figcaption>
</figure>

### 2.2 The specification

The comment at the top of `rtl/lsq.sv` is the full specification. In short:

| Part | Specification |
| --- | --- |
| Entries | 16, in program order, one per load or store, allocated at dispatch, up to two per cycle |
| Addresses | the address-generation port writes an entry's address (and a store's data); a store is complete in the reorder buffer from then on |
| Stores | written to the D-cache in program order, oldest first, only after they commit |
| Loads | a load may go once its address and the address of every older store in the queue are known |
| Forwarding | if the youngest older store that overlaps a load covers all of its bytes, the load takes them from that store and does not access the D-cache |
| Partial overlap | if an older store covers only some of a load's bytes, the load waits until that store has been written |
| Uncached loads | a load outside RAM (the console) waits until it is the oldest instruction in the core |
| Flush | every entry that has not committed is removed; committed stores stay and are still written; a load access in flight finishes and its result is dropped |
| D-cache port | as in Lab 4: one access at a time, held until `dc_ready` |

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 2, how a load is handled (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 700 345" role="img" aria-labelledby="l8a-title l8a-desc">
    <title id="l8a-title">How the load/store queue decides what a load does</title>
    <desc id="l8a-desc">A chain of three questions with an outcome to the right of each. First: are the load&#x27;s own address and the address of every older store known? If not, the load waits. Second: does the youngest older store that overlaps it cover all of its bytes? If so, the load takes its bytes from that store and does not access the D-cache. Third: does an older store overlap only some of its bytes? If so, the load waits until that store has been written. Otherwise the load reads the D-cache. A note says a load outside RAM, the console, also waits until it is the oldest instruction.</desc>
    <defs>
      <marker id="l8a-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <rect class="mod" x="20" y="20" width="380" height="44" rx="4"/>
    <text class="sub" x="210" y="47" text-anchor="middle">own address and every older store address known?</text>
    <path class="wire" d="M400,42 H450" marker-end="url(#l8a-arrow)"/>
    <text class="wlabel" x="425" y="34" text-anchor="middle">no</text>
    <rect class="mod" x="450" y="20" width="230" height="44" rx="4"/>
    <text class="sub" x="565" y="47" text-anchor="middle">wait</text>
    <path class="wire" d="M210,64 V100" marker-end="url(#l8a-arrow)"/>
    <text class="wlabel" x="220" y="86" text-anchor="start">yes</text>
    <rect class="mod" x="20" y="100" width="380" height="44" rx="4"/>
    <text class="sub" x="210" y="127" text-anchor="middle">youngest overlapping older store covers all bytes?</text>
    <path class="wire" d="M400,122 H450" marker-end="url(#l8a-arrow)"/>
    <text class="wlabel" x="425" y="114" text-anchor="middle">yes</text>
    <rect class="field f-index" x="450" y="100" width="230" height="44" rx="4"/>
    <text class="sub" x="565" y="127" text-anchor="middle">forward from that store</text>
    <text class="note" x="565" y="162" text-anchor="middle">no D-cache access</text>
    <path class="wire" d="M210,144 V180" marker-end="url(#l8a-arrow)"/>
    <text class="wlabel" x="220" y="166" text-anchor="start">no</text>
    <rect class="mod" x="20" y="180" width="380" height="44" rx="4"/>
    <text class="sub" x="210" y="207" text-anchor="middle">an older store overlaps only some bytes?</text>
    <path class="wire" d="M400,202 H450" marker-end="url(#l8a-arrow)"/>
    <text class="wlabel" x="425" y="194" text-anchor="middle">yes</text>
    <rect class="mod" x="450" y="180" width="230" height="44" rx="4"/>
    <text class="sub" x="565" y="207" text-anchor="middle">wait until that store is written</text>
    <path class="wire" d="M210,224 V260" marker-end="url(#l8a-arrow)"/>
    <text class="wlabel" x="220" y="246" text-anchor="start">no</text>
    <rect class="field f-index" x="20" y="260" width="380" height="44" rx="4"/>
    <text class="sub" x="210" y="287" text-anchor="middle">read the D-cache</text>
    <text class="note" x="20" y="332" text-anchor="start">a load outside RAM (the console) also waits until it is the oldest instruction</text>
  </svg>
  </div>
  <figcaption>Figure 2 — A load never guesses: it goes only when every older store&#x27;s address is known, and then exactly one of three things happens. Forwarding is the fast case, a partial overlap is the slow one, and no overlap at all is an ordinary cache read.</figcaption>
</figure>

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 3, byte-level overlap between loads and older stores (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 700 215" role="img" aria-labelledby="l8b-title l8b-desc">
    <title id="l8b-title">Three loads and the older stores they overlap, byte by byte</title>
    <desc id="l8b-desc">Three panels, each with byte lanes 0x100 to 0x103. Panel 1: an older sw to 0x100 covers all four bytes; a later lb from 0x102 is covered and takes its byte from the store. Panel 2: an older sb to 0x101 covers one byte; a later lw from 0x100 is only partly covered and waits until the store is written. Panel 3: an older sw to 0x100 and a younger sh to 0x102; a later lh from 0x102 takes its bytes from the sh, the youngest store that overlaps it.</desc>
    <defs>
      <marker id="l8b-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <text class="bit" x="44.0" y="22" text-anchor="middle">0x100</text>
    <text class="bit" x="92.0" y="22" text-anchor="middle">0x101</text>
    <text class="bit" x="140.0" y="22" text-anchor="middle">0x102</text>
    <text class="bit" x="188.0" y="22" text-anchor="middle">0x103</text>
    <rect class="field f-offset" x="20" y="32" width="192" height="26" rx="3"/>
    <text class="port" x="116.0" y="49" text-anchor="middle">sw</text>
    <rect class="field f-index" x="116" y="108" width="48" height="26" rx="3"/>
    <text class="port" x="140.0" y="125" text-anchor="middle">lb</text>
    <text class="name" x="116" y="172" text-anchor="middle">forward</text>
    <text class="bit" x="274.0" y="22" text-anchor="middle">0x100</text>
    <text class="bit" x="322.0" y="22" text-anchor="middle">0x101</text>
    <text class="bit" x="370.0" y="22" text-anchor="middle">0x102</text>
    <text class="bit" x="418.0" y="22" text-anchor="middle">0x103</text>
    <rect class="field f-offset" x="298" y="32" width="48" height="26" rx="3"/>
    <text class="port" x="322.0" y="49" text-anchor="middle">sb</text>
    <rect class="field f-index" x="250" y="108" width="192" height="26" rx="3"/>
    <text class="port" x="346.0" y="125" text-anchor="middle">lw</text>
    <text class="name" x="346" y="172" text-anchor="middle">partial: wait</text>
    <text class="bit" x="504.0" y="22" text-anchor="middle">0x100</text>
    <text class="bit" x="552.0" y="22" text-anchor="middle">0x101</text>
    <text class="bit" x="600.0" y="22" text-anchor="middle">0x102</text>
    <text class="bit" x="648.0" y="22" text-anchor="middle">0x103</text>
    <rect class="field f-offset" x="480" y="32" width="192" height="26" rx="3"/>
    <text class="port" x="576.0" y="49" text-anchor="middle">sw (older)</text>
    <rect class="field f-offset" x="576" y="66" width="96" height="26" rx="3"/>
    <text class="port" x="624.0" y="83" text-anchor="middle">sh (younger)</text>
    <rect class="field f-index" x="576" y="108" width="96" height="26" rx="3"/>
    <text class="port" x="624.0" y="125" text-anchor="middle">lh</text>
    <text class="name" x="576" y="172" text-anchor="middle">forward from sh</text>
    <text class="note" x="20" y="202" text-anchor="start">stores above, the later load below</text>
  </svg>
  </div>
  <figcaption>Figure 3 — What matters is bytes, not addresses: a byte load inside a word store is forwarded, a word load over a byte store is not. When several older stores overlap, only the youngest of them counts.</figcaption>
</figure>

### 2.3 Why each rule is there

A load that goes before an older store's address is known might read memory
that the store is about to change, so the queue waits for every older store
address; a real processor would speculate and replay, which this lab does not
ask for. A store cannot write the D-cache before it commits, because an older
branch may still turn out to be mispredicted. Forwarding is what makes the
first rule cheap: a load right after a store to the same bytes need not wait
for the store to reach the cache. And because a flush can arrive while stores
that have already committed are still waiting for the D-cache, the flush must
keep them.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 4, a flush and the committed stores (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 700 185" role="img" aria-labelledby="l8c-title l8c-desc">
    <title id="l8c-title">What a flush removes from the load/store queue</title>
    <desc id="l8c-desc">Two rows of queue entries, oldest on the left. Before the flush: sw committed, sb committed, lw, sw, lb, the last three not committed. After the flush: only the two committed stores remain, still waiting to be written to the D-cache.</desc>
    <defs>
      <marker id="l8c-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <text class="name" x="20" y="30" text-anchor="start">before</text>
    <text class="name" x="20" y="130" text-anchor="start">after flush</text>
    <rect class="field f-offset" x="130" y="12" width="90" height="30" rx="3"/>
    <text class="eq" x="175" y="32" text-anchor="middle">sw</text>
    <text class="bit" x="175" y="58" text-anchor="middle">committed</text>
    <rect class="field f-offset" x="130" y="112" width="90" height="30" rx="3"/>
    <text class="eq" x="175" y="132" text-anchor="middle">sw</text>
    <rect class="field f-offset" x="230" y="12" width="90" height="30" rx="3"/>
    <text class="eq" x="275" y="32" text-anchor="middle">sb</text>
    <text class="bit" x="275" y="58" text-anchor="middle">committed</text>
    <rect class="field f-offset" x="230" y="112" width="90" height="30" rx="3"/>
    <text class="eq" x="275" y="132" text-anchor="middle">sb</text>
    <rect class="mod" x="330" y="12" width="90" height="30" rx="3"/>
    <text class="eq" x="375" y="32" text-anchor="middle">lw</text>
    <text class="bit" x="375" y="58" text-anchor="middle"></text>
    <rect class="mod" x="430" y="12" width="90" height="30" rx="3"/>
    <text class="eq" x="475" y="32" text-anchor="middle">sw</text>
    <text class="bit" x="475" y="58" text-anchor="middle"></text>
    <rect class="mod" x="530" y="12" width="90" height="30" rx="3"/>
    <text class="eq" x="575" y="32" text-anchor="middle">lb</text>
    <text class="bit" x="575" y="58" text-anchor="middle"></text>
    <path class="wire" d="M380,70 V104" marker-end="url(#l8c-arrow)"/>
    <text class="wlabel" x="390" y="92" text-anchor="start">flush</text>
    <text class="note" x="130" y="170" text-anchor="start">committed stores stay and are still written, oldest first</text>
  </svg>
  </div>
  <figcaption>Figure 4 — A committed store is already part of the program&#x27;s history even if it has not reached the cache yet, so a flush that arrives in the meantime must keep it and write it; only the younger, uncommitted entries vanish.</figcaption>
</figure>

### 2.4 The agentic part

As in Lab 7, a coding agent writes test programs in `verif/agent/` (at most 6,
each retiring at most 3,000 instructions) that run in lockstep with the golden
model. In this lab they must reach memory-ordering cases: loads of every size
and byte offset from a store that has not reached the D-cache; two stores to
the same bytes before a load; a store whose address arrives late; a store that
covers only part of a later load; stores on the wrong path of a mispredicted
branch; and stores that commit in the same cycle as a flush. Agents write
programs where the store has long since reached the cache before the load
runs, so nothing is forwarded at all. The counters that `make agent` prints
and the commit trace from `make run` show what a program really does.

After the deadline the grader runs your programs on a correct processor, where
every one must pass, and on 10 processors that each contain one load/store
queue bug, where at least one program must fall out of lockstep.

## 3. Environment setup

### 3.1 Prerequisites

The same as Lab 7: Python 3.11 or newer, Icarus Verilog 12 and the RISC-V cross
compiler, or the dev container.

### 3.2 Get your repository

Lab 8 is an individual lab: accept the assignment to get your own repository.
[Accept Lab 8 on Classroom 50](https://classroom50.org/CSCE-614-SP27/csce-614-sp27/assignments/lab-8/accept).

### 3.3 Repository layout

| Path | What it is |
| --- | --- |
| `rtl/lsq.sv` | Yours: one `TODO(Lab 8)` block |
| `rtl/core.sv`, `rtl/rob.sv`, `rtl/issueq.sv` and the rest of `rtl/` | Given |
| `tb/tb_top.sv` | Testbench: main memory with a 20-cycle latency, console, `tohost`, commit trace, counters |
| `tools/rtlsim.py` | Builds the processor and runs programs in lockstep; prints the counters |
| `tools/gen_pipeline.py` | Generates random programs; `make memorder` makes ten whose loads and stores overlap |
| `tests/memorder/` | 10 random programs whose loads and stores overlap, some with late addresses, with their assembly source |
| `tests/lsq/` | 2 load kernels, with their assembly source: many independent loads, and loads right after stores to the same bytes |
| `tests/isa/`, `tests/hazard/`, `tests/cache/`, `tests/bench/` | As in Lab 7 |
| `verif/agent/` | Your agent-written test programs: each `.S` and the `.elf` that `make agent` builds from it |
| `docs/agent-review.md` | What the agent got wrong, and how you found it |

## 4. Walkthrough

### Part 1 — Run the starter

```bash
make quick
```

The starter compiles, and every program fails at once: the placeholder queue
never has space, so no load or store is ever dispatched and the testbench
stops the run when nothing retires.

### Part 2 — A suggested order

1. A queue that is correct and slow: the Lab 7 placeholder's behaviour, written by you. Every program passes.
2. Early loads: a load goes as soon as every older store address is known. `ldsum` gets faster.
3. Forwarding, then the wait on a partial overlap. `spill` gets faster, and `make memorder` finds the cases you missed.

When a program fails, `make run P=...` keeps its commit trace in `build/run/`.
The first instruction that differs from the golden model is usually a load;
ask which store it should have seen.

## 5. To-do

### Task 1 — Complete the load/store queue

Complete the `TODO(Lab 8)` block in `rtl/lsq.sv`. `make test` must report
**every program passed**: the 51 riscv-tests, 10 hazard programs, 10 cache
programs, 10 memory-ordering programs, 2 load kernels and 4 benchmarks. The
grader also runs 20 hidden memory-ordering programs.

### Task 2 — Performance

Your cycles on each load kernel must be within 15% of the reference below,
measured at a 20-cycle memory latency. A queue that is correct but as slow as
the Lab 7 placeholder passes every program, so the two memory-ordering rows
count in proportion to how many kernels are within 15%.

| Program | Reference cycles | With the Lab 7 placeholder |
| --- | --- | --- |
| `tests/lsq/ldsum` (independent loads) | 21,968 | 58,739 |
| `tests/lsq/spill` (a store, then a load of the same bytes) | 12,445 | 22,678 |

The benchmarks gain much less: with the placeholder they are already within
11% of the reference (with the placeholder against the reference: crc32
45,555 against 44,231 cycles, matmul 64,155 against 60,139, qsort 42,862
against 38,641), because the blocking D-cache
and recovery at commit limit them more than the order of loads does.

### Task 3 — Direct an agent to test the queue

1. **Programs.** Have a coding agent write test programs in `verif/agent/`:
   at most 6 `.S` files, each retiring at most 3,000 instructions, built from
   `verif/agent/example.S`. Aim them at the cases in section 2.4. Run
   `make agent`, which assembles each program and runs it in lockstep, and
   commit both the `.S` and the `.elf` files. Delete `example.S` and
   `example.elf` once your own programs exist: an edited copy of the example
   counts as one of your six, and only the first six programs, in name order,
   are used. The unchanged example is ignored.
2. **Check them.** Use the commit trace that `make run` keeps to confirm that
   each program reaches the case it is meant to: for forwarding, that the load
   really runs while the store is still in the queue. The surest check is to
   break that case in a copy of your queue and see the program fail.
3. **Review.** In `docs/agent-review.md`, describe one thing the agent got
   wrong: what it produced, how you found it, and what you changed. Each of the
   three answers needs at least 15 words.
4. **Log.** Record each substantial use of an AI tool in `AI_LOG.md`, at least
   two entries besides the example.

You must be able to explain any line of your load/store queue without a
device.

### Grading

| Points | For |
| --- | --- |
| 10 | Task 1, riscv-tests in lockstep (proportional) |
| 10 | Task 1, the three graded benchmarks in lockstep (proportional) |
| 15 | Task 1, memory-ordering programs in lockstep (proportional), scaled by the fraction of load kernels within 15% |
| 20 | Task 1, hidden memory-ordering programs in lockstep (proportional), scaled the same way |
| 20 | Task 2, each load kernel within 15% of the reference cycles |
| 5 | Task 3, your programs pass on a correct processor and catch at least one buggy one |
| 10 | Task 3, your programs catch each of the 10 buggy processors (proportional) |
| 5 | Task 3, `docs/agent-review.md` describes an agent error |
| 5 | Task 3, `AI_LOG.md` has at least two entries besides the example |

The autograder scores all 100 points, with its own testbench and its own
copies of the programs. The hidden programs and the agent-program rows are
scored after the deadline, when every submission is regraded. Staff review
every submission and may adjust a score that does not reflect the work.
`make grade` runs the parts of the autograder that need no hidden files.

## 6. Deliverables

Commit and push all of your changes to your repository. It must contain:

| # | Path | Description |
| --- | --- | --- |
| 1 | `rtl/lsq.sv` | The load/store queue |
| 2 | `verif/agent/*.S`, `verif/agent/*.elf` | Your agent-written test programs |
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

