# CRM - Design System & UI Style Guide

**Version:** 1.0  
**Author:** Jasaman Singh Chaggar  
**Project:** Customer Relationship Management and Lead Tracking System  
**Design reference:** [Figma - CRM Design System](https://www.figma.com/design/tPFKWfSuwOL9ea50AnPEX3)

## 1. Overview

The CRM uses a minimal, professional, warm-neutral design system built around shadcn/ui, React, Vite and Tailwind CSS. The interface prioritizes readable data, consistent interactions and clear sales workflows across dashboards, lead management, pipelines, follow-ups and reports.

## 2. Typography

- **Instrument Serif:** prominent headings and display text; regular 400 and italic 400.
- **Roboto:** body, navigation, forms, buttons, tables, badges and numerical metrics; regular 400, medium 500 and bold 700.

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

The color palette is taken from shadcn/ui, and the colors are in `oklch(...)`:

| CSS token                      | Light               | Dark                |
| ------------------------------ | ------------------- | ------------------- |
| `--background`                 | 1 0 0               | 0.147 0.004 49.25   |
| `--foreground`                 | 0.147 0.004 49.25   | 0.985 0.001 106.423 |
| `--card`                       | 1 0 0               | 0.216 0.006 56.043  |
| `--card-foreground`            | 0.147 0.004 49.25   | 0.985 0.001 106.423 |
| `--popover`                    | 1 0 0               | 0.216 0.006 56.043  |
| `--popover-foreground`         | 0.147 0.004 49.25   | 0.985 0.001 106.423 |
| `--primary`                    | 0.216 0.006 56.043  | 0.923 0.003 48.717  |
| `--primary-foreground`         | 0.985 0.001 106.423 | 0.216 0.006 56.043  |
| `--secondary`                  | 0.97 0.001 106.424  | 0.268 0.007 34.298  |
| `--secondary-foreground`       | 0.216 0.006 56.043  | 0.985 0.001 106.423 |
| `--muted`                      | 0.97 0.001 106.424  | 0.268 0.007 34.298  |
| `--muted-foreground`           | 0.553 0.013 58.071  | 0.709 0.01 56.259   |
| `--accent`                     | 0.97 0.001 106.424  | 0.268 0.007 34.298  |
| `--accent-foreground`          | 0.216 0.006 56.043  | 0.985 0.001 106.423 |
| `--destructive`                | 0.577 0.245 27.325  | 0.704 0.191 22.216  |
| `--border`                     | 0.923 0.003 48.717  | 1 0 0 / 10%         |
| `--input`                      | 0.923 0.003 48.717  | 1 0 0 / 15%         |
| `--ring`                       | 0.709 0.01 56.259   | 0.553 0.013 58.071  |
| `--sidebar`                    | 0.985 0.001 106.423 | 0.216 0.006 56.043  |
| `--sidebar-foreground`         | 0.147 0.004 49.25   | 0.985 0.001 106.423 |
| `--sidebar-primary`            | 0.216 0.006 56.043  | 0.488 0.243 264.376 |
| `--sidebar-primary-foreground` | 0.985 0.001 106.423 | 0.985 0.001 106.423 |
| `--sidebar-accent`             | 0.97 0.001 106.424  | 0.268 0.007 34.298  |
| `--sidebar-accent-foreground`  | 0.216 0.006 56.043  | 0.985 0.001 106.423 |
| `--sidebar-border`             | 0.923 0.003 48.717  | 1 0 0 / 10%         |
| `--sidebar-ring`               | 0.709 0.01 56.259   | 0.553 0.013 58.071  |

### Chart colors (both themes)

| Token       | OKLCH                       |
| ----------- | --------------------------- |
| `--chart-1` | `oklch(0.869 0.005 56.366)` |
| `--chart-2` | `oklch(0.553 0.013 58.071)` |
| `--chart-3` | `oklch(0.444 0.011 73.639)` |
| `--chart-4` | `oklch(0.374 0.01 67.558)`  |
| `--chart-5` | `oklch(0.268 0.007 34.298)` |

### Lead-stage colors

The component specimens use tinted status badges.

| Stage       | Color family |
| ----------- | ------------ |
| New         | Neutral gray |
| Contacted   | Blue         |
| Qualified   | Cyan         |
| Proposal    | Violet       |
| Negotiation | Amber        |
| Won         | Green        |
| Lost        | Red          |

Use the same stage label and semantic color throughout tables, pipeline cards and lead details. Never rely on color alone.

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
