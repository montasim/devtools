/**
 * The app's scrollbars for pages that don't load app.css: the Markdown preview frame and downloaded
 * HTML pages. Keep in step with the "Scrollbars" block in styles/app.css (slim rounded thumb, no
 * arrow buttons, darker in dark mode). WebKit/Blink use ::-webkit-scrollbar; others get the thin
 * standard scrollbar (setting both would switch Chrome back to the OS style).
 */
export const SCROLLBAR_CSS = `
::-webkit-scrollbar,*::-webkit-scrollbar{width:10px;height:10px}
::-webkit-scrollbar-track,::-webkit-scrollbar-corner,*::-webkit-scrollbar-track,*::-webkit-scrollbar-corner{background:transparent}
::-webkit-scrollbar-button,*::-webkit-scrollbar-button{display:none}
::-webkit-scrollbar-thumb,*::-webkit-scrollbar-thumb{background-color:#c1c1c1;border:2px solid transparent;border-radius:9999px;background-clip:content-box}
::-webkit-scrollbar-thumb:hover,*::-webkit-scrollbar-thumb:hover{background-color:#a8a8a8}
::-webkit-scrollbar-thumb:active,*::-webkit-scrollbar-thumb:active{background-color:#787878}
.dark ::-webkit-scrollbar-thumb,.dark::-webkit-scrollbar-thumb{background-color:#686868}
.dark ::-webkit-scrollbar-thumb:hover,.dark::-webkit-scrollbar-thumb:hover{background-color:#7b7b7b}
.dark ::-webkit-scrollbar-thumb:active,.dark::-webkit-scrollbar-thumb:active{background-color:#9e9e9e}
@supports not selector(::-webkit-scrollbar){*{scrollbar-width:thin;scrollbar-color:#c1c1c1 transparent}.dark *{scrollbar-color:#686868 transparent}}
`;
