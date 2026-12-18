---
layout: home
title: Lab Setup and Submission Guide
heading: "Lab Setup and Submission Guide"
description: "How to set up your CSCE 614 lab environment, submit each lab, and find the tools and platform reference: GitHub, Classroom 50, Codespaces or Docker."
---

This page has everything you need to start the labs on the first day of
class. Work through Sections 1 to 9 once, before the first lab. It takes about
30 minutes, plus a wait of a few days for GitHub to verify your student status.
Sections 10 to 14 are reference material for the rest of the semester.

<nav class="toc" aria-labelledby="toc-heading" markdown="1">
## On this page
{: #toc-heading .toc__heading .no_toc}

1. TOC
{:toc}
</nav>

## 1. Overview

Every lab gives you a GitHub repository. You open it in a *dev container*: a
ready-made Linux machine that already has every tool for the semester
installed (the Python golden model, the simulators, the cocotb testbench
library and the RISC-V compiler). You never install a simulator yourself.

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 1, the six setup steps (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 760 125" role="img" aria-labelledby="fig1-title fig1-desc">
    <title id="fig1-title">The six setup steps, in order</title>
    <desc id="fig1-desc">Six boxes in a row, joined by arrows from left to right. Step 1: verify your student status with GitHub Education. Step 2: accept the lab on Classroom 50. Step 3: open the repository in a codespace. Step 4: check the tools. Step 5: run the lab's first command. Step 6: commit and push. Steps 1 to 4 are done once; steps 5 and 6 are repeated for every lab.</desc>
    <defs>
      <marker id="fig1-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <rect class="mod" x="10"  y="40" width="108" height="70" rx="6"/>
    <rect class="mod" x="138" y="40" width="108" height="70" rx="6"/>
    <rect class="mod" x="266" y="40" width="108" height="70" rx="6"/>
    <rect class="mod" x="394" y="40" width="108" height="70" rx="6"/>
    <rect class="field f-index" x="522" y="40" width="108" height="70" rx="6"/>
    <rect class="field f-index" x="650" y="40" width="100" height="70" rx="6"/>
    <text class="name" x="64"  y="66" text-anchor="middle">1. VERIFY</text>
    <text class="sub"  x="64"  y="84" text-anchor="middle">GitHub Education</text>
    <text class="sub"  x="64"  y="99" text-anchor="middle">student status</text>
    <text class="name" x="192" y="66" text-anchor="middle">2. ACCEPT</text>
    <text class="sub"  x="192" y="84" text-anchor="middle">the lab on</text>
    <text class="sub"  x="192" y="99" text-anchor="middle">Classroom 50</text>
    <text class="name" x="320" y="66" text-anchor="middle">3. OPEN</text>
    <text class="sub"  x="320" y="84" text-anchor="middle">the repository</text>
    <text class="sub"  x="320" y="99" text-anchor="middle">in a codespace</text>
    <text class="name" x="448" y="66" text-anchor="middle">4. CHECK</text>
    <text class="sub"  x="448" y="84" text-anchor="middle">the tool</text>
    <text class="sub"  x="448" y="99" text-anchor="middle">versions</text>
    <text class="name" x="576" y="66" text-anchor="middle">5. RUN</text>
    <text class="sub"  x="576" y="84" text-anchor="middle">make test</text>
    <text class="sub"  x="576" y="99" text-anchor="middle">and make verif</text>
    <text class="name" x="700" y="66" text-anchor="middle">6. PUSH</text>
    <text class="sub"  x="700" y="84" text-anchor="middle">commit and</text>
    <text class="sub"  x="700" y="99" text-anchor="middle">git push</text>
    <path class="wire" d="M118,75 H136" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M246,75 H264" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M374,75 H392" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M502,75 H520" marker-end="url(#fig1-arrow)"/>
    <path class="wire" d="M630,75 H648" marker-end="url(#fig1-arrow)"/>
    <path class="brace" d="M10,30 V22 H502 V30"/>
    <text class="note" x="256" y="16" text-anchor="middle">once, before the first lab</text>
    <path class="brace" d="M522,30 V22 H750 V30"/>
    <text class="note" x="636" y="16" text-anchor="middle">for every lab</text>
  </svg>
  </div>
  <figcaption>Figure 1. The six setup steps. Steps 1 to 4 are done once; steps 5 and 6 are repeated for every lab.</figcaption>
</figure>

### What you need

| Item | Why |
| --- | --- |
| A laptop with a recent web browser (Chrome, Edge, Firefox or Safari) | Codespaces runs in the browser, so any laptop works, including a Chromebook. |
| A GitHub account | Your lab repositories, your codespaces and the autograder all live on GitHub. |
| Your TAMU email address | GitHub uses it to verify that you are a student. |
| The course Discord server | Where setup questions are answered. The invitation link is in the syllabus. |

### Day-one checklist

1. Apply for GitHub Education student status (Section 2).
2. Join the course on Classroom 50 and accept Lab 1 (Section 3).
3. Open your Lab 1 repository in a codespace (Section 4).
4. Check the tool versions and run Lab 1's first check (Section 6).
5. Make a first commit and push it (Section 7).
6. Read how to submit a lab (Section 8) and the good practices (Section 9).

### What it costs

Nothing in this course costs money. You do not need a credit card for any
step on this page. Never add a payment method to GitHub for this course.

### Where your code runs

<figure class="diagram diagram--wide">
  <div class="diagram-scroll" role="region" aria-label="Figure 2, where your code runs (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 760 250" role="img" aria-labelledby="fig2-title fig2-desc">
    <title id="fig2-title">Where your code runs</title>
    <desc id="fig2-desc">On the left, a box labelled "You: a web browser, or VS Code on your laptop". An arrow leads to a large box in the middle labelled "Dev container, Ubuntu 24.04", which contains your lab repository and the tools: Python with pytest and cocotb, Icarus Verilog, Verilator, Yosys, GTKWave and the RISC-V GCC compiler. Under the dev container, two notes say it runs either in GitHub Codespaces, in the cloud, which is the recommended choice, or in Docker on your own computer, which is the backup. An arrow labelled "git push" leads from the dev container to a box on the right labelled "GitHub: your assignment repository". An arrow from there leads to a box labelled "Autograder", which scores every push and posts the score on the commit.</desc>
    <defs>
      <marker id="fig2-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <rect class="mod" x="10" y="80" width="130" height="70" rx="6"/>
    <text class="name" x="75" y="108" text-anchor="middle">YOU</text>
    <text class="sub" x="75" y="125" text-anchor="middle">web browser, or</text>
    <text class="sub" x="75" y="140" text-anchor="middle">VS Code on a laptop</text>
    <path class="wire" d="M140,115 H178" marker-end="url(#fig2-arrow)"/>
    <rect class="field f-tag" x="180" y="20" width="330" height="190" rx="8"/>
    <text class="name" x="345" y="44" text-anchor="middle">DEV CONTAINER · UBUNTU 24.04</text>
    <rect class="mod" x="196" y="58" width="298" height="34" rx="5"/>
    <text class="port" x="345" y="80" text-anchor="middle">your lab repository</text>
    <rect class="mod" x="196" y="102" width="145" height="30" rx="5"/>
    <text class="port" x="268" y="122" text-anchor="middle">Python, pytest</text>
    <rect class="mod" x="349" y="102" width="145" height="30" rx="5"/>
    <text class="port" x="421" y="122" text-anchor="middle">cocotb</text>
    <rect class="mod" x="196" y="138" width="145" height="30" rx="5"/>
    <text class="port" x="268" y="158" text-anchor="middle">Icarus, Verilator</text>
    <rect class="mod" x="349" y="138" width="145" height="30" rx="5"/>
    <text class="port" x="421" y="158" text-anchor="middle">Yosys, GTKWave</text>
    <rect class="mod" x="196" y="174" width="298" height="28" rx="5"/>
    <text class="port" x="345" y="193" text-anchor="middle">riscv64-unknown-elf-gcc</text>
    <text class="note" x="345" y="230" text-anchor="middle">Runs in GitHub Codespaces (recommended) or in Docker on your computer (backup)</text>
    <path class="wire" d="M510,115 H578" marker-end="url(#fig2-arrow)"/>
    <text class="port" x="544" y="106" text-anchor="middle">git push</text>
    <rect class="mod" x="580" y="40" width="170" height="60" rx="6"/>
    <text class="name" x="665" y="66" text-anchor="middle">GITHUB</text>
    <text class="sub" x="665" y="84" text-anchor="middle">your assignment repository</text>
    <path class="wire" d="M665,100 V138" marker-end="url(#fig2-arrow)"/>
    <rect class="mod" x="580" y="140" width="170" height="60" rx="6"/>
    <text class="name" x="665" y="166" text-anchor="middle">AUTOGRADER</text>
    <text class="sub" x="665" y="184" text-anchor="middle">scores every push</text>
  </svg>
  </div>
  <figcaption>Figure 2. You work in a dev container that has every tool installed. Pushing your commits to GitHub starts the autograder.</figcaption>
</figure>

## 2. Step 1 — Verify your student status with GitHub Education

Do this first, because GitHub can take several days to approve it. Verified
students get more free Codespaces time each month (Section 4) and free GitHub
Copilot.

1. Create a GitHub account at [github.com/signup](https://github.com/signup)
   if you do not have one. You can use an account you already have.
2. Add your TAMU email address to your account under
   [Settings, Emails](https://github.com/settings/emails) and confirm it.
3. Go to [GitHub Education benefits](https://github.com/settings/education/benefits),
   choose **Start an application**, select Texas A&M University, and follow the
   prompts. GitHub may ask for proof of enrollment, such as your student ID.
4. Wait for the approval email. GitHub says that benefits can take several days
   to apply after approval.

You can do Steps 2 to 5 while you wait. Codespaces works without verification;
you just get fewer free hours until it is approved.

## 3. Step 2 — Join Classroom 50 and accept the lab

Labs are delivered and graded through [Classroom 50](https://classroom50.org).

### Join the course on Classroom 50 (once)

1. Open the [CSCE 614 Classroom 50 onboarding page](https://classroom50.org/CSCE-614-SP27/csce-614-sp27/onboard).
2. Sign in with your GitHub account and follow the prompts.
3. If GitHub sends you an invitation to join the CSCE-614-SP27 organization,
   accept it.

### Accept each lab (every lab)

Each lab page on this site has an **Accept** link in its "Environment setup"
section, under "Get your repository". For example, see the
[Lab 1 page](../lab-1/).

1. Open the Accept link on the lab page.
2. Classroom 50 creates your own private repository for the lab in the
   CSCE-614-SP27 organization. Open it on GitHub.

Each lab is a new repository, so you repeat this for every lab. Only you and
the course staff can see your repository.

## 4. Step 3 — Open your repository in a codespace

A *codespace* is a dev container that GitHub runs for you in the cloud. You
use it in the browser, with the VS Code editor and a Linux terminal. This is
the recommended way to do every lab: it needs nothing installed on your
laptop, and it is the same environment the course staff test with.

### Create the codespace

1. Open your lab repository on GitHub.
2. Select the green **Code** button, then the **Codespaces** tab.
3. Select **Create codespace on main**.
4. Wait while the dev container is built. The first build of a repository takes
   a few minutes; later starts are faster.
5. When the editor opens, the terminal is at the bottom of the window. If it is
   hidden, open it from the menu: **Terminal**, then **New Terminal**. The
   prompt ends with `$`, and you are in the repository folder.

To come back later, go to [github.com/codespaces](https://github.com/codespaces)
and open the codespace from the list. Do not create a second codespace for the
same repository.

### Stay inside the free quota

Codespaces is free up to a monthly quota on your personal GitHub account. With
no payment method on file, GitHub stops the codespace when the quota is used
up and never charges you; the quota resets at the start of each month.

| Your account | Free each month | Hours on the default 2-core machine | Storage |
| --- | --- | --- | --- |
| GitHub Free | 120 core-hours | 60 hours | 15 GB-month |
| Verified student (Step 1) | 180 core-hours | 90 hours | 20 GB-month |

The default 2-core machine is enough for every lab. Measured by the course
staff: a full test run of the heaviest lab of the semester takes under 5 minutes
on it and uses about 120 MB of memory. The simulator uses one core, so a larger
machine is not faster, and it uses up your hours two or four times as fast.

Hours count while the codespace is running, not only while a test runs. Four
habits keep you well inside the quota:

1. **Stop the codespace when you finish.** Go to
   [github.com/codespaces](https://github.com/codespaces), open the **…** menu
   next to the codespace, and choose **Stop codespace**. Closing the browser tab
   does not stop it right away.
2. **Shorten the idle timeout.** A codespace stops by itself after 30 minutes
   without activity. In [Settings, Codespaces](https://github.com/settings/codespaces),
   set **Default idle timeout** to 15 minutes.
3. **Delete a lab's codespace after the lab is graded.** In the same **…** menu,
   choose **Delete**. Push your work first: deleting a codespace deletes
   anything in it that you did not push. A codespace you keep uses storage
   while it exists, even when it is stopped.
4. **Check your usage now and then** on GitHub's
   [billing and usage page](https://github.com/settings/billing). GitHub also
   emails you at 90% and 100% of the quota.

<div class="callout callout--warn" markdown="1">
<p class="callout__title">If you run out of hours</p>

Your pushed work is safe on GitHub. Switch to Docker on your own computer
(Section 5) until the quota resets at the start of the next month. Do not add
a payment method.
</div>

## 5. Backup — Docker on your own computer

Use this if you run out of Codespaces hours, or if you prefer to work offline.
It builds the same dev container on your laptop. You need about 5 GB of free
disk space.

### Install the software

| Your computer | Install |
| --- | --- |
| Windows 10 or 11 | [WSL 2](https://learn.microsoft.com/windows/wsl/install) with Ubuntu, then [Docker Desktop](https://docs.docker.com/desktop/setup/install/windows-install/) using its WSL 2 backend |
| macOS (Apple silicon or Intel) | [Docker Desktop for Mac](https://docs.docker.com/desktop/setup/install/mac-install/) |
| Linux | [Docker Engine](https://docs.docker.com/engine/install/), then add yourself to the `docker` group |

On every system, also install:

- [Visual Studio Code](https://code.visualstudio.com/)
- The [Dev Containers extension](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers) for VS Code
- [Git](https://git-scm.com/downloads) (already included in macOS and in Ubuntu)

Docker Desktop is free for personal and educational use.

### Open the lab in the container

1. Start Docker Desktop and wait until it says that the engine is running.
2. Clone your lab repository. On Windows, run this in the Ubuntu (WSL)
   terminal, so that the files live in the Linux file system, which is much
   faster:

   ```bash
   git clone https://github.com/CSCE-614-SP27/<your-repository>.git
   cd <your-repository>
   code .
   ```

3. VS Code offers to **Reopen in Container**. Accept it, or open the Command
   Palette (Ctrl+Shift+P, or Cmd+Shift+P on a Mac) and run
   **Dev Containers: Reopen in Container**.
4. The first build downloads and installs the tools and takes several minutes.
   When it finishes, the bottom-left corner of VS Code shows
   **Dev Container: CSCE 614 core**, and the terminal runs inside the container.

### Native install (Ubuntu 24.04 only)

If you already work on Ubuntu 24.04, natively or in WSL, you can install the
same tools without Docker. The course staff test these exact commands on
Ubuntu 24.04. On any other system, use a codespace or Docker.

```bash
sudo apt-get update
sudo apt-get install -y build-essential git make python3 python3-dev \
    python3-pip python3-venv iverilog verilator yosys gtkwave \
    gcc-riscv64-unknown-elf
```

### Python virtual environment (native install only)

Ubuntu does not let `pip` install into the system Python, so each lab uses a
*virtual environment*. Run this once in each lab repository, and run the
`source` line again in every new terminal:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## 6. Steps 4 and 5 — Check the tools and run the lab

### Check the tool versions

Run these commands in the terminal of your codespace or container:

```bash
python3 --version
python3 -c "import cocotb; print('cocotb', cocotb.__version__)"
iverilog -V | head -n 1
verilator --version
yosys -V
riscv64-unknown-elf-gcc --version | head -n 1
```

#### The versions you should see

The last digits can differ.

```text
Python 3.12.3
cocotb 2.1.0
Icarus Verilog version 12.0 (stable) ()
Verilator 5.020 2024-01-01 rev (Debian 5.020-1)
Yosys 0.33 (git sha1 2584903a060)
riscv64-unknown-elf-gcc (13.2.0-11ubuntu1+12) 13.2.0
```

### Run the lab's first check

Then run the lab's own check. For Lab 1, before you have written any code:

```bash
make test
make verif
```

`make test` runs and fails on every program, because the simulator does not
implement those instructions yet. This is expected: it ends with
`0 of 55 programs passed` and names the first missing instruction, such as
`NotImplementedError: jal`. `make verif` runs the one example test and prints
`1 passed`. If you see both, your setup is complete.

## 7. Step 6 — Commit and push: the lab workflow

<figure class="diagram">
  <div class="diagram-scroll" role="region" aria-label="Figure 3, the lab workflow (scrollable)">
  <svg class="dut-diagram" viewBox="0 0 560 220" role="img" aria-labelledby="fig3-title fig3-desc">
    <title id="fig3-title">The lab workflow loop</title>
    <desc id="fig3-desc">Four boxes arranged in a loop, joined by arrows: Edit your code; Test it with make test and make verif; Commit with git add and git commit; Push with git push. An arrow from Push leads back to Edit. A side arrow from Push leads to a box labelled "Autograder: score on the commit and on the Releases page".</desc>
    <defs>
      <marker id="fig3-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path class="arrow" d="M0,0 L10,5 L0,10 z"/>
      </marker>
    </defs>
    <rect class="mod" x="20"  y="20"  width="150" height="60" rx="6"/>
    <rect class="mod" x="230" y="20"  width="150" height="60" rx="6"/>
    <rect class="mod" x="230" y="140" width="150" height="60" rx="6"/>
    <rect class="mod" x="20"  y="140" width="150" height="60" rx="6"/>
    <text class="name" x="95"  y="46"  text-anchor="middle">1. EDIT</text>
    <text class="sub"  x="95"  y="64"  text-anchor="middle">your code</text>
    <text class="name" x="305" y="46"  text-anchor="middle">2. TEST</text>
    <text class="port" x="305" y="64"  text-anchor="middle">make test</text>
    <text class="name" x="305" y="166" text-anchor="middle">3. COMMIT</text>
    <text class="port" x="305" y="184" text-anchor="middle">git commit</text>
    <text class="name" x="95"  y="166" text-anchor="middle">4. PUSH</text>
    <text class="port" x="95"  y="184" text-anchor="middle">git push</text>
    <path class="wire" d="M170,50 H228" marker-end="url(#fig3-arrow)"/>
    <path class="wire" d="M305,80 V138" marker-end="url(#fig3-arrow)"/>
    <path class="wire" d="M230,170 H172" marker-end="url(#fig3-arrow)"/>
    <path class="wire" d="M95,140 V82" marker-end="url(#fig3-arrow)"/>
    <path class="wire" d="M95,200 V210 H470 V112" marker-end="url(#fig3-arrow)"/>
    <rect class="field f-index" x="400" y="40" width="150" height="70" rx="6"/>
    <text class="name" x="475" y="64" text-anchor="middle">AUTOGRADER</text>
    <text class="sub"  x="475" y="82" text-anchor="middle">score on the commit</text>
    <text class="sub"  x="475" y="97" text-anchor="middle">and on Releases</text>
  </svg>
  </div>
  <figcaption>Figure 3. Edit, test, commit and push, as often as you like. Every push is graded.</figcaption>
</figure>

Each lab page lists the `make` commands for that lab, for example `make test`
to run the tests and `make grade` to run the autograder's local checks.

Save your work to GitHub often. The autograder runs on every push:

```bash
git add -A
git commit -m "Describe what you changed"
git push
```

## 8. Submitting a lab

There is nothing to upload to Canvas or anywhere else. **Your submission is
what you have pushed to your lab repository by the deadline** on the lab page.
All times are Central Time (CT).

1. Check the lab page's **Deliverables** table. File names are graded
   literally: a file with the right contents under the wrong name or folder
   receives no credit.
2. Run `make grade` if the lab has it. It runs the autograder's checks that
   need no hidden files, on your own machine.
3. Commit and push (Section 7).
4. Open your repository on GitHub and check that your last commit is there:
   its message and time appear at the top of the file list.
5. Wait for the autograder, then read your score on the repository's
   **Releases** page (in the right-hand column of the repository page). A
   score that is lower than `make grade` showed usually means a file was not
   committed: run `git status` to check.

Some rows of the grade, such as hidden tests, are scored only after the
deadline, so the score before the deadline can be lower than your final
score. Each lab page says which rows. Late work follows the late-work policy in
the syllabus.

## 9. Good practices

- **Read the whole lab page before you start**, including the grading table
  and the deliverables.
- **Start the day the lab is released.** Simulations and debugging take longer
  than you expect.
- **Commit small steps and push at least once a day.** Your pushed work is your
  backup: a codespace that is deleted, or a laptop that fails, loses only what
  you did not push. Write commit messages that say what changed, such as
  `Add the BEQ and BNE branches`.
- **Change only the files the lab asks you to change.** Do not edit the
  provided tests, tools or `Makefile`: the autograder runs its own copies of
  the tests, so your edits change nothing in your grade and can hide a bug
  from you.
- **Do not add libraries or tools.** Your code must run with the tools on this
  page and the packages in the lab's `requirements.txt`, because the
  autograder has nothing else.
- **Fill in `AI_LOG.md` as you go**, not at the end, so that it says what you
  actually asked and checked.
- **Debug from the first difference.** When a program fails on your core, compare its commit
  trace with the golden model's (Section 14) and start from the first line that
  differs.
- **Ask early, with details.** Post the command you ran, the full error
  message and what you already tried. Do not post your lab code in public
  channels.
- **Stop your codespace when you finish** (Section 4).

## 10. Where the tools and libraries come from

You do not download or install any library yourself. Everything a lab needs
comes with the lab repository:

| What | Where it comes from | Where it is listed |
| --- | --- | --- |
| Simulators, compiler and command-line tools | Ubuntu 24.04 packages, installed when the dev container is built | `.devcontainer/Dockerfile` in the lab repository |
| Python packages (cocotb, pytest) | The Python Package Index (PyPI), installed when the dev container is built | `requirements.txt` in the lab repository |
| Test programs (riscv-tests, the benchmarks) | Already compiled and committed | `tests/`, with their sources in `sw/` |
| Starter code and testbenches | Your lab repository, created by Classroom 50 | The lab page's repository layout table |

Each lab is a new repository with its own `.devcontainer/`, so a new codespace
for a lab always has the tools that lab needs. If the course staff announce a
change to a lab's tools while you work on it, rebuild the container with the
Command Palette command **Codespaces: Rebuild Container** (or
**Dev Containers: Rebuild Container** in Docker).

### Tools in the dev container

Every tool below is installed in the dev container. You install them yourself
only if you use the native install in Section 5.

| Tool | Version | Used for | Documentation |
| --- | --- | --- | --- |
| Python and pytest | 3.12, pytest 9 | The golden model, test runners and your agent-written tests | [Python](https://docs.python.org/3.12/), [pytest](https://docs.pytest.org/) |
| cocotb | 2.x | Python testbenches for your SystemVerilog | [cocotb](https://docs.cocotb.org/) |
| Icarus Verilog | 12.0 | The simulator the labs and the autograder use | [Icarus Verilog](https://steveicarus.github.io/iverilog/) |
| RISC-V GCC | 13.2 | Compiling and disassembling RISC-V test programs (`riscv64-unknown-elf-gcc`, `riscv64-unknown-elf-objdump`) | [GCC RISC-V options](https://gcc.gnu.org/onlinedocs/gcc/RISC-V-Options.html) |
| Git and Make | — | Version control and the lab commands | [Pro Git book](https://git-scm.com/book/en/v2) |

The container also has three optional tools that no lab requires: Verilator
5.020 (`verilator --lint-only` gives a second opinion on your SystemVerilog),
Yosys 0.33 (synthesis) and GTKWave 3.3 (a waveform viewer). Use Icarus Verilog
for every lab: the autograder does, and cocotb 2 needs Verilator 5.036 or newer.

The test programs in `tests/` are already compiled. Run `make sw` only when a
lab asks you to rebuild them.

### Viewing waveforms

Waveforms are optional; most debugging in this course starts from the commit
trace (Section 14). To save one, add `$dumpfile("wave.vcd");` and
`$dumpvars;` to an `initial` block of a testbench, and Icarus Verilog writes
`wave.vcd` when it runs. GTKWave needs a desktop, so it works in a native
install but not in a codespace. In VS Code you can instead install a waveform
viewer extension such as
[VaporView](https://marketplace.visualstudio.com/items?itemName=lramseyer.vaporview)
and open the `.vcd` file from the Explorer.

### A coding agent

Every lab has a graded part where you direct a coding agent and then check its
work. Any coding agent works. Verified students (Step 1) get GitHub Copilot
free: activate **Copilot Student** on the
[GitHub Education benefits](https://github.com/settings/education/benefits)
page, then use GitHub Copilot in VS Code or in your codespace. Each lab page
says what to record about your use of AI tools.

## 11. Troubleshooting

| What you see | What to do |
| --- | --- |
| `iverilog: command not found` (or `verilator`, `riscv64-unknown-elf-gcc`) | Your terminal is not inside the dev container. In a codespace, open a new terminal. In VS Code with Docker, check that the bottom-left corner says **Dev Container: CSCE 614 core**; if not, run **Dev Containers: Reopen in Container**. |
| `ModuleNotFoundError: No module named 'cocotb'` in a native install | Run `source .venv/bin/activate`, then `pip install -r requirements.txt`. |
| `error: externally-managed-environment` from `pip` | You are installing into Ubuntu's system Python. Create and activate a virtual environment first (Section 5). |
| `0 of 55 programs passed` and `NotImplementedError: jal` in Lab 1 | Expected before you start Task 1. Nothing is wrong with your setup. |
| The codespace will not start, or GitHub says you are out of usage | You used this month's quota. Your pushed work is safe. Use Docker (Section 5) until the quota resets, and stop codespaces when you finish. |
| `Cannot connect to the Docker daemon` | Start Docker Desktop and wait until the engine is running, then try again. |
| Building the container is very slow on Windows | Clone the repository inside WSL (in the Ubuntu terminal), not in a Windows folder such as `C:\Users`. |
| `git status` shows changed files in `tests/bench/` after `make sw` | `make sw` rebuilt the test programs. Restore them with `git restore tests/bench`. |
| `git push` is rejected with "permission denied" or "repository not found" | You cloned a repository that is not yours. Push from your own assignment repository, the one Classroom 50 created for you. |
| `git push` is rejected with "fetch first" | You pushed from somewhere else. Run `git pull`, then `git push`. |

## 12. Getting help

- **Setup and lab questions:** post on the course Discord server (the
  invitation link is in the syllabus). Search it first: most setup problems
  have already been answered there.
- **Private questions:** email the TA or the instructor.
- **Office hours:** see the syllabus for times.

Include the lab, the command you ran, the full error message and whether you
work in a codespace, in Docker or in a native install.

## 13. Specifications

- [RISC-V ratified specifications](https://docs.riscv.org/reference/home/index.html):
  the Unprivileged ISA (RV32I and the "M" extension) is the authority for every lab.
- Hennessy and Patterson, *Computer Architecture: A Quantitative Approach*, 7th edition.

## 14. The platform

Every program runs on the same small platform, in the golden model and in your
RTL testbench.

| Address | What it is |
| --- | --- |
| `0x80000000` | Start of RAM (16 MiB). Programs are linked and start here. |
| `0x10000000` | Console. Storing a byte here prints it. |
| `tohost` | Ending a program: storing 1 means pass; storing `(n << 1) + 1` means it failed with code `n`. |

`rdcycle` and `rdinstret` work. The golden model implements machine mode only:
`ecall`, `ebreak`, `mret` and the CSR instructions.

### Commit trace format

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
