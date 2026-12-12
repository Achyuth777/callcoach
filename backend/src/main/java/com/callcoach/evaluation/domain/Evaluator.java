package com.callcoach.evaluation.domain;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import com.callcoach.ai.llm.EvaluatorLlm;
import com.callcoach.ai.llm.EvaluatorLlmException;
import com.callcoach.ai.llm.EvaluatorReply;
import com.callcoach.ai.llm.EvaluatorRequest;
import com.callcoach.ai.llm.EvaluatorUsage;
import com.callcoach.ai.prompt.EvaluatorPrompts;
import com.callcoach.evaluation.EvaluationProperties;
import com.callcoach.evaluation.domain.EvidenceVerifier.Verified;
import com.callcoach.evaluation.domain.ReportParser.InvalidReportException;
import com.callcoach.evaluation.rubric.Rubric;
import com.callcoach.evaluation.rubric.RubricCatalog;

/**
 * Scores one finished interview. Blocking (one or two LLM calls): call it from a worker, not from a request thread
 * or inside a transaction.
 */
@Component
public class Evaluator {

    private static final Logger log = LoggerFactory.getLogger(Evaluator.class);
    private static final int MAX_CALLS = 2;

    private final RubricCatalog rubrics;
    private final EvaluatorPrompts prompts;
    private final EvaluatorLlm llm;
    private final EvaluationProperties properties;

    public Evaluator(RubricCatalog rubrics, EvaluatorPrompts prompts, EvaluatorLlm llm,
                     EvaluationProperties properties) {
        this.rubrics = rubrics;
        this.prompts = prompts;
        this.llm = llm;
        this.properties = properties;
    }

    /**
     * Asks the LLM once, and once more if the reply is unusable or has quotes that can't be verified. The better of
     * two usable replies wins.
     *
     * @throws EvaluatorLlmException no usable report; its usage covers every call made
     */
    public EvaluationResult evaluate(EvaluationInput input) throws EvaluatorLlmException {
        int words = input.candidateWords();
        if (words < properties.minCandidateWords()) {
            return new EvaluationResult.NotEnoughToEvaluate(words);
        }
        Rubric rubric = rubrics.current(input.type());
        EvaluatorRequest request = new EvaluatorRequest(prompts.systemPrompt(rubric, input),
                prompts.transcriptMessage(input), prompts.outputSchema(rubric), properties.maxOutputTokens(),
                properties.temperature());

        EvaluatorUsage usage = EvaluatorUsage.NONE;
        Verified best = null;
        String model = null;
        for (int call = 1; call <= MAX_CALLS && (best == null || best.problems() > 0); call++) {
            try {
                EvaluatorReply reply = llm.evaluate(request);
                usage = usage.plus(reply.usage());
                Verified verified = EvidenceVerifier.verify(ReportParser.parse(reply.json(), rubric), input);
                if (best == null || verified.problems() < best.problems()) {
                    best = verified;
                    model = reply.model();
                }
            } catch (InvalidReportException invalid) {
                log.warn("evaluation.invalid_report call={} problem={}", call, invalid.getMessage());
            } catch (EvaluatorLlmException failed) {
                usage = usage.plus(failed.usage());
                if (best == null) {
                    throw new EvaluatorLlmException(failed.reason(), failed.retryable(), usage);
                }
                break; // the first report is usable; keep it
            }
        }
        if (best == null) {
            throw new EvaluatorLlmException("INVALID_REPORT", true, usage);
        }
        log.info("evaluation.scored rubric={} model={} requests={} evidenceProblems={}", rubric.version(), model,
                usage.requests(), best.problems());
        return new EvaluationResult.Completed(best.report(), OverallScore.of(best.report().criteria()),
                rubric.version(), EvaluatorPrompts.VERSION, model, usage);
    }
}
