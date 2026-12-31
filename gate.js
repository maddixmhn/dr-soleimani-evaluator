// The demo login: admin / admin. It opens views only and guards nothing; every page behind it is public.
(() => {
  const KEY = 'demo-admin', form = document.getElementById('login')
  const read = store => { try { return store.getItem(KEY) === 'yes' } catch { return false } }
  const write = store => { try { store.setItem(KEY, 'yes') } catch {} }
  if (!form) {
    if (!read(localStorage) && !read(sessionStorage)) location.replace('/login.html#' + location.pathname + location.search + location.hash)
    else write(sessionStorage)
    return
  }
  // On a phone the keyboard would open at once and push the page under the clock.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) form.username.focus()
  let fa = false
  try { fa = localStorage.lang === 'fa' || location.hash.endsWith('?fa') } catch {}
  const show = () => {
    document.documentElement.lang = fa ? 'fa' : 'en'
    document.documentElement.dir = fa ? 'rtl' : 'ltr'
    for (const el of document.querySelectorAll('[data-fa]')) {
      el.dataset.en ??= el.textContent
      el.textContent = fa ? el.dataset.fa : el.dataset.en
    }
  }
  document.getElementById('lang').onclick = () => { fa = !fa; try { localStorage.lang = fa ? 'fa' : 'en' } catch {} show() }
  form.addEventListener('submit', event => {
    event.preventDefault()
    const data = new FormData(form), said = document.getElementById('feedback')
    if (data.get('username').trim() !== 'admin' || data.get('password') !== 'admin') {
      said.textContent = fa ? 'نام کاربری یا رمز عبور درست نیست.' : 'Wrong username or password.'
      return
    }
    write(localStorage); write(sessionStorage)
    // Only a page of this site: the address is read by the browser and just its path is used, never another host.
    let to = form.dataset.home
    try {
      const u = new URL(location.hash.slice(1) || to, location.origin)
      if (u.origin === location.origin && /^\/[\w\-./]*$/.test(u.pathname) && !u.pathname.startsWith('//')) to = u.pathname + u.search + u.hash
    } catch {}
    location.assign(new URL(to, location.origin))
  })
  show()
})()
