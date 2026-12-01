// ============================================================================
// MONTEURPRO — SPEL- & LEERVERRIJKING (game-extras.js)
// Bevat:
// 1. Willekeurige storingsvarianten (Scenario A & B) tegen afkijken in de klas
// 2. "Veilig falen" foutsimulatie in het 3D-huis (oorzaak & gevolg zichtbaar)
// 3. Interactieve kloptest & praktijkgeluiden (Web Audio synthesizer + mute)
// 4. Onderdeel-dwarsdoorsnedes ("Hoe werkt dit vanbinnen?" SVG-uitleg)
// 5. Leerling-modus vs. Vakman-modus + Volledig scherm & 3D-snelknoppen
// ============================================================================

(function () {
  // --------------------------------------------------------------------------
  // 1. TWEEDE REALISTISCHE STORINGSVARIANTEN VOOR WB-02, WB-04 EN WB-06
  // --------------------------------------------------------------------------
  window.DIAG_VARIANTS = {
    wb02: {
      variantLabel: 'Scenario B',
      quote: '“Elke week staat mijn ketel op drukstoring (0,7 bar), maar onder de ketel op zolder is alles kurkdroog! Waar blijft mijn CV-water?”',
      stepHints: {
        1: 'Let op: bij deze woning is op zolder niks nat! Controleer daarom óók het expansievat (kloptest) én ga beneden kijken bij punt 5 (Radiator woonkamer).',
        2: 'Vergelijk je metingen: het expansievat heeft gewoon 1,0 bar voordruk en de overstort is droog, maar beneden bij de radiator lekt water weg!',
        3: 'Ook bij een lekkend voetventiel werk je veilig in volgorde: ketel uit & drukloos maken → lekkende koppeling herstellen → vullen & ontluchten → opstoken & nacontroleren.'
      },
      probes: [
        {
          id: 'manometer', name: 'CV-manometer', x: 185, y: 120,
          readings: {
            pressure: { text: '0,7 bar (koud) — druk zakt langzaam steeds verder weg.', alert: true },
            temp: { text: '22 °C (ketel staat in drukstoring).', alert: false },
            inspect: { text: 'Geen extreme drukpieken bij opwarmen, wel gestage daling.', alert: true }
          }
        },
        {
          id: 'overstort', name: 'Overstortventiel (3 bar)', x: 280, y: 205,
          readings: {
            pressure: { text: 'Blijft keurig gesloten onder 3,0 bar.', alert: false },
            temp: { text: '22 °C (geen doorstroming).', alert: false },
            inspect: { text: 'Overstort en afvoertrechter zijn volledig schoon en kurkdroog.', alert: false }
          }
        },
        {
          id: 'expansievat', name: 'Expansievat (18L)', x: 525, y: 245,
          readings: {
            pressure: { text: 'Voordruk netjes 1,0 bar stikstof (membraan is heel!).', alert: false },
            temp: { text: '21 °C (normaal).', alert: false },
            inspect: { text: 'Kloptest: bovenkant dof, onderkant klinkt helder hol — vat is prima!', alert: false }
          }
        },
        {
          id: 'leidingen', name: 'Aanvoer / Retour ketel', x: 175, y: 245,
          readings: {
            pressure: { text: '0,7 bar statisch.', alert: false },
            temp: { text: 'Aanvoer en retour op kamertemperatuur door drukstoring.', alert: false },
            inspect: { text: 'Alle koppelingen onder de ketel zijn droog.', alert: false }
          }
        },
        {
          id: 'radiator', name: 'Radiator woonkamer', x: 105, y: 318,
          readings: {
            pressure: { text: 'Druppelt langzaam CV-water langs de wartel van het voetventiel!', alert: true },
            temp: { text: '20 °C.', alert: false },
            inspect: { text: 'Plasje water op het parket en groene oxidatie op de knelkoppeling van het voetventiel!', alert: true }
          }
        }
      ],
      causes: [
        { id: 'c_vat', text: 'Membraan van het expansievat is gescheurd waardoor water via de overstort weglekt.', correct: false },
        { id: 'c_lek', text: 'Lekkende knelkoppeling / voetventiel bij de radiator in de woonkamer waardoor CV-water weglekt.', correct: true },
        { id: 'c_pomp', text: 'De circulatiepomp zit vast waardoor de ketel kookt.', correct: false },
        { id: 'c_lucht', text: 'Alleen lucht in de radiatoren; bijvullen zonder reparatie is genoeg.', correct: false }
      ],
      orderSteps: [
        { id: 's1', text: 'Ketel uitschakelen en radiatorcircuit drukloos maken / aftappen', order: 1 },
        { id: 's2', text: 'Lekkend voetventiel en knelring bij de woonkamerradiator vervangen/afdichten', order: 2 },
        { id: 's3', text: 'CV-installatie bijvullen tot 1,8 bar en radiatoren ontluchten', order: 3 },
        { id: 's4', text: 'Opstoken naar 70 °C en controleren of het voetventiel onder druk droog blijft', order: 4 }
      ],
      successExplain: 'Scherp gemeten! Je liet je niet misleiden: het expansievat en de overstort op zolder waren dit keer helemaal gezond, terwijl beneden bij de woonkamerradiator het voetventiel lekte.'
    },

    wb04: {
      variantLabel: 'Scenario B',
      quote: '“Het weinig gebruikte vloerputje in de badkamer stinkt muf naar riool, én het warme water uit de kraan wordt niet heter dan lauw!”',
      stepHints: {
        1: 'Meet zowel het sifon/vloerputje (1), het dak (2), de leidingschacht (4) als de warmwaterkraan (5) met IR-Thermo en Inspectie!',
        2: 'Kijk goed: het dak is dit keer gewoon open en het koude water is 13 °C, maar het waterslot staat droog én het warme tapwater haalt de 60 °C niet!',
        3: 'Los beide oorzaken veilig op: waterslot vullen én de ketel-tapwatertemperatuur op minimaal 60 °C zetten tegen legionella.'
      },
      probes: [
        {
          id: 'sifon', name: 'Douche-/vloerputsifon', x: 255, y: 245,
          readings: {
            pressure: { text: '0 Pa drukverschil bij toiletspoeling (geen onderdruk!).', alert: false },
            temp: { text: '20 °C.', alert: false },
            inspect: { text: 'Waterslot in het weinig gebruikte putje is volledig opgedroogd (verdampt) — open rioolverbinding!', alert: true }
          }
        },
        {
          id: 'dak', name: 'Standleiding zolder/dak', x: 540, y: 74,
          readings: {
            pressure: { text: 'Vrije luchtinstroom (0 Pa) — werkt prima.', alert: false },
            temp: { text: '15 °C.', alert: false },
            inspect: { text: 'Ontspanningskap op het dak is netjes open en vrij.', alert: false }
          }
        },
        {
          id: 'meter', name: 'Watermeter (meterkast)', x: 88, y: 310,
          readings: {
            pressure: { text: '2,9 bar statisch (normaal).', alert: false },
            temp: { text: '12,5 °C koud drinkwater.', alert: false },
            inspect: { text: 'Keerklep EA aanwezig en in orde.', alert: false }
          }
        },
        {
          id: 'schacht', name: 'Leidingschacht (koud + CV)', x: 162, y: 175,
          readings: {
            pressure: { text: '2,9 bar.', alert: false },
            temp: { text: 'Koudwaterleiding meet keurig 13,2 °C (< 25 °C).', alert: false },
            inspect: { text: 'Leidingen liggen netjes gescheiden en geïsoleerd.', alert: false }
          }
        },
        {
          id: 'warmkraan', name: 'Warmwaterkraan badkamer', x: 372, y: 172,
          readings: {
            pressure: { text: '2,6 bar dynamisch.', alert: false },
            temp: { text: 'Warm tapwater wordt maximaal 44,0 °C! Veel te laag (< 60 °C legionellagrens)!', alert: true },
            inspect: { text: 'Bewoner heeft de combiketel op “Eco 45 °C” gezet om gas te besparen!', alert: true }
          }
        }
      ],
      causes: [
        { id: 'c_droog', text: 'Waterslot van de weinig gebruikte sifon is verdampt waardoor rioollucht vrij binnenstroomt.', correct: true },
        { id: 'c_ketel', text: 'Tapwatertemperatuur van de ketel staat op 44 °C (< 60 °C, ernstig legionellarisico!).', correct: true },
        { id: 'c_dak', text: 'De ontspanningsleiding op het dak is afgedopt.', correct: false },
        { id: 'c_hotspot', text: 'Koudwaterleiding warmt op boven 25 °C in de leidingschacht.', correct: false }
      ],
      actions: [
        { id: 'a_vul', text: 'Sifon/vloerput doorspoelen en vullen tot 50 mm waterslot (+ bewoner instrueren).', correct: true },
        { id: 'a_ketel60', text: 'Warmwatertemperatuur op de ketel instellen op minimaal 60 °C en leidingen thermisch doorspoelen.', correct: true },
        { id: 'a_dak', text: 'Het dak openbreken om de al open ontspanningsleiding te vervangen.', correct: false },
        { id: 'a_temp', text: 'Tapwater op 44 °C laten staan voor energiebesparing.', correct: false }
      ],
      successExplain: 'Vakwerk! Je zag dat het dak en de schacht hier prima in orde waren: de boosdoeners waren een verdampt waterslot én een gevaarlijk lage Eco-tapwaterinstelling (44 °C).'
    },

    wb06: {
      variantLabel: 'Scenario B',
      quote: '“De keteldruk zakt steeds weg, de radiator in onze uitbouw blijft koud en uit de douche komt nog maar een heel slap straaltje!”',
      stepHints: {
        1: 'Meet alle 5 punten goed! Let op het verschil met andere woningen: hoe gedraagt de driewegklep zich, zit er lucht in Radiator 2, en hoe klinkt het expansievat?',
        2: 'Dit keer zijn de driewegklep en de keerklep wél gezond — kijk naar het expansievat (punt 5), de lucht in Radiator 2 (punt 3) en de verkalkte douche (punt 4)!',
        3: 'Kies precies de 3 reparaties die passen bij lucht in de uitbouw, kalk in de douche en het defecte expansievat.'
      },
      probes: [
        {
          id: 'drieweg', name: 'Driewegklep (ketel)', x: 170, y: 156,
          readings: {
            pressure: { text: '0,8 bar CV-druk (te laag!).', alert: true },
            temp: { text: 'CV-aanvoer blijft netjes koel tijdens tapwatervraag (geen warmtelek).', alert: false },
            inspect: { text: 'Driewegklep schakelt soepel en sluit 100% af.', alert: false }
          }
        },
        {
          id: 'rad1', name: 'Eerste radiator (dichtbij)', x: 320, y: 205,
          readings: {
            pressure: { text: 'n.v.t.', alert: false },
            temp: { text: 'Aanvoer 66 °C / Retour 49 °C (ΔT = 17 K — netjes waterzijdig ingeregeld!).', alert: false },
            inspect: { text: 'Voetventiel staat al keurig op de berekende voorinstelling.', alert: false }
          }
        },
        {
          id: 'rad2', name: 'Verste radiator (uitbouw)', x: 465, y: 205,
          readings: {
            pressure: { text: 'n.v.t.', alert: false },
            temp: { text: 'Onderkant lauw (29 °C), bovenkant volledig koud (19 °C)!', alert: true },
            inspect: { text: 'Ontluchtingskraantje sist luid: grote luchtbel bovenin de radiator blokkeert de circulatie!', alert: true }
          }
        },
        {
          id: 'douche', name: 'Thermostaatkraan douche', x: 565, y: 300,
          readings: {
            pressure: { text: '2,9 bar voordruk, maar nauwelijks uitstroom (2,8 L/min)!', alert: true },
            temp: { text: 'Koudwaterleiding meet keurig 13 °C (keerklep dicht goed af).', alert: false },
            inspect: { text: 'Inlaatzeefjes en sproeigaatjes van de douche zitten volledig verstopt met kalk!', alert: true }
          }
        },
        {
          id: 'vat', name: 'Expansievat & manometer', x: 100, y: 295,
          readings: {
            pressure: { text: 'Systeemdruk 0,8 bar; stikstofvoordruk = 0,0 bar!', alert: true },
            temp: { text: '37 °C over het gehele vat!', alert: true },
            inspect: { text: 'Kloptest: zowel boven- als onderkant klinken zwaar dof — membraan is lek!', alert: true }
          }
        }
      ],
      causes: [
        { id: 'c_lucht', text: 'Grote luchtbel in de verste radiator (uitbouw) blokkeert de doorstroming.', correct: true },
        { id: 'c_kalk', text: 'Inlaatzeefjes en douchekop zitten verstopt met kalkaanslag (te weinig debiet).', correct: true },
        { id: 'c_vat', text: 'Expansievat is lek (0,0 bar voordruk, vol water) waardoor de CV-druk wegzakt.', correct: true },
        { id: 'c_3weg', text: 'Driewegklep zit vast in de middenstand.', correct: false },
        { id: 'c_keerklep', text: 'Keerklep in de douchekraan lekt warm water terug in de koudwaterleiding.', correct: false }
      ],
      actions: [
        { id: 'a_vat', text: 'CV drukloos maken, lek expansievat vervangen en bijvullen tot 1,8 bar.', correct: true },
        { id: 'a_ontlucht', text: 'Radiator in de uitbouw volledig ontluchten tot er een strakke waterstraal komt.', correct: true },
        { id: 'a_ontkalk', text: 'Inlaatzeefjes en douchekop demonteren, ontkalken en debiet controleren (9 L/min).', correct: true },
        { id: 'a_3weg', text: 'De goed werkende driewegklep vervangen.', correct: false },
        { id: 'a_pomp', text: 'Alleen de pompsnelheid verhogen zonder te ontluchten.', correct: false }
      ],
      successExplain: 'Meester-diagnose! Je hebt niet gegokt maar gemeten: de driewegklep en inregeling waren prima, terwijl het lekke expansievat, de luchtbel in de uitbouw en verkalkte douchezeefjes nu vakkundig zijn opgelost.'
    }
  };

  // --------------------------------------------------------------------------
  // 2. PRAKTIJKGELUIDEN & KLOPTEST SYNTHESIZER (WEB AUDIO API)
  // --------------------------------------------------------------------------
  let sfxCtx = null;
  function getCtx() {
    if (window.app && app.progress && app.progress.muted) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!sfxCtx) sfxCtx = new Ctx();
    if (sfxCtx.state === 'suspended') sfxCtx.resume().catch(() => {});
    return sfxCtx;
  }

  window.playPracticeSound = function (kind) {
    try {
      const ctx = getCtx();
      if (!ctx) return;
      const now = ctx.currentTime;

      if (kind === 'knock_hollow') {
        // Metallic hollow bell resonance ("TING!") — healthy nitrogen chamber
        [540, 815, 1180].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = i === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, now);
          g.gain.setValueAtTime(0.14 / (i + 1), now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(now); osc.stop(now + 0.43);
        });
      } else if (kind === 'knock_dull') {
        // Heavy muffled thud ("DOF!") — chamber filled with water
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(135, now);
        osc.frequency.exponentialRampToValueAtTime(68, now + 0.13);
        g.gain.setValueAtTime(0.22, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.15);
      } else if (kind === 'water' || kind === 'hiss') {
        // Filtered noise burst for running water or air vent hiss
        const len = Math.floor(ctx.sampleRate * 0.5);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const flt = ctx.createBiquadFilter();
        flt.type = kind === 'hiss' ? 'bandpass' : 'lowpass';
        flt.frequency.value = kind === 'hiss' ? 3800 : 950;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.06, now);
        g.gain.exponentialRampToValueAtTime(0.002, now + 0.48);
        src.connect(flt); flt.connect(g); g.connect(ctx.destination);
        src.start(now);
      } else if (kind === 'burner') {
        // Soft low burner ignition whoosh
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(82, now);
        osc.frequency.linearRampToValueAtTime(128, now + 0.35);
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass'; flt.frequency.value = 260;
        g.gain.setValueAtTime(0.06, now);
        g.gain.exponentialRampToValueAtTime(0.002, now + 0.45);
        osc.connect(flt); flt.connect(g); g.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.46);
      } else if (kind === 'gurgle') {
        // Bubbling siphon gurgle on negative pressure / fault
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.setValueAtTime(150, now + 0.1);
        osc.frequency.setValueAtTime(260, now + 0.2);
        osc.frequency.setValueAtTime(130, now + 0.32);
        g.gain.setValueAtTime(0.09, now);
        g.gain.exponentialRampToValueAtTime(0.002, now + 0.45);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.46);
      }
    } catch (e) {}
  };

  // Interactive Knock Test on 3D Expansion Vessel (WB-02 & WB-06)
  window.performKnockTest = function (half) {
    const job = getActiveJob();
    if (!job || !app.state) return;
    const v = app.state.variantIndex || 0;
    // Is the bottom nitrogen half healthy (hollow) or flooded with water (dull)?
    let bottomHollow = true;
    if (job.id === 'wb02' && v === 0 && !app.state.repaired) bottomHollow = false;
    if (job.id === 'wb06' && v === 1 && !app.state.repaired) bottomHollow = false;

    const isHollow = half === 'bottom' && bottomHollow;
    playPracticeSound(isHollow ? 'knock_hollow' : 'knock_dull');

    const msg = half === 'top'
      ? '👊 Bovenkant: “DOF!” — Hier zit altijd het CV-water boven het membraan.'
      : isHollow
        ? '👊 Onderkant: “TING! (Helder hol)” — Het stikstofkussen is heel, het expansievat is gezond!'
        : '👊 Onderkant: “DOF! (Zwaar geluid)” — Óók onderin staat water: het membraan is gescheurd!';
    app.state.lastKnockMsg = { text: msg, alert: !isHollow && half === 'bottom' };

    // Also record inspection on the vessel probe automatically so the student gets credit!
    const probeId = job.id === 'wb02' ? 'expansievat' : 'vat';
    measureProbeWithTool(probeId, 'inspect');
  };

  // --------------------------------------------------------------------------
  // 3. "VEILIG FALEN" — BEREKEN ZICHTBARE 3D-FOUTCONSEQUENTIE BIJ PROEFDRAAIEN
  // --------------------------------------------------------------------------
  window.computeBuildFaultSim = function (job, s) {
    if (job.id === 'wb01') {
      if (s.placed.slotD && s.placed.slotD !== 'inlaatcombi') {
        return { kind: 'backflow', camRoom: 'ketel', sound: 'gurgle', bubble: 'Jakkes, warm CV-water in mijn drinkwater!', detail: 'Zonder inlaatcombinatie met keerklep drukt opwarmend water terug het schone drinkwaternet in!' };
      }
      if (s.placed.slotA !== 'expansievat' || s.placed.slotC !== 'overstort3' || (s.step >= 2 && s.sliders.cvPressure > 2.0)) {
        return { kind: 'overpressure', camRoom: 'ketel', sound: 'water', bubble: 'Help! Er spuit heet water onder de ketel uit!', detail: 'Bij opstoken zet het CV-water uit: zonder goed 18L expansievat / bij te hoge vuldruk schiet de druk boven 3 bar en spuit de overstort open!' };
      }
      if ((s.step >= 2 && s.sliders.cvPressure < 1.5) || s.placed.slotB !== 'ontluchter' || s.placed.slotE !== 'vulkraan') {
        return { kind: 'lowpressure', camRoom: 'ketel', sound: 'hiss', bubble: 'De ketel slaat af op E118 en het blijft koud!', detail: 'Door te lage vuldruk (< 1,5 bar) of ontbrekende ontluchting blokkeert de ketel op drukstoring.' };
      }
    } else if (job.id === 'wb03') {
      if (s.placed.slotC !== 'sifon' || s.placed.slotD !== 'ontspanning') {
        return { kind: 'odor', camRoom: 'badkamer', sound: 'gurgle', bubble: 'Bah! De hele badkamer stinkt naar riool!', detail: 'Zonder 50 mm bekersifon én open dakontspanning wordt het waterslot leeggezogen en stroomt rioolgas vrij de badkamer in!' };
      }
      if (s.placed.slotE !== 'tstuk45' || (s.step >= 2 && (s.sliders.pipeSlope < 5 || s.sliders.pipeSlope > 20))) {
        return { kind: 'clog', camRoom: 'badkamer', sound: 'gurgle', bubble: 'Het afvoerwater loopt terug de vloer op!', detail: 'Bij een haaks 90° T-stuk of verkeerd afschot blijft vuil liggen in de verzamelleiding en loopt het putje over!' };
      }
      if (s.placed.slotA !== 'keerklep_ea' || s.placed.slotB !== 'beluchte_kraan') {
        return { kind: 'clog', camRoom: 'meterkast', sound: 'gurgle', bubble: 'Zeepsop uit de wasmachine in de kraan?!', detail: 'Zonder keerklep EA en beluchte wasmachinekraan EB hevelt vervuild waswater bij drukval terug de drinkwaterleiding in!' };
      }
    } else if (job.id === 'wb05') {
      return { kind: 'lowcop', camRoom: 'buiten', sound: 'burner', bubble: 'De buitenunit pendelt en de vloer blijft kil!', detail: 'Met een HTV-mengverdeler of verkeerde stooklijn/flow stort het rendement (COP) in en slaat de warmtepomp steeds af!' };
    }
    return null;
  };

  window.simulateCurrentSetup = function () {
    const job = getActiveJob();
    if (!job || job.mode !== 'build') return;
    const s = app.state;
    // Check if everything in current step is actually valid!
    const slotsOk = job.slots.every(sl => s.placed[sl.id] === sl.expected);
    if (s.step === 1 && slotsOk) {
      s.faultSim = null;
      playTone('ok');
      showToast('Alle onderdelen zitten goed! Door naar Stap 2: Inregelen.');
      verifyBuildStep1();
      return;
    }
    if (s.step === 2 && slotsOk && job.validateExtra(s).ok) {
      s.faultSim = null;
      playTone('ok');
      verifyBuildStep2();
      return;
    }
    const sim = computeBuildFaultSim(job, s);
    if (sim) {
      s.faultSim = sim;
      playPracticeSound(sim.sound || 'gurgle');
      s.feedback = {
        type: 'err',
        title: '⚡ Live 3D-proef: kijk in het huis wat er nu misgaat!',
        items: [sim.detail, 'Pas het onderdeel of de schuifregelaar aan om het probleem te verhelpen.']
      };
      renderWorkbench();
      if (window.House3D && sim.camRoom && app.visualMode !== '2d') {
        window.House3D.focusRoom(sim.camRoom);
      }
    }
  };

  // --------------------------------------------------------------------------
  // 4. ONDERDEEL-DWARSDOORSNEDES ("HOE WERKT DIT VANBINNEN?")
  // --------------------------------------------------------------------------
  window.PART_CUTAWAYS = {
    expansievat: {
      title: 'Expansievat 18L — Binnenkant & Werking',
      svg: `<svg viewBox="0 0 320 180" style="width:100%;max-width:340px;display:block;margin:0 auto 10px">
        <rect x="108" y="18" width="104" height="144" rx="44" fill="#d93829" stroke="#36404d" stroke-width="3"/>
        <path d="M 111 90 Q 160 108 209 90 L 209 48 Q 160 20 111 48 Z" fill="#5cb3ff" opacity="0.85"/>
        <path d="M 110 90 Q 160 108 210 90" fill="none" stroke="#1e242b" stroke-width="5"/>
        <text x="160" y="64" text-anchor="middle" fill="#fff" font-size="12" font-weight="700">CV-water</text>
        <text x="160" y="128" text-anchor="middle" fill="#ffe89e" font-size="12" font-weight="700">Stikstof (1,0 bar)</text>
        <text x="230" y="94" fill="#36404d" font-size="11" font-weight="700">← Membraan</text>
        <line x1="212" y1="90" x2="226" y2="90" stroke="#36404d" stroke-width="2"/>
      </svg>`,
      points: [
        'Bovenin stroomt het CV-water binnen; onderin zit een gasdicht kussen van stikstof (bijv. 1,0 bar voordruk).',
        'Wordt het CV-water 70 °C, dan zet het ca. 2–3% uit: het rubber membraan veert omlaag zodat de druk nauwelijks stijgt.',
        'Scheurt het membraan? Dan loopt ook de onderkant vol water: bij de kloptest klinkt de onderkant dan dof in plaats van hol!'
      ]
    },
    overstort3: {
      title: 'Overstortventiel 3 bar — Laatste redmiddel',
      svg: `<svg viewBox="0 0 320 170" style="width:100%;max-width:340px;display:block;margin:0 auto 10px">
        <rect x="128" y="20" width="64" height="36" rx="8" fill="#e4002b"/>
        <text x="160" y="43" text-anchor="middle" fill="#fff" font-size="12" font-weight="800">3 BAR</text>
        <rect x="136" y="56" width="48" height="74" fill="#d4aa58" stroke="#36404d" stroke-width="2.5"/>
        <path d="M 148 64 L 172 72 L 148 80 L 172 88 L 148 96" fill="none" stroke="#36404d" stroke-width="3"/>
        <rect x="142" y="102" width="36" height="10" rx="3" fill="#23282e"/>
        <rect x="184" y="96" width="54" height="24" fill="#d4aa58" stroke="#36404d" stroke-width="2.5"/>
        <text x="246" y="112" fill="#52677f" font-size="11" font-weight="700">→ Naar trechter</text>
      </svg>`,
      points: [
        'Een veer houdt de klepzitting dicht tot exact 3,0 bar.',
        'Komt de CV-druk boven 3,0 bar, dan drukt het water de veer omhoog en loost het ventiel veilig in de afvoertrechter.',
        'Gebruik op een woning-CV nooit een 8 bar ventiel (dat is alleen voor drinkwater): radiatoren of ketel kunnen dan scheuren!'
      ]
    },
    inlaatcombi: {
      title: 'Inlaatcombinatie 8 bar — 3 functies in 1',
      svg: `<svg viewBox="0 0 320 165" style="width:100%;max-width:340px;display:block;margin:0 auto 10px">
        <rect x="44" y="68" width="232" height="30" rx="6" fill="#c79a4b" stroke="#36404d" stroke-width="2.5"/>
        <circle cx="95" cy="83" r="11" fill="#23282e"/>
        <polygon points="148,72 168,83 148,94" fill="#00854d"/>
        <rect x="196" y="98" width="28" height="44" rx="4" fill="#00854d"/>
        <text x="95" y="56" text-anchor="middle" fill="#36404d" font-size="10.5" font-weight="700">1. Stopkraan</text>
        <text x="158" y="56" text-anchor="middle" fill="#00854d" font-size="10.5" font-weight="700">2. Keerklep</text>
        <text x="210" y="155" text-anchor="middle" fill="#36404d" font-size="10.5" font-weight="700">3. 8 bar overstort</text>
      </svg>`,
      points: [
        'Combineert een stopkraan, een terugstroombeveiliging (keerklep) én een 8 bar ontlastklep op de koudwatertoevoer.',
        'De keerklep voorkomt dat opgewarmd tapwater terugstroomt de koude drinkwaterleiding in (NEN 1006).',
        'Druppelen uit de trechter tijdens het opwarmen van een boiler/ketel is normaal: dat is uitzettingswater boven 8 bar.'
      ]
    },
    sifon: {
      title: 'Bekersifon — Het 50 mm waterslot',
      svg: `<svg viewBox="0 0 320 175" style="width:100%;max-width:340px;display:block;margin:0 auto 10px">
        <rect x="148" y="14" width="24" height="92" fill="#e6ecf2" stroke="#36404d" stroke-width="2.5"/>
        <rect x="122" y="72" width="76" height="78" rx="14" fill="#f7f9fb" stroke="#36404d" stroke-width="2.5"/>
        <rect x="125" y="88" width="70" height="59" rx="11" fill="#3ea4f5" opacity="0.78"/>
        <rect x="198" y="82" width="68" height="22" fill="#e6ecf2" stroke="#36404d" stroke-width="2.5"/>
        <line x1="106" y1="88" x2="106" y2="106" stroke="#e4002b" stroke-width="3"/>
        <text x="64" y="101" text-anchor="middle" fill="#e4002b" font-size="11" font-weight="800">≥ 50 mm</text>
      </svg>`,
      points: [
        'De binnenbuis steekt minimaal 50 mm onder het wateroppervlak in de beker (NEN 3215).',
        'Die 50 mm waterkolom blokkeert rioolgassen vanuit de standleiding.',
        'Ontstaat er sterke onderdruk in een afgedopte standleiding, dan wordt dit water weggezogen en ruik je direct rioollucht!'
      ]
    },
    keerklep_ea: {
      title: 'Controleerbare Keerklep (type EA)',
      svg: `<svg viewBox="0 0 320 150" style="width:100%;max-width:340px;display:block;margin:0 auto 10px">
        <rect x="52" y="54" width="216" height="42" rx="8" fill="#c79a4b" stroke="#36404d" stroke-width="2.5"/>
        <line x1="150" y1="56" x2="150" y2="94" stroke="#36404d" stroke-width="4"/>
        <path d="M 150 75 L 182 62 L 182 88 Z" fill="#00854d"/>
        <circle cx="205" cy="46" r="8" fill="#00854d"/>
        <text x="160" y="122" text-anchor="middle" fill="#36404d" font-size="11.5" font-weight="700">Stroomrichting → (sluit bij terugstroom)</text>
      </svg>`,
      points: [
        'Verplicht direct na de watermeter (NEN 1006): water mag maar één kant op stromen.',
        'Valt de druk in het straatriool/waterleidingnet weg (bijv. door een leidingbreuk buiten), dan klapt de klep direct dicht.',
        'Type EA heeft een controleplug waarmee je jaarlijks kunt testen of de klep nog sluit.'
      ]
    }
  };

  window.openPartCutaway = function (partId) {
    const info = window.PART_CUTAWAYS[partId] || {
      title: 'Praktijkwerking onderdeel',
      svg: '',
      points: [
        'Let bij montage altijd op de stroomrichtingspijl op het huis van het onderdeel.',
        'Monteer afsluiters en beveiligingen bereikbaar zodat onderhoud en controle mogelijk blijven.'
      ]
    };
    const modal = document.getElementById('modalCutaway');
    const body = document.getElementById('cutawayBody');
    const title = document.getElementById('cutawayHeading');
    if (!modal || !body || !title) return;
    title.textContent = info.title;
    body.innerHTML = `
      ${info.svg}
      <ul style="margin:0; padding-left:18px; color:var(--ink); font-size:13.5px; line-height:1.6;">
        ${info.points.map(p => `<li style="margin-bottom:6px;">${p}</li>`).join('')}
      </ul>
    `;
    modal.classList.add('open');
  };

  // --------------------------------------------------------------------------
  // 5. VOLLEDIG SCHERM, GELUID AAN/UIT, VAKMAN-MODUS & VARIANTWISSEL
  // --------------------------------------------------------------------------
  window.toggleMute = function () {
    app.progress.muted = !app.progress.muted;
    saveProgress();
    updateExtraTopbarControls();
    showToast(app.progress.muted ? 'Geluid gedempt (stil in de klas).' : 'Praktijkgeluiden ingeschakeld!');
  };

  window.toggleSkillMode = function () {
    app.progress.skillMode = app.progress.skillMode === 'vakman' ? 'leerling' : 'vakman';
    saveProgress();
    if (app.state) {
      app.state.skillMode = app.progress.skillMode;
      if (app.progress.skillMode === 'vakman') app.state.showHint = false;
    }
    updateExtraTopbarControls();
    if (app.activeJobId) renderWorkbench();
    else renderOverview();
    showToast(app.progress.skillMode === 'vakman'
      ? '🏆 Vakman-modus actief: zonder voorgekauwde hints — verdien de Vakman-badge!'
      : '👷 Leerling-modus actief: met begeleiding en leermeester-tips.');
  };

  window.updateExtraTopbarControls = function () {
    const btnMute = document.getElementById('btnMute');
    if (btnMute) btnMute.textContent = app.progress.muted ? '🔇 Stil' : '🔊 Geluid';
    const btnSkill = document.getElementById('btnSkillMode');
    if (btnSkill) {
      const vak = app.progress.skillMode === 'vakman';
      btnSkill.textContent = vak ? '🏆 Vakman-modus' : '👷 Leerling-modus';
      btnSkill.classList.toggle('btn-primary', vak);
    }
  };

  window.toggleFullscreen3D = function () {
    const target = document.getElementById('viewWorkbench') || document.documentElement;
    if (!document.fullscreenElement && target.requestFullscreen) {
      target.requestFullscreen().catch(() => {
        document.body.classList.toggle('pseudo-fullscreen');
        if (window.House3D) setTimeout(() => window.House3D.setActive(true), 60);
      });
    } else if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    } else {
      document.body.classList.toggle('pseudo-fullscreen');
      if (window.House3D) setTimeout(() => window.House3D.setActive(true), 60);
    }
  };

  window.switchJobVariant = function () {
    const base = JOBS.find(j => j.id === app.activeJobId);
    if (!base || !window.DIAG_VARIANTS[base.id]) return;
    const nextVar = (app.state?.variantIndex || 0) === 0 ? 1 : 0;
    openJob(base.id, nextVar);
    showToast(`Nieuwe storingsvariant geladen (${nextVar === 0 ? 'Scenario A' : 'Scenario B'}) — meet opnieuw!`);
  };
})();
