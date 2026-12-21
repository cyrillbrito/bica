# Real-time communication

All work data moves between the dev machine and the browser over one WebSocket per tab: sessions, transcripts, files, diffs, git, settings, and every command on them. HTTP serves only the app and the file links, diff blobs, and prompt images the socket points to. The page loads empty, connects, and fills in. The socket refuses connections from other sites' pages.

## Two kinds of traffic

```
Browser (one socket per tab)                  Server (dev machine)
────────────────────────────                  ────────────────────
  request   (id, call, args)       ──▶        commands and one-off reads
  reply     (id, value | error)    ◀──

  subscribe   (sub, topic, params) ──▶        live state: session list,
  unsubscribe (sub)                ──▶        a conversation, git status,
  snapshot    (sub, n, value)      ◀──        bots, files, settings, terminals
  changes     (sub, n, ops)        ◀──
```

- A request asks once and gets one reply.
- A topic is a subscription to something that changes while you look at it. It sends a full snapshot, then numbered changes.

The types are in `packages/shared/src/protocol.ts`, and `packages/server/src/socket.ts` lists every call and topic. Messages are compressed, which makes transcripts about 4 times smaller.

## Where live data comes from

- Pi Durable hands over a conversation once, then the exact changes from every save. Partial replies stream several times a second.
- Bica reads a conversation's whole history and cuts it at the newest compaction summary, so the transcript, the status, and the context chip show what the model reads now.
- The browser gets a slimmer copy of the conversation (`packages/shared/src/projection.ts`), after [Pi Pocket's projection](https://github.com/TannerMidd/pi-pocket/blob/main/src/lib/projection.ts). Tool calls keep their name, status, timing, and a one-line summary, and thoughts only their length. Opening one fetches its full contents, so streamed tool output costs nothing until you open it.
- Everything else, such as the session list, git, and files, the server re-reads when something changes or polls while someone looks, and sends only the difference.

## Staying correct

- Each piece of live data has one source: its topic. Nothing is loaded one way and patched another.
- Changes are numbered, and a gap means subscribing again.
- Phones kill sockets in the background, so the browser reconnects, subscribes again to what's on screen, and resends unanswered requests.
- Every request has a unique id, so a command resent after a reconnect runs only once. Across a server restart, only sending a prompt and creating a session are sure to run once, since Pi Durable keeps their ids. Reads, and commands that do the same when run twice, just run again.
- The browser renders from state, never from "something happened" events.
- Only what's on screen streams.

## In the browser

There is no loading UI. Each area shows the last copy the browser has, or stays blank until its data lands, and pages switch at once.

- The browser keeps recent topics in memory and in IndexedDB, so reopening the app starts from the last copy, even after a phone killed the page.
- A cached copy is only shown, never patched: the first snapshot replaces it. Reads that must not act on old data use `useLiveTopic`, which waits for that snapshot.
- A conversation tells the server which entries it already holds, so only newer ones come again.
