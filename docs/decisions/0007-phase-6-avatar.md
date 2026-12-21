# ADR 0007: Phase 6 avatar and behaviour

Date: 2026-12-09 · Status: Code complete 2026-12-12 (slices 6.1–6.3). Frame rate in a visible tab still to confirm.

## Context
Phase 6 puts an animated interviewer in the room (PRD §9, ARCHITECTURE §3.4). The plan was TalkingHead (D5)
driving a licensed rigged GLB (D3). No such model exists yet:
- TalkingHead ships none (ADR 0002, F7).
- Ready Player Me has closed.
- Adapting MPFB (CC0) or RocketBox (MIT) to the spec needs Blender work (1–2 weeks), and Blender isn't installed.

## Decisions
1. **D3 for now: a code-built avatar** (chosen by the user, 2026-12-09). It is a stylised head and shoulders
   drawn in three.js. There is no asset or licence question, and it works today. A realistic GLB with
   TalkingHead stays possible later. **D5 is deferred**: TalkingHead is adopted only once a suitable GLB exists.
2. **One seam: `AvatarDriver`** (`frontend/src/features/avatar/avatarDriver.ts`).
   - It takes targets that the driver eases towards: `setMood`, `lookAt`, `gesture`, `blink`, `setPosture`,
     `setSway`.
   - Mouth shapes use the 15 Oculus visemes, the same set as TalkingHead and ARKit models, so a later driver can
     be swapped in without touching the room.
3. **Lip sync from words** (`lipSync.ts`).
   - Rough spelling-to-viseme rules: digraphs first, repeated shapes merged, silent "h", and a silent final "e"
     only in words over three letters.
   - The shapes are spread over each word's time, with vowels getting 1.5× the time of consonants.
     `LipSyncTrack.sample(t)` gives the shape and its weight for each frame.
   - When a voice sends no `boundary` events, `estimateSchedule` times the words from their length (65 ms per
     letter, longer pauses after sentences). This logic comes from the Phase 0 spike.
4. **`BehaviourController`** turns the room's state into commands (PRD §9). It takes the time as a parameter and
   an injectable random source, so tests are deterministic.
   | Phase | What the avatar does |
   |---|---|
   | idle | Neutral face, looks ahead, breathing sway. |
   | speaking | Smiles for the greeting and goodbye, otherwise neutral. Looks at the candidate, glancing aside every 4–9 s for 0.6–1.2 s. A gesture (tilt or shrug) at about 35% of sentence starts, with a 4 s cool-down. |
   | listening | Attentive face with a slight smile, leans forward. Nods while the candidate talks, the first after 2–4 s, then every 3–7 s. |
   | thinking | "Considering" face. Looks up or aside, then back after 0.8–1.5 s, with a small tilt. |
   - Blinks happen every 2–6 s in every phase, sometimes twice in a row.
   - A demanding persona smiles at 0.35× the strength.
   - Reduced motion (PRD §10): no sway, glances half as often, nods half as often, and gestures at 10% of sentence
     starts instead of 35%.
5. **Known gap:** the code-built avatar has no hands. PRD §9's hand gestures (open palm, gestures at clause
   starts) are replaced by head and shoulder movement until a rigged model exists.
