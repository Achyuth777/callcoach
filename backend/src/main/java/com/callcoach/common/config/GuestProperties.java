package com.callcoach.common.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** @param maxPerDay guest accounts for everyone together in any 24 hours, to protect the free AI quota */
@ConfigurationProperties("callcoach.guest")
public record GuestProperties(@DefaultValue("30") int maxPerDay) { }
