# CallCoach – Product Requirements Document

Status: **Built as version 1** · Date: 2026-12-08
Companion documents: [ARCHITECTURE.md](ARCHITECTURE.md) (how we build it), [decisions/](decisions/) (why).

---

## 1. Vision

CallCoach is a premium mock interview platform. A candidate enters a virtual interview room and has a spoken conversation with a realistic 3D human interviewer, who asks relevant questions, follows up on the answers, reacts naturally, and afterwards gives detailed, evidence-based feedback. Repeated practice shows measurable progress over time.

**Product promise:** "The closest thing to a real interview, without the stakes."

## 2. Problem

- Candidates rarely get realistic practice. Friends are inconsistent; human coaches are expensive and hard to schedule.
- Text-based AI practice doesn't train the hard part: **speaking** clearly under mild pressure, to a face, in real time.
- Generic feedback ("be more confident") is not actionable. Candidates need specific, quoted, criterion-based feedback and a way to see improvement.

## 3. Target users

| Persona | Need | Typical use |
|---------|------|-------------|
| **Early-career engineer** (graduate, 0–2 years) | First technical and behavioural interviews; nervous about speaking | 3–5 short sessions a week before an interview season |
| **Experienced engineer changing jobs** (3–10 years) | System design and senior behavioural rounds | Targeted sessions for a specific role and level |
| **Career switcher / non-native English speaker** | Fluency, structure (e.g. STAR), clarity | HR and behavioural practice, pace and filler-word feedback |

v1 focuses on **software engineering roles**. The interview engine is role-agnostic, so other professions can follow without architectural change.

## 4. Goals and success metrics

| Goal | Metric | v1 target |
|------|--------|-----------|
| Feels like a real conversation | Median gap between end of answer and start of the interviewer's reply | ≤ 2.5 s (p95 ≤ 4 s) |
| Candidates finish interviews | Share of started interviews reaching the end | ≥ 70 % |
| Feedback is trustworthy | Score spread when the same transcript is evaluated 5 times | ≤ 0.5 points per criterion (1–5 scale) |
| Feedback is useful | Users rating the report "useful" or better | ≥ 75 % |
| Realism | Users rating the interviewer "natural" or better | ≥ 60 % |
| Zero cost | Money spent to build or use CallCoach (ADR 0003) | $0: free tiers and built-in browser features only |

## 5. Scope

### 5.1 In scope for v1 (MVP)

- Account creation, login, consent to voice processing.
- Interview setup: type, target role, seniority, difficulty, duration, interviewer persona.
- **Interview room:** 3D interviewer (half-body, seated across a desk), voice conversation, live captions, an "I'm done answering" control, pause and end controls.
- Four interview types: **Technical, HR, Behavioural, System design**, all spoken.
- Interviewer behaviours: lip sync, blinking, eye contact, listening, thinking, smiling, and natural hand gestures.
- Post-interview **evaluation report**: overall score, per-criterion scores, evidence quotes, strengths, improvements, a model answer outline for weak questions, and delivery estimates.
- **Progress tracking:** history of interviews, score trends per criterion and per type.
- Usage limits: monthly interview minutes per user.

### 5.2 Later (not v1)

- Shared whiteboard or code editor for technical and system design rounds.
- Interrupting the interviewer mid-sentence (barge-in).
- Uploading a CV or job description to tailor questions.
- Languages other than English.
- Multiple simultaneous interviewers (panel interviews).
- Payments and subscription plans; mobile apps; recording playback.

### 5.3 Explicitly never

- Scores for "confidence", "emotion" or "personality" presented as objective measurements.
- Analysing the candidate's face or video.
- Selling or sharing interview content.

## 6. User journeys

**J1 – First interview.** Sign up → consent screen (what is sent to which provider, nothing recorded) → microphone check (level meter, echo hint: "headphones recommended") → choose "Behavioural, Mid-level backend engineer, 20 min" → enter room → interviewer greets the candidate by name, explains the format → 5–7 questions with follow-ups → interviewer closes → "Your report is being prepared" → report appears (target ≤ 60 s).

**J2 – Answering a question.** The interviewer asks → mic opens automatically → captions show what is heard → the candidate pauses to think; the interviewer shows a listening expression and does **not** interrupt → candidate finishes (detected, or clicks "I'm done") → interviewer shows a brief thinking expression → asks a follow-up that refers to what was actually said.

