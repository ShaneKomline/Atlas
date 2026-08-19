/* <aq-us-map> v2 — real US geometry (us-atlas TopoJSON) via d3-geo.
   Choropleth fill = approval ENVIRONMENT (who controls the list).
   Center dot = Komline standing from the controlled register (worst status governs).
   Emits bubbling "state-select" CustomEvent with {code, name}.
   Attributes: selected="TX", env-filter="local" (dims non-matching states). */
(function () {
  const ENV_META = {
    verif: { label: 'Verification program governs (TAPE / NJDEP)', color: '#21526E' },
    list:  { label: 'Statewide list / manual credit', color: '#6E9EBD' },
    dotqpl:{ label: 'DOT approved-list gate', color: '#8B81B8' },
    local: { label: 'County / municipal reviews govern', color: '#CBA96B' },
    recip: { label: 'Accepts out-of-state certifications', color: '#74AC94' },
    none:  { label: 'Case-by-case · no formal program', color: '#EBEFF3' }
  };
  const DOT_META = {
    ok:   { label: 'On the list / approved', color: '#0F7B4F' },
    cond: { label: 'Conditional / limited', color: '#B45309' },
    risk: { label: 'Action needed — expired · disputed · rescinded', color: '#B91C1C' },
    pend: { label: 'In review / filing ready', color: '#6D28D9' }
  };
  window.AQ_ENV_META = ENV_META; window.AQ_DOT_META = DOT_META;

  // env class per jurisdiction + Komline standing [dot, recordCount]
  const ENV = {
    WA:'verif', NJ:'verif',
    CA:'list', VA:'list', MN:'list', RI:'list', WI:'list', FL:'list', VT:'list', MD:'list', NC:'list', GA:'list', ME:'list', NH:'list', DE:'list', MA:'list', NY:'list',
    OH:'dotqpl', CT:'dotqpl', OR:'dotqpl',
    TX:'local', TN:'local', IN:'local', KY:'local', MO:'local', MI:'local', AR:'local', HI:'local', PA:'local', CO:'local', IL:'local', AZ:'local',
    DC:'recip', AK:'recip'
  };
  const STANDING = {
    NJ:['ok',5], VA:['ok',5], CA:['ok',2], MN:['ok',1], IN:['ok',2], KY:['ok',1], MO:['ok',2], RI:['ok',1], CT:['ok',1], AR:['ok',1], GA:['ok',1], TN:['ok',3],
    WA:['cond',3], MD:['cond',2], MI:['cond',2],
    TX:['risk',3], OH:['risk',2], WI:['risk',1], FL:['risk',2], NC:['risk',1],
    NY:['pend',3], OR:['pend',2], VT:['ok',2], MA:['pend',1], DC:['pend',1], PA:['pend',1], HI:['pend',1], CO:['pend',1], NH:['pend',1], SC:['pend',1]
  };
  window.AQ_STATE_STANDING = STANDING;
  const NAMES = {AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'};

  const PINNED = [
    ['https://unpkg.com/d3@7.9.0/dist/d3.min.js', 'sha384-CjloA8y00+1SDAUkjs099PVfnY2KmDC2BZnws9kh8D/lX1s46w6EPhpXdqMfjK6i', () => window.d3],
    ['https://unpkg.com/topojson-client@3.1.0/dist/topojson-client.min.js', 'sha384-Ukv1p/xTma6P4/2bY5KzWBw+ydSpXmhCMtyciIQVDJ1RmOxtCYNMF1uXT9T63H67', () => window.topojson]
  ];
  function loadOne(src, integrity, test) {
    if (test()) return Promise.resolve();
    let tag = document.querySelector('script[src="' + src + '"]');
    if (!tag) {
      tag = document.createElement('script');
      tag.src = src; tag.integrity = integrity; tag.crossOrigin = 'anonymous';
      document.head.appendChild(tag);
    }
    return new Promise(res => {
      const t = setInterval(() => { if (test()) { clearInterval(t); res(); } }, 30);
    });
  }
  let libs;
  function ensureLibs() {
    if (!libs) libs = Promise.all(PINNED.map(p => loadOne(p[0], p[1], p[2])));
    return libs;
  }
  let topoCache;
  function getTopo() {
    if (!topoCache) topoCache = fetch('https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-10m.json').then(r => r.json());
    return topoCache;
  }
  const FIPS = {'01':'AL','02':'AK','04':'AZ','05':'AR','06':'CA','08':'CO','09':'CT','10':'DE','11':'DC','12':'FL','13':'GA','15':'HI','16':'ID','17':'IL','18':'IN','19':'IA','20':'KS','21':'KY','22':'LA','23':'ME','24':'MD','25':'MA','26':'MI','27':'MN','28':'MS','29':'MO','30':'MT','31':'NE','32':'NV','33':'NH','34':'NJ','35':'NM','36':'NY','37':'NC','38':'ND','39':'OH','40':'OK','41':'OR','42':'PA','44':'RI','45':'SC','46':'SD','47':'TN','48':'TX','49':'UT','50':'VT','51':'VA','53':'WA','54':'WV','55':'WI','56':'WY'};

  class AqUsMap extends HTMLElement {
    connectedCallback() {
      if (this._init) return;
      this._init = true;
      this.style.display = 'block';
      this.style.position = 'relative';
      this.innerHTML = '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:12px system-ui;color:#94A3B8">Loading jurisdiction geometry…</div>';
      ensureLibs().then(getTopo).then(topo => { this._topo = topo; this.draw(); });
      this._ro = new ResizeObserver(() => this.draw());
      this._ro.observe(this);
    }
    disconnectedCallback() { if (this._ro) this._ro.disconnect(); }
    static get observedAttributes() { return ['selected', 'env-filter', 'envfilter']; }
    attributeChangedCallback() { this.draw(); }

    draw() {
      if (!this._topo) return;
      const d3 = window.d3, topojson = window.topojson;
      const w = this.clientWidth || 800, h = this.clientHeight || 420;
      if (!w || !h) return;
      const sel = (this.getAttribute('selected') || '').toUpperCase();
      const filt = (this.getAttribute('env-filter') || this.getAttribute('envfilter') || '').trim();
      const states = topojson.feature(this._topo, this._topo.objects.states);
      const proj = d3.geoAlbersUsa().fitSize([w, h - 4], states);
      const path = d3.geoPath(proj);

      let paths = '', dots = '', selPath = '';
      states.features.forEach(f => {
        const code = FIPS[f.id];
        const env = ENV[code] || 'none';
        const dim = filt && env !== filt;
        const isSel = code === sel;
        const fill = ENV_META[env].color;
        paths += '<path d="' + path(f) + '" data-code="' + (code || '') + '" fill="' + fill +
          '" fill-opacity="' + (dim ? 0.13 : 1) + '" stroke="#FFFFFF" stroke-width="0.8"' +
          ' style="cursor:pointer;transition:fill-opacity .2s"></path>';
        if (isSel) selPath = '<path d="' + path(f) + '" fill="none" stroke="#0B2239" stroke-width="2.2" pointer-events="none"></path>';
        const st = STANDING[code];
        if (st && !dim) {
          const c = proj(d3.geoCentroid(f));
          if (c) dots += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + (isSel ? 6.5 : 5) + '" fill="' + DOT_META[st[0]].color +
            '" stroke="#FFFFFF" stroke-width="1.6" pointer-events="none"></circle>' +
            (st[1] > 1 ? '<text x="' + c[0] + '" y="' + (c[1] + 0.5) + '" text-anchor="middle" dominant-baseline="middle" font-size="6.5" font-weight="800" fill="#FFFFFF" pointer-events="none" style="font-family:system-ui">' + st[1] + '</text>' : '');
        }
      });

      this.innerHTML = '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" style="display:block">' +
        paths + selPath + dots + '</svg>' +
        '<div data-tip style="position:absolute;pointer-events:none;display:none;z-index:5;background:#0B2239;color:#FFFFFF;border-radius:6px;padding:8px 11px;font:11.5px/1.45 system-ui;box-shadow:0 8px 24px rgba(11,34,57,0.35);max-width:250px"></div>';

      const svg = this.querySelector('svg'), tip = this.querySelector('[data-tip]');
      svg.addEventListener('click', e => {
        const code = e.target.getAttribute && e.target.getAttribute('data-code');
        if (code) this.dispatchEvent(new CustomEvent('state-select', { bubbles: true, detail: { code: code, name: NAMES[code] || code } }));
      });
      svg.addEventListener('mousemove', e => {
        const code = e.target.getAttribute && e.target.getAttribute('data-code');
        if (!code) { tip.style.display = 'none'; return; }
        const env = ENV[code] || 'none', st = STANDING[code];
        tip.innerHTML = '<div style="font-weight:800;font-size:12.5px">' + (NAMES[code] || code) + '</div>' +
          '<div style="display:flex;align-items:center;gap:6px;margin-top:4px"><span style="width:9px;height:9px;border-radius:2px;background:' + ENV_META[env].color + ';flex:none;outline:1px solid rgba(255,255,255,.4)"></span>' + ENV_META[env].label + '</div>' +
          (st ? '<div style="display:flex;align-items:center;gap:6px;margin-top:3px"><span style="width:9px;height:9px;border-radius:50%;background:' + DOT_META[st[0]].color + ';flex:none;outline:1px solid rgba(255,255,255,.4)"></span>' + DOT_META[st[0]].label + ' · ' + st[1] + ' record' + (st[1] > 1 ? 's' : '') + '</div>'
              : '<div style="margin-top:3px;color:#B8C7D4">No Komline records in the register yet</div>') +
          '<div style="margin-top:4px;color:#8FA9BE">Click for records, registries & competitors</div>';
        tip.style.display = 'block';
        const r = this.getBoundingClientRect();
        let x = e.clientX - r.left + 14, y = e.clientY - r.top + 12;
        if (x > r.width - 260) x = e.clientX - r.left - 260;
        if (y > r.height - 110) y = e.clientY - r.top - 100;
        tip.style.left = x + 'px'; tip.style.top = y + 'px';
      });
      svg.addEventListener('mouseleave', () => { tip.style.display = 'none'; });
    }
  }
  if (!customElements.get('aq-us-map')) customElements.define('aq-us-map', AqUsMap);
})();
