package com.edgeguard.controller;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Supports SPA client-side routes (/login, /register, /dashboard) when the built React bundle
 * is served from classpath:/static/index.html in single-process production mode.
 */
@Controller
public class SpaForwardController {

    @GetMapping({"/login", "/register", "/dashboard"})
    public String forwardSpaRoutes() {
        ClassPathResource index = new ClassPathResource("static/index.html");
        if (index.exists()) {
            return "forward:/index.html";
        }
        return "forward:/";
    }
}
