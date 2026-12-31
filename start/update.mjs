// "Check for updates" on the page Apps: asks GitHub for a newer Android release and offers it.
import { newer } from '../run.mjs'
const button = document.getElementById('check'), out = document.getElementById('release')
const t = (en, fa) => document.documentElement.dataset.ui === 'fa' ? fa : en
button.onclick = async () => {
  button.disabled = true; out.textContent = t('Checking…', 'در حال بررسی…')
  try {
    const r = await fetch('https://api.github.com/repos/maddixmhn/x-ray/releases?per_page=100', { signal: AbortSignal.timeout(10000) })
    if (!r.ok) throw Error()
    const number = tag => tag.replace(/^\D+/, '')
    const [best] = (await r.json()).filter(x => !x.draft && !x.prerelease && newer(x.tag_name) && x.assets.some(a => /\.apk$/i.test(a.name))).sort((a, b) => number(b.tag_name).localeCompare(number(a.tag_name), 'en', { numeric: true }))
    out.textContent = best ? '' : t('This is the newest version.', 'همین نسخه تازه‌ترین است.')
    if (best) { const a = document.createElement('a'); a.href = 'https://github.com/maddixmhn/x-ray/releases/tag/' + encodeURIComponent(best.tag_name); a.textContent = t('Get version ', 'دریافت نسخهٔ ') + number(best.tag_name); out.append(a) }
  } catch { out.textContent = t('GitHub did not answer. Try again later.', 'گیت‌هاب پاسخ نداد. بعداً دوباره امتحان کنید.') }
  button.disabled = false
}
