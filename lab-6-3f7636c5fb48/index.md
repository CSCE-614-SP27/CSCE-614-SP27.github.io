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

### 2.4 Two instructions per cycle

The unit renames a group of two instructions in program order; slot 0 is the
older. Slot 1 must see slot 0's destination as if slot 0 had been renamed
first:

- a source of slot 1 that slot 0 writes reads slot 0's new physical register,
  and is not ready (its producer has not even been issued);
- if both slots write the same register, slot 1's old mapping is slot 0's new
  register;
- if both slots write, slot 1 takes the second register on the free list.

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
rename unit without a device; the in-class checks in section 8 test exactly
that.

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

## 8. In-class checks

In-class activities may check this lab. Each is done individually and without
AI tools. They ask about your own rename unit, for example the physical
registers a short sequence of instructions is given, or the free list after a
flush.

Your Lab 6 grade is your lab score multiplied by min(1, A ÷ 70%), where A is
your average score on this lab's in-class activities. With an average of 70% or
more you keep your full lab score.
