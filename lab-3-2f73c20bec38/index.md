---
layout: lab
title: "Lab 3 — In-Order Pipelined Core"
lab_number: 3
lab_title: "In-Order Pipelined Core"
course: "CSCE 614 · Computer Architecture"
term: "Spring 2027"
instructor: "David Kebo Houngninou"
released: "Tuesday, February 2, 2027, 9:15 AM CT"
due: "Monday, February 15, 2027, 11:59 PM CT"
released_short: "Tue Feb 2, 2027"
due_short: "Mon Feb 15, 2027, 11:59 PM CT"
published: true
listed: false
description: "Individual lab: finish a five-stage pipelined RV32IM core in SystemVerilog, run it in lockstep with the golden model on every test program, and direct a coding agent to write test programs that catch pipeline bugs."
---

<nav class="toc" aria-labelledby="toc-heading" markdown="1">
## On this page
{: #toc-heading .toc__heading .no_toc}

1. TOC
{:toc}
</nav>

## 1. Objectives

By the end of this lab you will be able to:

1. Build a five-stage pipelined RV32IM processor in SystemVerilog from a partly written design.
2. Detect data hazards and resolve them by forwarding, or by stalling when forwarding cannot help.
3. Resolve branches and jumps, flush wrongly fetched instructions, and take exceptions precisely.
4. Verify a processor by lockstep co-simulation: compare every retired instruction with a golden model.
5. Direct a coding agent to write test programs that exercise specific hazards, and check that each program really does.

## 2. Background

### 2.1 The pipeline

The core is the classic five-stage pipeline: fetch (IF), decode (ID), execute
(EX), memory (MEM) and write-back (WB). Its design choices are fixed, so that
every student's core runs the benchmarks in close to the same number of cycles:

- **Branches and jumps** are predicted not taken and resolved in EX. A taken branch or a jump flushes the two younger instructions in IF and ID, which costs 2 cycles.
- **Forwarding** goes from MEM and from WB into EX. A load followed immediately by an instruction that uses its result stalls that instruction in ID for 1 cycle.
- **Multiply and divide** run in an iterative unit in EX that takes 33 cycles. Everything behind it waits.
- **CSR instructions** wait in ID until EX, MEM and WB are empty, so the cycle and instruction counters they read are exact.
- **Exceptions** (ECALL, EBREAK, illegal instruction, misaligned jump target), MRET and FENCE.I are all taken in EX. Nothing older can still fault at that point, so every exception is precise.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 1, the five-stage pipeline (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 230" role="img" aria-labelledby="fig1-title fig1-desc">
    <title id="fig1-title">The five-stage pipeline with its forwarding paths</title>
    <desc id="fig1-desc">Five boxes in a row, left to right: IF, ID, EX, MEM and WB, joined by arrows. A thin bar between each pair of boxes is a pipeline register. Two arrows run backward into EX: one from the output of MEM and one from the output of WB; these are the forwarding paths. A third arrow runs from EX back to IF and is labelled redirect: a taken branch, a jump, a trap, MRET or FENCE.I. ID is labelled with its two stall reasons, load-use and CSR wait, and EX with its stall reason, multiply or divide busy.</desc>
    <defs>
      <marker id="fig1-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <!-- stages -->
    <rect class="mod" x="20"  y="90" width="100" height="60" rx="6"/>
    <rect class="mod" x="160" y="90" width="100" height="60" rx="6"/>
    <rect class="mod" x="300" y="90" width="100" height="60" rx="6"/>
    <rect class="mod" x="440" y="90" width="100" height="60" rx="6"/>
    <rect class="mod" x="580" y="90" width="100" height="60" rx="6"/>
    <text class="mod-name" x="70"  y="125" text-anchor="middle">IF</text>
    <text class="mod-name" x="210" y="125" text-anchor="middle">ID</text>
    <text class="mod-name" x="350" y="125" text-anchor="middle">EX</text>
    <text class="mod-name" x="490" y="125" text-anchor="middle">MEM</text>
    <text class="mod-name" x="630" y="125" text-anchor="middle">WB</text>
    <!-- pipeline registers -->
    <rect class="field f-index" x="136" y="86" width="8" height="68"/>
    <rect class="field f-index" x="276" y="86" width="8" height="68"/>
    <rect class="field f-index" x="416" y="86" width="8" height="68"/>
    <rect class="field f-index" x="556" y="86" width="8" height="68"/>
    <!-- forward flow -->
    <path class="wire" d="M120,120 H136" /><path class="wire" d="M144,120 H160" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M260,120 H276" /><path class="wire" d="M284,120 H300" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M400,120 H416" /><path class="wire" d="M424,120 H440" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M540,120 H556" /><path class="wire" d="M564,120 H580" marker-end="url(#fig1-arrow)"/>
    <!-- forwarding from MEM and WB into EX -->
    <path class="wire" d="M510,150 V178 H370 V150" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M650,150 V200 H335 V150" marker-end="url(#fig1-arrow)"/>
    <text class="note" x="440" y="173" text-anchor="middle">forward from MEM</text>
    <text class="note" x="500" y="216" text-anchor="middle">forward from WB</text>
    <!-- redirect from EX to IF -->
    <path class="wire" d="M325,90 V40 H70 V90" marker-end="url(#fig1-arrow)"/>
    <text class="note" x="210" y="32" text-anchor="middle">redirect: taken branch, jump, trap, MRET, FENCE.I</text>
    <!-- stall reasons -->
    <text class="sub" x="210" y="80" text-anchor="middle">stall: load-use, CSR wait</text>
    <text class="sub" x="335" y="80" text-anchor="start">stall: MUL/DIV busy</text>
  </svg>
  </div>
  <figcaption>Figure 1 — Values reach EX from the register file or, when an older instruction has not written back yet, from MEM or WB. Only EX changes the fetch address; ID and EX are the only stages that stall.</figcaption>
</figure>

### 2.2 Lockstep with the golden model

The testbench prints one line per retired instruction, in the same commit-trace
format as your Lab 1 simulator. `tools/rtlsim.py` steps the golden model beside
your core and stops at the first line that differs, so a bug is reported at the
instruction where it first shows, not thousands of cycles later when a test
fails. The golden model in `golden/` is the reference solution to Lab 1.

The only values the two may disagree on are the ones a pipeline cannot share
with a functional simulator: a read of `cycle` or `mcycle` returns your core's
cycle count, and the checker accepts it.

### 2.3 What is given and what is yours

| Part | File | Status |
| --- | --- | --- |
| Pipeline registers, decoder, CSR file, exceptions, retire port | `rtl/core.sv` | Given |
| ALU and multiply/divide unit (the Lab 2 references) and register file | `rtl/alu.sv`, `rtl/muldiv.sv`, `rtl/regfile.sv` | Given |
| Next PC | `rtl/core.sv` | **Yours** |
| Immediate generator | `rtl/core.sv` | **Yours** |
| Hazard detection: load-use, CSR wait, stalls | `rtl/core.sv` | **Yours** |
| Forwarding | `rtl/core.sv` | **Yours** |
| Branch resolution and redirect | `rtl/core.sv` | **Yours** |
| Multiply/divide control | `rtl/core.sv` | **Yours** |
| Memory access: loads, stores, sign extension | `rtl/core.sv` | **Yours** |

Each part is a block that starts with `TODO(Lab 3)` and ends with
`END TODO(Lab 3)`. The comment at the top of each block is its specification.
The placeholder assignments inside a block let the design compile before you
start; replace them.

### 2.4 Interface

The testbench drives the core through these ports. Do not change them.

| Signal | Direction | Width | Description |
| --- | --- | --- | --- |
| `imem_addr` | output | 32 | Fetch address |
| `imem_rdata` | input | 32 | The instruction at `imem_addr`, in the same cycle |
| `dmem_req` | output | 1 | A load or store is in MEM |
| `dmem_we` | output | 1 | It is a store; memory is written at the clock edge |
| `dmem_size` | output | 2 | 0 byte, 1 halfword, 2 word |
| `dmem_addr` | output | 32 | Byte address |
| `dmem_wdata` | output | 32 | Store data, in the low bytes |
| `dmem_rdata` | input | 32 | The 4 bytes starting at `dmem_addr`, little endian, in the same cycle |
| `rvfi_*` | output | various | One retired instruction per cycle at most; the testbench writes the commit trace from it |

### 2.5 The agentic part

Every lab in this course has a graded part where you direct a coding agent and
then check its work. Here, the agent writes assembly test programs in
`verif/agent/`, at most 6, each retiring at most 3,000 instructions. A program
does not need to check its own results: it runs in lockstep with the golden
model, so it fails as soon as the core retires a wrong value. Its job is to
drive the core down a path a buggy pipeline gets wrong, such as a load
followed at once by an instruction that reads the loaded register through rs2.

Agents are good at writing assembly and poor at knowing which stage each
instruction is in. A program that puts one extra instruction between a
producer and its consumer tests WB forwarding instead of MEM forwarding, and a
"load-use" program with a filler instruction never stalls at all. Check each
program against the pipeline in section 2.1 before you trust it.

After the deadline the grader runs your programs on a correct core, where every
one must pass, and on 10 cores that each contain one bug, where at least one
program must fall out of lockstep.

## 3. Environment setup

### 3.1 Prerequisites

Python 3.11 or newer and Icarus Verilog 12, or the dev container, which has
every tool preinstalled. The RISC-V cross compiler is needed to assemble your
agent's programs and to generate new hazard programs.

### 3.2 Get your repository

Lab 3 is an individual lab: accept the assignment to get your own repository.
[Accept Lab 3 on Classroom 50](https://classroom50.org/CSCE-614-SP27/csce-614-sp27/assignments/lab-3/accept).

### 3.3 Open the dev container

Choose one:

- **GitHub Codespaces.** Open your repository on GitHub, then Code, Codespaces, Create codespace.
- **VS Code with Docker.** Clone the repository, install the Dev Containers extension, and choose Reopen in Container.
- **Native.** Install Python and Icarus Verilog.

### 3.4 Repository layout

| Path | What it is |
| --- | --- |
| `rtl/core.sv` | The pipeline. You complete its `TODO(Lab 3)` blocks. |
| `rtl/alu.sv`, `rtl/muldiv.sv`, `rtl/regfile.sv` | Given |
| `tb/tb_top.sv` | Testbench: 16 MiB of memory, the console, `tohost`, the commit trace |
| `golden/` | The golden model your core is checked against |
| `tools/rtlsim.py` | Builds the core and runs programs in lockstep |
| `tools/trace_diff.py` | Finds the first line where two commit traces differ |
| `tools/gen_pipeline.py` | Generates random hazard programs |
| `tests/isa/` | 51 riscv-tests programs, one per instruction |
| `tests/hazard/` | 10 random programs dense in hazards, with their assembly source |
| `tests/bench/` | `matmul`, `qsort`, `crc32`, `coremark` |
| `verif/agent/` | Your agent-written test programs: each `.S` and the `.elf` that `make agent` builds from it |
| `docs/agent-review.md` | What the agent got wrong, and how you found it |
| `AI_LOG.md` | Your record of AI tool use |

## 4. Walkthrough

### Part 1 — Run the starter

```bash
make test
```

The starter compiles, and every program fails at its first instruction:

```text
FAIL  rv32ui-p-add  ...  mismatch at retired instruction 1: golden '80000000 0500006f', yours 'xxxxxxxx xxxxxxxx trap=2'
```

Nothing writes the PC register yet, so the core fetches from an unknown
address; `x` is the simulator's unknown value. Two other messages you will meet:
`TIMEOUT: no instruction retired for 10000 cycles` means the pipeline has
deadlocked, usually a stall that never releases; `retired more than N
instructions without finishing` means the program went the wrong way and never
reached its end.

### Part 2 — Read one failure

Run a single program and keep its files:

```bash
make run P=tests/isa/rv32ui-p-add
```

The last column of the output says what went wrong: which instruction retired
with a different value from the golden model, which one the golden model
expected next, or that the program timed out. The commit trace and console
output are kept in `build/run/rv32ui-p-add/`.

### Part 3 — A suggested order

Each part unlocks the next, so work in this order and rerun `make test` after
each step:

1. Next PC and the immediate generator. Straight-line code with no hazards now runs.
2. Memory access. Loads and stores work when nothing depends on them too soon.
3. Forwarding, then hazard detection. Most riscv-tests now pass.
4. Branch resolution and redirect. Loops and calls work; all of `rv32ui` should pass.
5. The multiply/divide control. All of `rv32um` and the benchmarks.
6. `tests/hazard/`, which mixes every hazard, traps and CSR reads.

## 5. To-do

### Task 1 — Complete the core

Complete every `TODO(Lab 3)` block in `rtl/core.sv`.
`make test` must report **65 of 65 programs passed**: the 51 riscv-tests, the
10 hazard programs and the 4 benchmarks.

You may change anything in `rtl/` as long as the ports of `core` stay the same,
but keep the design choices in section 2.1: the performance check compares your
cycle counts with a core built that way.

### Task 2 — Pass programs you have not seen

The grader also runs hidden hazard programs, made by the same generator with a
different seed. Passing the public programs is necessary but not sufficient.
Generate more of your own and run them:

```bash
make hazard SEED=7
```

Each seed gives 10 new programs in `build/hazard/`. This needs the RISC-V
cross compiler, which is in the dev container.

### Task 3 — Direct an agent to test the pipeline

1. **Programs.** Have a coding agent write test programs in `verif/agent/`:
   at most 6 `.S` files, each retiring at most 3,000 instructions, built from
   `verif/agent/example.S`. Aim them at the hazards in section 2.1: forwarding
   from MEM and from WB on each operand, load-use stalls, branches of every
   kind, jumps and their links, loads and stores of every size. Run
   `make agent`, which assembles each program and runs it in lockstep, and
   commit both the `.S` and the `.elf` files.
2. **Check them.** For each program, convince yourself that it reaches the
   case it is meant to test. The surest way is to break that case in a copy of
   your core and see the program fail.
3. **Review.** In `docs/agent-review.md`, describe one thing the agent got
   wrong: what it produced, how you found it, and what you changed. Each of the
   three answers needs at least 15 words.
4. **Log.** Record each substantial use of an AI tool in `AI_LOG.md`, at least
   two entries besides the example.

You may use any AI tool for Tasks 1 and 2 as well, as long as you log it. You
must be able to explain any line of your core without a device; the in-class
checks in section 8 test exactly that.

### Grading

| Points | For |
| --- | --- |
| 25 | Task 1, riscv-tests in lockstep (proportional) |
| 15 | Task 1, the four benchmarks in lockstep |
| 25 | Task 2, hidden hazard programs in lockstep (proportional) |
| 10 | Task 1, performance: each benchmark that passes and takes at most 15% more cycles than the reference core earns its share |
| 5 | Task 3, your programs pass on a correct core and catch at least one buggy core |
| 10 | Task 3, your programs catch each of the 10 buggy cores (proportional) |
| 5 | Task 3, `docs/agent-review.md` describes an agent error |
| 5 | Task 3, `AI_LOG.md` has at least two entries besides the example |

The autograder scores all 100 points. It builds your `rtl/` with its own
testbench and its own copies of the programs, so changes to the testbench or
tools do not affect your score. The hidden programs and the agent-program rows
are scored after the deadline, when every submission is regraded. Staff review
every submission and may adjust a score that does not reflect the work.

## 6. Deliverables

Commit and push all of your changes to your repository. It must contain:

| # | Path | Description |
| --- | --- | --- |
| 1 | `rtl/core.sv` | The completed pipeline |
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

## 8. In-class checks

In-class activities may check this lab. Each is done individually and without AI tools. They ask about your own core, for example how many cycles it
takes on a short program, or what changes if one of its forwarding paths is
removed.

Your Lab 3 grade is your lab score multiplied by min(1, A ÷ 70%), where A is
your average score on this lab's in-class activities. With an average of 70% or
more you keep your full lab score.
