---
title: Lahilo design
summary: Colors, type, layout, and components taken from the Lahilo client.
version: alpha
name: Lahilo
description: A quiet white reading column with green for vocabulary and translation and purple for the original language.
tags: [lahilo]
---

# Lahilo design

## Overview

Lahilo looks like a page of a book on a phone: a single narrow white column, dark text, and very little chrome. Color is reserved for the two languages and for saved words. The logo is the lowercase word "lahilo" in heavy black type over a green highlight.

These values come from the client's stylesheet, Tailwind configuration, and components. The repository has no written design guidance, so the purposes given here are inferred from use.

Exploratory illustrations and mockups are collected in [Concepts](concepts.md), including `@concepts/concept-two-voyages.jpg` and `@concepts/concept-side-by-side.png`.

## Colors

```yaml
colors:
  brand: "#8fe78a"
  brand-hover: "#6eb46a"
  on-brand: "#000000"
  original: "#bd99fe"
  on-original: "#ffffff"
  inactive: "#808080"
  on-inactive: "#ffffff"
  surface: "#ffffff"
  on-surface: "#020817"
  surface-soft: "#f8fafc"
  surface-hover: "#e2e8f0"
  highlight-hover: "#cbd5e1"
  muted: "#64748b"
  faint: "#94a3b8"
  header: "#1e293b"
  header-hover: "#475569"
  line: "#e2e8f0"
  primary: "#0f172a"
  on-primary: "#f8fafc"
  subtle: "#f1f5f9"
  remove: "#f87171"
  on-remove: "#ffffff"
  notice: "#fef08a"
  on-notice: "#ca8a04"
```

`brand` green marks saved words, the translation language, the main action in a card, and the book currently being read. `brand-hover` appears only on the sign-in page.

`original` purple marks the language being read and is the default organization banner. `inactive` gray marks whichever language is in the background.

Neutrals are Tailwind's slate scale. `remove` is used for the one destructive action, and the `notice` pair for the demo banner.

The stylesheet also defines a standard slate theme and a dark variant. Only the tabs and dropdowns use that theme, and nothing turns the dark variant on.

## Typography

```yaml
typography:
  title: { fontFamily: "ui-sans-serif, system-ui, sans-serif", fontSize: 18px, fontWeight: 800, lineHeight: 28px }
  reading: { fontFamily: "ui-sans-serif, system-ui, sans-serif", fontSize: 16px, fontWeight: 400, lineHeight: 32px }
  body: { fontFamily: "ui-sans-serif, system-ui, sans-serif", fontSize: 16px, fontWeight: 400, lineHeight: 24px }
  label: { fontFamily: "ui-sans-serif, system-ui, sans-serif", fontSize: 14px, fontWeight: 400, lineHeight: 20px }
  tab: { fontFamily: "ui-sans-serif, system-ui, sans-serif", fontSize: 14px, fontWeight: 500, lineHeight: 20px }
  caption: { fontFamily: "ui-sans-serif, system-ui, sans-serif", fontSize: 12px, fontWeight: 400, lineHeight: 16px }
  tag: { fontFamily: "ui-sans-serif, system-ui, sans-serif", fontSize: 10px, fontWeight: 400, lineHeight: 1.5 }
  control: { fontFamily: "ui-sans-serif, system-ui, sans-serif", fontSize: 30px, fontWeight: 400, lineHeight: 36px }
  mono: { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 14px, fontWeight: 400, lineHeight: 20px }
```

The app loads no web font and relies on the system sans-serif. Reading text gets double line spacing so each word is easy to tap. Hierarchy comes mostly from weight and gray. The demo banner and organization banners use a monospace face.

## Layout

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 48px
  column: 384px
  reader-height: 720px
```

Everything sits in one centered column at most 384px wide. On phones the reader fills the screen, and from 640px up it is capped at that width and 720px tall. The reader keeps 48px of padding at the sides. Its three controls are spread evenly along the bottom. Lists stack with 16px between items.

## Elevation & Depth

Pages are flat. Floating layers, meaning the definition card, dialogs, dropdowns, and the tutorial bar, use a medium shadow, `0 4px 6px -1px rgb(0 0 0 / 0.1)`. Dialogs add a faint 2px ring and have no backdrop. Saved-word entries use an inner shadow. Book entries have a 2px bottom border. The translation view fades to white at its top and bottom edges.

## Shapes

```yaml
rounded:
  sm: 4px
  md: 6px
  lg: 8px
  xl: 12px
  full: 9999px
```

Words, buttons, and controls use `md`. Cards and dialogs use `lg`. Tags and language pickers are pills. Banners use `sm`.

## Motion & Micro-interaction

```yaml
motion:
  hover: { duration: 150ms, timingFunction: ease-in-out }
  language-swap: { duration: 200ms, timingFunction: ease-in-out }
  copied: { duration: 1000ms, timingFunction: linear }
