/* Gemeinsame Daten für Website und Fahrdienst-App.
   Liegt api.php auf dem Server, läuft alles darüber. Ohne api.php (z. B. GitHub) ist es eine Demo:
   dann bleibt alles nur im Browser dieses Geräts. */
const Daten = (() => {
  const K = { cfg:'stoeckner-benutzer', ich:'stoeckner-sitzung', fahrten:'stoeckner-anfragen', dienst:'stoeckner-dienst' };
  const STANDARD = {
    version:3,
    rollen:[
      { id:'admin', name:'Administrator', rechte:[], fest:true },
      { id:'leitung', name:'Leitende Mitarbeiter', rechte:['anfragen', 'fahrten', 'dienst', 'barumsatz'] },
      { id:'zentrale', name:'Taxizentrale', rechte:['anfragen', 'fahrten', 'dienst'] },
      { id:'fahrer', name:'Fahrer', rechte:['fahrten'] },
      { id:'werkstatt', name:'Werkstatt', rechte:[] }
    ],
    benutzer:[
      { name:'demo', rolle:'admin', aktiv:true, hash:'9185c0cfbd525ad35e14fa04b4f51b26105f193c128a6981f883173658c0ba94' },
      { name:'leitung', rolle:'leitung', aktiv:true, hash:'9d948352fc6fec445e8b0ad5f3d17ffc36734ee38be76bc686a784842cb64aeb' },
      { name:'fahrer', rolle:'fahrer', aktiv:true, hash:'60bf62dc086906b267b865faf864bb50a9c1cec62d24d27344ee7113486ff1e4' }
    ]
  };
  const lesen = (k, sonst, ort = 'localStorage') => { try { return JSON.parse(window[ort].getItem(k)) ?? sonst; } catch { return sonst; } };
  const merken = (k, v, ort = 'localStorage') => { try { v === null ? window[ort].removeItem(k) : window[ort].setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const hash = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
  const tagIso = (plus = 0) => { const d = new Date(); d.setDate(d.getDate() + plus); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
  /* Vorgabe für telefonische Fahrten: heute, nächste volle Viertelstunde */
  const jetzt = () => { const d = new Date(Math.ceil((Date.now() + 6e4) / 9e5) * 9e5); return { tag:[d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'), zeit:String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') }; };
  const klein = s => String(s).trim().toLowerCase();
  const D = { server:false, eingerichtet:true, ich:null, rollen:[], benutzer:[], leute:[], fahrten:[], dienst:null, schluessel:null, tagIso, jetzt, STATUS:{ neu:'Neu', angenommen:'Angenommen', erledigt:'Erledigt', abgesagt:'Abgesagt' } };

  /* ---------- Server ---------- */
  async function api(a, daten) {
    const r = await fetch('api.php?a=' + a, { cache:'no-store', credentials:'same-origin', ...(daten === undefined ? {} : { method:'POST', headers:{ 'Content-Type':'application/json', 'X-Stoeckner':'1' }, body:JSON.stringify(daten) }) });
    let j = null; try { j = await r.json(); } catch { }
    if (!r.ok || !j) throw new Error(j?.fehler || 'Der Server antwortet gerade nicht. Bitte später noch einmal versuchen.');
    if (j.stand) Object.assign(D, j.stand);
    return j;
  }
  /* ---------- Demo ---------- */
  const gleich = (a, b) => klein(a) === klein(b);
  const finde = n => D.benutzer.find(u => gleich(u.name, n));
  const rolle = id => D.rollen.find(r => r.id === id);
  const kann = (u, recht) => { const r = rolle(u?.rolle); return !!r && (r.fest || r.rechte.includes(recht)); };
  function demoStand() {
    const name = lesen(K.ich, null, 'sessionStorage') || lesen(K.ich, null), u = name && finde(name);
    D.ich = u && u.aktiv ? { name:u.name, rolle:u.rolle, einmal:!!u.einmal } : null;
    D.leute = D.benutzer.filter(u => u.aktiv && kann(u, 'dienst')).map(u => u.name);
    D.dienst = lesen(K.dienst, null); if (D.dienst && !D.leute.includes(D.dienst.name)) D.dienst = null;
    D.fahrten = lesen(K.fahrten, null) || [
      { id:'b1', bsp:1, status:'neu', art:'Flughafen oder Bahnhof', tag:tagIso(2), zeit:'04:45', von:'Musterweg 3, Lenggries', nach:'Flughafen München, Terminal 2', pers:4, rueck:true, name:'Familie Muster', tel:'01234 567890', text:'Vier große Koffer' },
      { id:'b2', bsp:1, status:'neu', art:'Krankenfahrt', tag:tagIso(1), zeit:'07:30', von:'Beispielstraße 12, Gaißach', nach:'Klinik in Bad Tölz', pers:1, rueck:true, rolli:true, name:'Erika Beispiel', tel:'01234 567891', text:'' },
      { id:'b3', bsp:1, status:'angenommen', art:'Gruppe oder Veranstaltung', tag:tagIso(5), zeit:'23:30', von:'Festhalle, Lenggries', nach:'Bad Tölz', pers:8, name:'Max Mustermann', tel:'01234 567892', text:'Großraumtaxi' }
    ];
  }
  function demoLaden() {
    const alt = lesen(K.cfg, null); let c = alt || structuredClone(STANDARD);
    if (c.version !== 3) { /* ältere Speicherstände: neue Standardrollen, eigene Rollen und Benutzer bleiben */
      c = structuredClone(STANDARD);
      c.rollen.push(...(alt.rollen || []).filter(r => !STANDARD.rollen.some(s => s.id === r.id)));
      c.benutzer = [...(alt.benutzer || []), ...c.benutzer.filter(u => !(alt.benutzer || []).some(x => gleich(x.name, u.name)))];
    }
    D.rollen = c.rollen; D.benutzer = c.benutzer; demoStand();
  }
  const cfgMerken = () => { if (!merken(K.cfg, { version:3, rollen:D.rollen, benutzer:D.benutzer })) throw new Error('Der Browser erlaubt hier kein Speichern.'); demoStand(); };
  const zufall = () => { const z = 'abcdefghkmnpqrstuvwxyz23456789'; return [...crypto.getRandomValues(new Uint8Array(10))].map(x => z[x % z.length]).join(''); };

  /* ---------- gemeinsame Funktionen ---------- */
  Object.assign(D, {
    api,
    async start() {
      demoLaden();
      if (!/^https?:$/.test(location.protocol)) return;
      try { const r = await fetch('api.php?a=stand', { cache:'no-store', credentials:'same-origin' }), j = r.ok ? await r.json() : null; if (j?.stand?.server) { Object.assign(D, { benutzer:[], leute:[], fahrten:[], dienst:null, ich:null }, j.stand); } } catch { }
    },
    async laden() { if (D.server) await api('stand'); else demoLaden(); },
    rolle,
    darf: recht => !!D.ich && !D.ich.einmal && (D.server ? (D.ich.rechte || []).includes(recht) : kann(D.ich, recht)),
    async anmelden(name, pw, bleiben) {
      if (D.server) return api('anmelden', { name, pw, bleiben });
      const u = finde(name), h = await hash(klein(name) + '|' + pw);
      if (!u || u.hash !== h) throw new Error('Name oder Passwort stimmt nicht.');
      if (!u.aktiv) throw new Error('Dieser Zugang ist gesperrt.');
      merken(K.ich, u.name, 'sessionStorage'); if (bleiben) merken(K.ich, u.name); demoStand();
    },
    async abmelden() { if (D.server) return api('abmelden', {}); merken(K.ich, null, 'sessionStorage'); merken(K.ich, null); demoStand(); },
    async passwort(neu) {
      if (D.server) return api('passwort', { neu });
      const u = finde(D.ich.name), h = await hash(klein(u.name) + '|' + neu);
      if (h === u.hash) throw new Error('Bitte ein anderes Passwort als das bisherige wählen.');
      u.hash = h; delete u.einmal; cfgMerken();
    },
    async rollenSpeichern(rollen) { if (D.server) return api('rollen', { rollen }); D.rollen = rollen; cfgMerken(); },
    async benutzerAendern(name, neu) { /* neu: {rolle?, aktiv?} oder null zum Löschen */
      if (D.server) return api('benutzer', { name, neu });
      const l = D.benutzer.filter(u => neu || !gleich(u.name, name)).map(u => gleich(u.name, name) ? { ...u, ...neu } : u);
      if (!l.some(u => u.aktiv && u.rolle === 'admin')) throw new Error('Ein aktiver Administrator muss bleiben.');
      D.benutzer = l; cfgMerken();
    },
    async einmal(name, rolleId) { /* legt an, wenn rolleId angegeben ist; gibt das Einmal-Passwort zurück */
      if (D.server) return (await api('einmal', { name, rolle:rolleId })).pw;
      let u = finde(name); if (rolleId && u) throw new Error('Diesen Namen gibt es schon.');
      if (!u) D.benutzer.push(u = { name:name.trim(), rolle:rolleId, aktiv:true });
      const pw = zufall(); u.hash = await hash(klein(name) + '|' + pw); u.einmal = true; cfgMerken(); return pw;
    },
    async zuruecksetzen() { merken(K.cfg, null); demoLaden(); },
    async neueFahrt(f) { if (D.server) return api('anfrage', f); demoStand(); D.fahrten.push({ ...f, id:'a' + Date.now(), status:'neu' }); merken(K.fahrten, D.fahrten); },
    async anlegen(f, zugesagt) { /* telefonisch bestellte Fahrt */
      if (D.server) return api('anlegen', { ...f, zugesagt });
      demoStand(); D.fahrten.push({ ...f, id:'a' + Date.now(), status:zugesagt ? 'angenommen' : 'neu', quelle:'telefon', angelegt:D.ich.name }); merken(K.fahrten, D.fahrten);
    },
    async status(id, status) { if (D.server) return api('status', { id, status }); demoStand(); const f = D.fahrten.find(x => x.id === id); if (f) f.status = status; merken(K.fahrten, D.fahrten); },
    async loeschen(id) { if (D.server) return api('loeschen', { id }); demoStand(); D.fahrten = D.fahrten.filter(x => x.id !== id); merken(K.fahrten, D.fahrten); },
    async dienstSetzen(name) { if (D.server) return api('dienst', { name }); merken(K.dienst, name ? { name, seit:Date.now() } : null); demoStand(); }
  });
  return D;
})();
