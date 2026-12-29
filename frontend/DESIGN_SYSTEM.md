# CRM - Design System & UI Style Guide

**Version:** 1.1  
**Author:** Jasaman Singh Chaggar  
**Project:** Customer Relationship Management and Lead Tracking System  
**Design reference:** [Figma - CRM Design System](https://www.figma.com/design/tPFKWfSuwOL9ea50AnPEX3)

## 1. Overview

The CRM uses a minimal, professional, warm-neutral design system built around shadcn/ui, React, Vite and Tailwind CSS. The interface prioritizes readable data, consistent interactions and clear sales workflows across dashboards, lead management, pipelines, follow-ups and reports.

The UI supports 4 color themes (2 light, 2 dark) selectable from the header theme picker. Theme selection is persisted in local storage (`theme`) and applied to the document root.

## 2. Typography

- **Instrument Serif:** prominent headings and display text; regular 400 and italic 400 (`@fontsource/instrument-serif`).
- **Roboto Variable:** body, navigation, forms, buttons, tables, badges and numerical metrics (`@fontsource-variable/roboto`).

| Role                     | Family           | Size | Line height | Weight |
| ------------------------ | ---------------- | ---: | ----------: | -----: |
| Display                  | Instrument Serif | 48px |        56px |    400 |
| H1                       | Instrument Serif | 36px |        40px |    400 |
| H2                       | Instrument Serif | 30px |        36px |    400 |
| H3                       | Instrument Serif | 24px |        32px |    400 |
| Card title               | Roboto           | 18px |        28px |    500 |
| KPI value                | Roboto           | 30px |        36px |    600 |
| Body                     | Roboto           | 16px |        24px |    400 |
| UI / navigation / labels | Roboto           | 14px |        20px |    500 |
| Table content            | Roboto           | 14px |        20px |    400 |
| Metadata                 | Roboto           | 12px |        16px |    400 |
| Badge                    | Roboto           | 12px |        16px |    500 |

## 3. Color palette

The color palette is implemented as CSS custom properties in `frontend/src/index.css` using `oklch(...)` values, with Tailwind tokens mapped in `@theme inline`.

### Themes

| ID | Label | Mode | Root selector/class |
| --- | --- | --- | --- |
| `light` | Light | Light | `:root` (default) / `.light` |
| `dark` | Dark | Dark | `.dark` |
| `lavender` | Lavender | Light | `.lavender` |
| `aubergine` | Aubergine | Dark | `.aubergine` (also applies `.dark` for dark variants) |

Dark themes activate Tailwind `dark:` variants via `@custom-variant dark (&:is(.dark, .aubergine *))`.

### Core tokens (all themes)

All four themes define the same token set:

| Token | Purpose |
| --- | --- |
| `--background`, `--foreground` | App background/text |
| `--card`, `--card-foreground` | Card surfaces |
| `--popover`, `--popover-foreground` | Popovers/menus |
| `--primary`, `--primary-foreground` | Primary actions |
| `--secondary`, `--secondary-foreground` | Secondary surfaces/actions |
| `--muted`, `--muted-foreground` | Muted surfaces/text |
| `--accent`, `--accent-foreground` | Accent/hover surfaces |
| `--destructive`, `--destructive-foreground` | Destructive actions/errors |
| `--border`, `--input`, `--ring` | Borders, inputs, focus ring |
| `--chart-1` ... `--chart-5` | Chart/data colors |
| `--lead-new`, `--lead-new-foreground` | Lead status: New |
| `--lead-contacted`, `--lead-contacted-foreground` | Lead status: Contacted |
| `--lead-qualified`, `--lead-qualified-foreground` | Lead status: Qualified |
| `--sidebar`, `--sidebar-foreground` | Sidebar surface/text |
| `--sidebar-primary`, `--sidebar-primary-foreground` | Sidebar primary |
| `--sidebar-accent`, `--sidebar-accent-foreground` | Sidebar accent/active |
| `--sidebar-border`, `--sidebar-ring` | Sidebar border/ring |
| `--radius` | Base radius (`0.45rem`, defined on `:root`) |

### Light (default, emerald/stone)

| Token | Value |
| --- | --- |
| `--background` | `oklch(1 0 0)` |
| `--foreground` | `oklch(0.153 0.006 107.1)` |
| `--card` | `oklch(1 0 0)` |
| `--card-foreground` | `oklch(0.153 0.006 107.1)` |
| `--popover` | `oklch(1 0 0)` |
| `--popover-foreground` | `oklch(0.153 0.006 107.1)` |
| `--primary` | `oklch(0.508 0.118 165.612)` |
| `--primary-foreground` | `oklch(0.979 0.021 166.113)` |
| `--secondary` | `oklch(0.967 0.001 286.375)` |
| `--secondary-foreground` | `oklch(0.21 0.006 285.885)` |
| `--muted` | `oklch(0.966 0.005 106.5)` |
| `--muted-foreground` | `oklch(0.58 0.031 107.3)` |
| `--accent` | `oklch(0.966 0.005 106.5)` |
| `--accent-foreground` | `oklch(0.228 0.013 107.4)` |
| `--destructive` | `oklch(0.577 0.245 27.325)` |
| `--destructive-foreground` | `oklch(0.985 0 0)` |
| `--border` | `oklch(0.93 0.007 106.5)` |
| `--input` | `oklch(0.93 0.007 106.5)` |
| `--ring` | `oklch(0.737 0.021 106.9)` |
| `--chart-1` | `oklch(0.845 0.143 164.978)` |
| `--chart-2` | `oklch(0.696 0.17 162.48)` |
| `--chart-3` | `oklch(0.596 0.145 163.225)` |
| `--chart-4` | `oklch(0.508 0.118 165.612)` |
| `--chart-5` | `oklch(0.432 0.095 166.913)` |
| `--lead-new` | `oklch(0.966 0.005 106.5)` |
| `--lead-new-foreground` | `oklch(0.153 0.006 107.1)` |
| `--lead-contacted` | `oklch(0.952 0.035 85)` |
| `--lead-contacted-foreground` | `oklch(0.47 0.09 70)` |
| `--lead-qualified` | `oklch(0.945 0.04 160)` |
| `--lead-qualified-foreground` | `oklch(0.43 0.09 162)` |
| `--sidebar` | `oklch(0.988 0.003 106.5)` |
| `--sidebar-foreground` | `oklch(0.153 0.006 107.1)` |
| `--sidebar-primary` | `oklch(0.596 0.145 163.225)` |
| `--sidebar-primary-foreground` | `oklch(0.979 0.021 166.113)` |
| `--sidebar-accent` | `oklch(0.966 0.005 106.5)` |
| `--sidebar-accent-foreground` | `oklch(0.228 0.013 107.4)` |
| `--sidebar-border` | `oklch(0.93 0.007 106.5)` |
| `--sidebar-ring` | `oklch(0.737 0.021 106.9)` |

### Dark (emerald/stone)

| Token | Value |
| --- | --- |
| `--background` | `oklch(0.153 0.006 107.1)` |
| `--foreground` | `oklch(0.988 0.003 106.5)` |
| `--card` | `oklch(0.228 0.013 107.4)` |
| `--card-foreground` | `oklch(0.988 0.003 106.5)` |
| `--popover` | `oklch(0.228 0.013 107.4)` |
| `--popover-foreground` | `oklch(0.988 0.003 106.5)` |
| `--primary` | `oklch(0.432 0.095 166.913)` |
| `--primary-foreground` | `oklch(0.979 0.021 166.113)` |
| `--secondary` | `oklch(0.274 0.006 286.033)` |
| `--secondary-foreground` | `oklch(0.985 0 0)` |
| `--muted` | `oklch(0.286 0.016 107.4)` |
| `--muted-foreground` | `oklch(0.737 0.021 106.9)` |
| `--accent` | `oklch(0.286 0.016 107.4)` |
| `--accent-foreground` | `oklch(0.988 0.003 106.5)` |
| `--destructive` | `oklch(0.704 0.191 22.216)` |
| `--destructive-foreground` | `oklch(0.985 0 0)` |
| `--border` | `oklch(1 0 0 / 10%)` |
| `--input` | `oklch(1 0 0 / 15%)` |
| `--ring` | `oklch(0.58 0.031 107.3)` |
| `--chart-1` | `oklch(0.845 0.143 164.978)` |
| `--chart-2` | `oklch(0.696 0.17 162.48)` |
| `--chart-3` | `oklch(0.596 0.145 163.225)` |
| `--chart-4` | `oklch(0.508 0.118 165.612)` |
| `--chart-5` | `oklch(0.432 0.095 166.913)` |
| `--lead-new` | `oklch(0.286 0.016 107.4)` |
| `--lead-new-foreground` | `oklch(0.988 0.003 106.5)` |
| `--lead-contacted` | `oklch(0.35 0.04 75)` |
| `--lead-contacted-foreground` | `oklch(0.87 0.07 85)` |
| `--lead-qualified` | `oklch(0.35 0.05 160)` |
| `--lead-qualified-foreground` | `oklch(0.87 0.07 160)` |
| `--sidebar` | `oklch(0.228 0.013 107.4)` |
| `--sidebar-foreground` | `oklch(0.988 0.003 106.5)` |
| `--sidebar-primary` | `oklch(0.696 0.17 162.48)` |
| `--sidebar-primary-foreground` | `oklch(0.262 0.051 172.552)` |
| `--sidebar-accent` | `oklch(0.286 0.016 107.4)` |
| `--sidebar-accent-foreground` | `oklch(0.988 0.003 106.5)` |
| `--sidebar-border` | `oklch(1 0 0 / 10%)` |
| `--sidebar-ring` | `oklch(0.58 0.031 107.3)` |

### Lavender (light)

| Token | Value |
| --- | --- |
| `--background` | `oklch(0.9731 0.0069 304.24)` |
| `--foreground` | `oklch(0.2936 0.0339 304.69)` |
| `--card` | `oklch(1 0 0)` |
| `--card-foreground` | `oklch(0.2936 0.0339 304.69)` |
| `--popover` | `oklch(1 0 0)` |
| `--popover-foreground` | `oklch(0.2936 0.0339 304.69)` |
| `--primary` | `oklch(0.4923 0.0718 302.62)` |
| `--primary-foreground` | `oklch(1 0 0)` |
| `--secondary` | `oklch(0.9329 0.023 308.19)` |
| `--secondary-foreground` | `oklch(0.2936 0.0339 304.69)` |
| `--muted` | `oklch(0.9602 0.0102 311.18)` |
| `--muted-foreground` | `oklch(0.4862 0.0371 307.61)` |
| `--accent` | `oklch(0.9329 0.023 308.19)` |
| `--accent-foreground` | `oklch(0.2936 0.0339 304.69)` |
| `--destructive` | `oklch(0.5142 0.1336 7.64)` |
| `--destructive-foreground` | `oklch(1 0 0)` |
| `--border` | `oklch(0.9171 0.0206 311.08)` |
| `--input` | `oklch(0.8324 0.0371 308.8)` |
| `--ring` | `oklch(0.5797 0.0759 304.16)` |
| `--chart-1` | `oklch(0.5341 0.1 302.14)` |
| `--chart-2` | `oklch(0.5354 0.0664 170.83)` |
| `--chart-3` | `oklch(0.5544 0.0684 258.31)` |
| `--chart-4` | `oklch(0.5803 0.0986 61.65)` |
| `--chart-5` | `oklch(0.5526 0.1128 353.83)` |
| `--lead-new` | `oklch(0.9602 0.0102 311.18)` |
| `--lead-new-foreground` | `oklch(0.2936 0.0339 304.69)` |
| `--lead-contacted` | `oklch(0.9426 0.0286 84.59)` |
| `--lead-contacted-foreground` | `oklch(0.4509 0.0744 78.26)` |
| `--lead-qualified` | `oklch(0.937 0.0265 159.57)` |
| `--lead-qualified-foreground` | `oklch(0.4241 0.0578 159.66)` |
| `--sidebar` | `oklch(1 0 0)` |
| `--sidebar-foreground` | `oklch(0.2936 0.0339 304.69)` |
| `--sidebar-primary` | `oklch(0.4923 0.0718 302.62)` |
| `--sidebar-primary-foreground` | `oklch(1 0 0)` |
| `--sidebar-accent` | `oklch(0.9329 0.023 308.19)` |
| `--sidebar-accent-foreground` | `oklch(0.2936 0.0339 304.69)` |
| `--sidebar-border` | `oklch(0.9171 0.0206 311.08)` |
| `--sidebar-ring` | `oklch(0.5797 0.0759 304.16)` |

### Aubergine (dark)

| Token | Value |
| --- | --- |
| `--background` | `oklch(0.2172 0.0198 298.48)` |
| `--foreground` | `oklch(0.9414 0.0168 304.8)` |
| `--card` | `oklch(0.2591 0.0283 296.61)` |
| `--card-foreground` | `oklch(0.9414 0.0168 304.8)` |
| `--popover` | `oklch(0.2591 0.0283 296.61)` |
| `--popover-foreground` | `oklch(0.9414 0.0168 304.8)` |
| `--primary` | `oklch(0.8089 0.064 303.61)` |
| `--primary-foreground` | `oklch(0.2723 0.0341 302.01)` |
| `--secondary` | `oklch(0.3048 0.0406 302.82)` |
| `--secondary-foreground` | `oklch(0.9414 0.0168 304.8)` |
| `--muted` | `oklch(0.289 0.0353 301.11)` |
| `--muted-foreground` | `oklch(0.7839 0.0347 308.87)` |
| `--accent` | `oklch(0.3254 0.0544 303.44)` |
| `--accent-foreground` | `oklch(0.9414 0.0168 304.8)` |
| `--destructive` | `oklch(0.754 0.1038 4.39)` |
| `--destructive-foreground` | `oklch(0.2668 0.0618 0.63)` |
| `--border` | `oklch(0.3506 0.0361 305.1)` |
| `--input` | `oklch(0.4375 0.0468 308.08)` |
| `--ring` | `oklch(0.725 0.09 304.82)` |
| `--chart-1` | `oklch(0.7781 0.0861 302.28)` |
| `--chart-2` | `oklch(0.7843 0.0723 165.81)` |
| `--chart-3` | `oklch(0.7843 0.0645 264.1)` |
| `--chart-4` | `oklch(0.7877 0.074 69.81)` |
| `--chart-5` | `oklch(0.7735 0.0828 348.66)` |
| `--lead-new` | `oklch(0.289 0.0353 301.11)` |
| `--lead-new-foreground` | `oklch(0.9414 0.0168 304.8)` |
| `--lead-contacted` | `oklch(0.3569 0.0362 85.18)` |
| `--lead-contacted-foreground` | `oklch(0.8717 0.0704 85.24)` |
| `--lead-qualified` | `oklch(0.3618 0.0384 161)` |
| `--lead-qualified-foreground` | `oklch(0.8744 0.0551 154.9)` |
| `--sidebar` | `oklch(0.2591 0.0283 296.61)` |
| `--sidebar-foreground` | `oklch(0.9414 0.0168 304.8)` |
| `--sidebar-primary` | `oklch(0.8089 0.064 303.61)` |
| `--sidebar-primary-foreground` | `oklch(0.2723 0.0341 302.01)` |
| `--sidebar-accent` | `oklch(0.3254 0.0544 303.44)` |
| `--sidebar-accent-foreground` | `oklch(0.9414 0.0168 304.8)` |
| `--sidebar-border` | `oklch(0.3506 0.0361 305.1)` |
| `--sidebar-ring` | `oklch(0.725 0.09 304.82)` |

### Lead-stage colors

Lead status tokens are defined per theme (`--lead-new`, `--lead-contacted`, `--lead-qualified` and their foregrounds). Use the same stage label and semantic color throughout tables, pipeline cards and lead details. Never rely on color alone.

## 4. Spacing

Use a 4px base unit (assuming a 16px root font size).

| Pixels | Tailwind spacing unit | Typical use                        |
| -----: | --------------------: | ---------------------------------- |
|      4 |                     1 | Closely related elements           |
|      8 |                     2 | Icon/text and label/input gaps     |
|     12 |                     3 | Related component groups           |
|     16 |                     4 | Form fields and card gaps          |
|     20 |                     5 | Intermediate padding               |
|     24 |                     6 | Card padding, desktop page padding |
|     32 |                     8 | Major section spacing              |
|     40 |                    10 | Larger separation                  |
|     48 |                    12 | Large layout spacing               |
|     64 |                    16 | Design showcase margins            |

Use 16px mobile page padding as a proposed default. Avoid arbitrary gaps and empty spacer elements. Prefer content-driven sizing.

## 5. Shape, borders and elevation

Confirmed base radius: `--radius: 0.45rem` (7.2px at a 16px root size).

| Radius      | Proposed value | Utility      |
| ----------- | -------------: | ------------ |
| Small       |          3.2px | `rounded-sm` |
| Medium      |          5.2px | `rounded-md` |
| Large       |          7.2px | `rounded-lg` |
| Extra large |         11.2px | `rounded-xl` |

Use pill shapes for status badges where appropriate.

## 6. Core UI components

Use shadcn/ui components as the implementation foundation and preserve the preset styling.

| Component        | Design guidance                                         |
| ---------------- | ------------------------------------------------------- |
| Primary button   | Main action, primary background and foreground          |
| Secondary button | Secondary action, secondary tokens                      |
| Outline button   | Neutral surface and visible border                      |
| Disabled button  | Clearly inactive; prevent interaction                   |
| Input / search   | Input border, readable placeholder, visible focus state |
| Select / filter  | Consistent with input styling                           |
| Status badge     | Compact Roboto label with semantic tint                 |
| Card             | Card tokens, consistent radius and padding              |

## 7. Application layout

Use a consistent workspace layout for the CRM modules. Keep prominent headings in Instrument Serif and functional data in Roboto. Use aligned cards, readable tables and clear action hierarchy. Suggested responsive behavior: collapse navigation on smaller screens, wrap card grids and allow wide data tables to scroll without causing page overflow. Exact breakpoints and sidebar dimensions are not finalized.

## 8. Accessibility and implementation checks

The following are acceptance targets, not claims of completed accessibility testing:

- Provide keyboard navigation, visible focus, accessible control names and associated form labels.
- Communicate errors and statuses with text, not color alone.
- Verify both light and dark themes, responsive layouts and font loading.
- Use semantic HTML and appropriate shadcn primitives; do not assume a component is accessible without testing its usage.

## 9. Theme picker

- The header exposes a theme picker (`ThemeToggle`) with the 4 supported themes: Light, Dark, Lavender, Aubergine.
- The picker uses an accessible select trigger (`aria-label="Color theme"`) and labeled options with color swatches.
- The selected theme is stored in local storage key `theme`.
- Backward compatibility: a previously stored `system` value is still resolved to light/dark.
- Keyboard shortcut: pressing `d` (outside editable targets/modifiers) cycles through Light → Dark → Lavender → Aubergine → Light.
