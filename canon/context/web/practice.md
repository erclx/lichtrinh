---
title: Practice
description: The practice mode that swaps the account's own practice trip in for the shared plan, and the four-step tutorial that walks it
---

# Practice

## Overview

Owns practice mode in the browser app and the tutorial's coach over it, from the provider holding the mode to the bar, the coach card, and the reset sheet. The server's practice trip and its isolation are the subject of `canon/context/web/database.md`, and the shell that mounts the bar and the coach is `canon/context/web/app.md`.

## Layout

### `web/practice/`

Holds the mode, the tutorial's progress, and the pieces practice adds to every screen. `practice-provider.tsx` sits above the router, beside the undo toast it holds, and keeps the mode in session storage for the visit.

- `useTrips()`, `useEntries()`, and `useChats()` read `GET /practice` or `GET /chats?practice=true` while the mode is on, under keys of their own, so leaving shows the shared plan with no refetch
- Writes go through the ordinary entry and undo routes, which the server lets the practice trip's owner reach
- A step moves on from a calendar write's success in the mutation cache, keyed by `actMutationKeys`, and from `useReportTalk()` on a chat send
- The shell rings the control a step points at through `data-coach` on its frame and `data-tutorial-target` on the control, styled in `web/index.css`
- The tutorial step reads from `GET /practice/tutorial` only once the API confirms the session, so a remembered person offline sends nothing

## Gotchas

- A new calendar or chat list read needs a practice branch beside its shared one, or practice mode shows the real plan and the assistant can change it
- A write naming no trip, such as a new chat, takes the practice trip's id in practice, and a page of another trip leaves practice through `usePracticeBoundary()`
