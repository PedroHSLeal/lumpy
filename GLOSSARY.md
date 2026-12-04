# Lumpy

A browser-only markdown editor that works directly on a folder of local files, extended by user-written scripts.

## Language

### Workspace and notes

**Workspace**:
The local folder the user opened; every file the app can see lives inside it.
_Avoid_: Vault, project, root

**Note**:
A markdown file in the workspace, as opened in the editor.
_Avoid_: Page, document (when meaning the file)

**Interface**:
Everything the app shows around a note's content: panels, the file tree, the topbar, menus, modals and editors.
_Avoid_: Environment, shell, workspace (for the UI), layout (for the whole)

**Region**:
A named, fixed place in the interface where extensions add things: the topbar, the rail, the note header, the editor toolbar or the status bar.
_Avoid_: Slot, area, zone, pane

**View**:
Something an extension places in a region, such as a topbar item, a rail section or a status item.
_Avoid_: Widget, panel, component

**File view**:
What fills the editor area for one type of file, such as the markdown editor for notes or the code editor for everything else.
_Avoid_: Editor (alone), viewer

### Extensions

**Extension**:
A script that adds to or changes the interface through its own host. Built-in ones ship with the app; the user's own live in the workspace's `.lumpy` folder.
_Avoid_: Plugin, untrusted code (as a name for the thing)

**Built-in extension**:
An extension that ships with the app, such as the file tree; the user can turn it off or replace it.
_Avoid_: Core, core plugin, native component

**Host**:
What the app hands each extension so it can reach the workspace, the editor and the interface. Each extension gets its own.
_Avoid_: Context, API (alone), app object

**Registration**:
Something an extension adds through its host, such as a view, a command, a style or an HTML block. It lasts until that extension unloads.
_Avoid_: Contribution, hook

**Service**:
A named object one extension provides through its host for other extensions to use, such as the agent harness's tool registry.
_Avoid_: API (alone), export, shared module

**HTML block**:
A custom tag inside a note whose content an extension renders and turns back into markdown on save.
_Avoid_: Widget, embed

### Sandbox

**Sandboxed extension**:
A user extension the user has chosen to run cut off from the workspace, the interface and the network, reaching them only through the permissions granted to it.
_Avoid_: Untrusted extension, restricted extension, isolated extension

**Permission**:
One specific access a sandboxed extension asks for and the user grants, such as reading the workspace or reaching one web address.
_Avoid_: Capability, scope, grant (for the request)

**Box**:
An isolated area of the interface a sandboxed extension draws in, such as a rail section, a file view or an HTML block; the extension cannot see or reach outside it.
_Avoid_: Frame, iframe, webview, panel

**Design token**:
A named value of the app's look, such as a color, a length or a font, that an extension may change to theme the app.
_Avoid_: CSS variable, theme variable, style

### Agent harness

**Agent harness**:
An extension that runs a model-driven loop and lets other extensions add the tools the model may call.
_Avoid_: Agent (for the framework itself), bot

**Agent**:
One conversation together with the loop that runs it, shown in a note block or in the modal.
_Avoid_: Bot, assistant, chat

**Shared conversation**:
A conversation its owner has marked as readable by every other agent.
_Avoid_: Public conversation, linked chat

**Tool**:
A named action, with a description and input shape, that the model can ask the harness to perform.
_Avoid_: Function, command, skill

**Provider**:
A model vendor or local model server the harness can talk to.
_Avoid_: Backend, LLM (as a name for the vendor)

**Conversation**:
The complete exchange between the user, the model and its tools, kept inside one HTML block of a note.
_Avoid_: Chat, session, thread