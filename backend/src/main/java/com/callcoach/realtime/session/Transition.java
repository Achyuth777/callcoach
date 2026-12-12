package com.callcoach.realtime.session;

import java.util.List;

/** The result of one event: the new model and the effects to carry out, in order. */
public record Transition(SessionModel model, List<SessionEffect> effects) {

    public Transition {
        effects = List.copyOf(effects);
    }
}
