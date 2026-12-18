---
layout: lab
title: "Lab 2 — ALU and Iterative Multiply/Divide Unit"
lab_number: 2
lab_title: "ALU and Iterative Multiply/Divide Unit"
course: "CSCE 614 · Computer Architecture"
term: "Spring 2027"
instructor: "David Kebo Houngninou"
released: "Tuesday, January 26, 2027, 9:15 AM CT"
due: "Monday, February 1, 2027, 11:59 PM CT"
released_short: "Tue Jan 26, 2027"
due_short: "Mon Feb 1, 2027, 11:59 PM CT"
published: true
listed: false
description: "Individual lab: write the RV32I ALU and a 33-cycle iterative multiply/divide unit in SystemVerilog, and direct a coding agent to write the tests that check the unit, then verify what it wrote."
---

<nav class="toc" aria-labelledby="toc-heading" markdown="1">
## On this page
{: #toc-heading .toc__heading .no_toc}

1. TOC
{:toc}
</nav>

## 1. Objectives

By the end of this lab you will be able to:

1. Write combinational and sequential datapath logic in SystemVerilog.
2. Implement multiplication by shift-and-add and division by restoring division, one bit per cycle.
3. Apply the RISC-V rules for signed products, division by zero and signed overflow in hardware.
4. Test a hardware unit with cocotb, in Python.
5. Direct a coding agent to write tests, then check each expected value it produced before trusting it.

## 2. Background

### 2.1 Where this lab fits

Lab 1 gave you a golden model of RV32IM in Python. From this lab on you build
the same machine in SystemVerilog. The ALU and the multiply/divide unit you
write here are the execute units of the pipeline in Lab 3, so a bug left here
shows up there, where it is much harder to find.

### 2.2 The ALU

`rtl/alu.sv` is combinational: `y` is a function of `op`, `a` and `b` alone.
The operation codes are listed at the top of the file. ADD is written as a
worked example; you write the other ten. Shifts use only the low five bits of
`b`, and SRA shifts in copies of the sign bit.

### 2.3 The multiply/divide unit

`rtl/muldiv.sv` computes one M-extension instruction in 33 cycles: 32
iterations of one bit each, then one cycle to fix the sign.

- **Multiply** by shift and add on the magnitudes of the operands: each cycle,
  add the shifted multiplicand to the product if the low bit of the multiplier
  is 1, then shift. MULH, MULHSU and MULHU return the high 32 bits; signed
  operands are made positive first and the 64-bit product is negated at the end
  if exactly one of them was negative.
- **Divide** by restoring division: shift the next dividend bit into a partial
  remainder, subtract the divisor if it fits, and shift a 1 or 0 into the
  quotient. The quotient of DIV is negative when the signs differ; the remainder
  of REM has the sign of the dividend.
- **The special cases** come from the RISC-V manual and match your Lab 1 golden
  model: dividing by zero gives a quotient of all ones and a remainder equal to
  the dividend, and -2^31 / -1 gives -2^31 with a remainder of 0.

### 2.4 The interface

| Signal | Direction | Meaning |
| --- | --- | --- |
| `start` | in | Pulse for one cycle, with `op`, `a` and `b` valid, while the unit is idle |
| `op` | in | funct3 of the instruction: 0 MUL, 1 MULH, 2 MULHSU, 3 MULHU, 4 DIV, 5 DIVU, 6 REM, 7 REMU |
| `a`, `b` | in | rs1 and rs2. They may change after `start`, so capture them |
| `busy` | out | High from the cycle after `start` until the result is ready |
| `done` | out | High for exactly one cycle, 33 cycles after `start` |
| `result` | out | Valid while `done` is high |

### 2.5 The agentic part

Every lab in this course has a graded part where you direct a coding agent and
then check its work. Here, the agent writes the tests of your multiply/divide
unit in `verif/test_muldiv.py`. You decide what must be tested, and you check
every expected value it writes: an agent often computes an expected value with
the wrong rule, for example Python's `%` operator, whose remainder takes the
sign of the divisor rather than the dividend.

After the deadline the grader runs your tests against a correct unit, where
every test must pass, and against 10 units that each contain one bug, where at
least one test must fail. A test suite that passes on everything finds nothing.

## 3. Environment setup

### 3.1 Prerequisites

Python 3.11 or newer, Icarus Verilog 12 and cocotb 2, or the dev container,
which has every tool preinstalled.

### 3.2 Get your repository

Lab 2 is an individual lab: accept the assignment to get your own repository.
[Accept Lab 2 on Classroom 50](https://classroom50.org/CSCE-614-SP27/csce-614-sp27/assignments/lab-2/accept).

### 3.3 Open the dev container

Choose one:

- **GitHub Codespaces.** Open your repository on GitHub, then Code, Codespaces, Create codespace.
- **VS Code with Docker.** Clone the repository, install the Dev Containers extension, and choose Reopen in Container.
- **Native.** Install Python, Icarus Verilog, and the packages in `requirements.txt`.

### 3.4 Repository layout

| Path | What it is |
| --- | --- |
| `rtl/alu.sv` | The ALU. You complete its `TODO(Lab 2)` block. |
| `rtl/muldiv.sv` | The multiply/divide unit. You write it. |
| `tb/test_alu.py`, `tb/test_muldiv.py` | Public cocotb tests |
| `tb/run.py` | Builds a unit with Icarus and runs its tests |
| `verif/test_muldiv.py` | Your agent-written tests of the multiply/divide unit |
| `docs/agent-review.md` | What the agent got wrong, and how you found it |
| `AI_LOG.md` | Your record of AI tool use |

## 4. Walkthrough

### Part 1 — Run the starter

```
make alu      # tb/test_alu.py on rtl/alu.sv
make muldiv   # tb/test_muldiv.py on rtl/muldiv.sv
make verif    # verif/test_muldiv.py on rtl/muldiv.sv
make grade    # the autograder's local checks
```

On the starter every test fails: the ALU computes only ADD, and the
multiply/divide unit never raises `done`.

### Part 2 — A suggested order

1. The ALU. `make alu` checks every operation on corner values and random ones.
2. The multiply/divide control: `busy`, `done` and the 33-cycle count, with a
   result of 0. `make muldiv` checks the handshake.
3. MULHU and DIVU, the unsigned cases, then the signed ones.
4. The agent's tests, in parallel with step 3: they are how you find out
   whether the signed cases are right.

## 5. To-do

### Task 1 — The ALU

Complete the `TODO(Lab 2)` block in `rtl/alu.sv`. The grader runs its own test
for each of the eleven operations; the 20 points are spread over the ten you
write.

### Task 2 — The multiply/divide unit

Write `rtl/muldiv.sv` to the interface in section 2.4. Do not change the port
list. The grader checks the interface on every push (33 cycles, `done` for one
cycle, `busy` while working, operands captured at `start`, back-to-back
operations, recovery from reset). It checks the results of all eight
operations after the deadline, on corner values and random ones, so your own
tests are your only check of the results before then.

### Task 3 — Direct an agent to test the unit

1. **Tests.** Have a coding agent write cocotb tests in `verif/test_muldiv.py`
   for every operation: the signs, the high words, division by zero and
   -2^31 / -1. Check each expected value against the RISC-V manual before you
   accept it. The file must not read any grader file.
2. **Review.** In `docs/agent-review.md`, describe one thing the agent got
   wrong: what it produced, how you found it, and what you changed. Each of the
   three answers needs at least 15 words.
3. **Log.** Record each substantial use of an AI tool in `AI_LOG.md`, at least
   two entries besides the example.

You may use any AI tool for Tasks 1 and 2 as well, as long as you log it. You
must be able to explain every line of your RTL without a device; the in-class
checks in section 8 test exactly that.

### Grading

| Points | For |
| --- | --- |
| 20 | Task 1, the ALU: one test per operation, the ten after ADD (proportional) |
| 15 | Task 2, the interface tests (proportional) |
| 40 | Task 2, one results test per operation, after the deadline (proportional) |
| 5 | Task 3, your tests pass on a correct unit and catch at least one buggy unit |
| 10 | Task 3, your tests catch each of the 10 buggy units (proportional) |
| 5 | Task 3, `docs/agent-review.md` describes an agent error |
| 5 | Task 3, `AI_LOG.md` has at least two entries besides the example |

The autograder scores all 100 points. It simulates your `rtl/` with its own
tests, so changes outside `rtl/`, `verif/`, `docs/` and `AI_LOG.md` do not
affect your score. The results tests and the agent-test rows are scored after
the deadline, when every submission is regraded. Staff review every
submission and may adjust a score that does not reflect the work.

## 6. Deliverables

Commit and push all of your changes to your repository. It must contain:

| # | Path | Description |
| --- | --- | --- |
| 1 | `rtl/alu.sv` | The completed ALU |
| 2 | `rtl/muldiv.sv` | The multiply/divide unit |
| 3 | `verif/test_muldiv.py` | Your agent-written tests |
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

## 8. In-class checks

In-class activities may check this lab. Each is done individually and without
AI tools. They ask about your own design, for example what your unit computes
for a given pair of operands, or why a step of the divide loop is needed.

Your Lab 2 grade is your lab score multiplied by min(1, A ÷ 70%), where A is
your average score on this lab's in-class activities. With an average of 70% or
more you keep your full lab score.
