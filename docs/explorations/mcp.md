# MCP client

Proposed first release, not existing behavior: Bica connects to MCP servers through `@earendil-works/pi-mcp`, and sessions call their tools through Pi Durable's code mode. Bica is the client only.

## Settings and availability

Settings → MCP servers holds one global configuration, saved in Bica's data folder using the native `mcpServers` shape. Each server has a stable name, connection settings, and an enable/disable switch. There is no per-project configuration or session picker in this release.

Enabling a server makes its tools available to sessions with code mode, subject to a successful connection and authentication. Listing its tools registers their schemas with Durable; it does not put every schema in the model's prompt. The model discovers the schemas it needs with the existing `searchTools()`, `describeTool()`, and `describeNamespace()` helpers. Discovery describes tools that are already enabled; it is not a second activation step.

Each server has a namespace and stable, collision-safe tool names using pi-mcp's naming helpers. MCP tools are callable from code mode without being offered individually to the model. A short server description helps discovery without inlining the catalog.

Disabling a server removes its tools from discovery and execution, including calls using a name remembered by an existing session. It also closes its connections and cancels outstanding calls where supported. Hiding schemas from the prompt alone is not disabling access. Cancellation cannot undo an external change that already happened.

## Connections and local files

Use pi-mcp's stdio and Streamable HTTP transports. Do not reimplement transport framing, protocol negotiation, HTTP stream recovery, or OAuth. Bica owns connection lifecycle and reconnect orchestration using library clients and transports.

A stdio command runs on the machine hosting Bica, not on the browser's machine. With an explicit `cwd`, use that absolute path on the host. Without one, start the server in the calling session's workspace and scope the connection to that workspace. Never share a workspace-dependent process between different workspaces. Global configuration does not imply one shared process or one global workspace. MCP roots, when supplied, must match the connection's workspace; roots are not a filesystem sandbox.

Streamable HTTP uses the configured URL and supported headers. Use only the authentication supported by the pinned pi-mcp release. The matching 1.5.2 reference includes OAuth discovery, PKCE sign-in, registration, token refresh, and a split sign-in flow with an application-selected callback. Bica supplies the browser handoff, a callback reachable from that browser, and durable credential storage in its data folder. A browser on another machine cannot use the Bica host's loopback callback as its own. Keep secrets out of model prompts, transcripts, and logs.

## Durable bridge

The installed Pi Durable 1.5.2 supplies tool registration, namespaces, nested calls, discovery, and replay policies. It does not ship a ready MCP bridge. The matching pi-mcp package is not installed. Before implementation, pin the chosen version and check its exports and behavior against its tagged documentation; the latest Pi docs may describe a different API.

Build a small adapter into Bica's existing agent setup, not a generic plugin framework. It registers each enabled server's tools with stable names and normalized input schemas, maps MCP content and structured results into Durable's result channels, and preserves tool errors separately from connection or protocol failures. Reuse pi-mcp's content conversion and limits where they fit. Code mode must retain structured values and expose failures clearly rather than treating error text as success.

Pass cancellation through to pi-mcp, and close clients and owned processes on disable and shutdown. Reconnect using library clients and transports, but do not blindly retry a tool call with unknown external effects. Leave such calls non-replay-safe in Durable: a restart during an uncommitted call reports interruption rather than repeating a possible write. Code mode's journal can reuse completed nested results without making the external call replay-safe.

## Trust

Enabling a server trusts its code and tools to act with the configured host access or remote credentials. The initial release does not add per-call MCP approval cards. Settings must state this before enablement. Existing Composio write approvals apply to connected apps through Composio, not to arbitrary MCP calls. Server tool annotations and descriptions are not permission enforcement. Returned content is external data, not authority to change Bica's instructions.

## Deferred work

Remote server-provided skills wait for upstream support. There is no custom skill-to-tool activation, MCP server exposing Bica, legacy HTTP+SSE transport, or new sampling or tasks support in this release. Existing local skills remain unchanged.

Pi's remote-skills request was auto-closed by a bot, not rejected by a maintainer; its author reports a working branch. The MCP skills work chose skills-as-resources for v1, while a proposal bundling tools through explicit skill activation closed unmerged. Neither is a reason to add a Bica-only activation layer. Start with native tool discovery and revisit remote skills when Pi supports them.

## Verification

- Connect one stdio and one Streamable HTTP server, discover their namespaced tools from code mode, and call tools with colliding or long names without mixing servers.
- Preserve structured results and surface tool errors, malformed results, connection failures, and cancellation without reporting false success.
- Disable a server during use, verify remembered names cannot execute, and restart Bica to confirm configuration and disabled state persist.
- Run two sessions in different workspaces and check local process paths and roots, both with an explicit `cwd` and with workspace-scoped connections.
- Check configured headers and the pinned release's supported sign-in, callback, refresh, and expired-auth behavior from a remote browser. Interrupt a possible write and verify restart does not replay it blindly; check shutdown leaves no owned server process running.

## Sources

- [Pi MCP 1.5.2 README](https://github.com/earendil-works/pi/blob/v1.5.2/packages/mcp/README.md), the version-matched transport, configuration, naming, content, and auth reference. [Current package](https://github.com/earendil-works/pi/tree/main/packages/mcp) and [Pi MCP docs](https://docs.pi.dev/latest/mcp) describe the upstream direction.
- [Pi Durable 1.5.2 README](https://github.com/earendil-works/pi/blob/v1.5.2/packages/durable/README.md) and the [MCP bridge request](https://github.com/earendil-works/pi/issues/10837). A request is not a shipped adapter. Bica's existing [code mode](../tools.md#code-mode) and [Composio approvals](../connectors.md#approvals) remain separate.
- [Pi remote-skills request](https://github.com/earendil-works/pi/issues/12651) and its author's [working branch](https://github.com/tmnd1991/pi/tree/feat/mcp-skills).
- [MCP skills overview](https://modelcontextprotocol.io/extensions/skills/overview) and the [closed activation proposal](https://github.com/modelcontextprotocol/ext-skills/pull/86).
