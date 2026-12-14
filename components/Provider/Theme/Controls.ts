const ink = "var(--bt-ink)";
const muted = "var(--bt-ink-muted)";
const surface = "var(--bt-surface)";
const border = "var(--bt-border-strong)";
const accent = "var(--bt-accent)";
const focus = { borderColor: accent, boxShadow: `0 0 0 1px ${accent}` };
const field = {
  bg: "var(--bt-bg)", color: ink, border: "1px solid", borderColor: border,
  borderRadius: "9px", fontWeight: "400", fontSize: "14px",
  _placeholder: { color: muted, opacity: 1 },
  _hover: { borderColor: muted }, _focusVisible: focus, _focus: focus,
  _invalid: { borderColor: "var(--bt-err)", boxShadow: "0 0 0 1px var(--bt-err)" },
  _disabled: { opacity: 0.5, cursor: "not-allowed" },
};
const fieldVariants = { outline: { field }, filled: { field: { ...field, bg: surface } }, flushed: { field: { ...field, borderRadius: 0, borderWidth: "0 0 1px" } } };
const sizes = Object.fromEntries(["xs", "sm", "md", "lg"].map(size => [size, { field: { minH: "44px", h: "44px", px: 3, fontSize: "14px" } }]));
const dialog = { bg: surface, color: ink, border: `1px solid ${border}`, borderRadius: "14px", boxShadow: "0 24px 80px rgba(0,0,0,.4)", maxW: "calc(100vw - 24px)" };

/** Platform controls stay consistent; profile color/variant swatches remain explicit. */
export const controlThemes = {
  Input: { variants: fieldVariants, sizes, defaultProps: { variant: "outline", size: "md" } },
  Select: { variants: fieldVariants, sizes, baseStyle: { icon: { color: muted } }, defaultProps: { variant: "outline", size: "md" } },
  Textarea: { variants: { outline: field, filled: { ...field, bg: surface } }, baseStyle: { minH: "104px" }, defaultProps: { variant: "outline", size: "md" } },
  FormLabel: { baseStyle: { color: ink, fontSize: "13px", fontWeight: "600", mb: 2 } },
  FormError: { baseStyle: { text: { fontSize: "13px", color: "var(--bt-err)" } } },
  Switch: { defaultProps: { colorScheme: "brand" }, baseStyle: { track: { _checked: { bg: accent }, _focusVisible: { outline: `2px solid ${accent}`, outlineOffset: "3px" } } } },
  Checkbox: { defaultProps: { colorScheme: "brand" }, baseStyle: { label: { fontSize: "14px" }, control: { borderColor: border, _focusVisible: focus } } },
  Radio: { defaultProps: { colorScheme: "brand" } },
  Slider: { defaultProps: { colorScheme: "brand" }, baseStyle: { filledTrack: { bg: accent }, thumb: { _focusVisible: { boxShadow: `0 0 0 3px ${accent}` } } } },
  Menu: { baseStyle: { list: { bg: surface, color: ink, borderColor: border, borderRadius: "12px", p: 2, maxW: "calc(100vw - 24px)", minW: "min(220px, calc(100vw - 24px))" }, item: { bg: "transparent", minH: "44px", px: 3, fontSize: "14px", borderRadius: "7px", _focus: { bg: "var(--bt-surface-2)" } }, divider: { borderColor: border } } },
  Modal: { baseStyle: { dialog, header: { fontFamily: "heading", fontSize: "18px", fontWeight: "600", px: 5, py: 4, pr: "60px" }, body: { px: 5, py: 4 }, footer: { px: 5, py: 4, gap: 2, flexWrap: "wrap" }, closeButton: { w: "44px", h: "44px", top: 2, right: 2, _focusVisible: focus }, overlay: { bg: "rgba(0,0,0,.65)" } } },
  Drawer: { baseStyle: { dialog: { bg: surface, color: ink }, header: { fontFamily: "heading", fontSize: "18px", borderBottom: `1px solid ${border}` }, closeButton: { w: "44px", h: "44px", _focusVisible: focus } } },
  Popover: { baseStyle: { content: { bg: surface, color: ink, borderColor: border, borderRadius: "12px", maxW: "calc(100vw - 24px)" } } },
  Tooltip: { baseStyle: { bg: "var(--bt-surface-2)", color: ink, border: `1px solid ${border}`, borderRadius: "6px", px: 3, py: 2, fontSize: "12px" } },
  Accordion: { baseStyle: { container: { borderColor: border }, button: { minH: "44px", borderRadius: "9px", fontSize: "14px", _focusVisible: focus, _hover: { bg: "var(--bt-surface-2)" } }, panel: { pt: 3, pb: 4 } } },
};
