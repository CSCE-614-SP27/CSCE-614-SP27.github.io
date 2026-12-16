---
title: The platform
parent: The project
nav_order: 9
---

# The platform and the commit trace

Every program in this course runs on the same small platform, in the golden model and in your RTL testbench.
{: .fs-5 .fw-300 }

## Memory map

| Address | What it is |
| --- | --- |
| `0x80000000` | Start of RAM (16 MiB). Programs are linked here and start here. |
| `0x10000000` | Console. Storing a byte here prints it. |
| `tohost` (a symbol in each program) | Ending a program: storing 1 means pass; storing `(n << 1) | 1` means it failed with code `n`. |

`rdcycle` and `rdinstret` work. The golden model implements machine mode only: `ecall`, `ebreak`, `mret` and the CSR instructions.

## Commit trace format

One line per retired instruction: the PC and the instruction word, then `xN=VALUE` if it wrote a register, then `ld[ADDR]=VALUE` or `st[ADDR]=VALUE` if it accessed memory, or `trap=CAUSE` if it trapped. Numbers are 8-digit hexadecimal, except `N` and `CAUSE`, which are decimal.

```
80000010 00001297 x5=80001010
80000058 0002a303 x6=00000005 ld[80001000]=00000005
800000a4 00b52023 st[80002000]=0000002a
```

Writes to `x0` are not shown. For a load, the value after `ld[...]` is the raw memory value before sign extension; the register value is what was written to `rd`.

`tools/trace_diff.py` reports the first line where two traces differ. From M1 on, that line is where you start debugging.
