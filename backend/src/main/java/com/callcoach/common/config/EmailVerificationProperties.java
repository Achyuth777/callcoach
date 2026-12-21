package com.callcoach.common.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** @param required whether an unverified account is kept from interviews. On for hosted deployments. */
@ConfigurationProperties("callcoach.email-verification")
public record EmailVerificationProperties(@DefaultValue("false") boolean required) { }
