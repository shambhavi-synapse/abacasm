# Abacasm

An interactive Soroban and mental arithmetic workspace. Created by Shambhavi.

Vanilla HTML, CSS and ES modules, with no runtime packages, backend, analytics or paid APIs. The original supplied logo is included unchanged. Lexend and Fraunces are bundled with their Open Font Licenses.

## Workspaces

- Interactive Soroban: 7, 13, 17 or 23 rods, three board sizes, exact decimal placement, click/keyboard/directional drag, configurable beads/frame, hidden-value practice.
- Twelve lessons with step-by-step boards and independent challenges: fundamentals, finger techniques, direct operations, complements of 5 and 10, carry/borrow, combined complements, multiplication, division, decimals and mental transition.
- Bead Recognition, Number Visualization, Memory Recall, Mental Calculation and Flash Anzan. Guided or independent, configurable digits, rounds, terms, displays, gaps and countdowns where applicable. Pause freezes timers and hides the prompt; background tabs pause automatically.
- Generated addition, subtraction, multiplication, exact division and parenthesized mixed arithmetic. Decimal arithmetic uses integer scaling and BigInt, without floating-point answer comparisons. Maximum digits constrains operands; results can have more digits. Multiplication and division have two operands. Mixed expressions are explicitly left-associated. Flash Anzan supports addition, subtraction or mixed signed terms.
- Timed answers or timed sessions, untimed practice, answer review, calculation steps and retrying missed questions.
- Progress: lifetime totals, latest 500 sessions, accuracy, response time, practice frequency, questions, operation/mode breakdown, recent comparisons, personal bests, history filters and CSV export. JSON backup/import validates settings and records before replacing data. History pruning preserves lifetime totals and personal bests.
- Mathematician's Notebook, Oxford Green and Mathematical Editorial, each light/dark. Responsive layouts, local fonts, keyboard controls, reduced motion and service-worker offline support after a successful first visit.

## Run and test

Serve the repository with `python3 -m http.server 8080`. Open `http://localhost:8080`. ES modules require HTTP rather than `file://`.

Run `npm test` with Node 22 or newer. The independent rational-expression verifier checks 30,000 generated arithmetic questions, alongside 6,000 flash sequences, bead state transitions, capacity, import validation, retention, storage failures and personal bests.

For real Chromium regression checks:

```sh
pip install -r requirements-dev.txt
python -m playwright install chromium
python tests/browser.py
```

The browser suite exercises every route at 360, 390, 768 and 1440 pixels in all six appearances, original-logo bytes, local fonts, all mental modes, lessons, answer review, timers, pause, import/export, 23 rods, decimals and offline reload. Reports and screenshots go to ignored `test-results/`. `CHROMIUM_PATH` may point to an existing browser. These tools are test dependencies only.

The GitHub Actions workflow runs tests, uploads the reports, and deploys the static artifact to Pages only after validation passes. Initial Pages enablement may require the repository owner to select **Settings → Pages → Source → GitHub Actions** if the workflow token cannot enable Pages.

## Structure

`core.js` handles exact maths and settings; `abacus.js` handles rod state and input; `storage.js` validates and stores records; `session.js` controls exercises; `clock.js` supplies pausable timing; `lessons.js` contains the lessons; `charts.js` renders SVG and HTML charts; `app.js` coordinates routes and settings.

## Practical limits

Records are local to one browser profile and origin. Export a backup to transfer devices or protect against cleared site data. Private browsing and full storage may prevent persistence; a visible notice explains this and the current visit remains usable. Offline use requires the first asset cache to finish. The visual board has nonnegative capacity up to 23 rods; generated arithmetic can have signed or larger answers, entered as text. Charts use retained history; bests and lifetime totals also include older sessions. Guided hints support practice and do not replace instruction from a teacher.

Finger-technique reference: [Japan Abacus Federation](https://www.shuzan.jp/english/preliminary/).
