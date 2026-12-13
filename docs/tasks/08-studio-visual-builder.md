# 08 — Visual drag-and-drop builder

Status: P1; planned; depends on 07. Implementation not started.

Master plan: [Consumer Studio builder and agent editing](studio-builder-and-agent-plan.md).

## Scope
- Prototype and then implement the editable profile canvas, selected-block inspector, searchable Add content picker and selected-position insertion.
- Replace legacy sorting with a version-pinned dnd kit integration validated for the installed React/Next versions; support click insertion, pointer/keyboard/touch sorting and explicit move controls.
- Add duplicate, delete/undo, safe edit/preview mode, file drop/picker/retry and a single reliable Publish flow.
- Connect every existing block editor through the registry; progressive disclosure keeps advanced utilities available.

## Architecture
Proposed UI: `components/studio/{StudioShell,PageCanvas,BlockFrame,BlockPicker,BlockInspector,PublishBar}.tsx`. Canvas reuses public renderers under inert edit overlays; no duplicate visitor write logic. All actions dispatch task 07 operations. Shared upload controller tracks truthful state and rejects stale completions targeting a deleted/switched block. Canonicalize new asset references while accepting old relative/gateway URLs. Publishing stages uploads and a fixed revision, then uses existing explicit wallet confirmation and builder suffix.

## Studio/UI Polish
Use established Obsidian/Base Blue tokens and typography. Desktop canvas + one contextual side panel; mobile canvas + editing sheet and safe-area action bar. Visible insertion rail/selection, 44px touch controls, focus restoration, non-dragging movement and reduced motion. Basic picker entries: Link, Text, Image, PDF, Video, Receive payment; More content retains every supported type.

## Required Tests
Browser tests for editing then dragging without loss, multiple same-type blocks, insertion anchors, drag cancel, external/internal file drop distinction, text selection, keyboard and simple-pointer movement, nested scrolling, upload retry/deleted target/account switch, inert previews and publication failure/success paths. tsc/full suite/build/local routes; 1440/390px QA plus intermediate/320px checks.

## Definition of Done
An owner can add, edit, arrange, duplicate, delete/undo and publish without a second local Save. All old block types remain reachable and functional. Touch scrolling, form inputs and keyboard navigation survive dragging. Public profile matches the published canvas. No chain write occurs without wallet confirmation. Ship behind a rollback flag until legacy regression/QA passes.
