# Page pattern: how a page gets data and does things

```
 page (React)                  bridge                 main process
 useAppSnapshot()  <-- state:snapshot (query) ------  StateHost -> AppState, PerfHost -> database
 call('x:do-it')   --- command ----------------------> handler
                   <-- state:changed (event) --------- sent after every command
```

- The data lives in the main process (`src/main/appState.ts`): the driver list in the core's
  `AppState`, the weekly numbers in `PerfHost`. Both are built when the app opens, and again when
  demo mode is switched.
- A page **reads** with `useAppSnapshot()` and with queries, and **acts** with `call(...)`. It never
  opens the database or reads a file, and never imports `@weekly/storage`, `@weekly/core/importers`
  or `@weekly/performance/importers`.
- Every message is a **channel**, declared once with its name, its input check and its result type.
  The main side, the bridge and the page's `call` all come from that one declaration.

| What | Where |
| --- | --- |
| Channel declarations, one file per area | `apps/desktop/src/shared/channels/` |
| Input checks (`shape`, `text`, `oneOf`, ...) | `src/shared/channels/check.ts` |
| Main-side handlers, one file per area | `src/main/handlers/` |
| What a snapshot holds | `src/shared/snapshot.ts`, built in `src/main/snapshot.ts` |
| Page side: `call`, `listen`, `explain` | `src/renderer/lib/channels.ts` |
| Stand-in bridge for the browser tests | `e2e/support/fakeBridge.ts` |

## Add a query or a command

`associates:clear` is a small example to open and follow.

1. Declare it in the area's file in `src/shared/channels/`, with `defineQuery` (changes nothing) or
   `defineCommand` (every page reads the snapshot again afterwards).
2. Write the handler in the area's file in `src/main/handlers/`. The build fails if a channel has no
   handler. To refuse, throw `new ChannelRefusal('refused', 'Plain words for the person.')`.
3. Call it from the page: `const reply = await call('associates:clear')`. It never throws. When
   `reply.ok` is false, show `explain(reply)`.

Pages never name a place on the computer. Files and folders are chosen in the main process's own
window, and a dropped file becomes a token.
