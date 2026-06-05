# DESIGN.md — Emotion · *Imperio de Llantas en TikTok* (Content-Gate Landing)

> Single source of truth for all visual decisions on `emotion.imperio.arellanoglobal.org`.
> Format: awesome-design-md. Load this before writing any HTML/CSS/JS. Campaign-scoped (event aesthetic), derived from the official event poster + Emotion brand tokens.
> Parent brand: [[clients/emotion/INDEX]] · Deployment: [[deployments/emo-imperio-landing/README]] · ← [[HOME]]
> `last_verified: 2026-06-05`

---

## 0. Brief

A **Spanish, mobile-first content-gate**. A visitor (tire-shop owner / distributor in Guatemala·Mexico·CA) lands here — usually from a QR on the conference poster, on a phone — enters their **email**, and instantly receives the conference material (Google Drive: *"Materiales Conferencia TikTok 2026 CAA"*). One job: **make the email worth giving.** Conversion-first. No nav, no pricing, no scroll-maze.

- **Event:** *IMPERIO DE LLANTAS EN TIKTOK* — Conferencia de estrategia orgánica y ventas digitales.
- **Promise:** *Cómo convertir contenido en ventas reales dentro del negocio llantero.*
- **Presenter:** Christian Arturo Arellano (AG CEO). **Powered by Arellano Global → https://arellanoglobal.org.**
- **Date/venue (for the detail strip):** Viernes 05 de junio de 2026 · 13:00 · Grand Tikal Futura Hotel, Sala Cacao · Guatemala City.

---

## 1. Visual Theme

**"Asphalt & ignition."** Dark, industrial, high-octane — automotive-performance energy meets TikTok-era hype, kept *premium* not cheap. Near-black base evoking tire rubber / night garage, lit by **ember-orange** ignition accents. Big, stamped, condensed display type like the poster's metal headline. Restraint is the differentiator: black canvas, orange used **only** where we want a tap.

Mood words: *potente, exclusivo, en movimiento, confiable.* Avoid: neon clutter, gradients-everywhere, stock-photo gloss.

---

## 2. Color Palette

```css
:root{
  /* Base — asphalt */
  --ink:        #0B0B0C;   /* page base (near-black) */
  --ink-2:      #141416;   /* raised panel */
  --ink-3:      #1C1D20;   /* card surface */
  --ink-4:      #26282C;   /* hover surface / chip */

  /* Brand — Emotion ember (canonical orange) */
  --ember:      #DF4801;   /* PRIMARY — CTA, focus, active. Action only. */
  --ember-2:    #FF8533;   /* secondary / glow / hover lift */
  --ember-deep: #B83A01;   /* pressed / shadow tint */
  --ember-grad: linear-gradient(135deg,#FF8533 0%,#DF4801 60%,#B83A01 100%);

  /* Text */
  --paper:      #F6F5F4;   /* primary text on dark (AA on --ink) */
  --paper-dim:  #C7C9CE;   /* secondary text */
  --steel:      #8A8F98;   /* muted / captions / labels */

  /* Lines & glow */
  --line:       rgba(255,255,255,.08);
  --line-2:     rgba(255,255,255,.14);
  --ember-glow: 0 0 0 1px rgba(223,72,1,.55), 0 10px 40px rgba(223,72,1,.30);
  --ring:       0 0 0 3px rgba(255,133,51,.45);

  /* Status */
  --ok:         #1FBF75;   /* success state only (checkmark) */
  --err:        #FF5A4D;   /* validation error text */
}
```

**Contrast (verified AA):** `--paper` on `--ink` ≈ 16:1. `--ember` text on `--ink` ≈ 4.7:1 (use ember as fill behind dark text, or for large/non-body accents). Body copy is always `--paper` / `--paper-dim`, never orange.

---

## 3. Typography

Two families. Load only the weights used.

| Role | Family | Weight | Notes |
|---|---|---|---|
| **Hero display** | `Anton` (Google) | 400 (single) | Ultra-condensed, "stamped" — for *IMPERIO DE LLANTAS EN TIKTOK*. UPPERCASE, tight tracking. |
| **Section heads / pill labels** | `Archivo` (Google, var) | 700–900 | Condensed-ish, industrial. UPPERCASE for labels. |
| **Body / form / legal** | `Inter` (Google, var) | 400–600 | Emotion's house body face. Sentence case. |

```
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Archivo:wght@600;800;900&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
```

- Hero `clamp(2.6rem, 11vw, 6rem)`, line-height .92, letter-spacing -.01em. The word **TikTok** (or a key word) gets `--ember` or `--ember-grad` text fill.
- Pill labels: Archivo 800, `.72rem`, `letter-spacing:.06em`, uppercase.
- Body: Inter 400/`1rem`/`1.6`. Legal/consent: Inter 400/`.8rem`/`--steel`.
- `-webkit-font-smoothing:antialiased; text-wrap:balance` on headings.

---

## 4. Components

