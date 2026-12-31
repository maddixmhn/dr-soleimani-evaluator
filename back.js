// A way back on every page. Inside the archive the frame has its own.
(() => {
  if (self !== top || /^\/(login\.html)?$/.test(location.pathname)) return
  const home = document.currentScript?.dataset.home || '/', button = document.createElement('button')
  const inside = () => { try { return history.length > 1 && (history.state?.back || new URL(document.referrer).origin === location.origin && !/\/login\.html/.test(document.referrer)) } catch { return false } }
  button.type = 'button'; button.id = 'go-back'
  button.onclick = () => inside() ? history.back() : location.assign(home)
  const name = () => { button.textContent = /^fa/.test(document.documentElement.lang) ? 'بازگشت' : 'Back' }
  const style = document.createElement('style')
  style.textContent = '#go-back{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;min-height:44px;padding:4px 14px;margin-inline-end:12px;border:1px solid;font:16px/1.4 Arial,Vazir,sans-serif;cursor:pointer;flex:none;width:auto}#go-back:hover{text-decoration:underline;text-underline-offset:4px}#go-back:focus-visible{outline:3px double;outline-offset:3px}#go-back.free{position:fixed;z-index:50;top:10px;inset-inline-start:10px;background:#fff;color:#111}@media print{#go-back{display:none}}'
  const place = () => { name(); document.head.append(style); const head = document.querySelector('body>header,header'); if (head && getComputedStyle(head).display === 'flex') head.prepend(button); else { button.className = 'free'; document.body.append(button) }
    new MutationObserver(name).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']}) }
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', place) : place()
})()
