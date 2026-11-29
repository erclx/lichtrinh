---
title: Web
subtitle: The browser app and its UI kit
---

# Web

The browser app and its UI kit

- [API](api.md): The Worker serving the app and the Hono API, its sign-in, the assistant relay and voice, and the schemas the app and the API share
- [App](app.md): The React front end, its Tailwind styling and shadcn kit, and where its tests and screenshots live
- [Budget](budget.md): A trip's estimated cost, the exchange rates the admin sets, and the home-currency figure read from them
- [Calendar data](calendar-data.md): The app's reads and writes over trips, entries, and changes, on TanStack Query, shared by every calendar screen
- [Chat](chat.md): The traveler's chats with the assistant in the browser app, from the streamed turn to the dock, the sheet, and the docked field
- [Database](database.md): The D1 database behind the API, its Drizzle schema, migrations, and rollbacks, and the trip, entry, and history rules every write goes through
- [Offline](offline.md): The service worker and how an open page follows a release, the plan saved on the device, and the card and waiting controls the app shows while it cannot reach the API
- [Practice](practice.md): The practice mode that swaps the account's own practice trip in for the shared plan, and the four-step tutorial that walks it
