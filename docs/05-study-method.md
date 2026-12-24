# 05 Study method

## Topic workflow

| Step | Action | Target |
|---|---|---|
| 1 | Prerequisite check: list what the topic assumes; fix gaps first | No unknown prerequisites |
| 2 | Objectives: turn section headings into 3-6 questions you must answer | Written list |
| 3 | Cold pre-test: 2-3 exercises before reading | Attempt, score not important |
| 4 | Active reading: cover each worked example and attempt it for 2-5 min. Lecture only if still unclear after 2 reads | Every example attempted |
| 5 | Closed-book recall: write definitions, theorems, key steps from memory | Gaps marked |
| 6 | Routine exercises, family rule ([02-syllabus.md](02-syllabus.md)) | 80% correct |
| 7 | Unfamiliar problems: starred, supplementary, harder sets | 50% correct |
| 8 | Timed mixed test on the topic | 75% |
| 9 | Delayed retest after 2-3 weeks | 75% |

## Mastery rubric (0-2 each, total /12)

| Criterion | 0 | 1 | 2 |
|---|---|---|---|
| Concepts | Cannot state | States with errors | States and explains |
| Mechanism | Cannot derive | Partial derivation | Derives why it works |
| Standard problems | <50% | 50-79% | >=80% |
| Unfamiliar problems | <25% | 25-49% | >=50% |
| Timed | <50% | 50-74% | >=75% |
| Retention (2-3 wk retest) | <50% | 50-74% | >=75% |

| Score | Decision |
|---|---|
| >=10 | Advance |
| 8-9 | Advance; add topic to revision queue |
| <8 | Stay. Max +3 weeks, then advance and carry the topic forward as a weak topic |

## What the app does with a mastery score (a soft gate)

You score a chapter 0-12 in the Syllabus (open the chapter, then "Pages, exercises, mastery, dates, notes"). You can also record which of the six checks was weakest. The app never stops you moving on: a block is still done when its essential chapters are done, and an unticked exit test only shows "exit test pending". What the score does:

- **Status.** Each chapter, and each block, gets a plain chip. A block uses the lowest score among its essential chapters that have one. "Mastery ok" means every scored chapter is 10 or more. "Revise N chapters" means the lowest is 8 or 9. "Low mastery in N chapters" means the lowest is below 8. "Not scored" means none of its essential chapters has a score. The chips appear on the Timeline block tables, the Syllabus chapter rows and the Dashboard's "Now" lines.
- **Scores of 8 or 9** add no time. The chapter goes to the revision queue.
- **Scores below 8** add revision time to the projection: 25% of that chapter's study hours, added to its block. The extra time added to one block never exceeds 3 weeks of that lane's content hours.
- **When the extra time stops.** 3 calendar weeks after the block ended, or when you tap "Carry forward" on the chapter in the revision queue. The chapter stays in the queue (the weak topic carried forward) until its score is 8 or more. Changing the score ends a carry-forward, because it belonged to the old score. If the block ended less than 3 weeks ago, the extra time is a short revision stint in that lane right after the block.
- **Not scored** adds no time (there is no data). The Dashboard and Targets say "N chapters not scored" for chapters you have finished without a score.
- **Revision queue.** Targets and the Syllabus list every chapter scored below 10, lowest first, with its score, the weakest check if you recorded one, and whether extra time is on the plan.
- **Risks.** "Low mastery in N chapters" (medium) appears when any chapter is below 8, and links to the queue. Scores of 8 and 9 are not a risk.
- **Exit tests** stay manual ticks. Pending exit tests never block anything.

## Problem classification (after every problem)

| Code | Meaning | What to record |
|---|---|---|
| S | Clean solve | Log line only |
| S* | Solved, slow or messy | One line: trigger -> idea |
| M | Missed or needed help | Note: trigger missed, key idea (<=2 sentences), mistake tag, check-next-time. One Anki card. Re-solve original at +3 days (outline). Sibling problem at +14 to +21 days |
| T | New technique | Update the technique note |

Post-solve analysis: max 20 min.

## Mistake tags (fixed list of 12)

`misread`, `missed-observation`, `wrong-method`, `proof-gap`, `unjustified-assumption`, `edge-case`, `off-by-one`, `overflow`, `implementation-bug`, `arithmetic`, `no-testing`, `time-management`

Every Sunday: take the top 2 tags from the last 4 weeks and turn them into a pre-submit checklist.

## Stuck rule

| Problem type | Think alone | Then |
|---|---|---|
| At your level | 20-30 min | Hint -> 15 more min -> editorial -> re-implement or re-write yourself without looking |
| Stretch | 45-60 min | Same |
| Proof | 20 min | Same |

## Hours that count

- H-hours: time on problems you cannot yet solve easily, unaided, or under timed test conditions.
- Total hours are not H-hours. Track both.
- Trusted metrics: H-hours, unaided solve rate on unseen problems in a fixed difficulty band, retention score, timed test scores, sleep.
- Marking progress: log the work (Log session) and log test scores in the same place. The app derives chapter, block, exit-test and numeric year-goal status from them; the only hand ticks are the ones you choose to override.

## Load progression

- Raise planned hours by about 10% only after 2 consecutive weeks with all of: >=90% of H-blocks done, retention >=80%, sleep >=7 h, fatigue <=3/5, solve rate stable or rising.
- Deload (about -40% hours) every 6-8 weeks and after exams.

## Evidence

| Claim | Source |
|---|---|
| Ericsson 1993: top violinists practised about 3.5 h/day in 60-90 min sessions and slept about 1 h more. Not a ceiling for study hours; an argument for structured sessions and sleep | [Psychology Today](https://www.psychologytoday.com/sg/blog/social-instincts/202605/2-productivity-rules-successful-people-ignore-on-purpose) |
| Macnamara 2014 meta-analysis: deliberate practice explained 26% of variance in games, 4% in education | [Psychological Science](https://journals.sagepub.com/doi/10.1177/0956797614535810) (unverified) |
| Dunlosky 2013: practice testing and distributed practice rated high utility | [PubMed 26173288](https://pubmed.ncbi.nlm.nih.gov/26173288) (unverified) |
| Rohrer 2019 classroom RCT: interleaved review 61% vs blocked 38% on a test one month later | [Rohrer 2019 PDF](https://gwern.net/doc/psychology/spaced-repetition/2019-rohrer.pdf) |
