# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static HTML/CSS + vanilla JS (ES modules), no framework, no bundler. Node is used only at build time (markdown-it, KaTeX validation). Hosted on GitHub Pages; every asset path is relative. Decided by the owner before this file existed.

## Users

Two students in the same Pre-Master / Pre-PhD in Economics cohort, revising Advanced Microeconomics for a written exam. Mostly on a laptop for deep reading and problem solving; a phone for quick review. Vietnamese is their working language; the course and its notation are English.

## Product Purpose

Turn an English revision pack (8 chapters, formula sheet, worked problems, lecture/website comparison, corrections) into a place to study it: read with math rendered, manipulate models in labs, attempt problems with a hint ladder, keep personal notes. Success means understanding the models well enough to solve exam-level problems, not reading quickly.

## Positioning

A private companion to one specific pack and one course. Content is the pack's own English text, kept verbatim with its source file and line; editorial additions (hints, levels, lab prompts) are marked as editorial.

## Operating Context

Long reading sessions with paper alongside; switching between a chapter, its lab and the matching practice problem. Notes are kept per browser, exported as JSON to move between machines or to share between the two users. Questions for an AI tutor are asked by copying a generated prompt into Claude; the site makes no API calls.

## Capabilities and Constraints

- Content is published only as an encrypted bundle (`content.enc`, AES-GCM + PBKDF2); readers unlock it with a passphrase each visit. Plain content never enters git.
- UI labels: short Vietnamese, English technical terms where useful. Learning content: English, verbatim from the pack.
- Must not invent instructor statements. "Instructor said" claims come only from the pack's website–video comparison. Known gaps stay visible: Session 6 has no transcript; the exam date is unconfirmed.
- Never include the copyrighted textbook files or the saved website sources.
- Works offline after first load (service worker, later phase). No CDN at runtime.

## Evidence on Hand

The revision pack and its 10 SVG figures (read-only input, outside this repo). No testimonials, metrics or external claims exist and none should be written.

## Product Principles

1. Faithful to the source: show where each block came from; mark every editorial addition.
2. Effort before answers: hints and solutions open one step at a time.
3. Quiet tools: the interface serves long reading and careful work, never competes with the math.
4. Honest limits: say what is unverified (exam scope, Session 6) wherever it matters.

## Accessibility & Inclusion

WCAG AA contrast in light and dark themes, full keyboard use including lab sliders, visible focus, `prefers-reduced-motion` respected, usable at 375 px.
