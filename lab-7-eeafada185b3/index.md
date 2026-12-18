---
layout: lab
title: "Lab 7 — The Out-of-Order Core"
lab_number: 7
lab_title: "The Out-of-Order Core"
course: "CSCE 614 · Computer Architecture"
term: "Spring 2027"
instructor: "David Kebo Houngninou"
released: "Tuesday, March 9, 2027, 9:15 AM CT"
due: "Monday, March 29, 2027, 11:59 PM CT"
released_short: "Tue Mar 9, 2027"
due_short: "Mon Mar 29, 2027, 11:59 PM CT"
published: true
listed: false
description: "Individual lab: write the reorder buffer and the issue queue that turn the renamed core into a two-wide out-of-order processor, and direct a coding agent to write test programs that catch reorder-buffer and issue-queue bugs."
---

<nav class="toc" aria-labelledby="toc-heading" markdown="1">
## On this page
{: #toc-heading .toc__heading .no_toc}

1. TOC
{:toc}
</nav>

## 1. Objectives

By the end of this lab you will be able to:

1. Keep instructions in program order in a reorder buffer while they execute out of order, and commit them in order, two per cycle.
2. Decide when a second instruction may commit beside the first, and why an instruction that traps or redirects fetch must commit alone or last.
3. Wake up and select ready instructions from an issue queue, oldest first, across three kinds of functional unit.
4. Measure how much instruction-level parallelism an out-of-order core finds on real programs, and what limits it.
5. Direct a coding agent to write test programs that reach the corner cases of out-of-order commit and issue, and check that they do.

## 2. Background

### 2.1 What changes from Lab 6

In Lab 6 you built the rename unit on its own, driven by a unit testbench. In
this lab it sits inside a complete two-wide out-of-order core. The core
fetches, renames and commits **two instructions per cycle**, and executes them
**out of order**: an instruction runs as soon as its operands are ready,
whatever is still waiting ahead of it.

Instructions still leave the core in program order. The reorder buffer holds
every instruction from rename to commit, so a trap or a mispredicted branch is
handled when it reaches the head, and the golden model sees the same sequence
of retired instructions as before. The caches and the predictor are the
reference designs of Labs 4 and 5, and main memory still has a 20-cycle
latency.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 1, the out-of-order core (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 740 215" role="img" aria-labelledby="fig1-title fig1-desc">
    <title id="fig1-title">The out-of-order core: five stages around the two structures you write</title>
    <desc id="fig1-desc">Five stage boxes in a row from left to right: F fetch, D rename, S select, X execute, C commit, joined by arrows. An arrow labelled flush and redirect at commit goes from C back over the top to F. Under D is a plain box labelled rename, given. Under S is a shaded box labelled issue queue, 16 entries, yours. Under X is a plain box labelled load/store queue, placeholder, with a two-way arrow to a box on its right labelled D-cache. Along the bottom, from under D to under C, is a long shaded box labelled reorder buffer, 32 entries, yours, with an arrow up into C.</desc>
    <defs>
      <marker id="fig1-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <rect class="mod" x="20" y="40" width="100" height="44" rx="6"/>
    <text class="mod-name" x="70" y="67" text-anchor="middle">F fetch</text>
    <rect class="mod" x="160" y="40" width="110" height="44" rx="6"/>
    <text class="mod-name" x="215" y="67" text-anchor="middle">D rename</text>
    <rect class="mod" x="310" y="40" width="100" height="44" rx="6"/>
    <text class="mod-name" x="360" y="67" text-anchor="middle">S select</text>
    <rect class="mod" x="450" y="40" width="100" height="44" rx="6"/>
    <text class="mod-name" x="500" y="67" text-anchor="middle">X execute</text>
    <rect class="mod" x="590" y="40" width="130" height="44" rx="6"/>
    <text class="mod-name" x="655" y="67" text-anchor="middle">C commit</text>
    <path class="wire" d="M120,62 H160" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M270,62 H310" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M410,62 H450" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M550,62 H590" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M655,40 V18 H70 V40" marker-end="url(#fig1-arrow)"/>
    <text class="note" x="362" y="13" text-anchor="middle">flush and redirect at commit</text>
    <rect class="mod" x="160" y="100" width="110" height="48" rx="6"/>
    <text class="port" x="215" y="120" text-anchor="middle">rename</text>
    <text class="sub" x="215" y="138" text-anchor="middle">given (Lab 6)</text>
    <rect class="field f-tag" x="290" y="100" width="140" height="48"/>
    <text class="port" x="360" y="120" text-anchor="middle">issue queue</text>
    <text class="sub" x="360" y="138" text-anchor="middle">16 entries, yours</text>
    <rect class="mod" x="440" y="100" width="130" height="48" rx="6"/>
    <text class="port" x="505" y="120" text-anchor="middle">load/store queue</text>
    <text class="sub" x="505" y="138" text-anchor="middle">placeholder (Lab 8)</text>
    <rect class="mod" x="600" y="104" width="78" height="40" rx="6"/>
    <text class="mod-name" x="639" y="129" text-anchor="middle">D-cache</text>
    <path class="wire" d="M570,124 H600" marker-start="url(#fig1-arrow)" marker-end="url(#fig1-arrow)"/>
    <rect class="field f-tag" x="160" y="164" width="560" height="40"/>
    <text class="port" x="440" y="181" text-anchor="middle">reorder buffer</text>
    <text class="sub" x="440" y="197" text-anchor="middle">32 entries, yours</text>
    <path class="wire" d="M700,164 V84" marker-end="url(#fig1-arrow)"/>
  </svg>
  </div>
  <figcaption>Figure 1 — The two shaded structures are yours; everything they connect to is given. Instructions enter the reorder buffer in order at D and leave it in order at C, whatever order they execute in between.</figcaption>
</figure>

### 2.2 The specification

| Part | Specification |
| --- | --- |
| Width | fetch, rename, dispatch and commit two instructions per cycle |
| Physical registers | 64; p0 is the constant zero (the Lab 6 rename unit) |
| Reorder buffer | 32 entries; commits up to two complete instructions per cycle from the head |
| Issue queue | 16 entries, unified; each cycle selects the two oldest ready ALU instructions, the oldest ready multiply/divide (when the unit is free) and the oldest ready load or store |
| Load/store queue | a given placeholder: one memory access at a time, in program order (you write the real queue in Lab 8) |
| Recovery | at commit: a mispredicted branch or jump, a trap, MRET or FENCE.I flushes every younger instruction and restores the map from the committed map |
| System instructions | CSR accesses, ECALL, EBREAK, MRET, FENCE.I: dispatched alone into an empty reorder buffer and executed at commit |
| Caches, predictor, memory | the Lab 4 caches (the I-cache returns two instructions per cycle) and the Lab 5 predictor with a second lookup port; 20-cycle memory |

The comment at the top of `rtl/rob.sv` and `rtl/issueq.sv` is the full
specification of each module: its ports, its timing and the order in which it
does things. `rtl/core.sv` shows how they are used.

### 2.3 The reorder buffer

The reorder buffer is a circular queue of 32 entries. At dispatch, each
instruction gets the entry at the tail; when it finishes executing, a
completion port marks its entry complete and records whether it traps and
whether fetch went the wrong way after it. At commit, the core retires
complete entries from the head.

The commit rule is where the interesting cases are. The head commits when it
is complete. The entry after it commits in the same cycle only when it is
also complete, **neither entry traps**, and the head does not redirect fetch.
(System instructions are dispatched one at a time and wait for the buffer to
drain, so they never share a commit cycle; the given core takes care of that.) The core takes a trap
only from the first commit slot, so a trapping instruction always commits
alone; an instruction behind a mispredicted branch is on the wrong path and
must never commit. A flush empties the buffer in the same cycle as the commit
that causes it.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 2, the reorder buffer as a ring (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 700 190" role="img" aria-labelledby="l7a-title l7a-desc">
    <title id="l7a-title">The reorder buffer: 32 entries in a circular buffer with a head and a tail</title>
    <desc id="l7a-desc">A row of 32 numbered entries, 0 to 31. Entries 5 to 11 are occupied and shaded; entries 5, 6, 8 and 9 are marked C for complete. An arrow labelled head points at entry 5 and one labelled tail points at entry 12, the first free entry. Notes say dispatch allocates at tail and tail plus 1, commit retires from head and head plus 1, and each entry records complete, exc, cause, redirect and solo.</desc>
    <defs>
      <marker id="l7a-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <rect class="mod" x="30" y="60" width="20" height="30" rx="0"/>
    <text class="bit" x="40.0" y="106" text-anchor="middle">0</text>
    <rect class="mod" x="50" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="70" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="90" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="110" y="60" width="20" height="30" rx="0"/>
    <text class="bit" x="120.0" y="106" text-anchor="middle">4</text>
    <rect class="field f-index" x="130" y="60" width="20" height="30" rx="0"/>
    <text class="port" x="140.0" y="80" text-anchor="middle">C</text>
    <text class="bit" x="140.0" y="106" text-anchor="middle">5</text>
    <rect class="field f-index" x="150" y="60" width="20" height="30" rx="0"/>
    <text class="port" x="160.0" y="80" text-anchor="middle">C</text>
    <rect class="field f-index" x="170" y="60" width="20" height="30" rx="0"/>
    <rect class="field f-index" x="190" y="60" width="20" height="30" rx="0"/>
    <text class="port" x="200.0" y="80" text-anchor="middle">C</text>
    <text class="bit" x="200.0" y="106" text-anchor="middle">8</text>
    <rect class="field f-index" x="210" y="60" width="20" height="30" rx="0"/>
    <text class="port" x="220.0" y="80" text-anchor="middle">C</text>
    <rect class="field f-index" x="230" y="60" width="20" height="30" rx="0"/>
    <rect class="field f-index" x="250" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="270" y="60" width="20" height="30" rx="0"/>
    <text class="bit" x="280.0" y="106" text-anchor="middle">12</text>
    <rect class="mod" x="290" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="310" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="330" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="350" y="60" width="20" height="30" rx="0"/>
    <text class="bit" x="360.0" y="106" text-anchor="middle">16</text>
    <rect class="mod" x="370" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="390" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="410" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="430" y="60" width="20" height="30" rx="0"/>
    <text class="bit" x="440.0" y="106" text-anchor="middle">20</text>
    <rect class="mod" x="450" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="470" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="490" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="510" y="60" width="20" height="30" rx="0"/>
    <text class="bit" x="520.0" y="106" text-anchor="middle">24</text>
    <rect class="mod" x="530" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="550" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="570" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="590" y="60" width="20" height="30" rx="0"/>
    <text class="bit" x="600.0" y="106" text-anchor="middle">28</text>
    <rect class="mod" x="610" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="630" y="60" width="20" height="30" rx="0"/>
    <rect class="mod" x="650" y="60" width="20" height="30" rx="0"/>
    <text class="bit" x="660.0" y="106" text-anchor="middle">31</text>
    <text class="wlabel" x="140.0" y="24" text-anchor="middle">head</text>
    <path class="wire" d="M140.0,30 V58" marker-end="url(#l7a-arrow)"/>
    <text class="wlabel" x="280.0" y="24" text-anchor="middle">tail</text>
    <path class="wire" d="M280.0,30 V58" marker-end="url(#l7a-arrow)"/>
    <text class="note" x="30" y="132" text-anchor="start">dispatch: allocate entries tail and tail + 1 (alloc_idx), up to two per cycle</text>
    <text class="note" x="30" y="152" text-anchor="start">commit: retire head, and head + 1 when the rule allows</text>
    <text class="note" x="30" y="172" text-anchor="start">each entry records complete, exc, cause, redirect, solo</text>
  </svg>
  </div>
  <figcaption>Figure 2 — Instructions enter at the tail and leave from the head, both in program order, so the buffer always holds the in-flight instructions oldest first starting at the head, however they complete in between. Here the head is complete and so is the entry after it, so both can commit this cycle; entry 7 is not, so nothing behind it can.</figcaption>
</figure>

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 3, the commit rule case by case (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 700 250" role="img" aria-labelledby="l7b-title l7b-desc">
    <title id="l7b-title">When the reorder buffer commits two, one or no instructions</title>
    <desc id="l7b-desc">Five rows, each showing the head entry, the entry after it, and how many commit. Row 1: head complete, next complete: two commit. Row 2: head complete, next not complete: one. Row 3: head complete and redirects, next complete but on the wrong path: one, and the flush removes the next entry. Row 4: head complete, next complete but traps: one; the trap commits alone in slot 0 next cycle. Row 5: head not complete, next complete: none.</desc>
    <defs>
      <marker id="l7b-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <text class="name" x="160" y="24" text-anchor="middle">head</text>
    <text class="name" x="390" y="24" text-anchor="middle">head + 1</text>
    <text class="name" x="520" y="24" text-anchor="start">commits</text>
    <text class="bit" x="30" y="62" text-anchor="middle">1</text>
    <rect class="field f-index" x="60" y="40" width="200" height="32" rx="4"/>
    <text class="eq" x="160" y="61" text-anchor="middle">complete</text>
    <rect class="field f-index" x="290" y="40" width="200" height="32" rx="4"/>
    <text class="eq" x="390" y="61" text-anchor="middle">complete</text>
    <text class="eq" x="520" y="61" text-anchor="start">2</text>
    <text class="bit" x="30" y="104" text-anchor="middle">2</text>
    <rect class="field f-index" x="60" y="82" width="200" height="32" rx="4"/>
    <text class="eq" x="160" y="103" text-anchor="middle">complete</text>
    <rect class="mod" x="290" y="82" width="200" height="32" rx="4"/>
    <text class="eq" x="390" y="103" text-anchor="middle">not complete</text>
    <text class="eq" x="520" y="103" text-anchor="start">1</text>
    <text class="bit" x="30" y="146" text-anchor="middle">3</text>
    <rect class="field f-index" x="60" y="124" width="200" height="32" rx="4"/>
    <text class="eq" x="160" y="145" text-anchor="middle">complete, redirects</text>
    <rect class="mod" x="290" y="124" width="200" height="32" rx="4"/>
    <text class="eq" x="390" y="145" text-anchor="middle">complete (wrong path)</text>
    <text class="eq" x="520" y="145" text-anchor="start">1, then flush</text>
    <text class="bit" x="30" y="188" text-anchor="middle">4</text>
    <rect class="field f-index" x="60" y="166" width="200" height="32" rx="4"/>
    <text class="eq" x="160" y="187" text-anchor="middle">complete</text>
    <rect class="field f-index" x="290" y="166" width="200" height="32" rx="4"/>
    <text class="eq" x="390" y="187" text-anchor="middle">complete, traps</text>
    <text class="eq" x="520" y="187" text-anchor="start">1; trap next cycle</text>
    <text class="bit" x="30" y="230" text-anchor="middle">5</text>
    <rect class="mod" x="60" y="208" width="200" height="32" rx="4"/>
    <text class="eq" x="160" y="229" text-anchor="middle">not complete</text>
    <rect class="field f-index" x="290" y="208" width="200" height="32" rx="4"/>
    <text class="eq" x="390" y="229" text-anchor="middle">complete</text>
    <text class="eq" x="520" y="229" text-anchor="start">0</text>
  </svg>
  </div>
  <figcaption>Figure 3 — The second commit slot is the exception, not the rule: it needs both entries complete, no trap in either and no redirect at the head. An entry behind a mispredicted branch is on the wrong path, so it must be flushed, never committed.</figcaption>
</figure>

### 2.4 The issue queue

The issue queue holds renamed instructions until their source registers are
ready. Entries are not kept in program order: age comes from the reorder
buffer index, counted from the head. Each cycle a completing instruction's
destination tag wakes up every entry waiting on it, and the selection logic
picks, among the entries whose sources are both ready, the two oldest ALU
instructions, the oldest multiply or divide (only when the unit is free) and
the oldest load or store. The core feeds this cycle's ALU selections back as
wakeup tags, so a dependent ALU instruction issues in the very next cycle.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 4, one cycle of issue queue selection (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 700 300" role="img" aria-labelledby="l7c-title l7c-desc">
    <title id="l7c-title">One cycle of selection in the issue queue, with the ROB head at entry 30</title>
    <desc id="l7c-desc">A table of six issue queue entries in no particular order, with columns class, rob, age, r1, r2 and selected. Age is rob minus 30, modulo 32. ALU rob 31, age 1, both ready: selected as alu 0. ALU rob 2, age 4, both ready: alu 1. ALU rob 29, age 31, both ready: not selected, it is the youngest of three ready ALU entries. ALU rob 0, age 2, r2 is 0: waits. MDU rob 1, age 3, both ready, unit free: selected as mdu. MEM rob 3, age 5, both ready: selected as mem.</desc>
    <defs>
      <marker id="l7c-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <text class="name" x="60" y="30" text-anchor="middle">class</text>
    <text class="name" x="150" y="30" text-anchor="middle">rob</text>
    <text class="name" x="240" y="30" text-anchor="middle">age</text>
    <text class="name" x="330" y="30" text-anchor="middle">r1</text>
    <text class="name" x="400" y="30" text-anchor="middle">r2</text>
    <text class="name" x="550" y="30" text-anchor="middle">selected</text>
    <rect class="field f-index" x="20" y="44" width="640" height="28" rx="4"/>
    <text class="eq" x="60" y="63" text-anchor="middle">ALU</text>
    <text class="eq" x="150" y="63" text-anchor="middle">31</text>
    <text class="eq" x="240" y="63" text-anchor="middle">1</text>
    <text class="eq" x="330" y="63" text-anchor="middle">1</text>
    <text class="eq" x="400" y="63" text-anchor="middle">1</text>
    <text class="eq" x="550" y="63" text-anchor="middle">alu[0]</text>
    <rect class="mod" x="20" y="80" width="640" height="28" rx="4"/>
    <text class="eq" x="60" y="99" text-anchor="middle">ALU</text>
    <text class="eq" x="150" y="99" text-anchor="middle">29</text>
    <text class="eq" x="240" y="99" text-anchor="middle">31</text>
    <text class="eq" x="330" y="99" text-anchor="middle">1</text>
    <text class="eq" x="400" y="99" text-anchor="middle">1</text>
    <text class="eq" x="550" y="99" text-anchor="middle">no: youngest</text>
    <rect class="field f-index" x="20" y="116" width="640" height="28" rx="4"/>
    <text class="eq" x="60" y="135" text-anchor="middle">MEM</text>
    <text class="eq" x="150" y="135" text-anchor="middle">3</text>
    <text class="eq" x="240" y="135" text-anchor="middle">5</text>
    <text class="eq" x="330" y="135" text-anchor="middle">1</text>
    <text class="eq" x="400" y="135" text-anchor="middle">1</text>
    <text class="eq" x="550" y="135" text-anchor="middle">mem</text>
    <rect class="mod" x="20" y="152" width="640" height="28" rx="4"/>
    <text class="eq" x="60" y="171" text-anchor="middle">ALU</text>
    <text class="eq" x="150" y="171" text-anchor="middle">0</text>
    <text class="eq" x="240" y="171" text-anchor="middle">2</text>
    <text class="eq" x="330" y="171" text-anchor="middle">1</text>
    <text class="eq" x="400" y="171" text-anchor="middle">0</text>
    <text class="eq" x="550" y="171" text-anchor="middle">no: r2 not ready</text>
    <rect class="field f-index" x="20" y="188" width="640" height="28" rx="4"/>
    <text class="eq" x="60" y="207" text-anchor="middle">ALU</text>
    <text class="eq" x="150" y="207" text-anchor="middle">2</text>
    <text class="eq" x="240" y="207" text-anchor="middle">4</text>
    <text class="eq" x="330" y="207" text-anchor="middle">1</text>
    <text class="eq" x="400" y="207" text-anchor="middle">1</text>
    <text class="eq" x="550" y="207" text-anchor="middle">alu[1]</text>
    <rect class="field f-index" x="20" y="224" width="640" height="28" rx="4"/>
    <text class="eq" x="60" y="243" text-anchor="middle">MDU</text>
    <text class="eq" x="150" y="243" text-anchor="middle">1</text>
    <text class="eq" x="240" y="243" text-anchor="middle">3</text>
    <text class="eq" x="330" y="243" text-anchor="middle">1</text>
    <text class="eq" x="400" y="243" text-anchor="middle">1</text>
    <text class="eq" x="550" y="243" text-anchor="middle">mdu (unit free)</text>
    <text class="note" x="20" y="280" text-anchor="start">age = (rob - rob_head) mod 32, smaller is older; rob_head = 30</text>
  </svg>
  </div>
  <figcaption>Figure 4 — Age is the distance from the ROB head, not the entry&#x27;s position in the queue or its raw ROB index: rob 29 has the smallest index but is the youngest instruction here, because the buffer has wrapped. Only entries with both sources ready compete.</figcaption>
</figure>

### 2.5 What is given and what is yours

| Part | File | Status |
| --- | --- | --- |
| The core: fetch, decode, dispatch, execute, commit, recovery | `rtl/core.sv` | Given |
| Top level, counters, ALU, multiply/divide | `rtl/cpu.sv`, `rtl/alu.sv`, `rtl/muldiv.sv` | Given |
| Caches and predictor | `rtl/icache.sv`, `rtl/dcache.sv`, `rtl/bpred.sv` | Given, the Lab 4 and Lab 5 references |
| Register renaming | `rtl/rename.sv` | Given, the Lab 6 reference |
| Load/store queue | `rtl/lsq.sv` | Given, a working but slow placeholder |
| Reorder buffer | `rtl/rob.sv` | **Yours** |
| Issue queue | `rtl/issueq.sv` | **Yours** |

The given files are the course's reference designs, not your own earlier
labs, so a bug left in your Lab 6 rename unit cannot hold you back here.

### 2.6 The agentic part

As in Labs 3 and 4, a coding agent writes test programs in `verif/agent/` (at
most 6, each retiring at most 3,000 instructions) that run in lockstep with
the golden model. In this lab they must reach out-of-order cases: two
instructions that complete together and commit together; a branch that is
mispredicted while younger instructions have already finished; an instruction
that traps, in either commit slot, with younger instructions complete behind
it; long chains of dependent instructions next to independent ones; and
multiplies and divides that keep the unit busy while other instructions wait.
Agents write programs that look right and never reach the case: a "dependent
chain" whose operands were ready long ago, or a trap handler that loops. The
counters that `make agent` prints, and the commit trace that `make run`
keeps, show what a program really does.

After the deadline the grader runs your programs on a correct processor, where
every one must pass, and on 10 processors that each contain one reorder-buffer
or issue-queue bug, where at least one program must fall out of lockstep.

## 3. Environment setup

### 3.1 Prerequisites

The same as Lab 4: Python 3.11 or newer, Icarus Verilog 12 and the RISC-V cross
compiler, or the dev container.

This core takes Icarus much longer to simulate than the in-order core. On the
course server `make quick` takes under a minute, `make bench` a little over a
minute, and `make test` about eight minutes, more than five of them coremark.
Use `make quick` while you work, and the whole suite before you push.

### 3.2 Get your repository

Lab 7 is an individual lab: accept the assignment to get your own repository.
[Accept Lab 7 on Classroom 50](https://classroom50.org/CSCE-614-SP27/csce-614-sp27/assignments/lab-7/accept).

### 3.3 Repository layout

| Path | What it is |
| --- | --- |
| `rtl/rob.sv`, `rtl/issueq.sv` | Yours: each has one `TODO(Lab 7)` block |
| `rtl/core.sv`, `rtl/cpu.sv` and the rest of `rtl/` | Given |
| `tb/tb_top.sv` | Testbench: main memory with a 20-cycle latency, console, `tohost`, commit trace, counters |
| `tools/rtlsim.py` | Builds the processor and runs programs in lockstep; prints the counters |
| `tools/gen_pipeline.py` | Generates random hazard programs; `make random` runs ten new ones |
| `tests/isa/`, `tests/hazard/`, `tests/cache/`, `tests/memorder/`, `tests/bench/` | riscv-tests, random hazard, cache and memory-ordering programs, and the benchmarks |
| `verif/agent/` | Your agent-written test programs: each `.S` and the `.elf` that `make agent` builds from it |
| `docs/agent-review.md` | What the agent got wrong, and how you found it |

## 4. Walkthrough

### Part 1 — Run the starter

```bash
make quick
```

The starter compiles, and every program fails at once: the placeholder
reorder buffer never has space, so nothing is ever dispatched and the
testbench stops the run when nothing retires.

### Part 2 — A suggested order

1. A reorder buffer that commits one instruction per cycle, and an issue queue that selects one ALU instruction per cycle. Programs without loads, stores or multiplies pass.
2. The memory and multiply/divide selections. Every riscv-test passes.
3. Two commits and two ALU selections per cycle, oldest first. Compare your cycles with the reference in section 5.

When a program fails, `make run P=...` keeps its commit trace in `build/run/`.
The first instruction that differs from the golden model is usually not the
one that went wrong; ask which earlier instruction produced the wrong value,
and whether it should have committed at all.

## 5. To-do

### Task 1 — Complete the processor

Complete the `TODO(Lab 7)` blocks in `rtl/rob.sv` and `rtl/issueq.sv`.
`make test` must report **every program passed**: the 51 riscv-tests, 10
hazard programs, 10 cache programs, 10 memory-ordering programs and 4
benchmarks. The grader also runs 20 hidden random programs.

### Task 2 — Performance

Your cycles on each graded benchmark must be within 15% of the reference
below, measured with the given load/store placeholder at a 20-cycle memory
latency. Coremark is not graded, because the grader must finish in
Classroom 50's time limit.

| Benchmark | Reference cycles |
| --- | --- |
| crc32 | 45,555 |
| matmul | 64,155 |
| qsort | 42,862 |

These benchmarks gain less from going out of order than you might expect: the
blocking D-cache, the one-at-a-time load/store placeholder and recovery at
commit all limit them. Lab 8 removes the second of those.

### Task 3 — Direct an agent to test the core

1. **Programs.** Have a coding agent write test programs in `verif/agent/`:
   at most 6 `.S` files, each retiring at most 3,000 instructions, built from
   `verif/agent/example.S`. Aim them at the cases in section 2.6. Run
   `make agent`, which assembles each program and runs it in lockstep, and
   commit both the `.S` and the `.elf` files. Delete `example.S` and
   `example.elf` once your own programs exist: an edited copy of the example
   counts as one of your six, and only the first six programs, in name order,
   are used. The unchanged example is ignored.
2. **Check them.** Use the counters `make agent` prints and the commit trace
   that `make run` keeps to confirm that each program reaches the case it is
   meant to. The surest check is to break that case in a copy of your reorder
   buffer or issue queue and see the program fail.
3. **Review.** In `docs/agent-review.md`, describe one thing the agent got
   wrong: what it produced, how you found it, and what you changed. Each of the
   three answers needs at least 15 words.
4. **Log.** Record each substantial use of an AI tool in `AI_LOG.md`, at least
   two entries besides the example.

You must be able to explain any line of the reorder buffer and the issue queue
without a device.

### Grading

| Points | For |
| --- | --- |
| 20 | Task 1, riscv-tests in lockstep (proportional) |
| 20 | Task 1, the three graded benchmarks in lockstep (proportional) |
| 20 | Task 1, hidden random programs in lockstep (proportional) |
| 15 | Task 2, each passing benchmark within 15% of the reference cycles |
| 5 | Task 3, your programs pass on a correct processor and catch at least one buggy one |
| 10 | Task 3, your programs catch each of the 10 buggy processors (proportional) |
| 5 | Task 3, `docs/agent-review.md` describes an agent error |
| 5 | Task 3, `AI_LOG.md` has at least two entries besides the example |

The autograder scores all 100 points, with its own testbench and its own
copies of the programs. The hidden programs and the agent-program rows are
scored after the deadline, when every submission is regraded. Staff review
every submission and may adjust a score that does not reflect the work.
`make grade` runs the parts of the autograder that need no hidden files.

## 6. Deliverables

Commit and push all of your changes to your repository. It must contain:

| # | Path | Description |
| --- | --- | --- |
| 1 | `rtl/rob.sv`, `rtl/issueq.sv` | The reorder buffer and the issue queue |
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

