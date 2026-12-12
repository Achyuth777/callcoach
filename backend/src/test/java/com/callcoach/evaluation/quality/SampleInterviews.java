package com.callcoach.evaluation.quality;

import java.util.ArrayList;
import java.util.List;

import com.callcoach.evaluation.domain.EvaluationInput;
import com.callcoach.interview.domain.Difficulty;
import com.callcoach.interview.domain.InterviewType;
import com.callcoach.interview.domain.Seniority;
import com.callcoach.interview.domain.TranscriptTurn;

/** Made-up behavioural interviews: the same three questions, answered at three levels. No real person's words. */
final class SampleInterviews {

    private static final List<String> QUESTIONS = List.of(
            "Tell me about a time you had to deliver something under a tight deadline.",
            "Describe a disagreement with a colleague and how you handled it.",
            "Tell me about a mistake you made at work and what you learned.");

    private SampleInterviews() {
    }

    static EvaluationInput weak() {
        return interview(
                "Um, we have deadlines all the time. I think there was one last year. It was pretty stressful but we got "
                        + "it done in the end, so that was good. I just work hard and stay late when I have to. I don't "
                        + "really remember the details but everyone was happy I think.",
                "I don't really have disagreements. Some people are difficult to work with, and then I just do it my way "
                        + "or I avoid them. There was a guy who always complained about my code, but it was his problem. "
                        + "In the end the manager sorted it out, and I didn't need to do anything about it.",
                "Mistakes, hmm. I'm a bit of a perfectionist so I don't make many. Sometimes there are bugs, but that is "
                        + "normal in software and usually the testers find them. I guess I learned to be more careful. "
                        + "Yes, being careful is important, and also teamwork and communication and things like that.");
    }

    static EvaluationInput average() {
        return interview(
                "Last year our team had to release a new export feature in three weeks because a customer had asked for "
                        + "it. I was responsible for the backend. We split the work and had short meetings every day. I "
                        + "worked on the API and the file generation. We released it on time, and the customer was happy "
                        + "with it, although we had to fix a few small bugs afterwards.",
                "A colleague wanted to use a new framework and I thought it was too risky. We talked about it in a "
                        + "meeting and I explained my concerns about the learning curve. We decided to stay with the old "
                        + "framework for that project. It was a bit tense, but we still worked well together after that.",
                "Once I deployed a change without checking the configuration and the service was down for a short time. I "
                        + "noticed it and rolled it back. After that I was more careful with deployments, and I started "
                        + "using a checklist. I think it taught me to slow down before releasing something.");
    }

    static EvaluationInput strong() {
        return interview(
                "In March our largest customer needed audit exports within three weeks, or they would not renew. I owned "
                        + "the backend. I listed everything they asked for, then called their compliance lead and learned "
                        + "that only two of the six reports were needed for the audit. I proposed shipping those two "
                        + "first, wrote the plan, and paired with a junior developer on file generation. We shipped four "
                        + "days early, export time fell from nine minutes to forty seconds, and they renewed for two years. "
                        + "Next time I would make that call on day one instead of day three.",
                "A senior colleague wanted to move our payments service to a new framework, and I thought the timing was "
                        + "wrong. Instead of arguing in the meeting I asked what problem he wanted to solve. It was slow "
                        + "tests. I offered to measure it, and I found that eighty percent of the time was database "
                        + "setup. I showed him the numbers, we fixed the setup together in two days, and test time went "
                        + "from twenty minutes to four. He later presented it to the team. I learned to ask for the "
                        + "problem behind a proposal before I judge the proposal.",
                "I once deployed a change with a wrong timeout, and checkout failed for eleven minutes for about three "
                        + "hundred customers. I rolled it back, told support and my manager straight away, and wrote the "
                        + "incident review myself. The cause was that configuration was never tested before production. "
                        + "I added a check to the pipeline that starts the service with production settings, and it has "
                        + "caught four similar errors since then. I also say sooner when I am not sure about a change.");
    }

    /** Nine different questions: the answers of the three interviews above, one after the other. */
    static EvaluationInput longMix() {
        List<String> questions = new ArrayList<>(QUESTIONS);
        questions.addAll(List.of(
                "Tell me about a project where you had to decide what to do first.",
                "How have you changed the mind of someone more senior than you?",
                "Describe a production incident you were responsible for.",
                "How do you work when there is a lot of pressure?",
                "What do you do when someone criticises your work?",
                "What would you like to get better at?"));
        List<TranscriptTurn> turns = new ArrayList<>();
        for (EvaluationInput part : List.of(average(), strong(), weak())) {
            for (TranscriptTurn answer : part.candidateTurns()) {
                turns.add(new TranscriptTurn(turns.size(), "INTERVIEWER", questions.get(turns.size() / 2), null));
                turns.add(new TranscriptTurn(turns.size(), "CANDIDATE", answer.text(), null));
            }
        }
        return new EvaluationInput(InterviewType.BEHAVIOURAL, "Backend engineer", Seniority.MID, Difficulty.STANDARD,
                turns);
    }

    private static EvaluationInput interview(String... answers) {
        List<TranscriptTurn> turns = new ArrayList<>();
        for (int i = 0; i < answers.length; i++) {
            turns.add(new TranscriptTurn(turns.size(), "INTERVIEWER", QUESTIONS.get(i), null));
            turns.add(new TranscriptTurn(turns.size(), "CANDIDATE", answers[i], null));
        }
        return new EvaluationInput(InterviewType.BEHAVIOURAL, "Backend engineer", Seniority.MID, Difficulty.STANDARD,
                turns);
    }
}
