---
layout: lab
title: "Lab 1 — Golden Model and Verification Kit"
lab_number: 1
lab_title: "Golden Model and Verification Kit"
course: "CSCE 614 · Computer Architecture"
term: "Spring 2027"
instructor: "David Kebo Houngninou"
released: "Tuesday, January 19, 2027, 9:15 AM CT"
due: "Monday, February 1, 2027, 11:59 PM CT"
released_short: "Tue Jan 19, 2027"
due_short: "Mon Feb 1, 2027, 11:59 PM CT"
published: true
description: "Individual lab: build the RV32IM golden-model simulator your core will be checked against all semester, write a SystemVerilog ALU, and measure the benchmarks."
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
3. Write a combinational SystemVerilog module and test it with cocotb against a Python reference model.
4. Characterise a workload and predict a pipeline's CPI from it with the CPU performance equation and Amdahl's law.

## 2. Background

### 2.1 What a golden model is

Every processor team keeps a *golden model*: a simple, trusted simulator of the
instruction set that the hardware must agree with, instruction by instruction.
Your core will be checked against one all semester. In this lab you build it,
so you know every instruction before you build it in hardware.

This is the first lab of the semester project. You do every lab on your own,
on your own core; only Lab 5, the research extension that is the final
project, is done in pairs.

### 2.2 The platform

Programs are linked at `0x80000000`, print by storing bytes to `0x10000000`,
and end by writing to the `tohost` symbol. The commit trace prints one line per
retired instruction. Both are specified on the [References](../references/) page.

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

Check the setup. Both commands run and fail, because you have not written anything yet:

```bash
make test
make alu
```

### 3.4 Repository layout

| Path | What it is |
| --- | --- |
| `golden/rv32sim.py` | The simulator. You write instruction decode and execute. |
| `golden/elf.py` | ELF loader (given) |
| `tests/isa/` | 51 programs from the official riscv-tests suite, one per instruction |
| `tests/bench/` | Four benchmarks: `matmul`, `qsort`, `crc32`, `coremark` |
| `sw/` | Benchmark sources, startup code and link script |
| `rtl/alu.sv` | The ALU you write in Task 2 |
| `tb/test_alu.py` | Its cocotb tests: the Python `model` function is the specification |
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
detected" because it ran for less than 10 seconds; that is expected. Its four
CRC lines must read `0xe9f5`, `0xe714`, `0x1fd7` and `0x8e3a`.

Grading also runs **hidden random programs** and compares your commit trace with
the reference line by line. Passing the public tests is necessary but not
sufficient. Do not change the trace format.

### Task 2 — The ALU

Complete `rtl/alu.sv` so that `make alu` passes both cocotb tests. If you have
never written an HDL, work through the SystemVerilog material in the week 1 and
week 2 lectures first.

### Task 3 — Characterise the workloads

Extend the simulator at the `TODO(Lab 1 part C)` hook so that `--stats` also counts,
per 1,000 instructions:

1. **Load-use pairs:** a load immediately followed by an instruction that reads the loaded register. Write the helper `sources(insn)` for this. Count them as `events["load-use pair"]`.
2. **Taken control transfers:** taken branches plus all jumps. Count them as `events["taken control transfer"]`.

Then write a report of at most two pages, `docs/lab1-report.pdf`, that:

1. Gives the mix and both event rates for all four benchmarks, in one table.
2. Uses the CPU performance equation to predict the CPI of a classic 5-stage pipeline for each benchmark. Assume a 1-cycle load-use stall, a 2-cycle penalty for every taken control transfer and single-cycle multiplies, and state any other assumption.
3. Names the single change to that pipeline that would help each benchmark most, and by how much, using Amdahl's law.

You will check these predictions against your own hardware in Labs 2 and 3.

### Task 4 — AI log

You may use any AI tool on Tasks 1 to 3, including coding agents. Record each
substantial use in `AI_LOG.md`: what you asked for, what it produced, what you
changed and how you checked it. You will be asked in class, without devices, to
decode instructions and to explain any line of your simulator.

### Grading

| Points | For |
| --- | --- |
| 20 | Task 1, public tests (proportional) |
| 25 | Task 1, hidden trace tests (proportional) |
| 5 | Task 1, readable code |
| 15 | Task 2 |
| 8 | Task 3, correct counts |
| 10 | Task 3, CPI predictions with the reasoning shown |
| 7 | Task 3, the Amdahl's-law argument |
| 10 | Task 4 |

The autograder scores 68 of these points on every push: the public tests, the
hidden traces, the ALU against its own tests, and your Task 3 counts on the four
benchmarks. It runs your simulator on its own copies of the programs. The other
32 points are graded by hand. `make grade` runs the parts of the autograder that
need no hidden files.

## 6. Deliverables

Commit and push all of your changes to your assignment repository. Your
repository must contain:

| # | Path | Description |
| --- | --- | --- |
| 1 | `golden/rv32sim.py` | The completed simulator, with the Task 3 counters |
| 2 | `rtl/alu.sv` | The completed ALU |
| 3 | `docs/lab1-report.pdf` | The workload report |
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
AI tools. They ask about your own simulator and ALU, for example what your
simulator does with one instruction, or what your ALU outputs for a given
operation and pair of operands.

Your Lab 1 grade is your lab score multiplied by min(1, A ÷ 70%), where A is
your average score on this lab's in-class activities. With an average of 70% or
more you keep your full lab score.
