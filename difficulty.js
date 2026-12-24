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
    setTimeout(() => t.classList.remove('on'), 2500);
  }

  // Tıklama anında kahveyi yakala (Buton metni ☕ ₺1.500)
  window.addEventListener('click', function(e) {
    const btn = e.target.closest('button');
    if (!btn) return;
    const txt = btn.textContent || '';
    if (txt.includes('☕') || txt.includes('1.500') || txt.includes('1,500') || txt.includes('Hak Doldu')) {
      const isTr = getLang() === 'tr';
      if (!hasCoffeeRight()) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        showMsg(isTr ? '☕ Günlük kahve hakkın doldu! (Yakında: Reklam izle +1)' : '☕ Daily coffee limit reached!', true);
        return false;
      }
      localStorage.setItem('kasago_coffee_day', getToday());
      setTimeout(() => {
        showMsg(isTr ? '☕ Günlük kahve hakkını kullandın! (0/1)' : '☕ Daily coffee used! (0/1)');
      }, 200);
    }
  }, true);

  // Sadece saniyede 1 kez güvenli güncelleme (Donma yapmaz)
  setInterval(() => {
    const isTr = getLang() === 'tr';

    // 1. Zorluk Butonu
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
          const d = getDiff();
          b.textContent = d.icon + ' ' + (isTr ? d.tr : d.en);
          showMsg((isTr ? 'Zorluk: ' : 'Difficulty: ') + (isTr ? d.tr : d.en) + ` (%${Math.round(d.tax*100)} ${isTr?'Vergi':'Tax'})`);
        };
        langBtn.parentNode.insertBefore(b, langBtn);
      }
      const d = getDiff();
      const targetTxt = d.icon + ' ' + (isTr ? d.tr : d.en);
      if (b.textContent !== targetTxt) b.textContent = targetTxt;
    }

    // 2. Kahve Butonu Görünümü (☕ ₺1.500 -> Hak Doldu)
    const btns = document.querySelectorAll('button');
    for (let i = 0; i < btns.length; i++) {
      const btn = btns[i];
      const txt = btn.textContent || '';
      if (txt.includes('☕') || txt.includes('1.500') || txt.includes('1,500')) {
        if (!hasCoffeeRight()) {
          btn.style.opacity = '0.5';
          if (!txt.includes('0/1')) btn.textContent = isTr ? '☕ Hak Doldu (0/1)' : '☕ Used (0/1)';
        } else {
          btn.style.opacity = '1';
          if (!txt.includes('1/1')) btn.textContent = isTr ? '☕ ₺1.500 (1/1)' : '☕ $1,500 (1/1)';
        }
      }
    }

    // 3. 45 Saniyede Bir Vergi & Aidat Kesintisi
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
})();
