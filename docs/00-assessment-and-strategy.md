# 00 Assessment and strategy

As of 19 Dec 2026. Links checked that day; "unverified" means the page blocked the checker, not that the claim is false.

## Starting point

| Area | Level now | Where the plan fixes it |
|---|---|---|
| Calculus | High-school only | From scratch: M2, M3, M6 (single variable), M11 (multivariable) |
| Linear algebra | High-school only | From scratch: M7, M8 |
| Discrete maths | Rosen 1.1-1.5 read, no proofs | M1 (proofs), M4, M10 |
| Probability, statistics | School only | M5, M6, M9 (Ross; Stat 110 lectures optional), M12; statistics after GATE in M17 (18.650 with Wasserman, All of Statistics) |
| Python | Fundamentals, OOP, NumPy, MIT 6.0001 to about PS4 | Enough for IMC Prosperity 2027 as practice |
| C | Pointers, structs, dynamic memory | Fast start on C++ (P1) |
| DSA / CP | Arrays only, no rating | P1-P6 |
| College | Tier-4 private, JEE Main 80th percentile | Pedigree filter is the main obstacle |
| Hardware | 4 GB Pentium laptop, phone | Online judges and g++; no heavy tools |

Block ids and dates: [01-roadmap-timeline.md](01-roadmap-timeline.md).

## Odds

- Possible but hard. No verified public case found of a tier-4 Indian B.Tech going directly to an elite quant internship (Jane Street, HRT, Optiver, IMC, Citadel Securities).
- Interviews are merit-based once you are in. The bottleneck is getting a resume read.

| Evidence | Source |
|---|---|
| Jane Street hired IIT Bombay, Delhi, Madras class of 2026 for Hong Kong via PPOs | [Mint](https://www.livemint.com/education/jane-street-hiring-iits-sebi-sat-hft-11770625907690.html) |
| Jane Street vs SEBI still before the tribunal (Aug 2026) | [BusinessWorld](https://www.businessworld.in/article/ai-crash-the-big-mystery-619493) |
| Graviton names IITs, IIITs, BITS as priority campuses | [TraderMaths](https://www.tradermaths.com/trading-firms-prep/graviton) |
| Graviton QR intern posting asks for a degree "from IITs" | [Prosple](https://in.prosple.com/graduate-employers/graviton-research-capital-india/jobs-internships/quantitative-researcher-intern) |
| Jane Street: about 250 interns from 50,000+ applications (community estimate) | [Extern](https://www.extern.com/post/jane-street-internship-guide) |
| Jane Street trading process starts with phone interviews, no OA | [TradingInterview](https://www.tradinginterview.com/jane-street-interview-process/) (unverified) |
| Graviton 2028-grad SWE intern posting was open 13-22 Jul 2026 (9 days) | [Built In](https://builtin.com/job/intern-software-engineer-2027/10151980) |

## Routes, ranked by realism

| Rank | Route | Odds | Control | What it needs |
|---|---|---|---|---|
| A | GATE 2030 as the main attempt (Feb 2030; a score is valid for 3 years, so it is in time for 2030 M.Tech admission), GATE 2029 as an optional practice attempt -> IISc/IIT M.Tech -> campus quant placement | Best | High | GATE rank in the top few hundred; placement outcomes not verified, check each institute's report |
| B | Strong CP + C++ systems project -> off-campus quant dev/SWE intern at an Indian HFT or [Optiver Mumbai](https://www.optiver.com/join-us/locations/mumbai/) | Medium-low | Medium | CF 1800+ or ICPC regional result, Project 1, fast applications ([Quadeye](https://builtin.com/job/intern-quant-strategist-2028-batch/10816278), [Tower](https://tower-research.com/internships/)) |
| C | SWE at a strong company -> lateral move to quant dev after 1-3 years | Medium | Medium | Same CP/DSA base; evidence is anecdotal |
| D | Off-campus quant trader intern | Low | Low | Probability depth, mental maths, Prosperity/QuantFest ranks; applying is cheap |
| E | Quant researcher intern from B.Tech | Very low | Low | Usually needs research output or top-campus degree; revisit after M.Tech |

Run A as the base plan. B and D are parallel bets that reuse the same work.

## What a recruiter can check without knowing your college (in order)

1. Competition ranks: Codeforces rating, ICPC regional, IICPC CodeFest/QuantFest, IMC Prosperity.
2. One deep C++ performance project with tests and latency benchmarks (the order-book lab, tracked in Projects, docs/11).
3. A referral (contest communities, open source, alumni of programs you attend).
4. CGPA. Used as a filter; many programs state cutoffs (often 8.0 or higher). Keep it high.

## Extreme top end (reference, not a model)

| Fact | Source |
|---|---|
| Shreyan Ray, BS Mathematics and Computing, IIT Kharagpur | [India Today](https://www.indiatoday.in/amp/education-today/news/story/iit-kharagpur-shreyan-ray-rs-52-crore-jane-street-offer-missed-iit-cse-chose-maths-3057522-2026-12-09) |
| IOI 2023 silver (school), India's first Codeforces LGM (Oct 2025), 2x ICPC World Finals, won IICPC CodeFest and QuantFest 2025 | same |
| Jane Street internship May-Jul 2026, then PPO | same |

- He had olympiad-level training from school. Do not benchmark yourself against him.
- Lesson: verifiable competition results are the signal that gets past pedigree filters.

## Choices this plan makes

- Two lanes only (maths, programming), at most 2 main subjects at once.
- Maths taught from scratch, in the order interviews and GATE need it: proofs, calculus, counting, probability, linear algebra.
- Progress measured by exercises solved and timed tests, not pages read.
- GATE is the controllable route; quant applications run on top and never replace it. GATE 2030 is the main attempt and GATE 2029 is practice, because the plan does not fit GATE 2029 at realistic hours (docs/10) and squeezing all GATE content into 2028 would displace the 2028 internship and project work. Settings, "Main GATE attempt", switches it to 2029 if a full-length mock in about Oct 2028 is strong.
- GATE subjects are studied from PW lectures (one source per subject), with GATE Overflow past questions as the exit test. No subject textbooks are planned for them.
- Cost: free resources plus books already owned; PW lectures; one paid GATE mock series (the final mocks, Dec 2029 to Jan 2030, or earlier if you sit GATE 2029 for real); Wasserman is the one statistics book to buy or borrow ([03-resources.md](03-resources.md)).
