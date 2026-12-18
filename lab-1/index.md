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

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 1, how the golden model checks a core (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 250" role="img" aria-labelledby="l1a-title l1a-desc">
    <title id="l1a-title">The golden model and your core run the same program and their commit traces are compared</title>
    <desc id="l1a-desc">On the left, one box labelled program ELF. Two arrows leave it. The upper arrow goes to a box labelled golden model, golden/rv32sim.py, this lab, which writes a box labelled golden.log. The lower arrow goes to a box labelled your core, RTL from Lab 2 on, which writes a box labelled dut.log. Both logs feed a box on the right labelled tools/trace_diff.py, whose output reads: first mismatch at retired instruction n.</desc>
    <defs>
      <marker id="l1a-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <rect class="mod" x="20" y="95" width="110" height="60" rx="6"/>
    <text class="mod-name" x="75.0" y="122.0" text-anchor="middle">program</text>
    <text class="sub" x="75.0" y="140.0" text-anchor="middle">ELF</text>
    <rect class="mod" x="200" y="20" width="170" height="70" rx="6"/>
    <text class="mod-name" x="285.0" y="52.0" text-anchor="middle">golden model</text>
    <text class="sub" x="285.0" y="70.0" text-anchor="middle">golden/rv32sim.py</text>
    <text class="sub" x="285.0" y="84.0" text-anchor="middle">this lab</text>
    <rect class="mod" x="200" y="160" width="170" height="70" rx="6"/>
    <text class="mod-name" x="285.0" y="192.0" text-anchor="middle">your core</text>
    <text class="sub" x="285.0" y="210.0" text-anchor="middle">RTL, from Lab 2 on</text>
    <text class="sub" x="285.0" y="224.0" text-anchor="middle"></text>
    <rect class="field f-index" x="410" y="30" width="110" height="50" rx="6"/>
    <text class="port" x="465.0" y="60.0" text-anchor="middle">golden.log</text>
    <rect class="field f-index" x="410" y="170" width="110" height="50" rx="6"/>
    <text class="port" x="465.0" y="200.0" text-anchor="middle">dut.log</text>
    <rect class="mod" x="560" y="90" width="145" height="70" rx="6"/>
    <text class="mod-name" x="632.5" y="122.0" text-anchor="middle">trace_diff.py</text>
    <text class="sub" x="632.5" y="140.0" text-anchor="middle">first mismatch at</text>
    <text class="sub" x="632.5" y="154.0" text-anchor="middle">instruction n</text>
    <path class="wire" d="M130,115 H165 V55 H200" marker-end="url(#l1a-arrow)"/>
    <path class="wire" d="M130,135 H165 V195 H200" marker-end="url(#l1a-arrow)"/>
    <path class="wire" d="M370,55 H410" marker-end="url(#l1a-arrow)"/>
    <path class="wire" d="M370,195 H410" marker-end="url(#l1a-arrow)"/>
    <path class="wire" d="M520,55 H540 V115 H560" marker-end="url(#l1a-arrow)"/>
    <path class="wire" d="M520,195 H540 V135 H560" marker-end="url(#l1a-arrow)"/>
    <text class="note" x="465" y="105" text-anchor="middle">commit traces</text>
    <text class="note" x="465" y="150" text-anchor="middle">one line per instruction</text>
  </svg>
  </div>
  <figcaption>Figure 1 — The golden model is the reference every later lab is checked against: the same program runs on both, and trace_diff.py names the first retired instruction where the two commit traces disagree.</figcaption>
</figure>

### 2.2 The platform

Programs are linked at `0x80000000`, print by storing bytes to `0x10000000`,
and end by writing to the `tohost` symbol. The commit trace prints one line per
retired instruction. Both are specified in the [Lab Setup and Submission Guide](../lab-guide/#14-the-platform).

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 2, the fields of a commit-trace line (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 170" role="img" aria-labelledby="l1b-title l1b-desc">
    <title id="l1b-title">The fields of one commit-trace line</title>
    <desc id="l1b-desc">A trace line in monospace: 80002014 00012703 x14=00ff00ff ld[80003000]=00ff00ff. Brackets under it name each part: 80002014 is the pc, 00012703 the instruction word, x14=00ff00ff the destination register and the value written, and ld[80003000]=00ff00ff the memory access, its address and the value loaded. A note says a store prints st instead of ld, an instruction that writes no register prints no x field, and a trap prints trap=cause after the instruction word.</desc>
    <defs>
      <marker id="l1b-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <text class="eq" x="30" y="50" text-anchor="start">80002014</text>
    <path class="brace" d="M30.0,60 V68 H106.8 V60"/>
    <text class="note" x="68.4" y="88" text-anchor="middle">pc</text>
    <text class="eq" x="126.0" y="50" text-anchor="start">00012703</text>
    <path class="brace" d="M126.0,60 V68 H202.8 V60"/>
    <text class="note" x="164.4" y="88" text-anchor="middle">instruction</text>
    <text class="eq" x="222.0" y="50" text-anchor="start">x14=00ff00ff</text>
    <path class="brace" d="M222.0,60 V68 H337.2 V60"/>
    <text class="note" x="279.6" y="88" text-anchor="middle">rd = value written</text>
    <text class="eq" x="356.4" y="50" text-anchor="start">ld[80003000]=00ff00ff</text>
    <path class="brace" d="M356.4,60 V68 H558.0 V60"/>
    <text class="note" x="457.2" y="88" text-anchor="middle">load: [address] = value</text>
    <text class="note" x="30" y="130" text-anchor="start">A store prints st[address]=value. An instruction that writes no register has no x field.</text>
    <text class="note" x="30" y="150" text-anchor="start">A trap prints trap=cause after the instruction word, and nothing else.</text>
  </svg>
  </div>
  <figcaption>Figure 2 — Each retired instruction prints the pc and the instruction word, then only what it changed: the register it wrote and any memory it loaded or stored. This is the line trace_diff.py compares.</figcaption>
</figure>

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

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 3, the RV32I instruction formats (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 330" role="img" aria-labelledby="l1c-title l1c-desc">
    <title id="l1c-title">The six RV32I instruction formats and where each immediate&#x27;s bits sit</title>
    <desc id="l1c-desc">Six rows, one per format, each a 32-bit word drawn with bit 31 on the left and bit 0 on the right. R: funct7 in bits 31 to 25, rs2 24 to 20, rs1 19 to 15, funct3 14 to 12, rd 11 to 7, opcode 6 to 0. I: imm[11:0] in bits 31 to 20, then rs1, funct3, rd, opcode. S: imm[11:5] in bits 31 to 25, rs2, rs1, funct3, imm[4:0] in bits 11 to 7, opcode. B: imm[12|10:5] in bits 31 to 25, rs2, rs1, funct3, imm[4:1|11] in bits 11 to 7, opcode. U: imm[31:12] in bits 31 to 12, rd, opcode. J: imm[20|10:1|11|19:12] in bits 31 to 12, rd, opcode.</desc>
    <defs>
      <marker id="l1c-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <text class="mod-name" x="30" y="42" text-anchor="middle">R</text>
    <rect class="field f-offset" x="60" y="22" width="140" height="30" rx="0"/>
    <text class="port" x="130.0" y="41.0" text-anchor="middle">funct7</text>
    <text class="bit" x="62" y="18" text-anchor="start">31</text>
    <text class="bit" x="198" y="18" text-anchor="end">25</text>
    <rect class="field f-index" x="200" y="22" width="100" height="30" rx="0"/>
    <text class="port" x="250.0" y="41.0" text-anchor="middle">rs2</text>
    <text class="bit" x="202" y="18" text-anchor="start">24</text>
    <text class="bit" x="298" y="18" text-anchor="end">20</text>
    <rect class="field f-index" x="300" y="22" width="100" height="30" rx="0"/>
    <text class="port" x="350.0" y="41.0" text-anchor="middle">rs1</text>
    <text class="bit" x="302" y="18" text-anchor="start">19</text>
    <text class="bit" x="398" y="18" text-anchor="end">15</text>
    <rect class="field f-offset" x="400" y="22" width="60" height="30" rx="0"/>
    <text class="port" x="430.0" y="41.0" text-anchor="middle">funct3</text>
    <text class="bit" x="402" y="18" text-anchor="start">14</text>
    <text class="bit" x="458" y="18" text-anchor="end">12</text>
    <rect class="field f-index" x="460" y="22" width="100" height="30" rx="0"/>
    <text class="port" x="510.0" y="41.0" text-anchor="middle">rd</text>
    <text class="bit" x="462" y="18" text-anchor="start">11</text>
    <text class="bit" x="558" y="18" text-anchor="end">7</text>
    <rect class="mod" x="560" y="22" width="140" height="30" rx="0"/>
    <text class="port" x="630.0" y="41.0" text-anchor="middle">opcode</text>
    <text class="bit" x="562" y="18" text-anchor="start">6</text>
    <text class="bit" x="698" y="18" text-anchor="end">0</text>
    <text class="mod-name" x="30" y="94" text-anchor="middle">I</text>
    <rect class="field f-tag" x="60" y="74" width="240" height="30" rx="0"/>
    <text class="port" x="180.0" y="93.0" text-anchor="middle">imm[11:0]</text>
    <text class="bit" x="62" y="70" text-anchor="start">31</text>
    <text class="bit" x="298" y="70" text-anchor="end">20</text>
    <rect class="field f-index" x="300" y="74" width="100" height="30" rx="0"/>
    <text class="port" x="350.0" y="93.0" text-anchor="middle">rs1</text>
    <text class="bit" x="302" y="70" text-anchor="start">19</text>
    <text class="bit" x="398" y="70" text-anchor="end">15</text>
    <rect class="field f-offset" x="400" y="74" width="60" height="30" rx="0"/>
    <text class="port" x="430.0" y="93.0" text-anchor="middle">funct3</text>
    <text class="bit" x="402" y="70" text-anchor="start">14</text>
    <text class="bit" x="458" y="70" text-anchor="end">12</text>
    <rect class="field f-index" x="460" y="74" width="100" height="30" rx="0"/>
    <text class="port" x="510.0" y="93.0" text-anchor="middle">rd</text>
    <text class="bit" x="462" y="70" text-anchor="start">11</text>
    <text class="bit" x="558" y="70" text-anchor="end">7</text>
    <rect class="mod" x="560" y="74" width="140" height="30" rx="0"/>
    <text class="port" x="630.0" y="93.0" text-anchor="middle">opcode</text>
    <text class="bit" x="562" y="70" text-anchor="start">6</text>
    <text class="bit" x="698" y="70" text-anchor="end">0</text>
    <text class="mod-name" x="30" y="146" text-anchor="middle">S</text>
    <rect class="field f-tag" x="60" y="126" width="140" height="30" rx="0"/>
    <text class="port" x="130.0" y="145.0" text-anchor="middle">imm[11:5]</text>
    <text class="bit" x="62" y="122" text-anchor="start">31</text>
    <text class="bit" x="198" y="122" text-anchor="end">25</text>
    <rect class="field f-index" x="200" y="126" width="100" height="30" rx="0"/>
    <text class="port" x="250.0" y="145.0" text-anchor="middle">rs2</text>
    <text class="bit" x="202" y="122" text-anchor="start">24</text>
    <text class="bit" x="298" y="122" text-anchor="end">20</text>
    <rect class="field f-index" x="300" y="126" width="100" height="30" rx="0"/>
    <text class="port" x="350.0" y="145.0" text-anchor="middle">rs1</text>
    <text class="bit" x="302" y="122" text-anchor="start">19</text>
    <text class="bit" x="398" y="122" text-anchor="end">15</text>
    <rect class="field f-offset" x="400" y="126" width="60" height="30" rx="0"/>
    <text class="port" x="430.0" y="145.0" text-anchor="middle">funct3</text>
    <text class="bit" x="402" y="122" text-anchor="start">14</text>
    <text class="bit" x="458" y="122" text-anchor="end">12</text>
    <rect class="field f-tag" x="460" y="126" width="100" height="30" rx="0"/>
    <text class="port" x="510.0" y="145.0" text-anchor="middle">imm[4:0]</text>
    <text class="bit" x="462" y="122" text-anchor="start">11</text>
    <text class="bit" x="558" y="122" text-anchor="end">7</text>
    <rect class="mod" x="560" y="126" width="140" height="30" rx="0"/>
    <text class="port" x="630.0" y="145.0" text-anchor="middle">opcode</text>
    <text class="bit" x="562" y="122" text-anchor="start">6</text>
    <text class="bit" x="698" y="122" text-anchor="end">0</text>
    <text class="mod-name" x="30" y="198" text-anchor="middle">B</text>
    <rect class="field f-tag" x="60" y="178" width="140" height="30" rx="0"/>
    <text class="port" x="130.0" y="197.0" text-anchor="middle">imm[12|10:5]</text>
    <text class="bit" x="62" y="174" text-anchor="start">31</text>
    <text class="bit" x="198" y="174" text-anchor="end">25</text>
    <rect class="field f-index" x="200" y="178" width="100" height="30" rx="0"/>
    <text class="port" x="250.0" y="197.0" text-anchor="middle">rs2</text>
    <text class="bit" x="202" y="174" text-anchor="start">24</text>
    <text class="bit" x="298" y="174" text-anchor="end">20</text>
    <rect class="field f-index" x="300" y="178" width="100" height="30" rx="0"/>
    <text class="port" x="350.0" y="197.0" text-anchor="middle">rs1</text>
    <text class="bit" x="302" y="174" text-anchor="start">19</text>
    <text class="bit" x="398" y="174" text-anchor="end">15</text>
    <rect class="field f-offset" x="400" y="178" width="60" height="30" rx="0"/>
    <text class="port" x="430.0" y="197.0" text-anchor="middle">funct3</text>
    <text class="bit" x="402" y="174" text-anchor="start">14</text>
    <text class="bit" x="458" y="174" text-anchor="end">12</text>
    <rect class="field f-tag" x="460" y="178" width="100" height="30" rx="0"/>
    <text class="port" x="510.0" y="197.0" text-anchor="middle">imm[4:1|11]</text>
    <text class="bit" x="462" y="174" text-anchor="start">11</text>
    <text class="bit" x="558" y="174" text-anchor="end">7</text>
    <rect class="mod" x="560" y="178" width="140" height="30" rx="0"/>
    <text class="port" x="630.0" y="197.0" text-anchor="middle">opcode</text>
    <text class="bit" x="562" y="174" text-anchor="start">6</text>
    <text class="bit" x="698" y="174" text-anchor="end">0</text>
    <text class="mod-name" x="30" y="250" text-anchor="middle">U</text>
    <rect class="field f-tag" x="60" y="230" width="400" height="30" rx="0"/>
    <text class="port" x="260.0" y="249.0" text-anchor="middle">imm[31:12]</text>
    <text class="bit" x="62" y="226" text-anchor="start">31</text>
    <text class="bit" x="458" y="226" text-anchor="end">12</text>
    <rect class="field f-index" x="460" y="230" width="100" height="30" rx="0"/>
    <text class="port" x="510.0" y="249.0" text-anchor="middle">rd</text>
    <text class="bit" x="462" y="226" text-anchor="start">11</text>
    <text class="bit" x="558" y="226" text-anchor="end">7</text>
    <rect class="mod" x="560" y="230" width="140" height="30" rx="0"/>
    <text class="port" x="630.0" y="249.0" text-anchor="middle">opcode</text>
    <text class="bit" x="562" y="226" text-anchor="start">6</text>
    <text class="bit" x="698" y="226" text-anchor="end">0</text>
    <text class="mod-name" x="30" y="302" text-anchor="middle">J</text>
    <rect class="field f-tag" x="60" y="282" width="400" height="30" rx="0"/>
    <text class="port" x="260.0" y="301.0" text-anchor="middle">imm[20|10:1|11|19:12]</text>
    <text class="bit" x="62" y="278" text-anchor="start">31</text>
    <text class="bit" x="458" y="278" text-anchor="end">12</text>
    <rect class="field f-index" x="460" y="282" width="100" height="30" rx="0"/>
    <text class="port" x="510.0" y="301.0" text-anchor="middle">rd</text>
    <text class="bit" x="462" y="278" text-anchor="start">11</text>
    <text class="bit" x="558" y="278" text-anchor="end">7</text>
    <rect class="mod" x="560" y="282" width="140" height="30" rx="0"/>
    <text class="port" x="630.0" y="301.0" text-anchor="middle">opcode</text>
    <text class="bit" x="562" y="278" text-anchor="start">6</text>
    <text class="bit" x="698" y="278" text-anchor="end">0</text>
  </svg>
  </div>
  <figcaption>Figure 3 — rs1, rs2 and rd sit in the same bits in every format, so they can be read before the format is known; only the immediate moves. B and J scramble theirs and never store bit 0, which is always zero. The sign bit is always bit 31. Field shading is decorative: every field is named.</figcaption>
</figure>

### Task 2 — Count hazard events

Extend the simulator at the `TODO(Lab 1 Task 2)` hook so that `--stats` also counts:

1. **Load-use pairs:** a load immediately followed by an instruction that reads the loaded register. Write the helper `sources(insn)` for this. Count them as `events["load-use pair"]`.
2. **Taken control transfers:** taken branches plus all jumps. Count them as `events["taken control transfer"]`.

`make stats` prints them for the four benchmarks. These are the events that
stall the pipeline you build in Lab 3; you will meet the numbers again there.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 4, the two hazard events Task 2 counts (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 720 250" role="img" aria-labelledby="l1d-title l1d-desc">
    <title id="l1d-title">Which instruction pairs count as a load-use pair, and what counts as a taken control transfer</title>
    <desc id="l1d-desc">Left panel, load-use pair: lw x14, 0(x2) followed directly by add x15, x14, x1 is marked counted, because the add reads x14, the register the load wrote. Below it, lw x14, 0(x2), then addi x5, x5, 1, then add x15, x14, x1 is marked not counted, because an instruction sits between them. Right panel, taken control transfer: a beq that is taken is counted, a beq that falls through is not, and jal and jalr are always counted.</desc>
    <defs>
      <marker id="l1d-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <text class="name" x="20" y="26" text-anchor="start">load-use pair</text>
    <rect class="field f-tag" x="20" y="40" width="320" height="56" rx="6"/>
    <text class="eq" x="32" y="62" text-anchor="start">lw   x14, 0(x2)</text>
    <text class="eq" x="32" y="84" text-anchor="start">add  x15, x14, x1</text>
    <text class="port" x="330" y="73" text-anchor="end">counted</text>
    <rect class="mod" x="20" y="110" width="320" height="78" rx="6"/>
    <text class="eq" x="32" y="132" text-anchor="start">lw   x14, 0(x2)</text>
    <text class="eq" x="32" y="154" text-anchor="start">addi x5, x5, 1</text>
    <text class="eq" x="32" y="176" text-anchor="start">add  x15, x14, x1</text>
    <text class="port" x="330" y="154" text-anchor="end">not counted</text>
    <text class="note" x="20" y="214" text-anchor="start">The reader must be the very next instruction.</text>
    <text class="name" x="380" y="26" text-anchor="start">taken control transfer</text>
    <rect class="field f-tag" x="380" y="40" width="320" height="30" rx="6"/>
    <text class="eq" x="392" y="60" text-anchor="start">beq, taken</text>
    <text class="port" x="690" y="60" text-anchor="end">counted</text>
    <rect class="mod" x="380" y="78" width="320" height="30" rx="6"/>
    <text class="eq" x="392" y="98" text-anchor="start">beq, not taken</text>
    <text class="port" x="690" y="98" text-anchor="end">not counted</text>
    <rect class="field f-tag" x="380" y="116" width="320" height="30" rx="6"/>
    <text class="eq" x="392" y="136" text-anchor="start">jal</text>
    <text class="port" x="690" y="136" text-anchor="end">counted</text>
    <rect class="field f-tag" x="380" y="154" width="320" height="30" rx="6"/>
    <text class="eq" x="392" y="174" text-anchor="start">jalr</text>
    <text class="port" x="690" y="174" text-anchor="end">counted</text>
    <text class="note" x="380" y="214" text-anchor="start">Jumps always count; branches when taken.</text>
  </svg>
  </div>
  <figcaption>Figure 4 — Both events are defined on consecutive retired instructions, exactly as the pipeline of Lab 3 will see them: a load-use pair needs the reader immediately after the load, and every jump counts while a branch counts only when taken.</figcaption>
</figure>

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

