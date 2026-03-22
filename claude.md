# Atlas Financial App

## Project
Singapore financial planning web app for advisor use.
Single-file modules. No frameworks. Pure HTML/CSS/JS.

## File Structure
index.html        — shell, nav, theme toggle
css/styles.css    — all shared styles, CSS variables
js/app.js         — tab switching, localStorage, theme
pages/            — one HTML file per tab
js/               — one JS file per module

## Design Rules
- Fonts: Cormorant Garamond (headings), DM Sans (body)
- Colors: use CSS variables only, never hardcode
- Navy: #0a1628 | Gold: #c9a84c | Cream: #faf8f3
- Cards: consistent padding, subtle border, soft shadow
- Mobile: single column stack below 768px
- Number inputs: always right-aligned
- Calculated fields: read-only, shaded background

## Code Rules
- Never use frameworks or npm
- All values persist via localStorage
- Restore localStorage values on every page load
- Export shared data as window.moduleData objects
- Do not touch files outside the task scope

## CPF Rules (2026)
- OW ceiling: $8,000/month
- Annual salary ceiling: $102,000
- Rates and allocation tables are in js/cpf-constants.js