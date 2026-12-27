export const PAGE_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:transparent}
body{width:max-content}
.page{position:relative;overflow:hidden;background:#ffffff;color:#26303b;font-family:var(--font-body),sans-serif;font-size:13.2px;line-height:1.42;font-kerning:none;font-variant-ligatures:none;overflow-wrap:anywhere;text-align:start;-webkit-text-size-adjust:none}
.page+.page{margin-top:24px}
.page a{color:inherit;text-decoration:none;pointer-events:none}
.page b{font-weight:700}
.page i{font-style:italic}
.page svg{flex:none;display:block}
.head{padding:46px 54px 0}
.cols{position:relative;display:flex;margin:0 54px;gap:30px}
.main{flex:1;min-width:0}
.side{flex:none;width:208px;color:var(--aside-ink)}
.side-left .side{order:-1}
.back{position:absolute;top:0;bottom:0;width:262px;background:var(--aside-back)}
.side-left .back{left:0}
.side-right .back{right:0}
.page.next .cols{padding-top:46px}
h1{font-family:var(--font-head),sans-serif;font-size:31px;line-height:1.15;font-weight:700;color:var(--accent)}
h1 small{font-size:.8em}
.headline{font-size:15.5px;line-height:1.35;margin-top:3px;color:#475569}
.contacts{margin-top:7px;font-size:12px;line-height:1.55;color:#475569}
.ci{display:inline-block;max-width:100%}
.sep{color:#94a3b8;white-space:pre}
.icons .contacts{display:flex;flex-wrap:wrap;gap:3px 15px}
.icons .ci{display:inline-flex;align-items:center;gap:5px}
.block{padding-top:calc(3px*var(--air))}
.block:first-child{padding-top:0}
.b-heading{padding-top:calc(17px*var(--air));padding-bottom:calc(3px*var(--air));font-family:var(--font-head),sans-serif;color:var(--accent)}
.head+.cols .b-heading:first-child{padding-top:calc(16px*var(--air))}
.side .b-heading{color:var(--aside-accent)}
.b-heading>.in{font-weight:700;font-size:13px;line-height:1.35}
.b-entry{padding-top:calc(8px*var(--air))}
.b-heading+.b-entry,.b-role.b-first{padding-top:calc(3px*var(--air))}
.pair{display:flex;justify-content:space-between;align-items:baseline;gap:14px}
.pair .l{min-width:0;flex:1}
.pair .r{flex:none;max-width:48%;text-align:end;color:#475569;font-size:12.2px}
.low{color:#475569}
.side .low,.side .pair .r,.side .headline{color:inherit}
.b-point>.in{display:flex;gap:7px;padding-inline-start:5px}
.b-sub>.in{padding-inline-start:22px}
.dot{flex:none;color:var(--accent)}
.side .dot{color:var(--aside-accent)}
.txt{min-width:0;flex:1}
.justified .txt{text-align:justify}
.side .txt{text-align:start}
.b-grid>.in{display:grid;grid-template-columns:repeat(4,1fr);gap:4px 14px}
.chips{display:flex;flex-wrap:wrap;gap:5px;padding-top:3px}
.chip{padding:1px 8px;font-size:12px}
.chips .chip{background:var(--tint);color:#26303b}
.outline .chip{background:transparent;border:1px solid var(--line)}
.dark .chip{background:var(--band);color:var(--band-ink)}
.track{height:4px;margin-top:3px;background:#e2e8f0}
.fill{height:4px;background:var(--accent)}
.side .track{background:var(--aside-line)}
.side .fill{background:var(--aside-accent)}
.head-center .who{text-align:center}
.head-center .contacts{justify-content:center}
.head-strip .contacts{margin-top:12px;padding:7px 12px;background:#eef1f4}
.head-tint .head{padding-bottom:20px;background:var(--tint)}
.head-tint h1,.head-tint .contacts{color:var(--head-ink)}
.head-band .head{display:flex;align-items:center;gap:24px;padding-top:32px;padding-bottom:30px;background:var(--band);color:var(--band-ink)}
.head-band .who{flex:1;min-width:0}
.head-band h1,.head-band .headline,.head-band .contacts,.head-band .sep{color:var(--band-ink)}
.face{display:block;flex:none;width:112px;height:112px}
.side .b-photo{padding-bottom:8px}
.side .b-photo .face{width:138px;height:138px}
.lead .cols{padding-top:46px}
.main .head{padding:0}
.side .contacts,.side .b-contacts>.in{margin:0;display:grid;gap:5px;font-size:12px}
.side .ci{display:flex;align-items:center;gap:6px}
.aside-dark .side,.aside-tint .side{font-size:12.6px}
.side-left.lead .cols{margin-left:27px;gap:45px}
.side-right.lead .cols{margin-right:27px;gap:45px}
.h-rule .b-heading>.in{text-transform:uppercase;letter-spacing:.06em;padding-bottom:2px;border-bottom:1px solid var(--line)}
.h-plain .b-heading>.in{text-transform:uppercase;letter-spacing:.06em;font-size:12.4px}
.h-full .b-heading>.in{text-transform:uppercase;letter-spacing:.04em;padding-bottom:2px;border-bottom:2px solid var(--accent)}
.h-color .b-heading>.in{font-size:16px}
.h-center .b-heading>.in{text-align:center;font-size:16.5px;letter-spacing:.05em;padding-bottom:2px;border-bottom:1px solid var(--line)}
.h-center .b-heading small{font-size:.8em}
.h-diamond .b-heading>.in{display:flex;align-items:center;gap:9px;font-size:14.5px}
.gem{flex:none;width:7px;height:7px;background:var(--accent);transform:rotate(45deg)}
.line{flex:1;height:1px;background:var(--line)}
.h-icon .b-heading>.in{display:flex;align-items:center;gap:8px;font-size:15px;padding-bottom:3px;border-bottom:1px solid var(--line)}
.h-bar .b-heading>.in{padding:2px 8px;background:var(--tint);text-transform:uppercase;letter-spacing:.05em}
.side .b-heading>.in{border-color:var(--aside-line)}
.e-time .main .b-entry,.e-time .main .b-point{margin-inline-start:2px;border-inline-start:2px solid var(--line);padding-inline-start:13px}
.e-time .main .b-heading+.b-entry{padding-top:0}
`;
