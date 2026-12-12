# ADR 0008: Phase 7 evaluation and progress

Date: 2026-12-12 · Status: Done (slices 7.1 to 7.6)

## Context
After an interview the candidate gets a report scored from a fixed rubric (FR-40 to FR-45), and progress over time
(FR-50 to FR-52). Slices: 7.1 rubrics and evaluator, 7.2 queue, storage and API, 7.3 delivery estimates, 7.4 report
page, 7.5 progress, 7.6 quality check with Gemini.

## Decisions
1. **Rubrics are versioned files** (`backend/src/main/resources/rubrics/<type>/v<n>.yaml`), read at startup.
   - The highest version scores new interviews. Older versions stay, so old reports keep their labels.
   - Criteria follow PRD §8, with written descriptions for scores 1, 3 and 5.
   - Criterion keys are stored with scores and used by trends. A test fixes the released keys.
2. **The LLM judges; code decides what is accepted** (`Evaluator`).
   - The output schema is sent to Gemini, but treated as a request only. `ReportParser` requires every criterion,
     with a whole score from 1 to 5.
   - The overall score is the plain average of the criteria, to one decimal, computed in code.
   - `EvidenceVerifier` looks for each quote in the candidate's turns, ignoring case and punctuation. A wrong turn
     number is corrected. Invented quotes, interviewer quotes and quotes under three words are dropped.
   - An unusable report, or one with unverified quotes, is asked for once more, and the better one is kept. A
     criterion can therefore end up without a quote; the report page must handle that.
3. **Under 150 candidate words there is no score** and no LLM call: status `NOT_ENOUGH_TO_EVALUATE`.
4. **Prompt injection:** the transcript is sent as one JSON object per line, so a candidate cannot forge a turn. The
   prompt says it is data. A candidate could still try to talk the LLM into a better score; the only report
   affected is their own.
5. **Gemini** (`GeminiEvaluatorLlm`): `generateContent` with `responseMimeType` and `responseJsonSchema`,
   temperature 0, 80 s per request, one try on each model. Longer retries belong to the worker (7.2).
   - The current Gemini docs list these fields, but do not confirm Flash-Lite support or say which schema limits are
     enforced. Works on the real API with `gemini-3.5-flash-lite` (7.6).
   - Thinking tokens count as output in the usage ledger.
6. The LLM gets the interview settings and transcript, never the candidate's name or email from the account.
7. **The `evaluations` row is the job** (V5, slice 7.2). It is inserted in the transaction that ends the interview,
   by the live session or the sweeper, so no finished interview is missed. Interviews cut off early are queued too.
   Interviews that ended before V5 get no report.
8. **Worker:** one evaluation at a time, polled every 2 s, on its own thread. The scheduler's threads also run the
   timers of live interviews and must not wait for an LLM.
   - Temporary failures are tried again after 1 and 2 minutes; after 3 attempts, or a permanent failure, `FAILED`.
   - A lease (6 min) lets another worker take over after a crash. A worker that lost its lease cannot save.
   - LLM usage is recorded for every attempt, also when the interview was deleted meanwhile.
9. **API:** `GET …/evaluation` always answers 200 with `{status, report}` (the plan had 202 while waiting): one shape
   covers all five statuses. No evaluation → 404. `POST …/evaluation/retry` works only when `FAILED`, 5 per hour per
   user.
10. **Integration tests use their own schema** (`callcoach_it`, `src/test/resources/config/application.yml`) with the
    worker off. In the shared schema a test could have scored a real interview with the fake LLM.
