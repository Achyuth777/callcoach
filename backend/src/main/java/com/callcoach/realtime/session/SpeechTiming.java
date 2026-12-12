package com.callcoach.realtime.session;

/**
 * Timing of one spoken answer, measured by the browser from when recognised words arrived: an estimate.
 *
 * @param startDelayMs mic open to the first recognised words
 * @param speechMs     first to last recognised words
 * @param longPauses   pauses of 2 s or more while answering; null if the silence setting ends answers sooner
 */
public record SpeechTiming(int startDelayMs, int speechMs, Integer longPauses) {
}
