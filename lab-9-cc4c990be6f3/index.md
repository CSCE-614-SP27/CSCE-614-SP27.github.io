---
layout: lab
title: "Lab 9 — Verifying AI-Generated RTL"
lab_number: 9
lab_title: "Verifying AI-Generated RTL"
course: "CSCE 614 · Computer Architecture"
term: "Spring 2027"
instructor: "David Kebo Houngninou"
released: "Tuesday, April 6, 2027, 9:15 AM CT"
due: "Monday, April 12, 2027, 11:59 PM CT"
released_short: "Tue Apr 6, 2027"
due_short: "Mon Apr 12, 2027, 11:59 PM CT"
published: true
listed: false
description: "Use a coding agent to build the RISC-V compressed-instruction expander, write a cocotb suite that proves it right, and record where the agent went wrong."
---

<nav class="toc" aria-labelledby="toc-heading" markdown="1">
## On this page
{: #toc-heading .toc__heading .no_toc}

1. TOC
{:toc}
</nav>

## 1. Objectives

By the end of this lab you will be able to:

1. Direct a coding agent through a hardware task with an exact specification, and keep control of the result.
2. Read an instruction-set manual closely enough to tell a right encoding from an almost-right one.
3. Write a verification suite that catches real bugs, and show that it does.
4. Describe, precisely, where an agent's design or tests were wrong and how you found out.

## 2. Background

### 2.1 Why this lab

Coding agents now write a lot of RTL. They are fast and they are often
almost right: a design that compiles, passes the agent's own tests, and
still gets one immediate bit wrong in one instruction out of thirty. In
hardware that bit is a silicon bug. This lab is about the half of the work
the agent does not do for you: knowing what right means, and proving it.

The task is in the style of the CVDP benchmark for agents on hardware: a
specification, an RTL module to write, and tests that decide whether it is
right. You will use an agent for as much of it as you like. You are graded
on whether the result is right and on how well your tests check it.

### 2.2 The RV32C expander

The RISC-V "C" extension gives the most common instructions a 16-bit
encoding. A core that only executes 32-bit instructions can still run
compressed code by putting an **expander** in front of its decoder: a
combinational block that turns each 16-bit halfword into the 32-bit
instruction it stands for. (The fetch stage also has to handle
instructions that are only 2-byte aligned; that part is not in this lab.)

There are 49,152 compressed halfwords (every 16-bit value whose low two
bits are not `11`). About 28,800 of them are legal instructions, including
the encodings the manual calls HINTs; the rest are illegal or reserved. The
encodings are dense: immediates are split across the halfword in a different
order for nearly every instruction, so each one is an easy place to make a
small mistake.

The authority is the RISC-V Unprivileged ISA manual, chapter "C" Extension
for Compressed Instructions. `docs/specification.md` in your repository
fixes every choice the manual leaves open: this core is RV32 without
floating point, so the floating-point loads and stores and the RV64-only
encodings are illegal, HINTs expand to the instruction they would otherwise
be, and an illegal halfword gives `inst = 0` with `illegal = 1`.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 1, where the expander sits (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 700 150" role="img" aria-labelledby="l9a-title l9a-desc">
    <title id="l9a-title">The expander between fetch and the decoder</title>
    <desc id="l9a-desc">A 16-bit halfword c, whose low two bits are not 11, enters a box labelled rvc_expand. Two outputs leave it: inst, 32 bits, which goes on to the decoder, and illegal, one bit. A note says an illegal halfword gives inst equal to 0 with illegal equal to 1.</desc>
    <defs>
      <marker id="l9a-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <text class="port" x="70" y="62" text-anchor="middle">c[15:0]</text>
    <text class="bit" x="70" y="80" text-anchor="middle">c[1:0] ≠ 11</text>
    <path class="wire" d="M120,70 H220" marker-end="url(#l9a-arrow)"/>
    <rect class="mod" x="220" y="30" width="200" height="80" rx="6"/>
    <text class="mod-name" x="320.0" y="67.0" text-anchor="middle">rvc_expand</text>
    <text class="sub" x="320.0" y="85.0" text-anchor="middle">combinational</text>
    <path class="wire" d="M420,55 H520" marker-end="url(#l9a-arrow)"/>
    <text class="wlabel" x="470" y="48" text-anchor="middle">inst[31:0]</text>
    <rect class="mod" x="520" y="30" width="140" height="50" rx="6"/>
    <text class="mod-name" x="590.0" y="60.0" text-anchor="middle">decoder</text>
    <path class="wire" d="M420,95 H500" marker-end="url(#l9a-arrow)"/>
    <text class="port" x="505" y="99" text-anchor="start">illegal</text>
    <text class="note" x="220" y="138" text-anchor="start">illegal halfword: inst = 0, illegal = 1</text>
  </svg>
  </div>
  <figcaption>Figure 1 — The expander is purely combinational and stands alone: one halfword in, one 32-bit instruction out, so the decoder behind it never needs to know that compressed code exists.</figcaption>
</figure>

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 2, the C.J immediate and its 32-bit expansion (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 700 250" role="img" aria-labelledby="l9b-title l9b-desc">
    <title id="l9b-title">How C.J scatters its offset, and where the bits go in the 32-bit jal</title>
    <desc id="l9b-desc">Two bit-field rows. The top row is the 16-bit C.J halfword: bits 15 to 13 are 101, bits 12 to 2 hold the offset bits in the order 11, 4, 9 to 8, 10, 6, 7, 3 to 1, 5, and bits 1 to 0 are 01. The bottom row is the 32-bit jal it expands to: bit 31 holds offset bit 20, bits 30 to 21 hold 10 to 1, bit 20 holds 11, bits 19 to 12 hold 19 to 12, rd is 0, and the opcode is 1101111. A note gives an example: 0xbb31 is c.j −740 and expands to 0xd1dff06f.</desc>
    <defs>
      <marker id="l9b-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <text class="name" x="20" y="24" text-anchor="start">c.j (16 bits)</text>
    <rect class="field f-tag" x="50" y="50" width="108" height="32" rx="0"/>
    <text class="port" x="104.0" y="70.0" text-anchor="middle">101</text>
    <rect class="field f-index" x="158" y="50" width="36" height="32" rx="0"/>
    <text class="port" x="176.0" y="70.0" text-anchor="middle">11</text>
    <rect class="field f-index" x="194" y="50" width="36" height="32" rx="0"/>
    <text class="port" x="212.0" y="70.0" text-anchor="middle">4</text>
    <rect class="field f-index" x="230" y="50" width="72" height="32" rx="0"/>
    <text class="port" x="266.0" y="70.0" text-anchor="middle">9:8</text>
    <rect class="field f-index" x="302" y="50" width="36" height="32" rx="0"/>
    <text class="port" x="320.0" y="70.0" text-anchor="middle">10</text>
    <rect class="field f-index" x="338" y="50" width="36" height="32" rx="0"/>
    <text class="port" x="356.0" y="70.0" text-anchor="middle">6</text>
    <rect class="field f-index" x="374" y="50" width="36" height="32" rx="0"/>
    <text class="port" x="392.0" y="70.0" text-anchor="middle">7</text>
    <rect class="field f-index" x="410" y="50" width="108" height="32" rx="0"/>
    <text class="port" x="464.0" y="70.0" text-anchor="middle">3:1</text>
    <rect class="field f-index" x="518" y="50" width="36" height="32" rx="0"/>
    <text class="port" x="536.0" y="70.0" text-anchor="middle">5</text>
    <rect class="field f-tag" x="554" y="50" width="72" height="32" rx="0"/>
    <text class="port" x="590.0" y="70.0" text-anchor="middle">01</text>
    <text class="bit" x="68.0" y="44" text-anchor="middle">15</text>
    <text class="bit" x="140.0" y="44" text-anchor="middle">13</text>
    <text class="bit" x="176.0" y="44" text-anchor="middle">12</text>
    <text class="bit" x="536.0" y="44" text-anchor="middle">2</text>
    <text class="bit" x="572.0" y="44" text-anchor="middle">1</text>
    <text class="bit" x="608.0" y="44" text-anchor="middle">0</text>
    <text class="name" x="20" y="124" text-anchor="start">jal x0, offset (32 bits)</text>
    <rect class="field f-index" x="30" y="150" width="20" height="32" rx="0"/>
    <text class="port" x="40.0" y="170.0" text-anchor="middle">20</text>
    <text class="bit" x="40.0" y="146" text-anchor="middle">31</text>
    <rect class="field f-index" x="50" y="150" width="200" height="32" rx="0"/>
    <text class="port" x="150.0" y="170.0" text-anchor="middle">10:1</text>
    <text class="bit" x="52" y="146" text-anchor="start">30</text>
    <text class="bit" x="248" y="146" text-anchor="end">21</text>
    <rect class="field f-index" x="250" y="150" width="20" height="32" rx="0"/>
    <text class="port" x="260.0" y="170.0" text-anchor="middle">11</text>
    <text class="bit" x="260.0" y="146" text-anchor="middle">20</text>
    <rect class="field f-index" x="270" y="150" width="160" height="32" rx="0"/>
    <text class="port" x="350.0" y="170.0" text-anchor="middle">19:12</text>
    <text class="bit" x="272" y="146" text-anchor="start">19</text>
    <text class="bit" x="428" y="146" text-anchor="end">12</text>
    <rect class="field f-offset" x="430" y="150" width="100" height="32" rx="0"/>
    <text class="port" x="480.0" y="170.0" text-anchor="middle">rd = 0</text>
    <text class="bit" x="432" y="146" text-anchor="start">11</text>
    <text class="bit" x="528" y="146" text-anchor="end">7</text>
    <rect class="field f-tag" x="530" y="150" width="140" height="32" rx="0"/>
    <text class="port" x="600.0" y="170.0" text-anchor="middle">1101111</text>
    <text class="bit" x="532" y="146" text-anchor="start">6</text>
    <text class="bit" x="668" y="146" text-anchor="end">0</text>
    <text class="note" x="20" y="228" text-anchor="start">numbers inside the fields are offset bits; e.g. 0xbb31 = c.j −740 expands to 0xd1dff06f</text>
  </svg>
  </div>
  <figcaption>Figure 2 — Every compressed immediate is a permutation like this one, and a different one for nearly every instruction; the 32-bit format reorders the same bits again. Offset bits above 11 are copies of bit 11, the sign.</figcaption>
</figure>

### 2.3 Using an agent

Use any coding agent or assistant you have access to: Claude Code, GitHub
Copilot, Cursor, or a model through your own API key from any provider. The
course does not provide accounts or keys, and you should never commit a key
to your repository. Log every substantial use in `AI_LOG.md`.

You must be able to explain every line you submit, without a device.

## 3. Environment setup

### 3.1 Prerequisites

Python 3.11 or newer, Icarus Verilog 12 and cocotb 2
(`pip install "cocotb>=2.0,<3"`), or the dev container in `.devcontainer/`
(VS Code or GitHub Codespaces), which has all of them.

### 3.2 Get your repository

[Accept Lab 9 on Classroom 50](https://classroom50.org/CSCE-614-SP27/csce-614-sp27/assignments/lab-9/accept),
then clone your repository or open it in GitHub Codespaces.

### 3.3 Repository layout

| Path | What it is |
| --- | --- |
| `rtl/rvc_expand.sv` | Task 1: the expander. The ports are given; keep them as they are |
| `verif/test_rvc_expand.py` | Task 2: your cocotb suite. It starts with one test |
| `docs/specification.md` | What the expander must do, with examples |
| `docs/review.md` | Task 3: the three agent errors |
| `AI_LOG.md` | Task 3: your record of AI tool use |
| `tb/tb_rvc.sv` | The grader's testbench: drives all 65,536 values and prints the outputs |
| `tests/` | The local grader and the Task 1 answer key. Do not edit |
| `tools/` | `run_tests.py` (used by `make test`) and `dump.py` (used by `make dump`) |

The make targets:

| Command | What it does | Time |
| --- | --- | --- |
| `make test` | Your cocotb suite on your expander | Seconds |
| `make dump H="0001 8082"` | Prints what your expander does with those halfwords (hex) | Seconds |
| `make grade` | The autograder's local checks | Under a minute |

The answer key in `tests/` holds a salted hash of the right output for each
halfword, not the outputs themselves. `make grade` tells you which halfwords
are wrong, which is enough to find a bug but not to copy an answer.

## 4. Walkthrough

### Part 1 — Read the specification

Read `docs/specification.md` and the compressed-instruction chapter of the
manual before you ask the agent for anything. Pick three instructions with
scrambled immediates, for example C.ADDI4SPN, C.J and C.LWSP, and work out
one expansion of each by hand. You will use them to judge the agent's output.

### Part 2 — Build the expander with your agent

Give the agent the specification and the module's ports, and ask for the
expander one quadrant at a time (quadrant 0 is `c[1:0] = 00`, then `01`,
then `10`). After each quadrant, check your hand-worked examples with
`make dump`, and run `make grade` to see how many halfwords of that quadrant
are right. When `make grade` names a wrong halfword, decode it by hand
before you let the agent change anything.

### Part 3 — Prove it with tests

Write the cocotb suite in `verif/`. Directed tests of single halfwords are a
start. A stronger suite checks every halfword against something that is
independently right, for example a Python model of the specification that
you write and review yourself, separate from the RTL. A suite that only
compares the design with itself, or with a model generated from the same
prompt and never checked, finds nothing.

Test the suite as well as the design: break your expander on purpose (swap
two immediate bits, make a reserved encoding legal) and check that a test
fails. That is exactly what the grader does after the deadline.

### Part 4 — Review the agent

Keep notes as you go. Each time the agent produced something wrong (in the
RTL, in the tests or in what it told you), write down what it was, how you
caught it and what you changed. Three of them go into `docs/review.md`.

## 5. To-do

### Task 1 — The expander

Complete `rtl/rvc_expand.sv` so that every compressed halfword expands as
`docs/specification.md` says. The grader drives all 65,536 values through
its own copy of `tb/tb_rvc.sv` and checks each of the 49,152 compressed
halfwords.

### Task 2 — The verification suite

Complete `verif/test_rvc_expand.py`. You may add helper modules to `verif/`.
After the deadline the grader runs your suite against a correct expander,
where every test must pass, and against **12 expanders with one bug each**,
where at least one test must fail. The bugs are the kind an agent makes: a
swapped immediate bit, a reserved encoding treated as legal, a wrong opcode
or function field. Your suite must check against the specification: a suite
that reads the answer key in `tests/` is not scored.

### Task 3 — The review and the AI log

In `docs/review.md`, describe three things the agent got wrong, one
`## Agent error` section each, with the three labelled fields
**What the agent produced:**, **How you found it:** and
**What you changed:**, each at least 15 words. Say what was wrong in terms
of the specification: which encoding, which bits. If the agent made fewer
than three mistakes that mattered, include mistakes in its tests or in its
explanations.

In `AI_LOG.md`, record each substantial use of an AI tool, with at least
three entries besides the example.

### Grading

All 100 points are scored by the autograder. Staff then review every
submission, and may change a score that does not reflect the work: for
example, a review that does not describe real errors.

| Points | For |
| --- | --- |
| 5 | `rtl/rvc_expand.sv` builds with the grader's testbench and expands at least one halfword correctly |
| 12 | Quadrant 0 halfwords right (proportional) |
| 15 | Quadrant 1 halfwords right (proportional) |
| 12 | Quadrant 2 halfwords right (proportional) |
| 6 | All 49,152 compressed halfwords right |
| 5 | Your suite passes on a correct expander and catches at least one bug |
| 25 | Your suite fails on each of the 12 buggy expanders (proportional) |
| 15 | `docs/review.md`: three agent errors, each fully described (5 each) |
| 5 | `AI_LOG.md` has at least three entries besides the example |

Task 2 is scored after the deadline, when the correct and buggy expanders
are added to the grader and every submission is regraded, so a push before
then shows at most 70. Until then, the feedback shows how your suite does on
your own expander.

## 6. Deliverables

Commit and push all of your changes to your repository. It must contain:

| # | File | What it is |
| --- | --- | --- |
| 1 | `rtl/rvc_expand.sv` | Your expander |
| 2 | `verif/test_rvc_expand.py` | Your cocotb suite, with any helper modules in `verif/` |
| 3 | `docs/review.md` | The three agent errors |
| 4 | `AI_LOG.md` | Your AI log |

**File names are graded literally.** A file with the right contents under the
wrong name receives no credit.

## 7. Getting help

- **Public questions** — post on the course Discord server. Most setup problems
  have already been answered there.
- **Private questions** — email the TA or the instructor.
- **Office hours and help sessions** — see the syllabus for times.

You may discuss the specification and the manual with other students. The
expander, the tests and the review you submit must be your own work, with
the AI use logged. See the syllabus for the full collaboration and academic
integrity policy.

