/* =====================================================================
   ONE AD PER PAGE (Google AdSense) for the race pacer, the race info pages and the race list.
   It stays switched off until SLOT is filled in (after AdSense approves the site):
     SLOT: the ad unit ID of one "Display ad" unit, e.g. "1234567890"
   Use the same ad unit ID as ADSENSE.slot in the main site's index.html.
   Google's ad code only loads once SLOT is filled in.
   In AdSense, keep Auto ads OFF so Google doesn't add more ads by itself.
   ===================================================================== */
(() => {
  const CLIENT = 'ca-pub-7669289592904476';
  const SLOT = '';
  if (!CLIENT || !SLOT) return;
  const box = document.getElementById('ad-slot');
  if (!box) return;
  const css = document.createElement('style');
  css.textContent = '.trp-ad{max-width:860px;margin:18px auto;padding:0 14px}.trp-ad .box{position:relative;background:#fff;border:2px dashed #c9d3dc;border-radius:18px;padding:18px 10px 10px;min-height:90px;max-height:140px;overflow:hidden;text-align:center}.trp-ad .tag{position:absolute;top:4px;left:12px;font:800 11px Nunito,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#6b7a89}.trp-ad ins{display:block;width:100%;height:90px}';
  document.head.appendChild(css);
  box.className = 'trp-ad';
  box.innerHTML = '<div class="box"><span class="tag">Advertisement</span><ins class="adsbygoogle" data-ad-client="' + CLIENT + '" data-ad-slot="' + SLOT + '" data-ad-format="horizontal" data-full-width-responsive="false"></ins></div>';
  box.hidden = false;
  const s = document.createElement('script');
  s.async = true; s.crossOrigin = 'anonymous';
  s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + CLIENT;
  document.head.appendChild(s);
  try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
})();