11. PostgreSQL error details are off (`logServerErrorDetail`): they can contain candidate text.
12. **Delivery estimates** (FR-43, slice 7.3) use timing measured in the browser (`SpeechClock`). The Web Speech API
    gives no word timestamps, so an answer is timed from when its recognised text grows.
    - The browser sends start delay, speech time and long pauses (2 s or more) with `turn.final` (V6). Bad timing is
      ignored; the answer still counts. Typed answers have none.
    - With a silence setting of 1.2 or 1.5 s (the default), a 2 s pause ends the answer. Pauses are then "not
      measured" (null), never 0. The average time before starting to answer is reported in every case.
    - `DeliveryEstimator` pools answers of at least 10 words and 5 s, and needs 20 s of speech in total. It runs when
      the report is read, so nothing derived is stored.
    - Only clear fillers count ("um", "you know", "basically"), not "like" or "so". Browsers often leave out "um" and
      "uh", so the real number is probably higher. The report page must say so.
    - Estimates are not part of any score and are not sent to the LLM.
13. **Report page** (`/interviews/:id/report`, slice 7.4), linked from the finished interview and the interview page.
    - It asks for the evaluation every 2 s until the status is final, and says so after 60 s. A failed check while
      waiting is tried again.
    - Evidence quotes link to the highlighted turn in the transcript on the same page. A score without a verified
      quote says so.
    - Score bars use one colour: a low score is not an error. The score is always written out as well.
    - It says the report is written by AI, can be wrong and doesn't predict a hiring decision.
    - The API client now accepts any empty success reply, not only 204: the retry endpoint answers 202 without a body.
14. **Progress** (slice 7.5) is one endpoint, `GET /progress?type`, instead of the planned summary and trends pair: both
    read the same rows. Without a type it picks the type of the latest scored interview.
    - It returns the latest 50 scored interviews of a type, in the order they ended, and the criteria of the current
      rubric. Nothing is aggregated in the database.
    - Focus areas (`FocusAreas`) are the three lowest averages over the last 5 scored interviews. Ties keep the
      rubric's order. A criterion with only top scores is left out.
    - Scores are judged for the chosen seniority, so the page says when a trend mixes levels.
    - The history list gets `overallScore` (null without a finished report) with one extra query per page.
15. **Charts are a small SVG component** (`TrendChart`), not Recharts as planned: every chart is one line on a fixed
    1 to 5 scale, so a dependency isn't justified.
    - One small chart per criterion instead of many lines in one. Points are evenly spaced, one per interview, and
      open the report. All values are also in a table.
16. **The evaluator thinks before it scores** (`evaluator-thinking-level: high`, slice 7.6). With the model's default,
    one average interview scored 2.8 to 3.8 over 5 runs, although the temperature is 0. The same interview, 8 runs
    per level:

    | Thinking level | Overall scores | Spread | Time per report |
    |---|---|---|---|
    | minimal | 2.8 to 3.6 | 0.8 | about 5 s |
    | medium | 3.2 to 3.8 | 0.6 | about 5 s |
    | high | 3.2 to 3.6 | 0.4 | 10 to 15 s |

    - Two later sets of 5 runs at high also had a spread of 0.4. All 18 runs together lie between 3.2 and 3.8.
    - A weak interview scored 1.0 and a strong one 5.0 in every run. Nine questions took about 17 s.
    - Thinking counts as output, so the limit went from 8192 to 24576 tokens (a long interview used 8373).
    - `EvaluatorQualityCheck` repeats these checks. Run it after changing the model, the prompt or a rubric. It is not
      part of `test` or `verify`, because it uses the free quota.

## Consequences
- With a second rubric version, trends would mix scores from both versions for criteria that keep their key. The
  version change must then be marked on the chart (`rubric_version` is stored).
- Practice time and streaks (FR-53, "could") are not built.
- `EvaluationResponse.report` and `EvaluationReport.deliveryEstimates` can be null, but openapi-typescript drops that for referenced types. The frontend
  adds it back in `features/report/reportApi.ts`.
- The delivery numbers have been checked with simulated speech only, not with a real voice in Chrome or Edge.
- Consistency was measured on one made-up behavioural interview. The HR, technical and system design rubrics, and real
  candidates, are not measured.
- In the worst case one attempt makes four 80 s requests, still within the 6 min lease.
