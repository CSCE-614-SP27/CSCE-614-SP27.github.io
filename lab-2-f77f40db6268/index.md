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

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 1, where the two units sit in the Lab 3 pipeline (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 215" role="img" aria-labelledby="l2a-title l2a-desc">
    <title id="l2a-title">The ALU and the multiply/divide unit are the execute units of the Lab 3 pipeline</title>
    <desc id="l2a-desc">Five boxes in a row: IF, ID, EX, MEM, WB, joined by arrows. EX is drawn larger and contains two boxes: alu.sv, labelled one cycle, and muldiv.sv, labelled 33 cycles. A note under EX says the pipeline stalls while muldiv is busy.</desc>
    <defs>
      <marker id="l2a-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <rect class="mod" x="20" y="70" width="90" height="60" rx="6"/>
    <text class="mod-name" x="65.0" y="105.0" text-anchor="middle">IF</text>
    <rect class="mod" x="140" y="70" width="90" height="60" rx="6"/>
    <text class="mod-name" x="185.0" y="105.0" text-anchor="middle">ID</text>
    <rect class="field f-tag" x="260" y="20" width="190" height="160" rx="6"/>
    <text class="mod-name" x="355" y="42" text-anchor="middle">EX</text>
    <rect class="mod" x="280" y="55" width="150" height="50" rx="6"/>
    <text class="port" x="355.0" y="77.0" text-anchor="middle">alu.sv</text>
    <text class="sub" x="355.0" y="95.0" text-anchor="middle">1 cycle</text>
    <rect class="mod" x="280" y="115" width="150" height="50" rx="6"/>
    <text class="port" x="355.0" y="137.0" text-anchor="middle">muldiv.sv</text>
    <text class="sub" x="355.0" y="155.0" text-anchor="middle">33 cycles</text>
    <rect class="mod" x="480" y="70" width="90" height="60" rx="6"/>
    <text class="mod-name" x="525.0" y="105.0" text-anchor="middle">MEM</text>
    <rect class="mod" x="600" y="70" width="90" height="60" rx="6"/>
    <text class="mod-name" x="645.0" y="105.0" text-anchor="middle">WB</text>
    <path class="wire" d="M110,100 H140" marker-end="url(#l2a-arrow)"/>
    <path class="wire" d="M230,100 H260" marker-end="url(#l2a-arrow)"/>
    <path class="wire" d="M450,100 H480" marker-end="url(#l2a-arrow)"/>
    <path class="wire" d="M570,100 H600" marker-end="url(#l2a-arrow)"/>
    <text class="note" x="355" y="196" text-anchor="middle">the pipeline stalls while muldiv is busy</text>
  </svg>
  </div>
  <figcaption>Figure 1 — Both units you write here sit inside the EX stage of the Lab 3 core: the ALU answers in the same cycle, and the multiply/divide unit holds the pipeline for 33 cycles.</figcaption>
</figure>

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

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 2, one iteration of multiply and of divide (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 300" role="img" aria-labelledby="l2b-title l2b-desc">
    <title id="l2b-title">One iteration of shift-and-add multiplication and of restoring division</title>
    <desc id="l2b-desc">Left, multiply: a box multiplicand, 64 bits, shifts left one bit per cycle; a box multiplier, shifts right one bit per cycle, whose low bit selects whether an adder adds the multiplicand into a box product, 64 bits. Right, divide: a box remainder and a box quotient, shifted left together so the next dividend bit enters the remainder; a subtractor computes remainder minus divisor; if the result is not negative it becomes the new remainder and a 1 shifts into the quotient, otherwise the remainder is kept and a 0 shifts in. A note under both says: 32 iterations, then one cycle to fix the signs.</desc>
    <defs>
      <marker id="l2b-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <text class="name" x="180" y="22" text-anchor="middle">multiply</text>
    <rect class="mod" x="20" y="40" width="150" height="46" rx="6"/>
    <text class="port" x="95.0" y="60.0" text-anchor="middle">multiplicand</text>
    <text class="sub" x="95.0" y="78.0" text-anchor="middle">64 bits, shifts left</text>
    <rect class="mod" x="200" y="40" width="140" height="46" rx="6"/>
    <text class="port" x="270.0" y="60.0" text-anchor="middle">multiplier</text>
    <text class="sub" x="270.0" y="78.0" text-anchor="middle">shifts right</text>
    <rect class="mod" x="60" y="130" width="120" height="44" rx="6"/>
    <text class="mod-name" x="120.0" y="157.0" text-anchor="middle">+</text>
    <rect class="mod" x="20" y="214" width="200" height="46" rx="6"/>
    <text class="port" x="120.0" y="234.0" text-anchor="middle">product</text>
    <text class="sub" x="120.0" y="252.0" text-anchor="middle">64 bits</text>
    <path class="wire" d="M95,86 V130" marker-end="url(#l2b-arrow)"/>
    <path class="wire" d="M270,86 V152 H180" marker-end="url(#l2b-arrow)"/>
    <text class="note" x="275" y="120" text-anchor="start">low bit = 1: add</text>
    <path class="wire" d="M120,174 V214" marker-end="url(#l2b-arrow)"/>
    <path class="wire" d="M220,237 H250 V108 H120 V130" marker-end="url(#l2b-arrow)"/>
    <text class="note" x="255" y="200" text-anchor="start">product</text>
    <text class="name" x="540" y="22" text-anchor="middle">divide</text>
    <rect class="mod" x="380" y="40" width="150" height="46" rx="6"/>
    <text class="port" x="455.0" y="60.0" text-anchor="middle">remainder</text>
    <text class="sub" x="455.0" y="78.0" text-anchor="middle">shifts left</text>
    <rect class="mod" x="550" y="40" width="150" height="46" rx="6"/>
    <text class="port" x="625.0" y="60.0" text-anchor="middle">quotient</text>
    <text class="sub" x="625.0" y="78.0" text-anchor="middle">shifts left</text>
    <path class="wire" d="M550,63 H530" marker-end="url(#l2b-arrow)"/>
    <text class="note" x="540" y="100" text-anchor="middle">top bit moves across</text>
    <rect class="mod" x="380" y="130" width="150" height="44" rx="6"/>
    <text class="port" x="455.0" y="157.0" text-anchor="middle">remainder − divisor</text>
    <path class="wire" d="M455,86 V130" marker-end="url(#l2b-arrow)"/>
    <rect class="mod" x="550" y="130" width="150" height="44" rx="6"/>
    <text class="port" x="625.0" y="149.0" text-anchor="middle">fits?</text>
    <text class="sub" x="625.0" y="167.0" text-anchor="middle">result ≥ 0</text>
    <path class="wire" d="M530,152 H550" marker-end="url(#l2b-arrow)"/>
    <text class="note" x="455" y="232" text-anchor="middle">yes: keep the difference, shift in 1</text>
    <text class="note" x="455" y="252" text-anchor="middle">no: keep the remainder, shift in 0</text>
    <path class="wire" d="M625,174 V200 H455 V215" marker-end="url(#l2b-arrow)"/>
    <text class="note" x="360" y="290" text-anchor="middle">32 iterations, then one cycle to fix the signs</text>
  </svg>
  </div>
  <figcaption>Figure 2 — Both algorithms handle one bit per cycle on the magnitudes of the operands, which is why the unit takes 32 cycles plus one to apply the signs. The dividend starts in the quotient register and leaves it from the top as quotient bits enter from the bottom.</figcaption>
</figure>

### 2.4 The interface

| Signal | Direction | Meaning |
| --- | --- | --- |
| `start` | in | Pulse for one cycle, with `op`, `a` and `b` valid, while the unit is idle |
| `op` | in | funct3 of the instruction: 0 MUL, 1 MULH, 2 MULHSU, 3 MULHU, 4 DIV, 5 DIVU, 6 REM, 7 REMU |
| `a`, `b` | in | rs1 and rs2. They may change after `start`, so capture them |
| `busy` | out | High from the cycle after `start` until the result is ready |
| `done` | out | High for exactly one cycle, 33 cycles after `start` |
| `result` | out | Valid while `done` is high |

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 3, the start, busy and done handshake (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 230" role="img" aria-labelledby="l2c-title l2c-desc">
    <title id="l2c-title">Timing of one operation: start, then busy for 32 cycles, then done for one</title>
    <desc id="l2c-desc">A timing diagram with cycle numbers 0, 1, 2, 3, then a break, then 31, 32, 33, 34 across the top. clk toggles every cycle. start is high in cycle 0 only. busy is low in cycle 0, high from cycle 1 through cycle 32, and low again from cycle 33. done is high in cycle 33 only. result shows a valid value in cycle 33.</desc>
    <defs>
      <marker id="l2c-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <text class="wmark" x="143.0" y="24" text-anchor="middle">0</text>
    <path class="wgrid" d="M110,32 L110,210"/>
    <text class="wmark" x="209.0" y="24" text-anchor="middle">1</text>
    <path class="wgrid" d="M176,32 L176,210"/>
    <text class="wmark" x="275.0" y="24" text-anchor="middle">2</text>
    <path class="wgrid" d="M242,32 L242,210"/>
    <text class="wmark" x="341.0" y="24" text-anchor="middle">3</text>
    <path class="wgrid" d="M308,32 L308,210"/>
    <text class="wmark" x="407.0" y="24" text-anchor="middle">…</text>
    <path class="wgrid" d="M374,32 L374,210"/>
    <text class="wmark" x="473.0" y="24" text-anchor="middle">31</text>
    <path class="wgrid" d="M440,32 L440,210"/>
    <text class="wmark" x="539.0" y="24" text-anchor="middle">32</text>
    <path class="wgrid" d="M506,32 L506,210"/>
    <text class="wmark" x="605.0" y="24" text-anchor="middle">33</text>
    <path class="wgrid" d="M572,32 L572,210"/>
    <text class="wmark" x="671.0" y="24" text-anchor="middle">34</text>
    <path class="wgrid" d="M638,32 L638,210"/>
    <text class="wname" x="95" y="60" text-anchor="end">clk</text>
    <text class="wname" x="95" y="96" text-anchor="end">start</text>
    <text class="wname" x="95" y="132" text-anchor="end">busy</text>
    <text class="wname" x="95" y="168" text-anchor="end">done</text>
    <text class="wname" x="95" y="204" text-anchor="end">result</text>
    <path class="wave" d="M110,62 V46 H143.0 V62 H176 M176,62 V46 H209.0 V62 H242 M242,62 V46 H275.0 V62 H308 M308,62 V46 H341.0 V62 H374 M440,62 V46 H473.0 V62 H506 M506,62 V46 H539.0 V62 H572 M572,62 V46 H605.0 V62 H638 M638,62 V46 H671.0 V62 H704 "/>
    <path class="wave" d="M110,98 V82 H176 V98 H242 V98 H308 V98 H374 V98 H440 V98 H506 V98 H572 V98 H638 V98 H704"/>
    <path class="wave" d="M110,134 V134 H176 V118 H242 V118 H308 V118 H374 V118 H440 V118 H506 V118 H572 V134 H638 V134 H704"/>
    <path class="wave" d="M110,170 V170 H176 V170 H242 V170 H308 V170 H374 V170 H440 V170 H506 V170 H572 V154 H638 V170 H704"/>
    <path class="wave" d="M110,198 H572"/>
    <rect class="wbus" x="572" y="190" width="66" height="16"/>
    <text class="wval" x="605.0" y="202" text-anchor="middle">valid</text>
    <path class="wave" d="M638,198 H704"/>
    <text class="wmark" x="407.0" y="225" text-anchor="middle">cycles 4 to 30</text>
  </svg>
  </div>
  <figcaption>Figure 3 — done rises exactly 33 cycles after start, in the same cycle busy falls, and result is valid only while done is high. A new start may be given once busy is low.</figcaption>
</figure>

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
must be able to explain every line of your RTL without a device.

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

