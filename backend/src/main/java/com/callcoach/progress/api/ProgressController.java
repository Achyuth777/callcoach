package com.callcoach.progress.api;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.callcoach.auth.AuthUser;
import com.callcoach.interview.domain.InterviewType;
import com.callcoach.progress.ProgressService;

@RestController
@RequestMapping("/api/v1/progress")
public class ProgressController {

    private final ProgressService progress;

    public ProgressController(ProgressService progress) {
        this.progress = progress;
    }

    /** Without a type: the type of the latest scored interview. */
    @GetMapping
    public ProgressResponse progress(@AuthenticationPrincipal AuthUser principal,
                                     @RequestParam(required = false) InterviewType type) {
        return ProgressResponse.of(progress.progress(principal.id(), type));
    }
}
