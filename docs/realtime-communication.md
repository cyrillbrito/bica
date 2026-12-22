# Real-time communication

Everything the app shows and does goes over one WebSocket per tab. HTTP serves only the app itself and the files the socket points to, such as downloads, diffs, and images. The page loads empty, connects, and fills in.

## Two kinds of traffic

- A request asks once and gets one reply: a command, such as sending a prompt, or a one-off read.
- A topic is a subscription to something that changes while you look at it, such as the session list or a conversation. It sends a full snapshot first, and then only the changes.

The types are in `packages/shared/src/protocol.ts`, and `packages/server/src/socket.ts` lists every call and topic.

## Where live data comes from

Pi Durable hands over a conversation once, and then the exact changes of every save. The browser gets a slimmer copy: a tool call keeps its name, status, and summary, and its full output is fetched only when you open it. So streamed tool output costs nothing until you look.

Everything else, such as git status and the file list, the server reads again when something may have changed, or every few seconds while someone looks. It sends only real changes.

## Staying correct

- Each piece of live data has one source, its topic. Nothing is loaded one way and patched another.
- Changes are numbered. A gap means the browser subscribes again and starts from a fresh snapshot.
- Phones cut sockets in the background. The browser reconnects on its own, subscribes to what's on screen, and resends requests that got no reply.
- Every request has a unique id, so one that is resent runs only once. Across a server restart, that holds only for sending a prompt and creating a session, whose ids Pi Durable keeps.
- The browser draws from state, never from "something happened" events.

## In the browser

There is no loading screen. Each area shows the last copy this device has, or stays blank until its data lands. The copies are kept on the device, so the app opens with something to read even after a phone killed the page.

A saved copy is only shown, never patched: the first snapshot replaces it. Code that must not act on old data reads its topic with `useLiveTopic`, which waits for that snapshot.

## Sources

- [Pi Pocket's projection](https://github.com/TannerMidd/pi-pocket/blob/main/src/lib/projection.ts), for the slimmer copy of a conversation.