```

On hover, buttons drop 4px and fade to 80 percent, words and controls turn gray, page arrows nudge 8px outward, and text links gain an underline. When languages swap, the two tags trade places and the inactive one shrinks to 80 percent. Loading shows pulsing gray bars or a spinner. `copied` is how long the confirmation icon stays. Disabled controls are shown at half opacity.

## Voice & Content Strategy

The interface is in English regardless of the languages being read. Labels are short and mix title case and sentence case, as in "Continue reading", "Currently Reading", and "Show Me". The tutorial speaks directly to the reader and encourages recall from context. Messages are brief and plain: "No definition available", "No vocab words added", "Seen 3 times". Languages appear as codes such as "es ES".

## Components

```yaml
components:
  button-primary: { backgroundColor: "{colors.brand}", textColor: "{colors.on-brand}", typography: "{typography.label}", rounded: "{rounded.md}", padding: 16px, height: 32px }
  button-add: { backgroundColor: "{colors.brand}", textColor: "{colors.on-brand}", rounded: "{rounded.md}", size: 32px }
  button-remove: { backgroundColor: "{colors.remove}", textColor: "{colors.on-remove}", typography: "{typography.label}", rounded: "{rounded.md}", padding: 16px, height: 32px }
  word: { textColor: "{colors.on-surface}", typography: "{typography.reading}", rounded: "{rounded.md}", padding: 4px }
  word-hover: { backgroundColor: "{colors.highlight-hover}" }
  word-saved: { backgroundColor: "{colors.brand}", textColor: "{colors.on-surface}", typography: "{typography.reading}", rounded: "{rounded.md}", padding: 4px }
  reader-control: { backgroundColor: "{colors.surface}", textColor: "{colors.on-surface}", typography: "{typography.control}", rounded: "{rounded.md}", width: 80px, height: 96px }
  reader-control-hover: { backgroundColor: "{colors.highlight-hover}" }
  tag: { backgroundColor: "{colors.brand}", textColor: "{colors.on-brand}", typography: "{typography.tag}", rounded: "{rounded.full}", padding: 8px }
  tag-original: { backgroundColor: "{colors.original}", textColor: "{colors.on-original}", typography: "{typography.tag}", rounded: "{rounded.full}", padding: 8px }
  tag-inactive: { backgroundColor: "{colors.inactive}", textColor: "{colors.on-inactive}", typography: "{typography.tag}", rounded: "{rounded.full}", padding: 8px }
  tag-unavailable: { backgroundColor: "{colors.surface-hover}", textColor: "{colors.faint}", typography: "{typography.tag}", rounded: "{rounded.full}", padding: 8px }
  language-picker: { backgroundColor: "{colors.original}", textColor: "{colors.on-original}", typography: "{typography.label}", rounded: "{rounded.full}", width: 180px }
  definition-card: { backgroundColor: "{colors.surface}", textColor: "{colors.on-surface}", typography: "{typography.body}", rounded: "{rounded.lg}", padding: 16px, width: 368px }
  dialog: { backgroundColor: "{colors.surface}", textColor: "{colors.on-surface}", rounded: "{rounded.lg}", padding: 16px, width: 384px }
  book-entry: { backgroundColor: "{colors.surface-soft}", textColor: "{colors.on-surface}", typography: "{typography.body}", rounded: "{rounded.sm}", padding: 16px }
  book-entry-hover: { backgroundColor: "{colors.surface-hover}" }
  tabs: { backgroundColor: "{colors.subtle}", textColor: "{colors.muted}", typography: "{typography.tab}", rounded: "{rounded.md}", padding: 4px, height: 40px }
  tab-active: { backgroundColor: "{colors.surface}", textColor: "{colors.on-surface}", rounded: "{rounded.sm}" }
  org-banner: { backgroundColor: "{colors.original}", textColor: "{colors.on-brand}", rounded: "{rounded.sm}", padding: 16px }
  demo-banner: { backgroundColor: "{colors.notice}", textColor: "{colors.on-notice}", typography: "{typography.mono}", rounded: "{rounded.sm}", padding: 16px }
```

Icons are thin outlines, mostly from Lucide. The header holds a library icon on the left, the logo in the center, and a text button on the right. Where a component has different horizontal and vertical padding, the token records the horizontal value.

## Do's and Don'ts

These guidelines are inferred from the existing screens.

- Do keep content in one narrow column that works on a phone.
- Do use green for saved words and the translation, and purple for the original language.
- Do keep generous line spacing in reading text.
- Do let the text of the book dominate the screen.
- Don't add decorative color or heavy borders around reading content.
- Don't split a page into side-by-side panes.
- Don't carry over the lowest-contrast pairings, such as white on purple or gray on light gray, into new work without checking legibility.