1. **Logo lockup** — Emotion EM mark (CDN PNG `https://ag-public-assets.b-cdn.net/emotion/emotion-logo.png`) + wordmark "EMOTION" + micro-tagline *"más que llantas y aros…"* in `--steel`. Top-center, small.
2. **Hero headline** — stamped Anton block, "EN **TikTok**" accent. Kicker above: *EMOTION PRESENTA*.
3. **Sub-promise** — one line, `--paper-dim`: *Cómo convertir contenido en **ventas reales** dentro del negocio llantero.* (bold the 2 words).
4. **Capture card** — the centerpiece. Dark `--ink-3` card, `--line` border, soft ember glow on focus-within. Contains: lock icon + *"Acceso ultra exclusivo al material de la conferencia"*, email input, primary CTA button, consent checkbox + privacy link (copy from DGA), and a reassurance micro-line (*"Recibirás el material al instante en tu correo."*).
5. **Primary CTA button** — `--ember-grad` fill, dark text `#0B0B0C` Archivo 800 uppercase, ember glow, lifts + brightens on hover, presses with `--ember-deep`. Label: **DESBLOQUEAR EL MATERIAL →**. Loading state: spinner + *"Enviando…"*. 
6. **Value pills (×4)** — the poster's four, as dark chips (icon in ember, label in paper): TikTok glyph · *Ventas orgánicas en TikTok* | rack glyph · *Cómo vaciar racks con contenido* | store glyph · *Estrategia para mostrador, retail y mayoreo* | gift glyph · *Subastas de productos sorpresa*. Inline SVG icons (no icon-font dependency).
7. **Event detail strip** — calendar/clock/pin/mic rows: date · 13:00 · Grand Tikal Futura Hotel (Sala Cacao) · Presenta: Christian Arturo Arellano. Muted, secondary.
8. **Success state** — replaces the card on 200: ember check, *"¡Listo! Revisa tu correo."* + *"Te enviamos el acceso al material. ¿No lo ves? Revisa spam o promociones."* + a direct fallback button to the Drive folder.
9. **Error state** — inline `--err` text under input; never a blocking modal.
10. **Powered-by-AG footer** — see §10. Mandatory.

---

## 5. Layout

- **Single screen, centered content-gate.** Vertical stack: logo → kicker → hero → sub-promise → **capture card** → pills → event strip → footer. The capture card sits in the first viewport on mobile (above the fold) — the email field is the hero.
- Container `max-width: 680px` for the gate column; pills can stretch to `760px`. Generous vertical rhythm (`--space` 8-pt scale).
- Background: layered — base `--ink` + a faint **asphalt/tire-tread** texture (CSS radial/linear noise or a single optimized SVG/data-URI watermark at ~4% opacity) + a top ember radial glow behind the headline. No external bg images that block paint.
- **Mobile-first; 375px is the primary target** (QR → phone). Test 360/375/414, then 768, then desktop ≤1100 centered.

---

## 6. Depth / Elevation

- Flat-dark with selective glow. Cards: `background:--ink-3; border:1px solid --line; border-radius:18px`. 
- Focus-within on the capture card raises it: `box-shadow:--ember-glow`.
- CTA carries the only strong shadow (ember glow). Everything else stays calm so the button wins attention.
- Hairlines (`--line`) over heavy borders. Radius scale: chips 999px (pill), card 18px, inputs 12px, buttons 12px.

---

## 7. Motion

- **Entrance:** headline + card fade-up (`translateY(12px)→0`, 500ms, ease-out), staggered ~80ms. Pills cascade in.
- **CTA idle:** subtle ember "breathing" glow (3s loop, low amplitude). On submit → spinner.
- **Headline "ignite":** optional one-shot — the accent word's gradient sweeps once on load.
- **Success:** check-draw + card cross-fade.
- **Honor `prefers-reduced-motion: reduce`** → all of the above collapse to instant/opacity-only. No parallax.

---

## 8. Do's & Don'ts

**Do**
- Keep **orange = action.** CTA, focus ring, active icon. Nothing else.
- Stay 100% Spanish (LATAM). Voice: confident, direct, a little hype.
- Keep it one decision: *enter email → get material.*
- Inline SVG icons; system-safe; works on a cheap Android in a hotel ballroom on weak Wi-Fi.

**Don't**
- ❌ No green/teal anywhere (the first reference image was the wrong brand).
- ❌ No nav bar, pricing, testimonials, or secondary CTAs — content-gate focus.
- ❌ No external blocking assets, no heavy hero video, no carousels.
- ❌ Don't bury the form below the fold on mobile.
- ❌ Don't collect anything beyond email (data minimization — see DGA).

---

## 9. Responsive

| Breakpoint | Behavior |
|---|---|
| ≤375px | Hero `clamp` floor, card full-width (16px gutters), pills 1-col, tap targets ≥44px. |
| 376–767 | Pills 2-col, hero scales up. |
| 768–1099 | Pills 2×2 grid, hero `~4.5rem`, card stays centered ≤680px. |
| ≥1100 | Centered column; ember glow wider; never full-bleed text. |

Accessibility: `lang="es"`, semantic `<main>/<form>/<label>`, visible focus rings (`--ring`), input `type=email inputmode=email autocomplete=email`, error text tied via `aria-describedby`, button `aria-busy` while sending, success announced via `aria-live="polite"`. Color never the sole signal.

---

## 10. Powered-by-Arellano-Global (mandatory)

House pattern (Spanish variant, matches `ag-avante-form`):

```html
<footer class="ag-credit">
  <span>Una experiencia desarrollada por
    <a href="https://arellanoglobal.org" target="_blank" rel="noopener">Arellano Global</a>
  </span>
</footer>
```

- Links to `https://arellanoglobal.org`, `target="_blank" rel="noopener"`.
- `--steel` text, `.8rem`, centered. May include a small AG inverted logo from `https://ag-public-assets.b-cdn.net/arellanoglobal-logo-inverted.png`.
- Favicon: Emotion CDN PNG. `theme-color: #0B0B0C`.

---

## 11. Agent Prompt Guide

> To extend this page, prompt with: *"Match DESIGN.md — asphalt-black `--ink` base, ember `#DF4801` for action only, Anton stamped uppercase display, Inter body, Spanish, mobile-first content-gate, no nav/pricing, glow only on the CTA, honor reduced-motion."* Never introduce a new accent hue. Never add a field beyond email without re-running the DGA gate.
