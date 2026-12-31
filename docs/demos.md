---
title: Demos
summary: Interactive demos of the reader, the Explore screen, and chapter alignment.
tags: [lahilo]
---

# Demos

These demos recreate how Lahilo behaves, using sample data. They are simplified copies built for this documentation and run on their own, without the Lahilo servers.

The demos run in Workspace, where this folder is synced to `projects/lahilo`. Each embed names that full path. On GitHub, open the linked source file instead.

## Read and save words

An excerpt from the opening of The Odyssey, with definitions from Lahilo's Spanish to English dictionary. See [Reading](spec/features/reader.md) and [Vocabulary](spec/features/vocabulary.md). Source: [reader-demo.tsx](demos/reader-demo.tsx).

::Embed{of="projects/lahilo/demos/reader-demo.tsx"}

## Explore the library

Change the languages, the difficulty tab, or whether you are signed in, and see which books the catalog rules keep. The catalog and its ratings are made up. See [Exploring books](spec/features/explore.md). Source: [explore-demo.tsx](demos/explore-demo.tsx).

::Embed{of="projects/lahilo/demos/explore-demo.tsx"}

## Align chapters

The importer's alignment rules applied to invented similarity scores. See [Translation and dictionaries](spec/platform/translation.md). Source: [alignment-demo.tsx](demos/alignment-demo.tsx).

::Embed{of="projects/lahilo/demos/alignment-demo.tsx"}
