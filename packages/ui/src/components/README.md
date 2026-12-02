# Components

One file per component, named after its UI SDK counterpart: `dialog.tsx` wraps `@ui-sdk/react/dialog`. Each file is a public entry (`@hanoki/ui/components/dialog`).

- Export the same part names UI SDK uses (`Dialog`, `DialogTrigger`, `DialogContent`, `DialogTitle`), styled with `hk-*` tokens.
- Style through `data-slot` and state attributes; keep `className`/`style` functions, `render` and `ref` working.
- Tests sit next to the file: `dialog.test.tsx`.

Follow the `hanoki-ui-component` skill. Definition of done: [design/SYSTEM.md](../../../../design/SYSTEM.md#definition-of-done-for-a-component).
