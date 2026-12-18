---
layout: lab
title: "Lab 6 — Register Renaming"
lab_number: 6
lab_title: "Register Renaming"
course: "CSCE 614 · Computer Architecture"
term: "Spring 2027"
instructor: "David Kebo Houngninou"
released: "Tuesday, March 2, 2027, 9:15 AM CT"
due: "Monday, March 8, 2027, 11:59 PM CT"
released_short: "Tue Mar 2, 2027"
due_short: "Mon Mar 8, 2027, 11:59 PM CT"
published: true
listed: false
description: "Individual lab: build the two-wide register-rename unit of the out-of-order core (map table, free list, ready bits and flush recovery), and direct a coding agent to write model-based tests that catch rename bugs."
---

<nav class="toc" aria-labelledby="toc-heading" markdown="1">
## On this page
{: #toc-heading .toc__heading .no_toc}

1. TOC
{:toc}
</nav>

## 1. Objectives

By the end of this lab you will be able to:

1. Explain why renaming removes write-after-read and write-after-write dependences, and why it cannot remove read-after-write ones.
2. Build a rename unit that renames two instructions per cycle, including the dependences between the two.
3. Manage the physical registers: a free list, the ready bit of each register, and the order in which registers are allocated and freed.
4. Recover the map after a misprediction or an exception from the committed map, in one cycle.
5. Direct a coding agent to write a model of the specification and legal random tests against it, and check both.

## 2. Background

### 2.1 Where this unit fits

Labs 7 and 8 turn the in-order processor of Labs 3 to 5 into a two-wide
out-of-order one. Instructions are fetched and decoded in order, two per
cycle, then **renamed**, then wait in an issue queue until their operands are
ready, execute out of order, and retire in order from a reorder buffer.

Renaming is the step that makes out-of-order execution worth doing. You build
the rename unit on its own in this lab, against a unit testbench; in Lab 7 it
is given (as this lab's reference) and connected to the rest of the core.

### 2.2 Why rename

Only the true dependences, read-after-write, force an order on instructions:
an instruction cannot use a value before it exists. Write-after-read and
write-after-write dependences on an architectural register are false: they
exist only because the program reuses the same 31 register names.

```text
mul  x5, x1, x2     # long
add  x6, x5, x3     # must wait for the mul: true dependence on x5
li   x5, 7          # writes x5 again: false dependence on the mul and the add
add  x7, x5, x4     # reads the new x5
```

The rename unit gives every instruction that writes a register a new
**physical register**, and rewrites every source to the physical register that
holds its newest value. After renaming, `li` writes a different physical
register from `mul`, so it and the last `add` can run while the `mul` is still
busy.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 1, the example before and after renaming (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 250" role="img" aria-labelledby="l6a-title l6a-desc">
    <title id="l6a-title">The four instructions of the example before and after renaming, starting from reset</title>
    <desc id="l6a-desc">A table with four rows. mul x5, x1, x2 becomes mul p32, p1, p2. add x6, x5, x3 becomes add p33, p32, p3. li x5, 7 becomes li p34, 7. add x7, x5, x4 becomes add p35, p34, p4. An arrow labelled true dependence joins p32 in the first row to p32 in the second, and another joins p34 in the third row to p34 in the fourth. A note says the free list hands out p32, p33, p34, p35 in order.</desc>
    <defs>
      <marker id="l6a-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <text class="name" x="30" y="30" text-anchor="start">architectural</text>
    <text class="name" x="330" y="30" text-anchor="start">after renaming</text>
    <rect class="mod" x="20" y="48" width="230" height="34" rx="4"/>
    <text class="eq" x="32" y="70" text-anchor="start">mul  x5, x1, x2</text>
    <path class="wire" d="M260,65 H320" marker-end="url(#l6a-arrow)"/>
    <rect class="field f-index" x="320" y="48" width="230" height="34" rx="4"/>
    <text class="eq" x="332" y="70" text-anchor="start">mul  p32, p1, p2</text>
    <rect class="mod" x="20" y="92" width="230" height="34" rx="4"/>
    <text class="eq" x="32" y="114" text-anchor="start">add  x6, x5, x3</text>
    <path class="wire" d="M260,109 H320" marker-end="url(#l6a-arrow)"/>
    <rect class="field f-index" x="320" y="92" width="230" height="34" rx="4"/>
    <text class="eq" x="332" y="114" text-anchor="start">add  p33, p32, p3</text>
    <rect class="mod" x="20" y="136" width="230" height="34" rx="4"/>
    <text class="eq" x="32" y="158" text-anchor="start">li   x5, 7</text>
    <path class="wire" d="M260,153 H320" marker-end="url(#l6a-arrow)"/>
    <rect class="field f-index" x="320" y="136" width="230" height="34" rx="4"/>
    <text class="eq" x="332" y="158" text-anchor="start">li   p34, 7</text>
    <rect class="mod" x="20" y="180" width="230" height="34" rx="4"/>
    <text class="eq" x="32" y="202" text-anchor="start">add  x7, x5, x4</text>
    <path class="wire" d="M260,197 H320" marker-end="url(#l6a-arrow)"/>
    <rect class="field f-index" x="320" y="180" width="230" height="34" rx="4"/>
    <text class="eq" x="332" y="202" text-anchor="start">add  p35, p34, p4</text>
    <path class="wire" d="M560,65 H600 V109 H560" marker-end="url(#l6a-arrow)"/>
    <text class="note" x="610" y="92" text-anchor="start">true dependence</text>
    <path class="wire" d="M560,153 H600 V197 H560" marker-end="url(#l6a-arrow)"/>
    <text class="note" x="610" y="180" text-anchor="start">true dependence</text>
    <text class="note" x="320" y="238" text-anchor="start">the free list hands out p32, p33, p34, p35 in order</text>
  </svg>
  </div>
  <figcaption>Figure 1 — After renaming the two writes of x5 go to different registers, p32 and p34, so the li and the last add no longer wait for the mul; only the two true dependences remain, and they are now visible as shared register numbers.</figcaption>
</figure>

### 2.3 The state

- **The map table** (`rat`): for each architectural register, the physical
  register that holds its newest value, as far as the instructions renamed so
  far are concerned. This map is speculative: it includes instructions that a
  misprediction may yet throw away.
- **The committed map** (`arat`): the same map, but only for instructions that
  have retired. It is what the program really computed so far.
- **The free list**: the physical registers that no instruction uses. A
  renamed instruction takes one from the head. When it commits, the register
  that held the *previous* value of its destination (its `old_pd`) can no
  longer be read by anything, and goes back on the tail.
- **The ready bits**: a physical register is busy from the time it is
  allocated until the instruction that writes it broadcasts its tag on a
  **wakeup** port, which happens when its result is about to be available.

There are 64 physical registers. p0 is the constant zero: x0 always maps to
it and it is always ready. After reset x1 to x31 map to p1 to p31, and the
other 32 registers, p32 to p63, are on the free list.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 2, the rename unit&#x27;s state (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 360" role="img" aria-labelledby="l6b-title l6b-desc">
    <title id="l6b-title">The four pieces of state in the rename unit and what changes each one</title>
    <desc id="l6b-desc">Rename on the left, commit on the right, and four state boxes between them: the map table rat, 32 entries, speculative; the free list, with a head and a tail; the ready bits, 64, one per physical register; and the committed map arat, 32 entries. Rename writes the new destination into rat and reads sources from it, takes registers from the head of the free list, and clears their ready bits. Commit writes cm_pd into arat and puts cm_old_pd on the tail of the free list. Wakeup sets a ready bit. A note says a flush copies arat into rat in one cycle and rebuilds the free list from the registers arat does not name.</desc>
    <defs>
      <marker id="l6b-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <rect class="field f-tag" x="20" y="100" width="150" height="110" rx="6"/>
    <text class="mod-name" x="95" y="152" text-anchor="middle">rename</text>
    <text class="sub" x="95" y="172" text-anchor="middle">two per cycle</text>
    <rect class="mod" x="280" y="16" width="200" height="60" rx="6"/>
    <text class="mod-name" x="380.0" y="43.0" text-anchor="middle">rat</text>
    <text class="sub" x="380.0" y="61.0" text-anchor="middle">map table, 32, speculative</text>
    <rect class="mod" x="280" y="96" width="200" height="60" rx="6"/>
    <text class="mod-name" x="380.0" y="123.0" text-anchor="middle">free list</text>
    <text class="sub" x="380.0" y="141.0" text-anchor="middle">head: allocate · tail: free</text>
    <rect class="mod" x="280" y="176" width="200" height="60" rx="6"/>
    <text class="mod-name" x="380.0" y="203.0" text-anchor="middle">ready bits</text>
    <text class="sub" x="380.0" y="221.0" text-anchor="middle">64, one per register</text>
    <rect class="mod" x="280" y="256" width="200" height="60" rx="6"/>
    <text class="mod-name" x="380.0" y="283.0" text-anchor="middle">arat</text>
    <text class="sub" x="380.0" y="301.0" text-anchor="middle">committed map, 32</text>
    <path class="wire" d="M170,112 H210 V36 H280" marker-end="url(#l6b-arrow)"/>
    <text class="wlabel" x="214" y="28" text-anchor="start">new pd</text>
    <path class="wire" d="M280,58 H235 V136 H170" marker-end="url(#l6b-arrow)"/>
    <text class="wlabel" x="240" y="90" text-anchor="start">sources</text>
    <path class="wire" d="M280,146 H250 V164 H170" marker-end="url(#l6b-arrow)"/>
    <text class="wlabel" x="214" y="158" text-anchor="end">head</text>
    <path class="wire" d="M170,198 H280" marker-end="url(#l6b-arrow)"/>
    <text class="wlabel" x="225" y="190" text-anchor="middle">clear ready</text>
    <rect class="mod" x="560" y="200" width="140" height="60" rx="6"/>
    <text class="mod-name" x="630" y="236" text-anchor="middle">commit</text>
    <path class="wire" d="M630,260 V286 H480" marker-end="url(#l6b-arrow)"/>
    <text class="wlabel" x="560" y="280" text-anchor="middle">cm_pd</text>
    <path class="wire" d="M600,200 V126 H480" marker-end="url(#l6b-arrow)"/>
    <text class="wlabel" x="606" y="140" text-anchor="start">cm_old_pd to tail</text>
    <path class="wire" d="M535,206 H480" marker-end="url(#l6b-arrow)"/>
    <text class="wlabel" x="510" y="196" text-anchor="middle">wakeup</text>
    <text class="note" x="360" y="348" text-anchor="middle">flush: rat ← arat in one cycle; free list rebuilt from the registers arat does not name</text>
  </svg>
  </div>
  <figcaption>Figure 2 — Renaming changes only the speculative map, the head of the free list and the ready bits; commit changes only the committed map and the tail of the free list. That split is what lets a flush recover in one cycle by copying the committed map.</figcaption>
</figure>

### 2.4 Two instructions per cycle

The unit renames a group of two instructions in program order; slot 0 is the
older. Slot 1 must see slot 0's destination as if slot 0 had been renamed
first:

- a source of slot 1 that slot 0 writes reads slot 0's new physical register,
  and is not ready (its producer has not even been issued);
- if both slots write the same register, slot 1's old mapping is slot 0's new
  register;
- if both slots write, slot 1 takes the second register on the free list.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 3, two dependent instructions in one group (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 210" role="img" aria-labelledby="l6c-title l6c-desc">
    <title id="l6c-title">Renaming two dependent instructions in the same cycle</title>
    <desc id="l6c-desc">Two slots side by side for one group. Slot 0, older: add x5, x1, x2 is given p32 from the head of the free list. Slot 1: sub x6, x5, x3. Its source x5 does not come from the map table, which still says p5, but from slot 0&#x27;s new register p32, and it is marked not ready. Slot 1 takes the second free register, p33.</desc>
    <defs>
      <marker id="l6c-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <text class="name" x="170" y="26" text-anchor="middle">slot 0 (older)</text>
    <text class="name" x="530" y="26" text-anchor="middle">slot 1</text>
    <rect class="mod" x="40" y="40" width="260" height="40" rx="4"/>
    <text class="eq" x="170" y="65" text-anchor="middle">add  x5, x1, x2</text>
    <rect class="mod" x="400" y="40" width="260" height="40" rx="4"/>
    <text class="eq" x="530" y="65" text-anchor="middle">sub  x6, x5, x3</text>
    <rect class="field f-index" x="40" y="120" width="260" height="40" rx="4"/>
    <text class="eq" x="170" y="145" text-anchor="middle">add  p32, p1, p2</text>
    <rect class="field f-index" x="400" y="120" width="260" height="40" rx="4"/>
    <text class="eq" x="530" y="145" text-anchor="middle">sub  p33, p32, p3</text>
    <path class="wire" d="M170,80 V120" marker-end="url(#l6c-arrow)"/>
    <path class="wire" d="M530,80 V120" marker-end="url(#l6c-arrow)"/>
    <path class="wire" d="M300,140 H400" marker-end="url(#l6c-arrow)"/>
    <text class="wlabel" x="350" y="132" text-anchor="middle">p32</text>
    <text class="note" x="530" y="186" text-anchor="middle">x5 comes from slot 0, not the map table (p5); not ready</text>
    <text class="note" x="170" y="186" text-anchor="middle">free list head: p32, then p33</text>
  </svg>
  </div>
  <figcaption>Figure 3 — Slot 1 must see slot 0 as if slot 0 had already been renamed: a source written by slot 0 reads slot 0&#x27;s new register, which is never ready yet, and slot 1 takes the next register on the free list.</figcaption>
</figure>

### 2.5 Recovery

When the core finds a misprediction or an exception, it discards every
instruction younger than the one that caused it and asserts `flush` in the
same cycle as that instruction's commit. The map is rebuilt in one cycle from
the committed map, and the free list becomes every register the committed map
does not name. This is why the committed map exists: no walk back through the
discarded instructions is needed.

### 2.6 The specification

The header of `rtl/rename.sv` is the full specification, with the ports.
Summary:

| Part | Specification |
| --- | --- |
| Registers | 64 physical registers; p0 is zero, never allocated or freed |
| Reset | x_i maps to p_i in both maps; the free list holds p32 to p63, p32 at the head; every register ready |
| Rename | two slots per cycle, outputs combinational, state updated only for slots with `in_valid`; `in_we` means the slot writes an rd that is not x0 |
| Ready | a source is ready if its ready bit is set or a wakeup tag names it this cycle; a source produced by slot 0 of the same group is never ready |
| Allocation | slot 0 gets the head of the free list; slot 1 gets the next register if slot 0 also allocates, otherwise the head; an allocated register becomes busy |
| `can_alloc` | 1 when at least two registers are free |
| Commit | up to two per cycle, slot 0 first: the committed map takes `cm_pd`, and `cm_old_pd` joins the tail of the free list |
| Flush | the map becomes the committed map including this cycle's commits; the free list becomes every register it does not name, except p0, in increasing order; every register becomes ready; no rename happens in that cycle |

### 2.7 The agentic part

As in Lab 5, the agent writes **cocotb tests of the unit** in
`verif/test_rename.py`. The strongest tests compare the design with a Python
model of section 2.6 on random streams. Here the stimulus must also be
**legal** for a real core, or the model and the design disagree for reasons
that do not matter: rename only when `can_alloc` is 1, commit in program order
only instructions that were renamed (with the `pd` and `old_pd` the unit gave
them), wake only busy registers, and never rename in a flush cycle. Writing
that driver is the hard part, and the part an agent most often gets wrong.

Agents also get the specification itself wrong in plausible ways: a flush that
returns squashed registers to the free list on top of rebuilding it, a source
of slot 1 marked ready when slot 0 produces it, freed registers that come back
in the wrong order. When the model and the design disagree, decide from the
specification which one is wrong.

After the deadline the grader runs your tests on a correct rename unit, where
every test must pass, and on 10 units that each contain one bug, where at
least one test must fail.

## 3. Environment setup

### 3.1 Prerequisites

Python 3.11 or newer with cocotb (`pip install -r requirements.txt`), and
Icarus Verilog 12, or the dev container.

### 3.2 Get your repository

Lab 6 is an individual lab: accept the assignment to get your own repository.
[Accept Lab 6 on Classroom 50](https://classroom50.org/CSCE-614-SP27/csce-614-sp27/assignments/lab-6/accept).

### 3.3 Repository layout

| Path | What it is |
| --- | --- |
| `rtl/rename.sv` | The rename unit. You write it. |
| `tb/tb_rename.sv` | Unit testbench: applies one line of stimulus per cycle and prints the outputs |
| `tools/rename_test.py` | Runs the testbench on each test file and compares every output the specification defines |
| `tests/rename/` | Four public tests: a stimulus line and the expected outputs for each cycle |
| `tb/run.py` | Runs a cocotb test file on `rtl/rename.sv` |
| `verif/test_rename.py` | Your agent-written rename tests |
| `docs/agent-review.md` | What the agent got wrong, and how you found it |

## 4. Walkthrough

### Part 1 — Run the starter

```bash
make rename
```

Every test fails in its first cycle. `make rename` reports the first output
that differs from the specification, its expected value, and the stimulus of
that cycle:

```text
FAIL  rename00.txt         cycle 0: can_alloc is 0, expected 1 (stimulus: rs1_0=11 rs2_0=1 rs1_1=7 rs2_1=14 rd_1=7 we1=1)
```

A test file has one line per cycle: the 29 stimulus fields, a `|`, then the 13
outputs (the field names are listed at the top of `tools/rename_test.py`).
Only the outputs the specification defines that cycle are compared: the
sources of a slot only when it is valid, and its `pd` and `old_pd` only when
it also writes.

### Part 2 — A suggested order

1. **Reset and one slot.** The two maps, the free list and the ready bits,
   with slot 0 only. The outputs are combinational, computed from the state
   as it was before the clock edge; the state changes at the edge.
2. **Slot 1** and the cases of section 2.4.
3. **Wakeup and commit.**
4. **Flush.** It is the one place where the free list is rebuilt rather than
   moved, and the place where most bugs hide.
5. **The agent's tests**, from step 1 onward: the model is a second reading of
   the specification.

## 5. To-do

### Task 1 — Build the rename unit

Complete the `TODO(Lab 6)` block in `rtl/rename.sv`. `make rename` must report
**4 of 4 rename tests passed**. The grader also runs ten hidden tests of the
same kind, generated from the same model with other random streams.

### Task 2 — Direct an agent to test the rename unit

1. **Tests.** Have a coding agent write cocotb tests in `verif/test_rename.py`,
   starting from the example in it: a model of the specification, a legal
   random driver (section 2.7), and directed tests of the two-slot cases and
   of the free-list order. Run them with `make verif`.
2. **Check them.** Read the agent's model against section 2.6 line by line.
   The surest check of a test is to break the rule it tests in a copy of your
   rename unit and see the test fail.
3. **Review.** In `docs/agent-review.md`, describe one thing the agent got
   wrong: what it produced, how you found it, and what you changed. Each of the
   three answers needs at least 15 words.
4. **Log.** Record each substantial use of an AI tool in `AI_LOG.md`, at least
   two entries besides the example.

Your tests must not read the grader's files or the test files in `tests/`;
check against the specification. You must be able to explain any line of your
rename unit without a device.

### Grading

| Points | For |
| --- | --- |
| 25 | Task 1, the four public rename tests (proportional) |
| 50 | Task 1, the ten hidden rename tests (proportional) |
| 5 | Task 2, your tests pass on a correct rename unit and catch at least one buggy one |
| 10 | Task 2, your tests catch each of the 10 buggy rename units (proportional) |
| 5 | Task 2, `docs/agent-review.md` describes an agent error |
| 5 | Task 2, `AI_LOG.md` has at least two entries besides the example |

The autograder scores all 100 points, with its own unit testbench and its own
copies of the tests. The hidden tests and the agent-test rows are scored after
the deadline, when every submission is regraded. Staff review every submission
and may adjust a score that does not reflect the work.

## 6. Deliverables

Commit and push all of your changes to your repository. It must contain:

| # | Path | Description |
| --- | --- | --- |
| 1 | `rtl/rename.sv` | The rename unit |
| 2 | `verif/test_rename.py` | Your agent-written rename tests |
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