**J3 – Reviewing progress.** Dashboard → list of past interviews → trend chart per criterion (e.g. "STAR structure: 2.6 → 3.8 over 6 interviews") → open any report → read evidence quotes for each score.

**J4 – Something fails.** Speech service drops → captions-only notice, auto-reconnect → if that fails, "Retry" without losing the conversation so far. Report generation fails → "We're retrying" and an automatic retry; never a silently empty report.

## 7. Functional requirements

Priority: **M** = must (v1), **S** = should (v1 if time allows), **C** = could (later).

### 7.1 Accounts and privacy
| ID | Requirement | P |
|----|-------------|---|
| FR-1 | Register with email and password; log in; log out. | M |
| FR-2 | Explicit consent before the first interview: the browser's speech recognition may send audio to the browser vendor; answers go to Google's Gemini free tier, where Google may use them to improve its products; no audio is stored. Users are advised not to share personal data. | M |
| FR-3 | Delete any interview, and delete the account with all its data. | M |
| FR-4 | Password reset by email. | S |

### 7.2 Interview setup
| ID | Requirement | P |
|----|-------------|---|
| FR-10 | Choose type (Technical, HR, Behavioural, System design), target role (free text, max 80 characters), seniority (Junior / Mid / Senior / Staff), difficulty (Standard / Challenging), duration (10, 20, 30, 45 min). | M |
| FR-11 | Choose an interviewer persona (name, look, voice, style: e.g. "friendly", "neutral", "demanding"). At least 2 personas at launch. | M |
| FR-12 | Microphone check with a level meter before entering the room. | M |
| FR-13 | Show remaining monthly minutes; block setup when the quota is used up. | M |

### 7.3 Interview room
| ID | Requirement | P |
|----|-------------|---|
| FR-20 | The interviewer speaks with a built-in browser voice (user can pick one) and its mouth movements follow the spoken words. | M |
| FR-21 | Turn-taking: the mic opens after the interviewer finishes; the answer ends by silence detection **or** the "I'm done" button; tolerant of thinking pauses (configurable, default ≥ 1.2 s of silence). | M |
| FR-22 | Live captions for both sides (can be hidden). | M |
| FR-23 | Interviewer states are clearly visible: **speaking, listening, thinking, idle**. | M |
| FR-24 | Interviewer non-verbal behaviour: blinking, eye contact, smiling (greeting, encouragement, closing), listening nods, a thinking expression, natural hand gestures while speaking. | M |
| FR-25 | Contextual conversation: follow-up questions refer to the candidate's actual answer; the interviewer covers the planned topics within the chosen duration. | M |
| FR-26 | Pause (freezes the timer and mic) and End interview (with confirmation). | M |
| FR-27 | Time awareness: the interviewer wraps up naturally near the time limit; a hard stop at the limit + 2 min. | M |
| FR-28 | Graceful degradation: if speech output fails, continue with captions; if speech input fails, offer to type the answer. | S |
| FR-29 | "Repeat the question" control. | S |
| FR-30 | Candidate can interrupt the interviewer (barge-in). | C |

### 7.4 Evaluation and feedback
| ID | Requirement | P |
|----|-------------|---|
| FR-40 | After the interview, generate a report with an overall score (1–5, one decimal) and per-criterion scores (1–5) from a **fixed, versioned rubric** per interview type (§8). | M |
| FR-41 | Every criterion score cites **evidence quotes** from the transcript, plus concrete feedback. | M |
| FR-42 | Per-question breakdown: question, summary of the answer, what was strong, what was missing, an outline of a stronger answer. | M |
| FR-43 | Delivery estimates: speaking pace (words per minute), filler-word rate, long pauses. Always labelled "estimate, for self-reflection". | M |
| FR-44 | Full transcript view. | M |
| FR-45 | Report available within 60 s of the interview ending (p90); progress shown while it is generated. | M |
| FR-46 | Ask a follow-up question about the report in text ("how could I improve my answer to Q3?"). | C |

### 7.5 Progress tracking
| ID | Requirement | P |
|----|-------------|---|
| FR-50 | Interview history: date, type, role, duration, overall score, status. Filterable by type. | M |
| FR-51 | Trend chart of the overall score and each criterion over time, per interview type. | M |
| FR-52 | "Focus areas": the 3 lowest-scoring criteria over the last 5 completed interviews of a type. | S |
| FR-53 | Streak and practice-time summary. | C |

