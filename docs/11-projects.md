# 11 Projects: the order-book lab

One staged project, tracked in the Projects view and kept apart from the study lanes, syllabus, targets and study log. The study lanes (docs/01) no longer hold any project block. The plan starts in Sep 2027 at about 5 h a week.

## Stages

Hours are the planned range for the stage. Dates are the planned window; the app projects your real dates from the project hours you log.

| Id | Stage | When | Window | Hours | Deliverable |
|---|---|---|---|---|---|
| S0 | Stage 0: Setup | Sep 2027 - Feb 2028 | 2027-09-06 to 2028-02-29 | 10 | Repo, CMake, unit tests (GoogleTest), CI |
| S1 | Stage 1: Order book | Sep 2027 - Feb 2028 | 2027-09-06 to 2028-02-29 | 60-80 | C++ add/cancel/modify, price-time matching, unit tests |
| S2 | Stage 2: Replay and benchmark | Mar - Jun 2028 | 2028-03-01 to 2028-06-30 | 30-40 | Replay LOBSTER sample data, compare with its snapshots, benchmark in a release build. Ship by end Jun 2028 |
| S3 | Stage 3: Features and ML | Aug 2028 onward | 2028-08-01 to 2028-12-20 | 50-60 | Order-flow imbalance, spread and depth features; next mid-price move; baseline, logistic regression, gradient boosting; walk-forward splits; repeat on FI-2010 |
| S4 | Stage 4: Backtester | After Stage 3 (likely after GATE Feb 2029) | 2029-02-05 to 2029-04-15 | 40-50 | Event-driven backtester with spread-crossing costs, position limits, P&L and drawdown, out-of-sample only |
| S5 | Stage 5: Write-up | After Stage 4 | 2029-04-16 to 2029-05-06 | 15 | README with results, limitations and next steps |

Stage 0 and Stage 1 share one window (Sep 2027 to Feb 2028). Stage 0 is a small first step inside it. In total the stages need about 205 to 255 h. Stage 3 runs alongside the college ML course (3rd year). Stage 2 is the stage the HFT28 internship postings (about Jul 2028) depend on.

Optional extensions: a multithreaded feed to book over a lock-free SPSC queue (X1), and a market-making simulation with inventory risk (X2). Open-source contributions to one organisation are a later idea, not a stage.

## Hours rule

Your study hours per week are for study only; project hours are extra. Settings has "Hours per week for projects" (default 5). They are used only inside a stage window: a window opens on its start date and stays open until the stage is marked done. Exam weeks pause project hours like they pause study. Project logs are separate from the study log and never change study targets, pace or the GATE 2029 check.

The project projection takes the remaining planned hours of each stage (optimistic from the low end of the range, likely from the middle, pessimistic from the high end), minus the hours logged. It divides them by your project pace and chains the stages in order, each not before its start date. The pace is your setting until two active weeks are logged, then a blend with your real weeks, as in the study pace.

## HFT28

The HFT28 internship postings (about Jul 2028, date 2028-07-01 in docs/04) used to depend on block P7. They now depend on Stage 2, planned to end 30 Jun 2028. If Stage 2 is projected to end after that, Risks shows it (medium; high if it is projected on or after the postings date).

## Per stage: learn, interview, measure, mistakes

| Stage | Learn | Interview questions it prepares for | How to measure | Mistakes to avoid |
|---|---|---|---|---|
| S0 | CMake targets, GoogleTest, a basic GitHub Actions workflow | How do you build and test a C++ project? Debug against Release? | Clean-clone build in one command; CI green | Starting every stage and finishing none |
| S1 | learncpp ch 9-18; order books and price-time priority; data structures for price levels and order ids | Design a limit order book. What happens to queue priority on modify? | Unit tests incl. edge cases; complexity of add, cancel, match | Tutorial copies; starting every stage and finishing none |
| S2 | LOBSTER message format; release builds; median and p99 | How did you check correctness? How did you time it? | % snapshot match; median and p99 in release; messages per second over several runs | Debug-build latency; timing that includes I/O; single-run numbers |
| S3 | Order-flow imbalance, spread, depth; logistic regression and gradient boosting; walk-forward validation; FI-2010 | Why not split time series at random? What is look-ahead bias? | Accuracy and F1 against a baseline on later data; same table on FI-2010; several folds | Look-ahead bias; random time-series splits; single-run numbers; tutorial copies |
| S4 | Event-driven backtesting; spread cost; P&L and drawdown | How do you avoid look-ahead in a backtest? Which costs did you include? | Out-of-sample P&L and drawdown with and without costs | Look-ahead bias; ignoring costs; claiming profitable HFT |
| S5 | Writing an honest README | Walk me through the project in two minutes | A reader can rerun the results from the README | Claiming profitable HFT; single-run numbers; starting every stage and finishing none |

## Data and tools (all free)

| Item | Cost | Note |
|---|---|---|
| [LOBSTER free samples](https://php.lobsterdata.com/info/DataSamples.php) | Free | One trading day per ticker |
| [FI-2010](https://arxiv.org/abs/1705.03233) | Free | Public benchmark |
| Kaggle Optiver "Trading at the Close" | Free | Needs a free Kaggle account |
| GoogleTest, CMake, GitHub Actions | Free | Open source or free for public repos |

## Honest limits

- Without Stage 3, the 2028 internship applications show C++ and systems work but no ML. That is fine for quant developer and software roles, and weaker for AI/ML internships.
- LOBSTER free samples cover one trading day per ticker. Results on one day do not show a strategy works on other days.
- The project does not claim a profitable trading strategy. Free sample data is for learning and showing method.
- Hour ranges are estimates. Stage 4 and Stage 5 fall after GATE 2029 and depend on its result.
- The Stage 4 and Stage 5 windows are planned dates, not promises. If GATE 2030 becomes the main attempt, move them.
