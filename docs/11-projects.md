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

Stage 1 also includes the reading of learncpp chapters 9 to 18 (the C++ the order book needs). That reading is counted in Stage 1 hours, on top of the 60-80 h of building: at the study rate of 1.2 lessons an hour it is about 82 h for the 98 lessons in the budget (see Reading below). Stage 0 and Stage 1 share one window (Sep 2027 to Feb 2028). Stage 0 is a small first step inside it. In total the stages need about 205 to 255 h of building plus about 82 h of Stage 1 reading. Stage 3 runs alongside the college ML course (3rd year). Stage 2 is the stage the HFT28 internship postings (about Jul 2028) depend on.

Optional extensions: a multithreaded feed to book over a lock-free SPSC queue (X1), and a market-making simulation with inventory risk (X2). Open-source contributions to one organisation are a later idea, not a stage.

## Hours rule

Your study hours per week are for study only; project hours are extra. Settings has "Hours per week for projects" (default 5). They are used only inside a stage window: a window opens on its start date and stays open until the stage is marked done. Exam weeks pause project hours like they pause study. Project logs are separate from the study log and never change study targets, pace or the GATE 2029 check.

The project projection takes the remaining planned hours of each stage (optimistic from the low end of the range, likely from the middle, pessimistic from the high end), minus the hours logged. It divides them by your project pace and chains the stages in order, each not before its start date. The pace is your setting until two active weeks are logged, then a blend with your real weeks, as in the study pace.

## Reading in Stage 1 (learncpp chapters 9 to 18)

learncpp chapters 9 to 18 are 126 lessons (about 105 h at the engine's rate of 1.2 lessons an hour, blended with your own pace once you log). They are not study-lane effort, so they used to be in no budget. Now they are Stage 1 reading hours: the Stage 1 budget is 60-80 h of building plus the reading, the Stage 1 projection counts the reading hours left (by lessons you finish in the Syllabus), and the Projects view shows them as "Reading" inside Stage 1.

My judgment, from the lesson titles only: 23 lessons are marked Stretch because the order book does not need what they cover, and the optional constexpr chapter F (5 lessons) stays out. Their hours (about 19 h and 4 h) are left out of the budget, so the budget counts 98 lessons, about 82 h. The marks are shown in the app and listed here; read any of them and your progress counts it.

| Chapter | Lessons marked Stretch | Reason |
|---|---|---|
| 9 Error detection | 9.2 Code coverage; 9.5 std::cin and invalid input | A testing metric; the order book reads files, not std::cin |
| 10 Type conversion | 10.9 Type deduction for functions | A convenience; write the types out |
| 11 Overloading and templates | 11.4 Deleting functions; 11.9 Non-type template parameters | Beyond the templates basics the order book needs |
| 13 Enums and structs | 13.3 Unscoped enumerator conversions; 13.4 Enum to and from a string; 13.5 Overloading the I/O operators; 13.14 CTAD and deduction guides; 13.15 Alias templates; 13.y Using a language reference | Use scoped enums; the rest is not needed |
| 14 Classes | 14.17 Constexpr aggregates and classes | constexpr is optional for the project |
| 15 More on classes | 15.8 Friend functions; 15.9 Friend classes; 15.10 Ref qualifiers | Keep data private and use member functions |
| 16 std::vector | 16.9 Array indexing with enumerators; 16.12 std::vector<bool> | Style point and a known oddity |
| 17 std::array and C-style arrays | 17.5 Arrays of references; 17.10-17.13 C-style strings, string constants, multidimensional arrays | The order book uses std::string, std::vector and std::array |
| 18 Iterators and algorithms | 18.1 Selection sort | Use std::sort (18.3) |

Everything on classes, references and pointers, templates basics, std::vector, iterators and the standard algorithms, and move semantics (16.5) stays in the budget.

### What it did to the dates

At 5 project hours a week with nothing logged (example start 21 Dec 2026, no exam weeks): before this change Stage 1 was projected to end 26 Dec 2027, Stage 2 to start 1 Mar 2028 and end 18 Apr 2028, 74 days before the HFT28 postings date (1 Jul 2028). With the reading counted, Stage 1 is projected to end 18 Apr 2028 (49 days after its planned end of 29 Feb 2028), Stage 2 starts 19 Apr 2028 and ends 6 Jun 2028, which is 25 days before the postings date. The slow case ends after the planned end of Stage 2, so Risks shows the existing low-severity warning from the start. Nothing is trimmed to hide it. Options if it gets worse: mark more lessons as Stretch (for example the rest of chapter 17, or chapters 13 to 15 beyond structs, classes and constructors), move part of the reading into the study lane before Sep 2027, or raise the project hours per week.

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