### 7.6 Limits and administration
| ID | Requirement | P |
|----|-------------|---|
| FR-60 | Per-user daily interview limit (protects the shared free LLM quota); one live interview at a time per user. | M |
| FR-61 | LLM requests and tokens are recorded per interview, so remaining free quota is known. | M |
| FR-62 | Admin view of total requests per day against the free-tier limit. | S |

## 8. Interview types and rubrics (v1 draft)

Each criterion is scored 1–5 with written anchors (1 = not demonstrated, 3 = adequate for the chosen seniority, 5 = exemplary). Scores are relative to the selected seniority. Rubrics are versioned files; changing one creates a new version, and old reports keep their version.

| Type | What the interviewer does | Criteria |
|------|---------------------------|----------|
| **Technical** | Conceptual questions and verbal problem-solving for the role (e.g. backend: APIs, databases, concurrency); probes depth with follow-ups. | Technical accuracy · Depth of understanding · Problem-solving approach · Communication of reasoning · Trade-off awareness |
| **System design** | One design problem sized to the duration; asks the candidate to clarify requirements, then drives through components, data, scaling and failure. Spoken only in v1 (no whiteboard). | Requirements clarification · High-level design · Data modelling · Scalability and reliability · Trade-off reasoning · Communication |
| **Behavioural** | Competency questions (conflict, ownership, failure, leadership) with probing follow-ups. | Structure (STAR) · Specificity and ownership · Impact and results · Reflection and learning · Relevance to the question |
| **HR** | Motivation, career story, expectations, culture fit, "do you have questions for me?". | Motivation and fit · Clarity and conciseness · Professionalism · Self-awareness · Quality of the candidate's own questions |

## 9. Interviewer behaviour specification

| Session state | Face | Body | Gaze |
|---------------|------|------|------|
| Greeting / closing | Warm smile | Small open-hand gesture | At the candidate |
| Speaking | Lip sync; subtle brow movement on emphasis | Occasional hand gestures at clause starts (not every one), natural idle sway | Mostly at the candidate, short glances away |
| Listening | Attentive neutral, occasional small nod and slight smile | Still, leaning slightly forward | At the candidate, blinking normally |
| Thinking (waiting for the LLM) | Brief "considering" expression | Small posture shift | Short look up/aside, then back |
| Encouraging (candidate struggles, persona-dependent) | Soft smile | Open palm | At the candidate |
| Idle (paused) | Neutral, blinking | Breathing idle | Ahead |

Rules: behaviours must not loop visibly (randomised timing), gestures must not cover the face, and no exaggerated emotions. The persona's style changes intensity (a "demanding" persona smiles less).

## 10. Non-functional requirements

| Area | Requirement |
|------|-------------|
| Latency | See §4. Captions appear ≤ 500 ms after speech. |
| Rendering | 60 fps target, ≥ 30 fps minimum on a mid-range laptop (integrated GPU); avatar download ≤ 15 MB, cached. |
| Browsers | Latest Chrome, Edge, Firefox, Safari on desktop. Mobile is not supported in v1 (show a message). |
| Availability | Live interviews depend on the Gemini free tier (with a free fallback) and on browser speech support (Chrome, Edge; typed mode elsewhere); outages and daily limits show a clear message. Reports and history stay available. |
| Capacity | Bounded by the free LLM quota per day (see ARCHITECTURE §9), not by concurrency. |
| Security | OWASP Top 10 addressed; keys only on the server; users can only access their own data. |
| Privacy | No audio stored. Transcripts deletable. Providers named in the consent text. |
| Accessibility | WCAG 2.2 AA for all pages; captions in the room; full keyboard operation; reduced-motion setting tones down avatar motion. |
| Cost | Zero. No paid services or plans; no AI models run locally (ADR 0003). |

## 11. Assumptions

- Candidates use a desktop browser with a microphone, preferably with headphones.
- English only in v1.
- One or two licensed interviewer avatars are enough for launch; users do not create their own avatars.
- The Gemini API free tier (and at least one fallback free LLM) stays available, and the Web Speech API stays in Chrome and Edge.

## 12. Open questions for the product owner

1. Is v1 free for testers, or are paid plans needed at launch? (This changes the scope of FR-60/62 and adds payments.)
2. Launch personas: how many, which looks and voices? (Drives the avatar licensing decision.)
3. Should technical rounds include a code editor in v1, or is verbal-only acceptable? (Proposed: verbal-only.)
4. Data residency: do you need EU-only processing? (Not available on free tiers; out of scope while the project must be free.)
5. Default monthly quota per user (proposed: 120 minutes)?
