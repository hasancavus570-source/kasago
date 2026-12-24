(function() {
  const DIFFS = {
    easy:   { tr:'Çırak',          en:'Rookie',  tax: 0.02, upkeep: 0.5, workMult: 1.0, icon:'🟢' },
    normal: { tr:'Emlakçı',        en:'Broker',  tax: 0.06, upkeep: 1.0, workMult: 0.7, icon:'🟡' },
    hard:   { tr:'Kurt Girişimci', en:'Tycoon',  tax: 0.13, upkeep: 2.2, workMult: 0.45, icon:'🔴' }
  };
  const DIFF_ORDER = ['easy', 'normal', 'hard'];
  let curDiff = localStorage.getItem('kasago_diff') || 'normal';
  let upkeepLeft = 45;
  let lastCash = null;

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

  function ensureBtn() {
    const langBtn = document.getElementById('btnLang');
    if (!langBtn || !langBtn.parentNode) return;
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
        ensureBtn();
        const d = getDiff();
        const isTr = getLang() === 'tr';
        showMsg((isTr ? 'Zorluk: ' : 'Difficulty: ') + (isTr ? d.tr : d.en) + ` (%${Math.round(d.tax*100)} ${isTr?'Vergi':'Tax'})`);
      };
      langBtn.parentNode.insertBefore(b, langBtn);
    }
    const d = getDiff();
    b.textContent = d.icon + ' ' + (getLang() === 'tr' ? d.tr : d.en);
  }

  // Günlük 1 Kahve Hakkı Kontrolü (İleride AdMob Rewarded Ads bağlanacak nokta)
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const txt = btn.textContent || '';
    const isTr = getLang() === 'tr';

    if (txt.includes('Kahve') || txt.includes('Coffee')) {
      if (!hasCoffeeRight()) {
        e.stopImmediatePropagation();
        showMsg(
          isTr
            ? '☕ Günlük kahve hakkın doldu! (Yakında: Reklam izle +1 hak kazan)'
            : '☕ Daily coffee limit reached! (Soon: Watch Ad for +1)',
          true
        );
        return;
      }
      // İlk hakkı kullanıldı olarak işaretle
      localStorage.setItem('kasago_coffee_day', getToday());
      setTimeout(() => {
        showMsg(isTr ? '☕ Günlük kahve hakkını kullandın! (Kalan: 0)' : '☕ Daily coffee used! (Left: 0)');
      }, 300);
    }
  }, true);

  setInterval(() => {
    ensureBtn();
    const isTr = getLang() === 'tr';

    // Kahve butonunun metnini kalan hakka göre güncelle
    document.querySelectorAll('button').forEach(btn => {
      const txt = btn.textContent || '';
      if (txt.includes('Kahve') || txt.includes('Coffee')) {
        if (!hasCoffeeRight()) {
          btn.style.opacity = '0.55';
          btn.textContent = isTr ? '☕ Hak Doldu (0/1)' : '☕ Used (0/1)';
        } else if (!txt.includes('(1/1)')) {
          btn.style.opacity = '1';
          btn.textContent = isTr ? '☕ Kahve (1/1)' : '☕ Coffee (1/1)';
        }
      }
    });

    // Mesai kazancı zorluk kesintisi
    try {
      const raw = localStorage.getItem('kasago_save_v1');
      if (raw) {
        const S = JSON.parse(raw);
        if (lastCash !== null && S.cash > lastCash && (S.cash - lastCash) < 25000 && (S.inv?.length || 0) === 0) {
          const gained = S.cash - lastCash;
          const cut = Math.round(gained * (1 - getDiff().workMult));
          if (cut > 0) {
            S.cash -= cut;
            localStorage.setItem('kasago_save_v1', JSON.stringify(S));
          }
        }
        lastCash = S.cash;
      }
    } catch (e) {}

    // 45 saniyede bir zorunlu vergi ve aidat kesintisi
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
            lastCash = S.cash;
            localStorage.setItem('kasago_save_v1', JSON.stringify(S));
            showMsg((isTr ? '🧾 Vergi & Aidat Kesildi: -₺' : '🧾 Tax Paid: -₺') + bill.toLocaleString('tr-TR'));
          } else {
            const penalty = Math.round(bill * 1.4);
            S.cash = Math.max(0, S.cash - penalty);
            lastCash = S.cash;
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
