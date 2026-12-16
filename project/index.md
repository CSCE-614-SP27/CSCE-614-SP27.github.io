---
title: The project
nav_order: 5
has_children: true
permalink: /project/
---

# The project: an out-of-order RISC-V core

Your team designs, verifies and measures one processor all semester. Every milestone adds the hardware the lectures just explained, and must keep passing every earlier test.
{: .fs-5 .fw-300 }

| Milestone | Weeks | What you build | What you measure |
| --- | --- | --- | --- |
| [M0 Golden model](m0) | 1–2 | RV32IM instruction-set simulator; SystemVerilog ALU (individual) | Instruction mix, hazard events |
| M1 In-order pipeline | 3–5 | 5-stage RV32IM pipeline with forwarding and an iterative multiplier, run in lockstep with the golden model | CPI by stall cause; clock period and area |
| M2 Caches and prediction | 6–7 | Instruction and data caches; BTB and gshare | Miss rate, AMAT, mispredictions per 1,000 instructions |
| M3 Out-of-order core | 8–12 | 2-wide R10K-style core: renaming, reorder buffer, reservation stations, recovery, load/store queue, non-blocking data cache | IPC; sensitivity to structure sizes |
| M4 Extension and contest | 13–16 | A research-grade extension; contest on hidden benchmarks; 6-page paper; design review | Speedup, area, energy |

Handouts for M1 to M4 appear here as each milestone opens.

## How every milestone is checked

- **Golden model.** Your RTL writes a commit trace, one line per retired instruction, and the testbench compares it with the golden model's. See [the platform](platform).
- **Continuous integration.** Every push runs the full test suite in GitHub Actions. A milestone counts only when CI is green.
- **Real numbers.** Performance is cycles × clock period, with the clock period from synthesis, not CPI alone.
