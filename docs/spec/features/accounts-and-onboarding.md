---
title: Accounts and onboarding
summary: Demo access, signing in, tutorials, feedback, and privacy pages.
tags: [lahilo]
---

# Accounts and onboarding

## What a person can do

A visitor tries the demo without an account.

A person signs in or creates an account from the header or the demo banner, and signs out with "Logout".

Anyone can open the reading tutorial, the privacy policy, and the feedback form from the bottom of the Explore and organization screens. On the web there is also a guide to installing Lahilo as an app.

## Demo

![The yellow demo banner above the Explore screen](../screenshots/visitor.png)

*Screenshot of the app running locally with sample data.*

Visitors see a yellow banner saying they are viewing the demo and inviting them to sign in or create an account to reach more books and save progress.

Both links in the banner open the same sign-in page.

The demo offers only the demo collection, and nothing a visitor does is saved.

## Accounts

Sign-in happens on a separate hosted page and returns to the app afterward. On mobile it opens in an in-app browser.

Anyone can create an account. People sign in with an email address and password, or with Google when that option is configured.

An email address used to sign up must be all lowercase. New accounts are confirmed through a link sent by email.

Passwords need at least six characters and have no other requirements.

Signing in and signing out both clear data the app keeps in the browser.

## Tutorials

This section describes how tutorials are built to work. In the current code the phone frame collapses and hides most of each step. See [Gaps](../gaps.md).

Tutorials are sequences of screenshots inside a phone frame. Readers move with swipes or arrows.

A step with an explanation first shows the text over a blurred screenshot. "Show Me" reveals the screenshot.

"Close Tutorial" returns to where the reader came from, or to the Explore screen.

The reading tutorial has eight steps covering paging, the translation view, and vocabulary. It opens automatically the first time a signed-in reader opens a book.

The install guide has nine steps and starts in the middle. It explains how to add Lahilo to the home screen. The later steps cover Android and the earlier steps cover iPhone.

## Feedback and privacy

"Submit Feedback" opens an external form in a new tab.

The privacy policy is dated March 12, 2024.

A separate page for Android users explains that account deletion is requested by email. The app does not link to it and has no in-app deletion.

The app loads Google Analytics, Microsoft Clarity, and PostHog analytics.

## Edge cases

A failed sign-in returns the person to the demo without a message.

The reading tutorial keeps appearing until the reader has saved some progress.

The install guide says to swipe left for iPhone and right for Android, but swiping left moves forward to the Android steps.

Unknown addresses lead visitors to the Explore screen.

The app needs a connection. Offline support is switched off.
