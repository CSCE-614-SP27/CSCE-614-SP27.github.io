---
layout: exam
title: "Exam 2 — Instructions"
exam_number: 2
exam_title: "Instructions"
course: "CSCE 614 · Computer Architecture"
term: "Spring 2027"
instructor: "David Kebo Houngninou"
exam_date: "Friday, May 7, 2027"
exam_window: "8:00 AM – 11:59 PM CT"
exam_duration: "2 hours"
released_short: "Fri May 7, 2027"
due_short: "Fri May 7, 2027, 11:59 PM CT"
description: "Rules, timing and topics for CSCE 614 Exam 2, Spring 2027."
---

<nav class="toc" aria-labelledby="toc-heading" markdown="1">
## On this page
{: #toc-heading .toc__heading .no_toc}

1. TOC
{:toc}
</nav>

## 1. Description

Exam 2 is a coding exam, with some written questions. It works the same way
as the in-class activities:

- Accept the exam repository.
- Open it in your dev container or GitHub Codespaces.
- Do the work.
- Commit and push, as usual.

It is a take-home exam, for both sections. It is given on Friday, May 7, 2027, the day the TAMU final examination schedule sets for classes that meet TR 8:00–9:15 AM.

## 2. Date, Time and Duration

| Date | Window | Duration |
| --- | --- | --- |
| Friday, May 7, 2027 | 8:00 AM – 11:59 PM CT | 2 hours |

You choose when to start. The exam window opens at 8:00 AM, and you have
2 hours from whenever you begin.

Nothing pushed after 11:59 PM CT is accepted. Two hours before that is
9:59 PM, so 9:59 PM is the latest you can start and still have your full time.

Commit and push as you go rather than all at the end. A push that fails at
11:58 PM is not a submission.

## 3. Exam Rules

### Permitted Resources and Proctoring

**Open notes, open book, and open online search.** You may use your notes, the
textbook, the lecture slides, your own labs and activities, and search the web.

**No artificial intelligence of any kind.** No Codex, no Cursor, no ChatGPT, no
Claude, no Copilot, no Gemini, and no other code-generating or code-completing
assistant. Turn AI completion off in your editor before you begin.

**The exam runs under Honorlock through Canvas**, the same as the activities.
You do not need an in-person proctor or the testing center.

We will give you the Honorlock instructions and the link to accept the exam
repository when the exam opens. They are not on this page.

## 4. Technical Requirements

Make sure your working environment works. Do this well before the exam date —
an environment problem discovered at the start of your two hours comes out of
your two hours.

Check each of these from the computer you will actually use:

- Your dev container, or a GitHub Codespace, opens one of your lab or activity repositories.
- `make test` runs the golden model, and `python3 tb/run.py` builds and simulates a module with Icarus Verilog and cocotb.
- You can commit and push a change, and see it on GitHub.
- The Honorlock setup you use for in-class activities launches from Canvas.

If any of these fail, the setup steps are in [Lab 1, section 3]({{ "/lab-1/" | relative_url }}).

## 5. Exam Preparation

- Study the lecture examples and activities.
- Review the Introduction to RISC-V (LFD110x) training and the textbook chapters on the schedule.
- Study the labs. Make sure you understand the problems and your solutions to them, including every part of your own work.

## 6. Topics

Exam 2 covers only the second half of the course: Lectures 10–14 and Labs 7–10. It is not cumulative.

These are topics that may be included in Exam 2. The list is not
exhaustive — it is here to help you review.

- The out-of-order core: the reorder buffer, the issue queue and recovery
- Memory ordering and the load/store queue
- Prefetching, non-blocking caches, virtual memory and DRAM
- Data-level parallelism: vectors, SIMD and GPUs
- Thread-level parallelism: coherence and memory consistency
- AI in hardware design (verifying agent-written RTL) and domain-specific accelerators

## 7. Testing Accommodations

There is no separate exam date to schedule. Students with approved testing
accommodations take the exam on the same date as everyone else — Friday, May 7, 2027.

The exam is take-home specifically so that you can take it remotely, in the
setting that works best for you — at the testing center, or at any location
you choose.

- **No in-person proctor is required.** The exam must still be completed under Honorlock through Canvas, the same as for every other student.
- **Apply your approved extended time yourself.** The exam will not lock you out when the standard two hours are up. GitHub records the time of every push.
- **The 11:59 PM CT deadline applies to you as well.** Nothing pushed after 11:59 PM CT is accepted, including extended time. Plan your start time so that your full extended time ends by 11:59 PM:

| Approved time | Your duration | Latest start |
| --- | --- | --- |
| Standard | 2 hours | 9:59 PM CT |
| 1.5× | 3 hours | 8:59 PM CT |
| 2× | 4 hours | 7:59 PM CT |

If anything about your accommodations is unclear, contact the instructor before
exam day.