6. **Drawing the code-built avatar (Phase 6.2, 2026-12-09).** `frontend/src/features/avatar/code/`.
   - Adds `three` 0.186 and `@react-three/fiber` 9.8 (the versions from the Phase 0 spike and ARCHITECTURE).
   - The avatar is built from primitive shapes, with no model file: head, ears, hair (short or long, per persona),
     eyes with irises and lids, brows, nose, a mouth opening with two lips, neck, torso and shirt. It sits behind a
     desk in front of a wall, with a head-and-shoulders camera.
   - `CodeAvatarDriver` implements `AvatarDriver` without WebGL, so it is unit-tested:
     - Each part eases towards its target at its own speed: mouth 35 ms, gaze 90 ms, mood 400 ms, posture 700 ms.
     - Gestures (nod, tilt, shrug, lean-in) are short bumps, and a blink lasts 160 ms.
     - The head turns part of the way towards where the eyes look.
     - Each of the 15 visemes maps to jaw opening, lip width and roundness.
   - `rigPose.applyPose` maps a pose onto the meshes once per frame, without React re-rendering. The stage owns
     the rig and hands the avatar component a stable ref callback for each part.
   - `AvatarController` is the one object the room will use. It combines the behaviour rules, the lip-sync track
     and the driver, with `setPhase`, `word` (boundary events), `sentence` (estimated timings when a voice sends
     no boundaries), `silence`, `candidateHeard` and `frame`.
   - Fallback: an up-front WebGL check plus an error boundary call `onUnavailable`, so the room can stay text
     only. R3F's `fallback` prop was not used, because it is always mounted inside the `<canvas>`.
   - Bundle: three.js is in a lazy chunk of 918 kB (244 kB gzipped). The `/dev/avatar` preview page exists only in
     development, so the production bundle has no 3D code until 6.3 adds the avatar to the room.
   - Frame rate in the built-in browser on an integrated AMD Radeon: **31–51 fps** while the browser gave 58
     animation frames a second, so the target is met. Measured in a hidden pane while a measuring script was
     running, so it understates a visible tab. Later readings at 1–11 fps came from the pane being throttled
     (1.5 animation frames a second with no avatar), not from the avatar. To confirm in 6.3 in a visible Chrome
     tab.
7. **The avatar in the interview room (Phase 6.3, 2026-12-12).**
   - The room owns one `AvatarController`, so the avatar keeps its state across re-renders.
   - `avatarPhase(state, voiceBusy)` picks the behaviour:
     - speaking while the local voice is busy or the server says INTERVIEWER_SPEAKING (the voice can outlast
       the server state), with a greeting smile on the first interviewer turn;
     - thinking in THINKING, listening in LISTENING;
     - idle otherwise (ready, paused, ended).
     There is no goodbye smile yet: the server sends no "closing turn" signal.
   - Lip sync: `InterviewerVoice` gained `onSentenceStart(turnId, text)` for each utterance. The live hook takes a
     `SpeechObserver` (`sentence`, `word`, `silence`) and passes on sentence starts, word boundaries, and the
     end, cancellation or failure of speech.
   - A sentence's mouth timings start as estimates, and the first real word boundary replaces them. This works
     for voices with and without boundary events, with no timeout.
   - The candidate's changing caption triggers listening nods.
   - New settings, stored with the voice settings:
     - "Show the interviewer" (on by default);
     - "Reduce motion", which follows the system's `prefers-reduced-motion` until the candidate sets it.
   - The panel sits above the conversation (16:9, at most 42% of the screen height) and loads three.js only when
     shown. Without WebGL, or if the stage fails, a plain message says the interview works the same with voice
     and text.
   - Tests: the avatar's phases, plus a room test proving the voice drives the avatar: thinking → greeting →
     sentence lip sync → still speaking after LISTENING → silence → listening. The test setup stubs
     `getContext`, since jsdom has no WebGL.
   - Browser check with the fake LLM: the avatar shows in the ready card and during the interview. The turn
     indicator and avatar went speaking → your turn, and the interview ended normally.
   - The frame rate could not be measured in the room: the built-in browser draws no frames while the Claude
     window is out of view (0 per second). The 6.2 reading (31–51 fps) stands until a check in visible Chrome.
   - Bundle: main 330 kB (103 kB gzipped); avatar chunk 918 kB (244 kB gzipped), loaded with the room's panel.

## Consequences
- Slice 6.2 draws the avatar (adds `three` and `@react-three/fiber`, loaded only in the room).
- Slice 6.3 connects it to the room and measures the frame rate (target ≥ 30 fps on integrated graphics).

## Amendment (2026-12-21): GLB interviewers
The avatar is now a `.glb` model per persona, driven through ARKit and viseme morph targets and its own bones
(`frontend/src/features/avatar/glb/`). It replaces the VRM models and `@pixiv/three-vrm`. The `AvatarController`
contract is unchanged. The models are third-party, non-commercial files (`frontend/public/avatars/LICENSE.md`), so
they must be replaced before any commercial use.
