/* Groove Vault - page publique d'une wishlist partagée (liste.html#<jeton>)
   Lit la wishlist par la fonction Supabase shared_wishlist (accessible sans compte, uniquement avec le jeton). */
(() => {
  const root = document.getElementById('root');
  const { url, key } = document.body.dataset;
  const token = decodeURIComponent(location.hash.slice(1));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = u => (typeof u === 'string' && u.length <= 1000 && /^https:\/\/[^\s"'()<>\\`]+$/.test(u) ? u : '');
  const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const fnac = w => 'https://www.fnac.com/SearchResult/ResultList.aspx?Search=' + encodeURIComponent(
    [String(w.artist || '').replace(/\s*\(\d+\)/g, '').replace(/\*/g, '').trim(), w.title, w.format === 'cd' ? 'cd' : 'vinyle'].filter(Boolean).join(' ').slice(0, 150));

  const state = (title, text) => { root.innerHTML = `<div class="state"><h1>${esc(title)}</h1><p>${esc(text)}</p></div>`; };

  function card(w) {
    const cover = safeUrl(w.cover);
    const support = w.format === 'cd' ? 'CD' : 'Vinyle';
    const meta = [support, w.year, w.label].filter(Boolean).map(esc).join(' · ');
    const discogs = /^\d{1,12}$/.test(String(w.discogsId || '')) ? `https://www.discogs.com/release/${w.discogsId}` : '';
    return `<article class="item ${w.priority ? 'prio' : ''}">
      ${cover ? `<div class="cover" style="background-image:url('${esc(cover)}')">` : `<div class="cover gen" style="--h:${hue(w.artist + w.title)}"><span>${esc(w.artist)}</span><b>${esc(w.title)}</b>`}
        ${w.priority ? '<span class="badge">Priorité</span>' : ''}</div>
      <div class="body">
        <div class="title">${esc(w.title)}</div>
        <div class="artist">${esc(w.artist)}</div>
        <div class="meta">${meta}${w.formatText ? `<br>${esc(w.formatText)}` : ''}</div>
        ${w.note ? `<p class="note">${esc(w.note)}</p>` : ''}
        <div class="links">${discogs ? `<a href="${discogs}" target="_blank" rel="noopener noreferrer">Discogs</a>` : ''}<a href="${esc(fnac(w))}" target="_blank" rel="noopener noreferrer">Fnac</a></div>
      </div>
    </article>`;
  }

  async function main() {
    if (!/^[A-Za-z0-9_-]{24,64}$/.test(token)) return state('Lien incomplet', "Vérifie que tu as bien copié tout le lien reçu.");
    let data;
    try {
      const res = await fetch(`${url}/rest/v1/rpc/shared_wishlist`, {
        method: 'POST',
        headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_token: token })
      });
      if (!res.ok) throw new Error(res.status);
      data = await res.json();
    } catch {
      return state('Impossible de charger la wishlist', 'Vérifie ta connexion à internet puis recharge la page.');
    }
    if (!data) return state("Ce lien n'est plus actif", 'La personne qui te l’a envoyé a peut-être désactivé le partage de sa wishlist.');
    const name = data.username || '?';
    document.title = `Wishlist de ${name} · Groove Vault`;
    const items = (data.items || []).slice().sort((a, b) => (b.priority === true) - (a.priority === true));
    const avatar = safeUrl(data.avatar_url);
    const updated = data.updated_at ? new Date(data.updated_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    root.innerHTML = `
      <div class="hero">
        <div class="avatar" style="background:hsl(${hue(name)} 45% 35%)">${avatar ? `<img src="${esc(avatar)}" alt="">` : esc(name.slice(0, 2).toUpperCase())}</div>
        <div><h1>La wishlist de ${esc(name)}</h1>
          <p class="sub">${items.length} disque${items.length > 1 ? 's' : ''}${updated ? ` · mise à jour le ${esc(updated)}` : ''}</p></div>
      </div>
      <p class="intro">Une idée de cadeau ? Voici les vinyles et les CD que ${esc(name)} aimerait avoir${items.some(w => w.priority) ? ', ses priorités en premier' : ''}. Les liens mènent à Discogs (disquaires et vendeurs du monde entier) et à la Fnac.</p>
      ${items.length ? `<div class="grid">${items.map(card).join('')}</div>` : `<div class="state">Sa wishlist est vide pour le moment.</div>`}`;
  }
  main();
  window.addEventListener('hashchange', () => location.reload());
})();
