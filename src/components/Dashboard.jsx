/* ===== Dashboard (prefix d-) ===== */
.d-app { min-height: 100vh; min-height: 100dvh; display: flex; }
.d-body { flex: 1; min-width: 0; display: flex; flex-direction: column; }

/* Sidebar (desktop) */
.d-side { display: none; }
.d-logo { width: 150px; margin: 4px auto 18px; }
.d-nav { display: grid; gap: 14px; }
.d-group p { margin: 0 0 6px 10px; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
.d-item { width: 100%; display: flex; align-items: center; gap: 12px; padding: 10px 12px; border: none; border-radius: 12px; background: none; color: var(--text); font-size: 15px; font-weight: 600; text-align: left; }
.d-item:hover { background: var(--purple-50); }
.d-item.on { background: var(--purple-100); color: var(--purple-700); }
.d-item span { flex: 1; }
.d-item em { font-style: normal; font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 999px; background: #f1eff8; color: var(--muted); }
.d-item.out { color: var(--danger); margin-top: 12px; }

/* Top bar */
.d-top { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; gap: 10px; padding: max(10px, env(safe-area-inset-top)) 16px 10px; background: rgba(255,255,255,0.92); backdrop-filter: blur(10px); border-bottom: 1px solid var(--border); }
.d-icon { width: 40px; height: 40px; border-radius: 50%; border: 1px solid var(--border); background: #fff; color: var(--purple-600); display: grid; place-items: center; flex-shrink: 0; }
.d-top-search { display: none; }
.d-top-right { margin-left: auto; display: flex; align-items: center; gap: 10px; }
.avatar { border: none; }

.d-ws { position: relative; }
.d-ws-btn { display: flex; align-items: center; gap: 6px; height: 40px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--border); background: #fff; color: var(--purple-700); font-weight: 600; font-size: 14px; }
.d-ws-menu { position: absolute; top: 46px; left: 0; min-width: 190px; background: #fff; border: 1px solid var(--border); border-radius: 14px; box-shadow: 0 16px 40px rgba(46,16,101,0.18); padding: 6px; z-index: 30; }
.d-ws-menu button { width: 100%; display: flex; align-items: center; gap: 10px; padding: 10px 12px; border: none; background: none; border-radius: 10px; font-size: 14px; font-weight: 600; color: var(--text); }
.d-ws-menu button:hover { background: var(--purple-50); }
.d-ws-menu svg:last-child { margin-left: auto; color: var(--purple-600); }

/* Main */
.d-main { flex: 1; width: 100%; max-width: 980px; margin: 0 auto; padding: 18px 16px 110px; }
.d-title { margin: 0; font-size: 26px; font-weight: 800; color: var(--purple-800); }
.d-sub { margin: 4px 0 16px; color: var(--muted); font-size: 14px; }
.d-h { margin: 22px 0 10px; font-size: 17px; color: var(--purple-800); }
.d-link { background: none; border: none; padding: 0; color: var(--purple-600); font-weight: 600; font-size: 14px; }
.d-link.light { color: #fff; text-decoration: underline; }

/* Home */
.d-hero { padding: 20px; border-radius: 22px; color: #fff; background: linear-gradient(120deg, var(--purple-600), var(--purple-400)); box-shadow: 0 14px 30px rgba(109,40,217,0.28); }
.d-hero h2 { margin: 2px 0 14px; font-size: 26px; font-weight: 800; }
.d-hero-sub { margin: 0; font-size: 14px; opacity: 0.92; }
.d-progress { height: 8px; border-radius: 99px; background: rgba(255,255,255,0.3); overflow: hidden; margin: 0 0 8px; }
.d-progress span { display: block; height: 100%; border-radius: inherit; background: #fff; transition: width 0.4s; }
.d-progress.dark { background: var(--purple-100); width: 100%; margin-top: 14px; }
.d-progress.dark span { background: var(--purple-600); }

.d-ai { width: 100%; display: flex; align-items: center; gap: 12px; margin: 14px 0; padding: 14px 16px; border-radius: 18px; border: 1.5px solid var(--purple-100); background: #fff; color: var(--purple-600); text-align: left; box-shadow: 0 6px 16px rgba(109,40,217,0.08); }
.d-ai-icon { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; background: var(--purple-100); }
.d-ai-text { flex: 1; display: grid; }
.d-ai-text b { color: var(--text); font-size: 16px; }
.d-ai-text small { color: var(--muted); font-size: 13px; }

.d-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.d-stat { background: #fff; border: 1px solid rgba(124,58,237,0.12); border-radius: 16px; padding: 14px 8px; text-align: center; box-shadow: 0 6px 16px rgba(109,40,217,0.06); }
.d-stat b { display: block; font-size: 22px; color: var(--purple-600); }
.d-stat span { font-size: 12px; color: var(--muted); }

.d-block { margin-top: 22px; }
.d-block-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.d-block-head h3 { margin: 0; font-size: 17px; color: var(--purple-800); }
.d-quick { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.d-quick-item { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 12px 4px; border: none; background: none; font-size: 12px; font-weight: 600; color: var(--text); text-align: center; }
.d-quick-item span { width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center; background: var(--purple-100); color: var(--purple-600); transition: transform 0.12s; }
.d-quick-item:active span { transform: scale(0.94); }
.d-cols { display: grid; gap: 0 20px; }
.d-empty { display: flex; align-items: center; gap: 12px; padding: 16px; border-radius: 16px; border: 1.5px dashed var(--border); background: rgba(255,255,255,0.7); color: var(--purple-500); }
.d-empty p { margin: 0; font-size: 14px; color: var(--muted); }

/* Explore */
.d-search, .d-top-search { align-items: center; gap: 10px; background: #fff; border: 1.5px solid var(--border); border-radius: 14px; padding: 0 14px; color: var(--muted); }
.d-search { display: flex; margin-bottom: 14px; }
.d-search:focus-within, .d-top-search:focus-within { border-color: var(--purple-500); box-shadow: 0 0 0 3px rgba(124,58,237,0.15); }
.d-search input, .d-top-search input { flex: 1; min-width: 0; border: none; outline: none; background: transparent; padding: 14px 0; font-size: 16px; color: var(--text); }
.d-types { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.d-type { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 4px; border: 1.5px solid transparent; border-radius: 16px; background: var(--purple-50); color: var(--purple-700); font-size: 12px; font-weight: 600; }
.d-type.on { border-color: var(--purple-500); background: var(--purple-100); }
.d-chips, .d-filters { display: flex; flex-wrap: wrap; gap: 8px; }
.d-filters { margin-top: 14px; }
.d-chip { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 999px; border: 1.5px solid var(--border); background: #fff; color: var(--text); font-size: 14px; font-weight: 600; }
.d-chip.on { background: var(--purple-600); border-color: var(--purple-600); color: #fff; }
.d-results { margin-top: 22px; padding: 28px 18px; text-align: center; border-radius: 20px; background: #fff; border: 1px solid rgba(124,58,237,0.12); }
.d-results p { margin: 0 0 4px; font-weight: 700; color: var(--purple-800); }
.d-results small { color: var(--muted); }
.d-cta { width: auto; margin: 16px auto 0; padding: 12px 22px; font-size: 15px; }

/* Placeholder */
.d-placeholder { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 36px 16px; background: #fff; border-radius: 24px; border: 1px solid rgba(124,58,237,0.12); }
.d-ph-icon { width: 72px; height: 72px; border-radius: 22px; display: grid; place-items: center; background: var(--purple-100); color: var(--purple-600); margin-bottom: 14px; }
.d-placeholder h2 { margin: 0; color: var(--purple-800); }
.d-badge { display: inline-block; padding: 5px 14px; border-radius: 999px; background: var(--purple-100); color: var(--purple-700); font-size: 13px; font-weight: 700; }
.d-planned { margin-top: 22px; width: 100%; max-width: 440px; text-align: left; background: var(--purple-50); border-radius: 16px; padding: 14px 18px; }
.d-planned h4 { margin: 0 0 8px; color: var(--purple-800); }
.d-planned ul { margin: 0; padding-left: 18px; color: var(--text); font-size: 14px; line-height: 1.7; }
.d-back { width: auto; margin-top: 22px; padding: 12px 26px; font-size: 15px; }

/* Profile */
.d-profile { display: grid; gap: 16px; }
.d-pcard { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 24px 16px; background: #fff; border-radius: 22px; border: 1px solid rgba(124,58,237,0.12); }
.d-pcard h2 { margin: 12px 0 0; color: var(--purple-800); }
.d-pcard small { color: var(--muted); margin-top: 6px; }
.d-roles { display: flex; gap: 8px; margin-top: 6px; }
.d-pform, .d-rows { background: #fff; border-radius: 22px; border: 1px solid rgba(124,58,237,0.12); padding: 18px; display: grid; gap: 12px; }
.d-pform h3, .d-rows h3 { margin: 0; color: var(--purple-800); }
.d-field { display: grid; gap: 6px; font-size: 14px; font-weight: 600; color: var(--text); }
.d-field input, .d-field textarea { font: inherit; font-weight: 400; padding: 13px 14px; border: 1.5px solid var(--border); border-radius: 12px; outline: none; background: #fff; color: var(--text); resize: vertical; }
.d-field input:focus, .d-field textarea:focus { border-color: var(--purple-500); box-shadow: 0 0 0 3px rgba(124,58,237,0.15); }
.d-rows { gap: 2px; }
.d-rows h3 { margin-bottom: 6px; }
.d-row { display: flex; align-items: center; gap: 12px; padding: 13px 4px; border: none; border-top: 1px solid #efedf7; background: none; font-size: 15px; font-weight: 600; color: var(--text); text-align: left; }
.d-row span { flex: 1; }
.d-row svg:first-child { color: var(--purple-600); }
.d-row.out, .d-row.out svg:first-child { color: var(--danger); }

/* Bottom tabs (mobile) */
.d-tabs { position: fixed; left: 0; right: 0; bottom: 0; z-index: 25; display: grid; grid-template-columns: repeat(5, 1fr); align-items: end; padding: 6px 6px max(8px, env(safe-area-inset-bottom)); background: rgba(255,255,255,0.96); backdrop-filter: blur(10px); border-top: 1px solid var(--border); }
.d-tab { display: flex; flex-direction: column; align-items: center; gap: 3px; border: none; background: none; padding: 6px 0; font-size: 11px; font-weight: 600; color: var(--muted); }
.d-tab.on { color: var(--purple-600); }
.d-create { justify-self: center; width: 56px; height: 56px; margin-top: -22px; border-radius: 50%; border: 4px solid #fff; background: linear-gradient(135deg, var(--purple-600), var(--purple-400)); color: #fff; display: grid; place-items: center; box-shadow: 0 10px 22px rgba(109,40,217,0.4); }

/* Overlays */
.d-overlay { position: fixed; inset: 0; z-index: 40; background: rgba(23,19,42,0.45); display: flex; }
.d-overlay.center { align-items: flex-end; justify-content: center; }
.d-drawer { width: min(300px, 84vw); height: 100%; overflow-y: auto; background: #fff; padding: 14px 14px 30px; animation: slidein 0.22s ease-out; }
.d-drawer-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.d-drawer-head img { width: 54px; }
@keyframes slidein { from { transform: translateX(-100%); } to { transform: none; } }
.d-sheet { width: 100%; max-width: 520px; background: #fff; border-radius: 26px 26px 0 0; padding: 18px 18px max(22px, env(safe-area-inset-bottom)); animation: slideup 0.22s ease-out; }
.d-sheet-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
.d-sheet-head h3 { margin: 0; font-size: 20px; color: var(--purple-800); }
.d-sheet-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.d-sheet-grid button { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 10px 2px; border: none; background: none; font-size: 12px; font-weight: 600; color: var(--text); text-align: center; }
.d-sheet-grid span { width: 54px; height: 54px; border-radius: 17px; display: grid; place-items: center; background: var(--purple-100); color: var(--purple-600); }
@keyframes slideup { from { transform: translateY(100%); } to { transform: none; } }

.d-toast { position: fixed; left: 50%; bottom: 96px; transform: translateX(-50%); z-index: 60; max-width: 90vw; padding: 12px 18px; border-radius: 999px; background: var(--purple-900); color: #fff; font-size: 14px; font-weight: 600; box-shadow: 0 10px 26px rgba(0,0,0,0.25); animation: fadein 0.2s; }
@keyframes fadein { from { opacity: 0; transform: translate(-50%, 8px); } to { opacity: 1; transform: translate(-50%, 0); } }

@media (prefers-reduced-motion: reduce) { .d-drawer, .d-sheet, .d-toast { animation: none; } }

/* Tablet */
@media (min-width: 700px) {
  .d-main { padding: 24px 24px 110px; }
  .d-types { grid-template-columns: repeat(8, 1fr); }
  .d-quick { grid-template-columns: repeat(8, 1fr); }
  .d-cols { grid-template-columns: 1fr 1fr; }
  .d-profile { grid-template-columns: 1fr 1fr; align-items: start; }
  .d-pcard { grid-column: 1 / -1; }
}

/* Desktop / website */
@media (min-width: 1000px) {
  .d-side { display: flex; flex-direction: column; width: 270px; flex-shrink: 0; position: sticky; top: 0; height: 100vh; overflow-y: auto; padding: 22px 14px; background: #fff; border-right: 1px solid var(--border); }
  .d-tabs, .d-menu-btn { display: none; }
  .d-top { padding: 14px 32px; }
  .d-top-search { display: flex; flex: 1; max-width: 460px; margin-left: 8px; }
  .d-top-search input { padding: 11px 0; font-size: 15px; }
  .d-main { padding: 32px 40px 48px; }
  .d-overlay.center { align-items: center; }
  .d-sheet { border-radius: 26px; }
  .d-toast { bottom: 32px; }
  .d-cols { grid-template-columns: repeat(2, 1fr); }
}

/* Avatar */
.avatar { width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, var(--purple-600), var(--purple-400)); color: #fff; font-weight: 700; display: grid; place-items: center; flex-shrink: 0; }
.avatar.big { width: 84px; height: 84px; font-size: 34px; }

/* Lists, cards, forms (My Business / Services / Explore results) */
.d-list { display: grid; gap: 12px; margin-top: 16px; }
.d-card { display: flex; flex-direction: column; gap: 12px; padding: 16px; background: #fff; border: 1px solid rgba(124,58,237,0.12); border-radius: 18px; box-shadow: 0 6px 16px rgba(109,40,217,0.06); }
.d-card.off { opacity: 0.6; }
.d-card-ico { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; background: var(--purple-100); color: var(--purple-600); flex-shrink: 0; }
.d-card-main { display: grid; gap: 4px; min-width: 0; }
.d-card-main b { display: flex; align-items: center; gap: 6px; color: var(--purple-800); font-size: 16px; }
.d-card-main small { color: var(--muted); font-size: 13px; display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.d-card-main p { margin: 4px 0 0; color: var(--text); font-size: 14px; line-height: 1.5; overflow-wrap: anywhere; }
.d-card-actions { display: flex; align-items: center; gap: 8px; }
.d-verified { color: var(--purple-500); flex-shrink: 0; }
.d-small { width: auto; padding: 8px 16px; font-size: 14px; border-width: 1.5px; }
.d-cta.left { margin: 0; }
.d-form-head { display: flex; justify-content: space-between; align-items: center; }
.d-two { display: grid; gap: 12px; }
.d-field select { font: inherit; font-weight: 400; padding: 13px 14px; border: 1.5px solid var(--border); border-radius: 12px; background: #fff; color: var(--text); outline: none; }
.d-field select:focus { border-color: var(--purple-500); box-shadow: 0 0 0 3px rgba(124,58,237,0.15); }
.d-backlink { display: inline-flex; align-items: center; gap: 4px; margin-bottom: 10px; }
.d-chip:disabled { opacity: 0.5; cursor: not-allowed; }
.d-gap { margin-top: 14px; }

@media (min-width: 700px) {
  .d-card { flex-direction: row; align-items: center; justify-content: space-between; }
  .d-card .d-card-ico + .d-card-main { flex: 1; }
  .d-card-main { flex: 1; }
  .d-two { grid-template-columns: 1fr 1fr; }
}

/* Business page + enquiries */
.d-card.click { cursor: pointer; transition: transform 0.12s, box-shadow 0.2s; }
.d-card.click:hover { transform: translateY(-2px); box-shadow: 0 12px 26px rgba(109,40,217,0.16); }
.avatar.sq { border-radius: 24px; }
.d-pcard h2 { display: flex; align-items: center; justify-content: center; gap: 8px; flex-wrap: wrap; }
.d-biz-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 16px; }
.d-small.solid { background: linear-gradient(90deg, var(--purple-600), var(--purple-400)); color: #fff; border-color: transparent; }
.d-about { margin: 0; line-height: 1.6; overflow-wrap: anywhere; }
a.d-row { text-decoration: none; }
.d-list.tight { margin-top: 0; }
.d-bizpage { display: grid; gap: 16px; }
.d-bizpage .d-h { margin: 6px 0 0; }
.d-sheet.form { display: grid; gap: 12px; max-height: 92vh; overflow-y: auto; }
.d-sheet.form .d-sheet-head { margin-bottom: 0; }
.d-sheet.form .d-sub { margin: 0; }
.d-status { font-size: 11px; font-weight: 700; text-transform: capitalize; padding: 2px 9px; border-radius: 999px; background: var(--purple-100); color: var(--purple-700); }
.d-status.contacted { background: #fef3c7; color: #92400e; }
.d-status.closed { background: #f1f5f9; color: #475569; }
.d-select { font: inherit; font-size: 14px; padding: 8px 10px; border: 1.5px solid var(--border); border-radius: 10px; background: #fff; color: var(--text); }

/* Images */
.avatar { overflow: hidden; }
.avatar img { width: 100%; height: 100%; object-fit: cover; display: block; }
.d-card-ico { overflow: hidden; }
.d-card-ico img { width: 100%; height: 100%; object-fit: cover; display: block; }
.d-cover { width: 100%; height: 150px; object-fit: cover; border-radius: 22px; display: block; }
.d-imgpick { position: relative; display: grid; place-items: center; width: 110px; height: 110px; border-radius: 22px; border: 1.5px dashed var(--border); background: var(--purple-50); color: var(--purple-600); overflow: hidden; cursor: pointer; }
.d-imgpick.wide { width: 100%; height: 130px; }
.d-imgpick img { width: 100%; height: 100%; object-fit: cover; display: block; }
.d-imgpick-empty { display: grid; place-items: center; gap: 4px; font-size: 13px; font-weight: 600; }
.d-imgpick-change { position: absolute; right: 8px; bottom: 8px; font-style: normal; font-size: 12px; font-weight: 700; padding: 3px 10px; border-radius: 999px; background: rgba(23,19,42,0.7); color: #fff; }
.d-avatar-edit { position: relative; cursor: pointer; display: inline-block; }
.d-avatar-edit.busy { opacity: 0.6; pointer-events: none; }
.d-avatar-cam { position: absolute; right: -2px; bottom: -2px; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: var(--purple-600); color: #fff; border: 3px solid #fff; }
.d-card-main b { overflow-wrap: anywhere; }
@media (min-width: 700px) { .d-cover { height: 200px; } }

/* Messages */
.d-dot { font-style: normal; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; background: #ef4444; color: #fff; font-size: 11px; font-weight: 700; display: inline-grid; place-items: center; }
.d-tab { position: relative; }
.d-dot.tab { position: absolute; top: 0; left: 50%; margin-left: 6px; }
.d-conv { width: 100%; display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid rgba(124,58,237,0.12); border-radius: 18px; background: #fff; text-align: left; box-shadow: 0 6px 16px rgba(109,40,217,0.05); }
.d-conv.unread { border-color: var(--purple-400); background: var(--purple-50); }
.d-conv-main { flex: 1; min-width: 0; display: grid; gap: 2px; }
.d-conv-main b { color: var(--purple-800); font-size: 15px; }
.d-conv-main small { color: var(--muted); font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.d-conv.unread .d-conv-main small { color: var(--text); font-weight: 600; }
.d-conv-side { display: grid; justify-items: end; gap: 6px; }
.d-conv-side em { font-style: normal; font-size: 12px; color: var(--muted); }

.d-chat { display: flex; flex-direction: column; min-height: calc(100dvh - 140px); }
.d-chat-head { display: flex; align-items: center; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid var(--border); }
.d-chat-head b { display: block; color: var(--purple-800); }
.d-chat-head small { color: var(--muted); }
.d-chat-body { flex: 1; display: flex; flex-direction: column; gap: 8px; padding: 16px 0; }
.d-chat-hint { text-align: center; color: var(--muted); font-size: 14px; margin: 20px 10px; }
.d-bubble { max-width: 82%; padding: 9px 13px; border-radius: 18px; }
.d-bubble p { margin: 0; font-size: 15px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; }
.d-bubble span { display: flex; align-items: center; justify-content: flex-end; gap: 4px; margin-top: 3px; font-size: 11px; opacity: 0.75; }
.d-bubble.me { align-self: flex-end; background: linear-gradient(135deg, var(--purple-600), var(--purple-400)); color: #fff; border-bottom-right-radius: 6px; }
.d-bubble.them { align-self: flex-start; background: #fff; border: 1px solid var(--border); color: var(--text); border-bottom-left-radius: 6px; }
.d-composer { position: sticky; bottom: calc(76px + env(safe-area-inset-bottom)); display: flex; gap: 8px; padding: 10px 0 4px; background: linear-gradient(180deg, rgba(255,255,255,0), #fff 30%); }
.d-composer input { flex: 1; min-width: 0; font: inherit; font-size: 16px; padding: 13px 16px; border: 1.5px solid var(--border); border-radius: 999px; outline: none; background: #fff; color: var(--text); }
.d-composer input:focus { border-color: var(--purple-500); box-shadow: 0 0 0 3px rgba(124,58,237,0.15); }
.d-send { width: 48px; height: 48px; border-radius: 50%; border: none; flex-shrink: 0; display: grid; place-items: center; color: #fff; background: linear-gradient(135deg, var(--purple-600), var(--purple-400)); }
.d-send:disabled { opacity: 0.45; }

/* While chatting on a phone, the tab bar steps aside so the message box sits at the bottom */
.chatting .d-tabs { display: none; }
.chatting .d-main { padding-bottom: 12px; }
.chatting .d-composer { bottom: max(8px, env(safe-area-inset-bottom)); }

@media (min-width: 1000px) {
  .d-composer, .chatting .d-composer { bottom: 12px; }
  .d-chat { min-height: calc(100vh - 150px); }
}

/* Network */
.d-card.person { flex-direction: row; align-items: center; gap: 12px; }
.d-card.person .d-card-main { flex: 1; min-width: 0; }
.d-card.person .d-card-actions { flex-shrink: 0; flex-wrap: wrap; justify-content: flex-end; }
.d-bio { margin: 0 !important; font-size: 13px !important; color: var(--muted) !important; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.d-small svg { flex-shrink: 0; }
.d-badge.ok { display: inline-flex; align-items: center; gap: 5px; background: #dcfce7; color: #166534; }
.d-tabsbar { display: flex; gap: 6px; margin: 18px 0 4px; padding: 4px; background: #f1eff8; border: 1px solid var(--border); border-radius: 14px; }
.d-tabbtn { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 10px 6px; border: none; border-radius: 10px; background: transparent; font-size: 14px; font-weight: 600; color: var(--text); }
.d-tabbtn.on { background: var(--purple-600); color: #fff; }
.d-count { font-style: normal; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; background: #ef4444; color: #fff; font-size: 11px; font-weight: 700; display: inline-grid; place-items: center; }
@media (max-width: 420px) { .d-card.person { flex-wrap: wrap; } .d-card.person .d-card-actions { width: 100%; justify-content: flex-start; } }

/* Feed */
.d-compose { margin-top: 4px; padding: 14px; background: #fff; border: 1px solid rgba(124,58,237,0.12); border-radius: 20px; box-shadow: 0 6px 16px rgba(109,40,217,0.06); display: grid; gap: 10px; }
.d-compose-top { display: flex; gap: 10px; align-items: flex-start; }
.d-compose-top textarea { flex: 1; min-width: 0; font: inherit; font-size: 16px; padding: 10px 12px; border: 1.5px solid var(--border); border-radius: 14px; outline: none; resize: vertical; background: #fff; color: var(--text); }
.d-compose-top textarea:focus { border-color: var(--purple-500); box-shadow: 0 0 0 3px rgba(124,58,237,0.15); }
.d-compose-prev { position: relative; }
.d-compose-prev img { width: 100%; max-height: 260px; object-fit: cover; border-radius: 14px; display: block; }
.d-compose-prev .d-icon { position: absolute; top: 8px; right: 8px; background: rgba(255,255,255,0.95); }
.d-compose-bar { display: flex; justify-content: space-between; align-items: center; }
.d-compose-bar .d-chip { cursor: pointer; }
.d-compose-bar .btn { width: auto; }
.d-compose-bar .btn:disabled { opacity: 0.5; }

.d-post { background: #fff; border: 1px solid rgba(124,58,237,0.12); border-radius: 20px; padding: 14px; box-shadow: 0 6px 16px rgba(109,40,217,0.05); display: grid; gap: 10px; }
.d-post-head { display: flex; align-items: center; gap: 10px; }
.d-post-who { flex: 1; min-width: 0; display: grid; }
.d-post-who b { color: var(--purple-800); font-size: 15px; }
.d-post-who small { color: var(--muted); font-size: 12px; }
.d-post-body { margin: 0; font-size: 15px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.d-post-img { width: 100%; max-height: 460px; object-fit: cover; border-radius: 14px; display: block; background: var(--purple-50); }
.d-post-actions { display: flex; gap: 6px; border-top: 1px solid #efedf7; padding-top: 8px; }
.d-act { display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px; border: none; border-radius: 999px; background: none; color: var(--muted); font-size: 14px; font-weight: 600; }
.d-act:hover { background: var(--purple-50); }
.d-act.on { color: var(--purple-600); }
.d-comments { display: grid; gap: 10px; padding-top: 4px; }
.d-comment { display: flex; gap: 8px; align-items: flex-start; }
.d-comment .avatar { width: 32px; height: 32px; font-size: 13px; }
.d-comment-bubble { flex: 1; min-width: 0; background: var(--purple-50); border-radius: 14px; padding: 8px 12px; }
.d-comment-bubble b { font-size: 13px; color: var(--purple-800); }
.d-comment-bubble b small { color: var(--muted); font-weight: 500; margin-left: 4px; }
.d-comment-bubble p { margin: 2px 0 0; font-size: 14px; overflow-wrap: anywhere; white-space: pre-wrap; }
.d-comment-x { border: none; background: none; color: var(--muted); padding: 4px; }
.d-composer.inline { position: static; padding: 0; background: none; }
.d-composer.inline input { font-size: 15px; padding: 10px 14px; }
.d-composer.inline .d-send { width: 42px; height: 42px; }
.d-more { margin: 16px auto 0; display: flex; }
.d-feed .msg.info { background: var(--purple-50); color: var(--purple-700); }

/* Notifications */
.d-icon.rel { position: relative; }
.d-dot.corner { position: absolute; top: -5px; right: -5px; min-width: 18px; height: 18px; font-size: 10px; border: 2px solid #fff; }
.d-notif { width: 100%; display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid rgba(124,58,237,0.12); border-radius: 18px; background: #fff; text-align: left; font-size: 14px; color: var(--text); }
.d-notif.unread { background: var(--purple-50); border-color: var(--purple-400); }
.d-notif-av { position: relative; flex-shrink: 0; }
.d-notif-ico { position: absolute; right: -4px; bottom: -4px; width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; background: var(--purple-600); color: #fff; border: 2px solid #fff; }
.d-notif-main { flex: 1; min-width: 0; display: grid; gap: 2px; line-height: 1.4; }
.d-notif-main small { color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.d-notif-time { font-size: 12px; color: var(--muted); flex-shrink: 0; }

/* Marketplace */
.d-pgrid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-top: 16px; }
.d-shopcard { display: grid; gap: 4px; align-content: start; text-align: left; padding: 8px; background: #fff; border: 1px solid rgba(124,58,237,0.12); border-radius: 18px; color: var(--text); font-size: 14px; }
.d-shopcard b { font-size: 14px; line-height: 1.3; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.d-shopcard-img { aspect-ratio: 1; border-radius: 12px; background: var(--purple-50); display: grid; place-items: center; color: var(--purple-400); overflow: hidden; }
.d-shopcard-img img { width: 100%; height: 100%; object-fit: cover; }
.d-shopcard-price { color: var(--purple-700); font-weight: 800; }
.d-shopcard small, .d-stock { color: #b45309; font-weight: 600; }
.d-shopcard small.out, .d-stock.out { color: #b91c1c; }
.d-prod { display: grid; gap: 10px; max-width: 640px; }
.d-prod-main { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 18px; background: var(--purple-50); display: block; }
.d-prod-main.empty { display: grid; place-items: center; color: var(--purple-400); }
.d-prod-thumbs { display: flex; gap: 8px; margin-top: 8px; }
.d-prod-thumbs button { width: 58px; height: 58px; padding: 0; border: 2px solid transparent; border-radius: 12px; overflow: hidden; background: none; }
.d-prod-thumbs button.on { border-color: var(--purple-600); }
.d-prod-thumbs img { width: 100%; height: 100%; object-fit: cover; display: block; }
.d-price { margin: 0; font-size: 24px; font-weight: 800; color: var(--purple-700); }
.d-kind { font-size: 12px; font-weight: 700; padding: 3px 10px; border-radius: 999px; background: var(--purple-100); color: var(--purple-700); vertical-align: middle; }
.d-stock { margin: 0; }
.d-prod-desc { margin: 0; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.d-seller { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid rgba(124,58,237,0.15); border-radius: 16px; background: #fff; text-align: left; color: var(--text); }
.d-seller small { display: block; color: var(--muted); font-size: 12px; }
.d-buy { display: grid; gap: 10px; }
.d-qty { display: inline-flex; align-items: center; gap: 14px; justify-self: start; border: 1.5px solid var(--border); border-radius: 999px; padding: 4px; background: #fff; }
.d-qty button { width: 36px; height: 36px; border-radius: 50%; border: none; background: var(--purple-100); color: var(--purple-700); display: grid; place-items: center; }
.d-qty b { min-width: 24px; text-align: center; }
.d-note { margin: 0; font-size: 13px; color: var(--muted); }
.d-pimgs { display: flex; flex-wrap: wrap; gap: 10px; }
.d-pimg { position: relative; width: 84px; height: 84px; border-radius: 14px; overflow: hidden; background: var(--purple-50); display: grid; place-items: center; color: var(--purple-500); border: 1.5px dashed var(--purple-400); }
.d-pimg img { width: 100%; height: 100%; object-fit: cover; }
.d-pimg button { position: absolute; top: 4px; right: 4px; width: 22px; height: 22px; border-radius: 50%; border: none; background: rgba(23,19,42,0.7); color: #fff; display: grid; place-items: center; padding: 0; }
.d-pimg.add { cursor: pointer; }
.d-check { display: flex; align-items: center; gap: 10px; font-size: 15px; }
.d-card.col { flex-direction: column; align-items: stretch; }
.d-card-actions.wrap { flex-wrap: wrap; }
.d-status.o-new { background: #dbeafe; color: #1e40af; }
.d-status.o-confirmed { background: var(--purple-100); color: var(--purple-700); }
.d-status.o-shipped { background: #fef3c7; color: #92400e; }
.d-status.o-delivered { background: #dcfce7; color: #166534; }
.d-status.o-cancelled { background: #f1f5f9; color: #475569; }
@media (min-width: 900px) { .d-pgrid { grid-template-columns: repeat(4, 1fr); } .d-buy { grid-template-columns: auto 1fr 1fr; align-items: center; } }

/* Reviews */
.d-stars { display: inline-flex; gap: 2px; color: #d4d0e4; vertical-align: middle; }
.d-stars .on { color: #f59e0b; }
.d-stars button { border: none; background: none; padding: 2px; color: inherit; display: grid; place-items: center; }
.d-stars span { display: grid; place-items: center; }
.d-reviews { display: grid; gap: 12px; margin-top: 8px; }
.d-reviews .d-h { margin: 0; }
.d-rating-sum { display: flex; align-items: center; gap: 10px; }
.d-rating-sum b { font-size: 28px; color: var(--purple-800); }
.d-rating-sum small { color: var(--muted); }
.d-rating-line { display: flex; align-items: center; gap: 6px; margin: 4px 0 0; font-size: 14px; }
.d-star-inline { color: #f59e0b; fill: #f59e0b; vertical-align: -1px; }
.d-pform textarea { width: 100%; }

/* Leads */
.d-pipeline { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 14px 0; }
.d-stage { display: grid; gap: 2px; padding: 10px 6px; border-radius: 16px; border: 1.5px solid var(--border); background: #fff; text-align: center; color: var(--text); }
.d-stage b { font-size: 20px; color: var(--purple-700); }
.d-stage span { font-size: 12px; font-weight: 600; color: var(--muted); }
.d-stage.on { background: var(--purple-600); border-color: var(--purple-600); }
.d-stage.on b, .d-stage.on span { color: #fff; }
.d-card.lead.overdue { border-color: #f59e0b; background: #fffbeb; }
.d-lead-edit { display: flex; flex-wrap: wrap; gap: 8px; align-items: end; }
.d-follow { display: grid; gap: 2px; font-size: 12px; color: var(--muted); font-weight: 600; }
.d-follow input { border: 1.5px solid var(--border); border-radius: 12px; padding: 8px 10px; font-size: 14px; background: #fff; color: var(--text); }
.d-lead-note { width: 100%; border: 1.5px solid var(--border); border-radius: 12px; padding: 10px 12px; font-size: 14px; font-family: inherit; resize: vertical; box-sizing: border-box; }
.d-select.wide { width: 100%; margin: 6px 0; padding: 12px; border-radius: 14px; font-size: 15px; }
.d-status.l-new { background: #dbeafe; color: #1e40af; }
.d-status.l-contacted { background: #fef3c7; color: #92400e; }
.d-status.l-qualified { background: var(--purple-100); color: var(--purple-700); }
.d-status.l-converted { background: #dcfce7; color: #166534; }
.d-status.l-lost { background: #f1f5f9; color: #475569; }
@media (min-width: 700px) { .d-pipeline { grid-template-columns: repeat(6, 1fr); } }

/* Analytics */
.d-tiles { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin: 14px 0; }
.d-tile { display: grid; gap: 2px; padding: 14px; background: #fff; border: 1px solid rgba(124,58,237,0.12); border-radius: 18px; }
.d-tile-ico { width: 32px; height: 32px; border-radius: 10px; display: grid; place-items: center; background: var(--purple-100); color: var(--purple-600); margin-bottom: 4px; }
.d-tile b { font-size: 22px; color: var(--purple-800); }
.d-tile small { color: var(--muted); font-weight: 600; }
.d-tile em { font-style: normal; font-size: 12px; color: var(--muted); }
.d-bars { display: flex; align-items: flex-end; gap: 3px; height: 120px; }
.d-bar { flex: 1; height: 100%; display: flex; align-items: flex-end; background: var(--purple-50); border-radius: 4px; }
.d-bar i { display: block; width: 100%; min-height: 2px; background: var(--purple-500); border-radius: 4px; }
.d-bars-axis { display: flex; justify-content: space-between; color: var(--muted); }
.d-funnel { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; text-align: center; }
.d-funnel b { display: block; font-size: 20px; color: var(--purple-700); }
.d-funnel small { color: var(--muted); font-size: 11px; font-weight: 600; }
.d-toprow { display: flex; align-items: center; gap: 10px; padding: 6px 0; border-bottom: 1px solid #efedf7; }
.d-toprow span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.d-toprow small { color: var(--muted); }
@media (min-width: 900px) { .d-tiles { grid-template-columns: repeat(3, 1fr); } }

/* Jobs & Events */
.d-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
.d-tag { display: inline-flex; align-items: center; gap: 3px; padding: 3px 10px; border-radius: 999px; background: var(--purple-50); color: var(--purple-700); font-size: 12px; font-weight: 700; }
.d-tag.pay { background: #dcfce7; color: #166534; }
.d-status.a-applied { background: #dbeafe; color: #1e40af; }
.d-status.a-shortlisted { background: var(--purple-100); color: var(--purple-700); }
.d-status.a-hired { background: #dcfce7; color: #166534; }
.d-status.a-rejected { background: #f1f5f9; color: #475569; }
.d-datebadge { flex-shrink: 0; width: 52px; height: 56px; border-radius: 14px; background: var(--purple-100); color: var(--purple-700); display: grid; place-content: center; text-align: center; }
.d-datebadge b { font-size: 20px; line-height: 1; }
.d-datebadge small { font-size: 11px; font-weight: 700; text-transform: uppercase; }
.d-line { display: block; }

/* Learning */
.d-num { flex-shrink: 0; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: var(--purple-100); color: var(--purple-700); font-size: 13px; font-weight: 800; }
.d-lesson { width: 100%; display: flex; align-items: center; gap: 10px; padding: 12px 14px; border: 1px solid rgba(124,58,237,0.12); border-radius: 14px; background: #fff; text-align: left; font-size: 15px; color: var(--text); }
.d-lesson span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.d-lesson.on { border-color: var(--purple-500); background: var(--purple-50); }
.d-lesson svg { flex-shrink: 0; color: var(--muted); }
.d-lesson svg.ok { color: #16a34a; }
.d-video { position: relative; width: 100%; aspect-ratio: 16 / 9; border-radius: 16px; overflow: hidden; background: #000; }
.d-video iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
.d-cert { text-align: center; display: grid; gap: 6px; justify-items: center; border: 6px double var(--purple-400); color: var(--purple-800); }
.d-cert h2 { margin: 0; font-size: 28px; }
.d-cert h3 { margin: 0; color: var(--purple-600); }
.d-cert p { margin: 0; color: var(--muted); }
.d-cert-actions { display: flex; gap: 10px; margin-top: 12px; }
@media print { .d-side, .d-top, .d-tabs, .d-cert-actions, .d-toast { display: none !important; } .d-overlay { position: static; background: none; } }

/* Partnerships */
.d-status.pr-pending { background: #fef3c7; color: #92400e; }
.d-status.pr-accepted { background: #dcfce7; color: #166534; }
.d-status.pr-declined { background: #f1f5f9; color: #475569; }

/* Wallet & referrals */
.d-rc-row { display: flex; justify-content: space-between; gap: 16px; padding: 6px 0; font-size: 14px; }
.d-rc-row span { color: var(--muted); }
.d-rc-row b { text-align: right; overflow-wrap: anywhere; }
.d-rc-row.total { border-top: 1px solid #efedf7; font-size: 17px; padding-top: 10px; }
.d-rc-row.total span { color: var(--text); font-weight: 700; }
.d-receipt hr { border: none; border-top: 1px dashed var(--border); margin: 4px 0; width: 100%; }
.d-infobox { display: flex; gap: 10px; align-items: flex-start; margin: 14px 0; line-height: 1.5; }
.d-infobox svg { flex-shrink: 0; margin-top: 3px; }
.d-plus { color: #16a34a; }
.d-minus { color: #dc2626; }
.d-refcode { font-size: 30px; font-weight: 800; letter-spacing: 3px; color: var(--purple-700); text-align: center; padding: 14px; border-radius: 16px; background: var(--purple-50); border: 1.5px dashed var(--purple-400); }
.d-pform input:not([type]) , .d-pform input[type="text"] { width: 100%; box-sizing: border-box; }

/* Membership */
.d-plans { display: grid; gap: 14px; margin: 14px 0; }
.d-plan { display: grid; gap: 10px; align-content: start; padding: 18px; background: #fff; border: 1.5px solid rgba(124,58,237,0.15); border-radius: 22px; }
.d-plan.cur { border-color: var(--purple-600); box-shadow: 0 0 0 3px rgba(124,58,237,0.12); }
.d-plan h3 { margin: 0; color: var(--purple-800); }
.d-plan-price { margin: 0; font-size: 28px; font-weight: 800; color: var(--purple-700); }
.d-plan-price small { font-size: 14px; color: var(--muted); font-weight: 600; }
.d-plan ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; font-size: 14px; }
.d-plan li { display: flex; gap: 8px; align-items: flex-start; }
.d-plan li svg { flex-shrink: 0; margin-top: 2px; color: #16a34a; }
.d-plan li.soon { color: var(--muted); }
.d-plan li.soon svg { color: var(--muted); }
.d-curplan h3 { display: flex; align-items: center; gap: 8px; }
@media (min-width: 900px) { .d-plans { grid-template-columns: repeat(3, 1fr); } }

/* Admin */
.d-tile-btn { text-align: left; font: inherit; color: inherit; cursor: pointer; }
.d-tile-btn:disabled { cursor: default; }
.d-tile-btn:not(:disabled):hover { border-color: var(--purple-400); }
.d-amount { width: 140px; border: 1.5px solid var(--border); border-radius: 12px; padding: 8px 10px; font-size: 14px; background: #fff; color: var(--text); }
.d-clip { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.d-admin-tabs { margin-bottom: 4px; }
