(function() {
  const DIFFS = {
    easy:   { tr:'Çırak',          en:'Rookie',  tax: 0.02, upkeep: 0.5, icon:'🟢' },
    normal: { tr:'Emlakçı',        en:'Broker',  tax: 0.06, upkeep: 1.0, icon:'🟡' },
    hard:   { tr:'Kurt Girişimci', en:'Tycoon',  tax: 0.13, upkeep: 2.2, icon:'🔴' }
  };
  const DIFF_ORDER = ['easy', 'normal', 'hard'];
  let curDiff = localStorage.getItem('kasago_diff') || 'normal';
  let upkeepLeft = 45;

  function getDiff() { return DIFFS[curDiff] || DIFFS.normal; }
  function getLang() { return (document.getElementById('btnLang')?.textContent || 'TR').trim().toLowerCase(); }
  function getToday() {
    const d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function hasCoffeeRight() {
    return localStorage.getItem('kasago_coffee_day') !== getToday();
  }

  function showMsg(txt, isErr) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = txt;
    t.className = 'on' + (isErr ? ' err' : '');
    setTimeout(() => t.classList.remove('on'), 2600);
  }

  // 1. ZORLUK BUTONUNU EKLE VE GÜNCELLE
  function syncUI() {
    const isTr = getLang() === 'tr';
    const langBtn = document.getElementById('btnLang');
    if (langBtn && langBtn.parentNode) {
      let b = document.getElementById('btnDiff');
      if (!b) {
        b = document.createElement('button');
        b.id = 'btnDiff';
        b.type = 'button';
        b.className = 'pill-btn';
        b.style.cssText = 'border-color:rgba(245,158,11,.45);color:#fbbf24';
        b.onclick = () => {
          const idx = DIFF_ORDER.indexOf(curDiff);
          curDiff = DIFF_ORDER[(idx + 1) % DIFF_ORDER.length];
          localStorage.setItem('kasago_diff', curDiff);
          syncUI();
          const d = getDiff();
          showMsg((isTr ? 'Zorluk: ' : 'Difficulty: ') + (isTr ? d.tr : d.en) + ` (%${Math.round(d.tax*100)} ${isTr?'Vergi':'Tax'})`);
        };
        langBtn.parentNode.insertBefore(b, langBtn);
      }
      const d = getDiff();
      b.textContent = d.icon + ' ' + (isTr ? d.tr : d.en);
    }

    // 2. KAHVE BUTONUNU ANLIK YAKALA VE GÜNCELLE
    const btns = document.querySelectorAll('button');
    for (let i = 0; i < btns.length; i++) {
      const btn = btns[i];
      const txt = btn.textContent || '';
      if (txt.includes('Kahve') || txt.includes('Coffee') || txt.includes('Hak Doldu') || txt.includes('Used')) {
        if (!hasCoffeeRight()) {
          btn.style.opacity = '0.5';
          btn.textContent = isTr ? '☕ Hak Doldu (0/1)' : '☕ Used (0/1)';
        } else {
          btn.style.opacity = '1';
          btn.textContent = isTr ? '☕ Kahve (1/1)' : '☕ Coffee (1/1)';
        }
      }
    }
  }

  // 3. TIKLAMA ANINDA KAHVEYİ KİLİTLE (EN ÜST SEVİYEDE YAKALAMA)
  window.addEventListener('click', function(e) {
    const btn = e.target.closest('button');
    if (!btn) return;
    const txt = btn.textContent || '';
    if (txt.includes('Kahve') || txt.includes('Coffee') || txt.includes('Hak Doldu') || txt.includes('Used')) {
      const isTr = getLang() === 'tr';
      if (!hasCoffeeRight()) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        showMsg(isTr ? '☕ Günlük kahve hakkın doldu! (Yakında: Reklam izle +1 hak)' : '☕ Daily coffee limit reached!', true);
        return false;
      }
      localStorage.setItem('kasago_coffee_day', getToday());
      setTimeout(syncUI, 50);
    }
  }, true);

  // Ekran her değiştiğinde anında butonları güncelle (MutationObserver)
  const observer = new MutationObserver(() => syncUI());
  observer.observe(document.body, { childList: true, subtree: true });

  // 4. VERGİ VE AİDAT DÖNGÜSÜ
  setInterval(() => {
    syncUI();
    upkeepLeft--;
    if (upkeepLeft <= 0) {
      upkeepLeft = 45;
      try {
        const raw = localStorage.getItem('kasago_save_v1');
        if (!raw) return;
        const S = JSON.parse(raw);
        let propCount = 0;
        for (const k in (S.props || {})) propCount += (S.props[k] || 0);
        const totalAssets = propCount + (S.inv ? S.inv.length : 0);
        if (totalAssets > 0) {
          const d = getDiff();
          const bill = Math.round((totalAssets * 500) * d.upkeep);
          const isTr = getLang() === 'tr';
          if (S.cash >= bill) {
            S.cash -= bill;
            localStorage.setItem('kasago_save_v1', JSON.stringify(S));
            showMsg((isTr ? '🧾 Vergi & Aidat Kesildi: -₺' : '🧾 Tax Paid: -₺') + bill.toLocaleString('tr-TR'));
          } else {
            const penalty = Math.round(bill * 1.4);
            S.cash = Math.max(0, S.cash - penalty);
            const owned = Object.keys(S.props || {}).filter(k => S.props[k] > 0);
            if (S.cash === 0 && owned.length > 0 && curDiff !== 'easy') {
              S.props[owned[0]]--;
              showMsg(isTr ? '🚨 ÖDEME KRİZİ! 1 mülküne haciz konuldu!' : '🚨 DEFAULT! 1 property seized!', true);
            } else {
              showMsg((isTr ? '⚠️ Gecikme Cezası: -₺' : '⚠️ Late Penalty: -₺') + penalty.toLocaleString('tr-TR'), true);
            }
            localStorage.setItem('kasago_save_v1', JSON.stringify(S));
          }
        }
      } catch (e) {}
    }
  }, 1000);

  syncUI();
})();
