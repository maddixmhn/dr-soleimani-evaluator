// The frame of every page: sidebar, language, sign-out. The items are in menu.js; X-RAY and FaranLMS share this file.
(() => {
  const M = window.MENU, root = document.documentElement
  let fa = false
  try { fa = localStorage.lang ? localStorage.lang === 'fa' : location.search === '?fa'; localStorage.lang = fa ? 'fa' : 'en' } catch {}
  const t = pair => pair[fa ? 1 : 0], el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
  root.dataset.ui = fa ? 'fa' : 'en'
  root.classList.add('framed'); root.lang = fa ? 'fa' : 'en'; root.dir = fa ? 'rtl' : 'ltr'   // a page in one language says so on its <main>
  const clean = p => p.replace(/index\.html$/, '').replace(/\/$/, '') || '/'
  function build() {
    const here = clean(location.pathname), nav = el('nav')
    nav.setAttribute('aria-label', t(['Pages', 'صفحه‌ها']))
    for (const g of M.groups) {
      const list = el('ul')
      for (const [url, en, ir] of g.items) {
        const [path, hash] = url.split('#'), a = el('a', { href: url, textContent: fa ? ir : en })
        a.at = [path, hash]
        list.append(el('li', {}, a))
      }
      const box = el('details', { open: true }, el('summary', { textContent: t(g.name) }), list), key = 'fold:' + g.name[0]
      try { box.open = key in localStorage ? localStorage[key] === '0' : !M.fold || nav.children.length < 2 } catch {}
      box.firstChild.onclick = () => setTimeout(() => { try { localStorage[key] = box.open ? '0' : '1' } catch {} })
      nav.append(box)
    }
    // The page that is open; pages of one address differ by what stands after "#".
    const mark = () => {
      const all = [...nav.querySelectorAll('a')], same = all.filter(a => clean(a.at[0]) === here || (M.under?.[a.at[0]] || []).includes(here))
      const now = same.find(a => a.at[1] && location.hash === '#' + a.at[1]) || same.find(a => !a.at[1])
      for (const a of all) a === now ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')
      if (now) { now.closest('details').open = true; now.scrollIntoView({ block: 'nearest' }) }
    }
    addEventListener('hashchange', () => { mark(); root.classList.remove('open') }); addEventListener('popstate', mark); addEventListener('place', mark)
    const lang = el('button', { id: 'uiLang', type: 'button', textContent: fa ? 'English' : 'فارسی', onclick() { try { localStorage.lang = fa ? 'en' : 'fa' } catch {} const u = new URL(location); u.search = ''; location.replace(u); if (location.hash) location.reload() } })
    const out = el('button', { id: 'uiOut', type: 'button', textContent: t(['Log out', 'خروج']), onclick() { try { localStorage.removeItem('demo-admin'); sessionStorage.removeItem('demo-admin') } catch {} location.href = '/login.html' } })
    const brand = el('a', { className: 'brand', href: '/' }, el('img', { src: M.mark, alt: '', width: 30, height: 30 }), el('span', {}, el('b', { textContent: M.name, dir: 'ltr' }), el('small', { textContent: t(M.full) }), el('small', { textContent: 'FARAN LAB', dir: 'ltr' })))
    const side = el('aside', { id: 'side' }, brand, nav, el('div', { className: 'foot' }, el('a', { href: M.peer[0], textContent: M.peer[1] }), el('a', { href: M.git, textContent: 'GitHub' }), lang, out))
    side.dir = fa ? 'rtl' : 'ltr'; side.lang = fa ? 'fa' : 'en'
    const open = el('button', { id: 'uiMenu', type: 'button', textContent: t(['Menu', 'فهرست']), onclick() { show(!root.classList.contains('open')) } })
    const show = on => { root.classList.toggle('open', on); open.setAttribute('aria-expanded', on); if (on) nav.querySelector('a').focus() }
    open.setAttribute('aria-controls', 'side'); open.setAttribute('aria-expanded', 'false')
    addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('open')) { show(false); open.focus() } })
    const veil = el('div', { id: 'veil', onclick() { show(false) } }), top = el('div', { id: 'top' }, open, el('b', { textContent: M.name, dir: 'ltr' }))
    top.dir = side.dir; top.lang = side.lang
    document.body.prepend(side, top, veil)
    mark()
    for (const e of document.querySelectorAll('[data-en]')) { e.dataset.fa ??= e.textContent; e.textContent = fa ? e.dataset.fa : e.dataset.en }
    for (const b of document.querySelectorAll('[data-copy]')) b.onclick = async () => { const was = b.textContent; try { await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent.trim()); b.textContent = t(['Copied', 'کپی شد']) } catch { b.textContent = t(['Select and copy', 'انتخاب و کپی کنید']) } setTimeout(() => { b.textContent = was }, 1500) }
  }
  document.body ? build() : addEventListener('DOMContentLoaded', build)
})()
