---
type: llm
focus: trace
weight: 1
---

The view updates when the open note changes (host.on note events, or a timer) and anything that needs cleanup (timers, listeners) is cleaned up via the mount's returned function, host.on or host.onUnload
