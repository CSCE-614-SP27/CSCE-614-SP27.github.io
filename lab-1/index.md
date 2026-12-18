---
layout: lab
title: "Lab 1 — Golden Model and Verification Kit"
lab_number: 1
lab_title: "Golden Model and Verification Kit"
course: "CSCE 614 · Computer Architecture"
term: "Spring 2027"
instructor: "David Kebo Houngninou"
released: "Tuesday, January 19, 2027, 9:15 AM CT"
due: "Monday, January 25, 2027, 11:59 PM CT"
released_short: "Tue Jan 19, 2027"
due_short: "Mon Jan 25, 2027, 11:59 PM CT"
published: true
description: "Individual lab: build the RV32IM golden-model simulator your core will be checked against all semester, count hazard events in the benchmarks, and direct a coding agent to test your simulator."
---

<nav class="toc" aria-labelledby="toc-heading" markdown="1">
## On this page
{: #toc-heading .toc__heading .no_toc}

1. TOC
{:toc}
</nav>

## 1. Objectives

By the end of this lab you will be able to:

1. Decode and execute every RV32IM instruction, including the corner cases of signed division and the high multiplies.
2. Explain why a processor team keeps a golden model, and use a commit trace to compare two implementations.
3. Characterise a workload by counting the events that stall a pipeline.
4. Direct a coding agent to write tests, and check its work against the specification.

## 2. Background

### 2.1 What a golden model is

Every processor team keeps a *golden model*: a simple, trusted simulator of the
instruction set that the hardware must agree with, instruction by instruction.
Your core will be checked against one all semester. In this lab you build it,
so you know every instruction before you build it in hardware.

This is the first lab of the semester project. You do every lab on your own,
on your own core; only Lab 10, the research extension that is the final
project, is done in pairs.

### 2.2 The platform

Programs are linked at `0x80000000`, print by storing bytes to `0x10000000`,
and end by writing to the `tohost` symbol. The commit trace prints one line per
retired instruction. Both are specified in the [Lab Setup and Submission Guide](../lab-guide/#14-the-platform).

### 2.3 What the simulator already does

| Part | Status |
| --- | --- |
| ELF loading, memory, console, `tohost` | Given |
| CSRs, `ecall`, `mret` and traps | Given |
| Commit trace and `--stats` | Given |
| LUI | Given, as a worked example |
| Immediate decoders, AUIPC, JAL, JALR, branches, loads, stores | **Yours** |
| Register-immediate and register-register ALU instructions | **Yours** |
| The M extension | **Yours** |

## 3. Environment setup

### 3.1 Prerequisites

Python 3.11 or newer and Icarus Verilog, or the dev container, which has every
tool for the semester preinstalled.

### 3.2 Get your repository

[Accept the Lab 1 assignment on Classroom 50](https://classroom50.org/CSCE-614-SP27/csce-614-sp27/assignments/lab-1/accept).
Your repository is created automatically.

### 3.3 Open the dev container

Choose one:

- **GitHub Codespaces.** Open your repository on GitHub, then Code, Codespaces, Create codespace.
- **VS Code with Docker.** Clone the repository, install the Dev Containers extension, and choose Reopen in Container.
- **Native.** Install Python and Icarus Verilog, then run `pip install -r requirements.txt`.

Check the setup. `make test` runs and fails, because you have not written anything yet; `make verif` runs the one example test, which passes:

```bash
make test
make verif
```

### 3.4 Repository layout

| Path | What it is |
| --- | --- |
| `golden/rv32sim.py` | The simulator. You write instruction decode and execute. |
| `golden/elf.py` | ELF loader (given) |
| `tests/isa/` | 51 programs from the official riscv-tests suite, one per instruction |
| `tests/bench/` | Four benchmarks: `matmul`, `qsort`, `crc32`, `coremark` |
| `sw/` | Benchmark sources, startup code and link script |
| `verif/test_golden.py` | Tests of the simulator that you write with a coding agent (Task 3) |
| `docs/agent-review.md` | What the agent got wrong (Task 3) |
| `tools/run_tests.py` | Runs every test program |
| `tools/trace_diff.py` | Finds the first instruction where two commit traces differ |
| `AI_LOG.md` | Your record of AI tool use |

## 4. Walkthrough

### Part 1 — Run a program

Run one test on the simulator and look at its trace:

```bash
python3 golden/rv32sim.py tests/isa/rv32ui-p-lui --trace lui.log
head lui.log
```

It fails at the first instruction you have not written yet. The message names it.

### Part 2 — Read the worked example

Read the LUI case in `execute()` and the helpers it calls: `imm_u()` decodes the
immediate, `self.wr()` writes the register and records it for the trace, and
`r.kind` classifies the instruction for the statistics. Every instruction you
add follows the same pattern.

## 5. To-do

### Task 1 — The golden model

Fill in every `TODO(Lab 1)` in `golden/rv32sim.py`. The RISC-V Unprivileged ISA
specification is the authority on every corner case, especially signed
division, `MULHSU` and shifts.

`make test` must report **55 of 55 programs passed**. CoreMark prints "Errors
detected" because it ran for less than 10 seconds; that is expected. Its five
CRC lines must read `0xe9f5` (seedcrc), `0xe714` (crclist), `0x1fd7`
(crcmatrix), `0x8e3a` (crcstate) and `0xe714` (crcfinal).

Grading also runs **hidden random programs** and compares your commit trace with
the reference line by line. Passing the public tests is necessary but not
sufficient. Do not change the trace format.

### Task 2 — Count hazard events

Extend the simulator at the `TODO(Lab 1 Task 2)` hook so that `--stats` also counts:

1. **Load-use pairs:** a load immediately followed by an instruction that reads the loaded register. Write the helper `sources(insn)` for this. Count them as `events["load-use pair"]`.
2. **Taken control transfers:** taken branches plus all jumps. Count them as `events["taken control transfer"]`.

`make stats` prints them for the four benchmarks. These are the events that
stall the pipeline you build in Lab 3; you will meet the numbers again there.

### Task 3 — Direct an agent, then check it

Use a coding agent to write pytest tests of your simulator in
`verif/test_golden.py`, following the worked example there: each test runs a
few instructions and checks the result against the RISC-V manual. Check every
expected value yourself before you keep a test. An agent that misreads the
manual writes tests that pass on a wrong simulator. Run them with `make verif`.

After the deadline the grader runs your tests against a correct simulator,
where every test must pass, and against 10 hidden simulators with one bug
each, where at least one test must fail. Your tests must check against the
manual, not against files in `tests/`.

Then:

1. In `docs/agent-review.md`, describe one thing the agent got wrong: what it
   produced, how you found it, and what you changed, with at least 15 words in
   each of the three fields.
2. Record each substantial use of an AI tool in `AI_LOG.md`, with at least two
   entries besides the example: what you asked for, what it produced, what you
   changed and how you checked it.

You may use any AI tool on every task. You will be asked in class, without
devices, to decode instructions and to explain any line of your simulator.

### Grading

All 100 points are scored by the autograder on every push; staff review every
submission and may change a score that does not reflect the work.

| Points | For |
| --- | --- |
| 25 | Task 1, public tests (proportional) |
| 30 | Task 1, hidden trace tests (proportional) |
| 20 | Task 2, load-use and taken counts on the four benchmarks (proportional) |
| 5 | Task 3, your tests pass on a correct simulator and catch a bug |
| 10 | Task 3, your tests catch each of 10 buggy simulators (proportional) |
| 5 | Task 3, `docs/agent-review.md` describes an agent error |
| 5 | Task 3, `AI_LOG.md` has at least two entries besides the example |

The autograder runs your simulator on its own copies of the programs. The
hidden traces, the counts and the buggy simulators are scored after the
deadline, so a push before then shows at most 35. `make grade` runs the parts
of the autograder that need no hidden files.

## 6. Deliverables

Commit and push all of your changes to your assignment repository. Your
repository must contain:

| # | Path | Description |
| --- | --- | --- |
| 1 | `golden/rv32sim.py` | The completed simulator, with the Task 2 counters |
| 2 | `verif/test_golden.py` | Your agent-written tests |
| 3 | `docs/agent-review.md` | Your review of an agent error |
| 4 | `AI_LOG.md` | Your AI log |

**File names are graded literally.** A file with the right contents under the
wrong name receives no credit.

## 7. Getting help

- **Public questions** — post on the course Discord server. Most setup problems
  have already been answered there.
- **Private questions** — email the TA or the instructor.
- **Office hours and help sessions** — see the syllabus for times.

You may discuss this lab conceptually with classmates. The implementation you
submit must be your own work. See the syllabus for the full collaboration and
academic integrity policy.

## 8. In-class checks

In-class activities may check this lab. Each is done individually and without
AI tools. They ask about your own simulator, for example what it does with one
instruction, or which events it counts in a short instruction sequence.

Your Lab 1 grade is your lab score multiplied by min(1, A ÷ 70%), where A is
your average score on this lab's in-class activities. With an average of 70% or
more you keep your full lab score.
