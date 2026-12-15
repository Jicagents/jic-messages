// Shared by capture.js and record-preview.js: iOS-like status bar + home indicator overlay and CSS for the capture page.
const FONT = "-apple-system,'SF Pro Text','Helvetica Neue',Arial,sans-serif";
const STATUS_BAR = (TOP) => [
  '<div id="fx-status" style="position:fixed;top:0;left:0;right:0;height:' + TOP + 'px;z-index:99999;display:flex;align-items:flex-end;justify-content:space-between;padding:0 34px 8px 40px;box-sizing:border-box;font:600 17px ' + FONT + ';color:#fff;pointer-events:none">',
  '<span style="letter-spacing:.2px">9:41</span>',
  '<span style="display:flex;gap:6px;align-items:center">',
  '<svg width="18" height="12" viewBox="0 0 18 12" fill="#fff"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>',
  '<svg width="17" height="12" viewBox="0 0 17 12" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"><path d="M1.5 4.2a10 10 0 0 1 14 0"/><path d="M4 7a6.4 6.4 0 0 1 9 0"/><circle cx="8.5" cy="10" r="1.2" fill="#fff" stroke="none"/></svg>',
  '<svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="22" height="12" rx="3.5" fill="none" stroke="#fff" opacity=".5"/><rect x="2" y="2" width="19" height="9" rx="2.2" fill="#fff"/><rect x="24" y="4.5" width="2" height="4" rx="1" fill="#fff" opacity=".5"/></svg>',
  '</span></div>',
  '<div id="fx-home" style="position:fixed;bottom:8px;left:50%;transform:translateX(-50%);width:134px;height:5px;border-radius:3px;background:#fff;opacity:.9;z-index:99999;pointer-events:none"></div>',
].join("");

const CSS = "::-webkit-scrollbar{display:none} *{scrollbar-width:none;caret-color:transparent} *:focus{outline:none !important}";


module.exports = { STATUS_BAR, CSS };
