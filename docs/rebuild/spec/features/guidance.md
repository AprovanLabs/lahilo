---
doc: 1
title: Guidance and progress
summary: Recommendations, level suggestions, the daily plan, and progress tracking.
tags: [lahilo]
id: 6705554d8a
---

# Guidance and progress

## Recommendations

Unfinished books in the language being learned are scored by distance from the target level, with a slight preference for easier books. A translation in the reader's language, being on the shelf, and being in progress raise a book. Assigned reading comes first. Each recommendation states its reason.

## Level suggestions

After at least 80 words read, the app looks at lookups per 100 words.

- Above 12, it suggests one level down.
- Below 2, with at least two finished books averaging 85 percent or better on checks, it suggests one level up.

The suggestion shifts recommendations and appears in the plan. The reader's saved level changes only when they change it.

## Daily plan

The plan combines up to four steps: review due words, read the top recommendation, add a starter set while fewer than ten words are saved, and consider a level change. Its summary names words that keep slipping when there are at least two. The daily goal defaults to 10 minutes. Time on one page is capped at three minutes.

## Progress

The Progress screen shows words read this week, the day streak, recall accuracy, books finished, minutes per day, vocabulary by strength, and the words that need attention. **Get coaching tips** asks AI for a summary and advice when [AI assistance](../platform/ai.md) is on. In live mode that request carries only the level and a few numeric totals.

Source: `src/core/plan.ts`, `src/screens/ProgressPage.tsx`.
