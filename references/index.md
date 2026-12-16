---
layout: home
title: References
heading: "References"
description: "Specifications, tools and the platform used by every CSCE 614 lab."
---

## Specifications

- [RISC-V ratified specifications](https://docs.riscv.org/reference/home/index.html):
  the Unprivileged ISA (RV32I and the "M" extension) is the authority for every lab.
- Hennessy and Patterson, *Computer Architecture: A Quantitative Approach*, 7th edition.

## Tools

| Tool | Used for |
| --- | --- |
| Icarus Verilog | Simulating SystemVerilog with cocotb |
| Verilator | Fast simulation of the full core, from Lab 2 |
| cocotb | Python testbenches |
| Yosys | Synthesis for area and logic depth |
| `riscv64-unknown-elf-gcc` | Building test programs for RV32IM |

All of them are preinstalled in the dev container in every lab repository.

## The platform

Every program runs on the same small platform, in the golden model and in your
RTL testbench.

| Address | What it is |
| --- | --- |
| `0x80000000` | Start of RAM (16 MiB). Programs are linked and start here. |
| `0x10000000` | Console. Storing a byte here prints it. |
| `tohost` | Ending a program: storing 1 means pass; storing `(n << 1) + 1` means it failed with code `n`. |

`rdcycle` and `rdinstret` work. The golden model implements machine mode only:
`ecall`, `ebreak`, `mret` and the CSR instructions.

## Commit trace format

One line per retired instruction: the PC and the instruction word, then
`xN=VALUE` if it wrote a register, then `ld[ADDR]=VALUE` or `st[ADDR]=VALUE` if
it accessed memory, or `trap=CAUSE` if it trapped. Numbers are 8-digit
hexadecimal, except `N` and `CAUSE`, which are decimal.

```text
80000010 00001297 x5=80001010
80000058 0002a303 x6=00000005 ld[80001000]=00000005
800000a4 00b52023 st[80002000]=0000002a
```

Writes to `x0` are not shown. For a load, the value after `ld[...]` is the raw
memory value before sign extension. `tools/trace_diff.py` reports the first
line where two traces differ: from Lab 2 on, that line is where debugging starts.
