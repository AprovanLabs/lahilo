---
doc: 1
title: Lahilo rebuild design
summary: Colors, type, layout, and components of the rebuilt app.
version: alpha
name: Lahilo
description: A flat, warm reading app with purple for the language being learned and green for translation and saved words.
tags: [lahilo]
id: cdda24a457
---

# Lahilo rebuild design

## Overview

The rebuild keeps Lahilo's identity: the lowercase wordmark over a green highlight, purple for the language being learned, and green for translation and saved words. Surfaces are flat and warm, reading text is set in a serif, and darker shades of both brand colors carry text so contrast holds up.

## Colors

```yaml
colors:
  background: "#fbfaf6"
  surface: "#ffffff"
  surface-soft: "#f2f0e9"
  line: "#e2dfd5"
  line-strong: "#c9c5b8"
  ink: "#1c1b22"
  muted: "#5f5d68"
  green: "#8fe78a"
  green-soft: "#e3f6e0"
  green-ink: "#1f6b25"
  purple: "#bd99fe"
  purple-soft: "#efe7ff"
  purple-ink: "#5b34a8"
  on-accent: "#15141a"
  error: "#b3261e"
  warning: "#8a5a00"
```

Purple marks the learning language, the selected word, key words, and progress. Green marks translation, saved words, correct answers, and the main action. Text on either bright color is always dark. Colored text uses the ink shades.

The dark theme uses `#16151b` for the background, `#1e1d25` for surfaces, and `#ecebf0` for text, with lighter ink shades and a wordmark variant for dark backgrounds.

## Typography

```yaml
typography:
  title: { fontFamily: "Literata", fontSize: 36px, fontWeight: 600, lineHeight: 1.15 }
  heading: { fontFamily: "Figtree", fontSize: 19px, fontWeight: 650, lineHeight: 1.3 }
  reading: { fontFamily: "Literata", fontSize: 20px, fontWeight: 400, lineHeight: 1.85 }
  body: { fontFamily: "Figtree", fontSize: 16px, fontWeight: 400, lineHeight: 1.5 }
  control: { fontFamily: "Figtree", fontSize: 15px, fontWeight: 600, lineHeight: 1.5 }
```

Both fonts are bundled. Readers can set reading text from 15 to 30 pixels. Headlines are one color.

## Layout

```yaml
spacing:
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  page: 1160px
  column: 680px
  reader: 720px
```

Navigation is a top bar, which becomes a bottom tab bar at 760 pixels and below. The reader hides navigation. The definition card and quick check sit beside the text from 1240 pixels up and rise from the bottom on smaller screens.

## Shapes and depth

```yaml
rounded:
  tag: 3px
  base: 6px
  floating: 8px
```

Panels are separated by a one-pixel border. Only floating layers have a soft shadow. There are no gradients, glows, or pill-shaped controls.

## Motion

Transitions last 120 to 250 milliseconds. Sheets rise briefly. Reduced-motion preferences are respected.

## Components

```yaml
components:
  button: { backgroundColor: "{colors.surface}", textColor: "{colors.ink}", typography: "{typography.control}", rounded: "{rounded.base}", height: 40px, padding: 16px }
  button-primary: { backgroundColor: "{colors.green}", textColor: "{colors.on-accent}", typography: "{typography.control}", rounded: "{rounded.base}", height: 40px, padding: 16px }
  panel: { backgroundColor: "{colors.surface}", textColor: "{colors.ink}", rounded: "{rounded.base}" }
  word-selected: { backgroundColor: "{colors.purple}", textColor: "{colors.on-accent}", typography: "{typography.reading}" }
  word-saved: { backgroundColor: "{colors.green-soft}", textColor: "{colors.ink}", typography: "{typography.reading}" }
  tag: { backgroundColor: "{colors.surface-soft}", textColor: "{colors.ink}", rounded: "{rounded.tag}", padding: 7px }
```

Icons are Lucide outlines. Covers mix illustrations drawn from the earlier [concepts](../../design/concepts.md) with flat geometric covers drawn in code.

## Voice

Short, plain, encouraging sentences in sentence case. Say what happened and what to do next. Label where generated help came from.

## Do's and don'ts

- Do keep purple and green tied to their meanings.
- Do give reading text the most room on the screen.
- Don't put white text on the bright brand colors.
- Don't add gradients, glows, pill shapes, or two-tone headlines.

Tokens live in `src/styles.css`.
