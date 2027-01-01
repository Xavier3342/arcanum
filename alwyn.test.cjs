const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync(require.resolve('./app.js'), 'utf8');

function openApp(saved = null, random = Math.random) {
  const elements = new Map();
  const events = new Map();
  let hold;
  const storage = new Map(saved ? [['arcanum_dw2_v3_v1', JSON.stringify(saved)]] : []);
  const document = {
    body: {style: {}},
    documentElement: {dataset: {}},
    getElementById(id) {
      if (id.startsWith('drive-')) return null;
      if (!elements.has(id)) elements.set(id, {
        dataset: {}, classList: {add() {}, remove() {}}, addEventListener() {},
      });
      return elements.get(id);
    },
    addEventListener(name, listener) { events.set(name, listener); },
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  const window = {addEventListener() {}, scrollTo() {}, matchMedia: () => ({matches: true}), innerWidth: 390, scrollY: 0};
  const context = {
    document, window, navigator: {}, structuredClone, Math: Object.assign(Object.create(Math), {random}),
    localStorage: {getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value)},
    FormData: class { constructor(node) { return new Map(Object.entries(node.fields)); } },
    setTimeout(fn,ms) {if(ms===450) hold=fn;return ms}, clearTimeout(ms) {if(ms===450) hold=null}, confirm: () => true,
  };
  for (const file of ['./rules-data.js', './reference-data.js', './campaign.js', './word2vec.js']) {
    vm.runInNewContext(fs.readFileSync(require.resolve(file), 'utf8'), context);
  }
  vm.runInNewContext(app.replace(/\}\)\(\);\s*$/, 'window.test = {fresh, normalizeImported, allEntries, mountGraph, graphRing, graphState:()=>({layout:graphLayout,camera:graphCamera})}; })();'), context);
  return {
    ...window.test,
    simulateFullscreen(lock) {
      const viewer = document.getElementById('modal-scrim');
      viewer.requestFullscreen = async () => { document.fullscreenElement = viewer; };
      document.exitFullscreen = async () => { document.fullscreenElement = null; };
      window.screen = {orientation:{lock}};
      return () => document.fullscreenElement === viewer;
    },
    longPress: ()=>hold?.(),
    onAnimation: fn=>{window.animateDice=fn},
    fire: (name,event) => events.get(name)(event),
    state: () => JSON.parse(storage.get('arcanum_dw2_v3_v1')),
    screen: () => document.getElementById('screen').innerHTML,
    element: id => document.getElementById(id),
    swipe({dx, dy, elapsed = 200, scrollDelta = 0, fromInput = false}) {
      const start = {identifier: 1, clientX: 190, clientY: 300};
      const target = {closest: selector => selector.startsWith('.magic-layout') || fromInput};
      events.get('touchstart')({touches: [start], target, timeStamp: 0});
      window.scrollY += scrollDelta;
      const end = {...start, clientX: start.clientX + dx, clientY: start.clientY + dy};
      events.get('touchend')({touches: [], changedTouches: [end], timeStamp: elapsed});
    },
    click(action, extra = {}, fromLibrary = false) {
      const button = {dataset: {action, ...extra}, matches: () => false, closest: () => fromLibrary ? {} : null};
      events.get('click')({preventDefault() {}, target: {closest: () => button}});
    },
    change(selector, values) {
      events.get('change')({target: {matches: candidate => candidate === selector, ...values}});
    },
    input(selector, values) {
      events.get('input')({target: {matches: candidate => candidate === selector, ...values}});
    },
    submit(id, fields, dataset = {}, submitter = null) {
      events.get('submit')({preventDefault() {}, submitter, target: {id, fields, dataset}});
    },
  };
}

const item = (id, name) => ({id, name, quantity: 1, details: '', location: ''});

test('Rules filters the full reference and rolls moves in a separate popup', () => {
  const wizard = openApp().fresh('Test Wizard');
  const app = openApp({characters: [wizard], activeId: wizard.id}, () => 0.5);
  app.click('nav', {screen: 'play'});
  app.click('workspace-section', {section: 'moves'});
  assert.match(app.screen(),/data-section="moves" aria-pressed="true">Rules</);
  const tabs = [...app.screen().matchAll(/data-category="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(tabs, ['All', 'Your moves', 'Class moves', 'Extra moves', 'Bonds', 'Struggles', 'Classes', 'Paths', 'Equipment', 'Keywords', 'GM', 'Table rules']);
  assert.doesNotMatch(app.screen(), /type="search"/);
  const moveResults = () => app.screen().split('id="rules-results"')[1];
  const categories = {
    'Your moves': ['move-defy-danger', 'move-aid-a-pc', 'move-cast-a-spell', 'class-wizard', 'ability-wizard-illusionist-0'],
    'Class moves': ['class-wizard', 'ability-wizard-illusionist-0'],
    'Extra moves': ['move-face-death', 'move-forge-a-bond'], Bonds: ['bond-rivals'],
    Struggles: ['struggle-amnesia'], 'Table rules': ['rules-rolls'],
  };
  for (const [category, ids] of Object.entries(categories)) {
    app.click('rules-category', {category});
    const results = moveResults();
    for (const id of Object.values(categories).flat()) {
      assert.equal(results.includes(`data-id="${id}"`), ids.includes(id), category + ' ' + id);
    }
  }
  app.click('rules-category', {category: 'Equipment'});
  assert.match(app.screen(), /Equipment type/);
  app.change('', {id: 'rules-family', value: 'Artifacts'});
  assert.match(app.element('rules-results').innerHTML, /match.*reference-entry/s);
  app.click('rules-category', {category: 'Class moves'});
  assert.doesNotMatch(app.screen(), /ability-wizard-illusionist-3/);
  app.click('class-move', {path: 'Illusionist', move: 'Mirror Image'});
  assert.match(app.screen(), /ability-wizard-illusionist-3/);
  assert.doesNotMatch(moveResults(), /ability-wizard-illusionist-2|Defy Danger/);
  app.click('reference-open', {id: 'ability-wizard-illusionist-3'});
  assert.match(app.element('modal-title').textContent, /Mirror Image/);
  app.click('close-modal');
  app.click('rules-category', {category: 'Your moves'});
  assert.match(moveResults(), /Defy Danger/);
  assert.match(moveResults(), /ability-wizard-illusionist-3/);
  assert.doesNotMatch(moveResults(), /ability-wizard-illusionist-2/);
  assert.equal([...moveResults().matchAll(/data-id="ability-wizard-illusionist-3"/g)].length, 1);
  const open = id => app.click('reference-open', {id});
  const roll = (id, fields) => app.submit('reference-roll-form', fields, {id});
  for (const id of ['move-aid-a-pc', 'move-make-camp', 'move-comfort-or-support']) {
    open(id);
    assert.doesNotMatch(app.element('modal-content').innerHTML, /reference-roll-form/);
    assert.equal(app.element('modal-roll-open').hidden, true);
  }
  open('move-defy-danger');
  assert.doesNotMatch(app.element('modal-content').innerHTML, /reference-roll-form/);
  assert.equal(app.element('modal-roll-open').hidden, false);
  app.click('reference-roll-open', {id: 'move-defy-danger'});
  assert.match(app.element('modal-content').innerHTML, /reference-roll-form.*Choose a stat/s);
  app.element('modal-content').scrollTop = 80;
  roll('move-defy-danger', {choice: 'DEX', extra: 'normal'});
  assert.equal(app.element('modal-content').scrollTop, 0);
  assert.match(app.element('reference-roll-result').innerHTML, /class="dice-result">9<.*DEX/s);
  const outcome = () => app.element('reference-roll-outcome').innerHTML;
  assert.match(outcome(), /Partial success.*prevail.*escalate/s);
  assert.doesNotMatch(outcome(), /Full success|Miss/);
  app.click('close-modal');
  assert.equal(app.element('modal').dataset.view, '');
  assert.match(app.screen(), /aria-pressed="true"\s+data-action="rules-category" data-category="Your moves"/);
  roll('move-spout-lore', {choice: '3', extra: 'normal'});
  assert.match(app.element('reference-roll-result').innerHTML, /class="dice-result">11<.*2d6 \+3/s);
  roll('move-undertake-a-perilous-journey', {choice: '-1', extra: 'normal'});
  assert.match(app.element('reference-roll-result').innerHTML, /class="dice-result">7</);
  roll('move-cast-a-spell', {source: 'INT', mag: '3', extra: 'normal'});
  assert.equal(app.element('reference-roll-button').disabled, true);
  roll('move-cast-a-spell', {source: 'INT', mag: '2', extra: 'normal'});
  assert.equal(app.element('reference-roll-button').disabled, false);
  assert.match(app.element('reference-roll-result').innerHTML, /Discarded die/);
  assert.match(outcome(), /Full success.*effect comes to fruition/s);
  roll('ability-paladin-inquisitor-2', {extra: 'normal'});
  assert.match(outcome(), /Partial success.*speak or cast spells/s);
  roll('move-trade-blows', {choice: 'STR', extra: 'normal'});
  assert.match(outcome(), /Partial success.*data-action="trade-damage".*fleeting opportunity/s);
  assert.doesNotMatch(outcome(), /After choices have been made/);
  roll('ability-ranger-scout-3', {extra: 'normal'});
  assert.match(outcome(), /Full success.*overcome it flawlessly.*gain 2 Uses/s);
});

test('top bar roller offers each rollable core move and shows its outcome', () => {
  const app = openApp(null, () => 0.5);
  const content = () => app.element('modal-content').innerHTML;
  const outcome = () => app.element('reference-roll-outcome').innerHTML;
  const choose = value => app.change('', {id: 'quick-dice-type', value});
  app.click('quick-roll');
  const choices = content().match(/<select id="quick-dice-type"[^>]*>([\s\S]*?)<\/select>/)[1];
  assert.deepEqual([...choices.matchAll(/<option value="([^"]+)"/g)].map(match => match[1]), [
    'move-cast-a-spell', 'move-trade-blows', 'move-defy-danger', 'move-pull-strings', 'move-sense-motive',
    'move-sneak-past', 'move-spout-lore', 'move-unearth-secrets', 'custom',
  ]);
  choose('move-sneak-past');
  assert.match(app.element('quick-roll-panel-roll').innerHTML, /id="reference-roll-result".*id="quick-dice-type"/s);
  app.element('modal-content').scrollTop = 80;
  app.submit('reference-roll-form', {extra: 'normal'}, {id: 'move-sneak-past'});
  assert.match(app.element('reference-roll-result').innerHTML, /class="dice-result">9<.*DEX/s);
  assert.match(outcome(), /Partial success.*GM chooses.*Someone grows suspicious/s);
  assert.equal(app.element('modal-content').scrollTop, 0);
  choose('move-trade-blows');
  app.submit('reference-roll-form', {choice: 'STR', extra: 'normal'}, {id: 'move-trade-blows'});
  assert.match(outcome(), /Partial success.*fleeting opportunity/s);
  app.click('close-modal');
  app.click('quick-roll');
  assert.match(content(), /Partial success.*fleeting opportunity/s);
});

test('quick roller opens directly on the normal roll',()=>{
  const app = bardApp();
  app.click('quick-roll');
  const html = app.element('modal-content').innerHTML;
  assert.match(html,/quick-dice-type/);
  assert.doesNotMatch(html,/roller-nav|quick-damage|panel-damage/);
});

test('mobile workspace switches preserve spell filters, move lists, and move rolls', () => {
  const app = openApp(null, () => 0.5);
  const selected = name => new RegExp(`data-section="${name}" aria-pressed="true"`);
  app.click('nav', {screen: 'magic'});
  assert.match(app.screen(), selected('spells'));
  app.click('magic-filter', {filter: 'Attack'});
  app.click('workspace-section', {section: 'schools'});
  assert.match(app.screen(), selected('schools'));
  app.click('workspace-section', {section: 'spells'});
  assert.match(app.screen(), /aria-pressed="true"\s+data-action="magic-filter" data-filter="Attack"/);
  assert.doesNotMatch(app.screen(), /View Brief Invisibility/);

  app.click('nav', {screen: 'play'});
  assert.match(app.screen(), selected('roll'));
  const tabs = app.screen().match(/<nav class="workspace-nav play-nav"[\s\S]*?<\/nav>/)[0];
  assert.deepEqual([...tabs.matchAll(/data-section="([^"]+)"/g)].map(tab => tab[1]), ['roll', 'moves']);
  assert.doesNotMatch(app.screen(), /id="play-damage-form"/);
  assert.match(app.screen(), /id="play-roll-result" class="dice-area dice-result-panel"[\s\S]*id="dice-type"/);

  assert.doesNotMatch(app.screen(), /Quick combat tracker|Move reference|Spellcasting checklist/);
  app.submit('play-roll-form', {source: 'INT', mag: '0', extra: 'normal'}, {id: 'move-cast-a-spell'});
  app.click('workspace-section', {section: 'moves'});
  assert.match(app.screen(), selected('moves'));
  assert.match(app.screen(), /Comfort or Support/);

  app.click('quick-status');
  app.click('hp', {delta: '-1'});
  assert.match(app.screen(), selected('moves'));
  assert.equal(app.state().characters[0].hp, 6);
  app.click('close-modal');
  assert.match(app.screen(), /Comfort or Support/);
  app.click('workspace-section', {section: 'roll'});
  assert.match(app.screen(), /class="dice-result">10/);

  app.change('', {id: 'dice-type', value: 'move-sneak-past'});
  app.click('workspace-section', {section: 'moves'});
  assert.match(app.screen(), selected('moves'));
  assert.match(app.screen(), /Comfort or Support/);
  assert.match(app.screen(), /Comfort or Support/);
});

test('mobile swipe switches adjacent sections and ignores vertical scrolling and controls', () => {
  const app = openApp();
  const selected = name => new RegExp(`data-section="${name}" aria-pressed="true"`);
  app.click('nav', {screen: 'play'});
  app.swipe({dx: -128, dy: 10});
  assert.match(app.screen(), selected('moves'));
  app.swipe({dx: -128, dy: 10});
  assert.match(app.screen(), selected('moves'));
  app.swipe({dx: 128, dy: 10});
  assert.match(app.screen(), selected('roll'));
  for (const gesture of [{dx: -90, dy: 140}, {dx: -45, dy: 3}, {dx: -100, dy: 9, scrollDelta: 24},
    {dx: -100, dy: 6, elapsed: 1100}, {dx: -100, dy: 4, fromInput: true}]) app.swipe(gesture);
  assert.match(app.screen(), selected('roll'));
  app.swipe({dx: 115, dy: 18});
  assert.match(app.screen(), selected('roll'));
  app.swipe({dx: 115, dy: 18});
  assert.match(app.screen(), selected('roll'));
  app.click('nav', {screen: 'magic'});
  app.swipe({dx: -105, dy: 12});
  assert.match(app.screen(), selected('schools'));
});

test('quick status updates the active age and backstory stays with its profile', () => {
  const seed = openApp();
  const prodigy = seed.fresh('Alwyn');
  const noble = seed.fresh('Alwyn (Noble)');
  prodigy.backstory = {history: 'Prodigy history', goals: '', events: ''};
  noble.backstory = {history: 'Noble history', goals: '', events: ''};
  const app = openApp({characters: [prodigy, noble], activeId: prodigy.id});
  app.submit('alwyn-form', {'sheet-noble': noble.id});
  assert.match(app.screen(), /Character backstory/);
  assert.match(app.screen(), /Noble history/);
  assert.doesNotMatch(app.screen(), /story-noble-history/);
  app.click('alwyn-edit');
  assert.match(app.element('modal-content').innerHTML, /name="story-noble-history"[^>]*>Noble history/);
  app.submit('alwyn-form', {'story-noble-history': 'Court mage history'});
  assert.match(app.screen(), /Court mage history/);
  assert.match(app.screen(), /Prodigy history/);
  app.click('alwyn-age', {age: 'noble'});
  app.click('nav', {screen: 'notes'});
  assert.doesNotMatch(app.screen(), /Character backstory|Court mage history/);
  app.click('quick-status');
  assert.match(app.element('modal-content').innerHTML, /The Noble/);
  assert.match(app.element('modal-content').innerHTML, /data-action="make-camp"/);
  assert.match(app.element('modal-content').innerHTML, /data-action="renew" data-period="scene"/);
  assert.doesNotMatch(app.element('modal-content').innerHTML, /data-action="reach-limit"/);
  app.click('hp', {delta: '-1'});
  app.click('condition', {condition: 'Insecure', state: 'marked'});
  assert.match(app.element('modal-content').innerHTML, /data-condition="Insecure" data-state="marked" aria-pressed="true"/);
  const saved = app.state().characters[0];
  assert.equal(saved.hp, prodigy.hp - 1);
  assert.equal(saved.alwyn.forms.noble.conditions.Insecure, 'marked');
  assert.equal(saved.conditions.Insecure, 'clear');
  for (const condition of Object.keys(saved.alwyn.forms.noble.conditions)) {
    app.click('condition', {condition, state: 'marked'});
  }
  assert.match(app.element('modal-content').innerHTML, /data-action="reach-limit"/);
  app.click('reach-limit');
  assert.equal(app.element('modal-title').textContent, 'Reach Your Limit');
  app.click('close-modal');
  assert.equal(app.element('modal').dataset.view, '');
});

test('consolidates sheets without losing the Prodigy or either imported age sheet', () => {
  const seed = openApp();
  const kid = seed.fresh('Alwyn (Kid)');
  const noble = seed.fresh('Noble draft');
  const sage = seed.fresh('Sage draft');
  kid.hp = 3;
  kid.spells[0].name = 'Existing spell';
  kid.inventory = [item('same', 'Lantern')];
  noble.spells[0].name = 'Noble spell';
  noble.inventory = [item('same', 'Lantern'), item('noble', 'Compass')];
  sage.spells[0].name = 'Sage spell';
  sage.inventory = [item('same', 'Map')];
  const app = openApp({characters: [kid, noble, sage], activeId: kid.id});
  app.click('alwyn-edit');
  app.submit('alwyn-form', {'sheet-noble': noble.id, 'sheet-sage': sage.id, overview: 'A shared history'});

  const [profile] = app.state().characters;
  assert.equal(app.state().characters.length, 1);
  assert.equal(profile.id, kid.id);
  assert.equal(profile.hp, 3);
  assert.equal(profile.spells[0].name, 'Existing spell');
  assert.ok(profile.spells.some(spell => spell.name === 'Noble spell'));
  assert.ok(profile.spells.some(spell => spell.name === 'Sage spell'));
  assert.equal(profile.alwyn.forms.noble.spells, undefined);
  assert.deepEqual(profile.inventory.map(record => record.name),
    ['Lantern', 'Bejeweled skull cap', 'Adventuring gear', 'Potion of healing', 'Compass', 'Map']);
  assert.match(app.screen(), /A shared history/);
});

test('switching ages shares inventory and wounds while preserving separate builds and notes', () => {
  const seed = openApp();
  const kid = seed.fresh('Alwyn (Kid)');
  const app = openApp({characters: [kid], activeId: kid.id});
  app.submit('alwyn-form', {noble: 'Diplomatic', sage: 'Patient'});
  app.click('alwyn-age', {age: 'noble'});
  assert.match(app.screen(), /Diplomatic/);
  app.click('hp', {delta: '-1'});
  app.click('edit-attributes');
  app.submit('attribute-form', {CHA:'2',INT:'1'});
  app.submit('character-record-form', {...item('', 'Travel cloak'), quantity: '1'}, {key: 'inventory'});
  app.click('alwyn-age', {age: 'sage'});
  assert.match(app.screen(), /Patient/);
  app.click('nav', {screen: 'equipment'});
  assert.match(app.screen(), /Travel cloak/);
  const profile = app.state().characters[0];
  assert.equal(profile.hp, kid.hp - 1);
  assert.equal(profile.stats.CHA, kid.stats.CHA);
  assert.equal(profile.stats.INT, kid.stats.INT - 1);
  assert.equal(profile.alwyn.forms.noble.stats.CHA, 2);
  assert.equal(profile.alwyn.forms.sage.stats.CHA, 0);
  assert.deepEqual(profile.alwyn.forms.sage.prepared, ['Illusion', 'Divination', 'Abjuration']);

  const restored = app.normalizeImported(profile);
  assert.notEqual(restored.id, profile.id);
  assert.equal(restored.alwyn.personality.noble, 'Diplomatic');
  assert.equal(restored.alwyn.forms.noble.stats.CHA, 2);
  assert.equal(restored.inventory[0].name, 'Travel cloak');
});

test('shared journal entries move once into Encyclopedia Notes for every age', () => {
  const kid = openApp().fresh('Alwyn (Kid)');
  kid.journalEntries = [{id:'old',name:'First session',date:'2026-11-01',details:'An existing entry'}];
  const app = openApp({characters:[kid],activeId:kid.id});
  app.submit('alwyn-form',{});
  app.click('nav',{screen:'encyclopedia'});
  app.click('workspace-section',{section:'notes'});
  assert.match(app.screen(),/First session/);
  app.click('alwyn-age',{age:'sage'});
  app.click('nav',{screen:'encyclopedia'});
  assert.match(app.screen(),/First session/);
  const character = app.state().characters[0];
  assert.equal(character.worldNotes[0].body,'2026-11-01\n\nAn existing entry');
  assert.equal(app.normalizeImported(character).worldNotes.length,1);
});

test('spells open details first and the roller applies MAG, penalties, and move outcomes', () => {
  const kid = openApp().fresh('Alwyn (Kid)');
  const spell = kid.spells.find(entry => entry.name === 'Brief Invisibility');
  const app = openApp({characters: [kid], activeId: kid.id}, () => 0.5);
  app.click('nav', {screen: 'magic'});
  assert.match(app.screen(), /aria-label="View Brief Invisibility"/);
  assert.doesNotMatch(app.screen(), /type="search"/);
  app.click('spell-open', {id: spell.id});
  assert.equal(app.element('modal').dataset.view, 'spell-details');
  assert.match(app.element('modal-content').innerHTML, /Cloak \+ Sights and\/or sounds/);
  assert.doesNotMatch(app.element('modal-content').innerHTML, /<form/);
  assert.equal(app.element('modal-roll-open').dataset.action, 'spell-roll-open');
  app.click('spell-roll-open', {id: spell.id});
  assert.equal(app.element('modal').dataset.view, 'spell-roll');
  assert.doesNotMatch(app.element('modal-content').innerHTML, /spell-roll-tab-damage/);
  assert.match(app.element('modal-content').innerHTML, /<select[^>]*name="mag" data-roll-select>[\s\S]*?<option value="0" selected/);
  assert.match(app.element('modal-content').innerHTML, /Normal cast/);

  app.submit('spell-cast-form', {mag: '2', extra: 'normal'}, {id: spell.id});
  assert.match(app.element('cast-result').innerHTML, /Disadvantage/);
  assert.match(app.element('cast-result').innerHTML, /Discarded die/);
  assert.match(app.element('cast-outcome').innerHTML, /Full success.*effect comes to fruition/s);
  app.submit('spell-cast-form', {mag: '3', extra: 'normal'}, {id: spell.id});
  assert.equal(app.element('cast-roll').disabled, true);
  assert.equal(app.element('cast-result').innerHTML, '');
  assert.equal(app.element('cast-outcome').hidden, true);
  app.submit('spell-cast-form', {mag: '', extra: 'normal'}, {id: spell.id});
  assert.match(app.element('cast-summary').innerHTML, /Choose the MAG/);

  app.click('condition', {condition: 'Angry', state: 'marked'});
  app.submit('spell-cast-form', {mag: '0', extra: 'normal'}, {id: spell.id});
  assert.match(app.element('cast-result').innerHTML, /Disadvantage.*Angry/s);
  app.submit('spell-cast-form', {mag: '0', extra: 'advantage'}, {id: spell.id});
  assert.match(app.element('cast-summary').innerHTML, /Normal cast/);
});

test('quick dice rolls independently of the saved morning d3', () => {
  const kid = openApp().fresh('Alwyn (Kid)');
  const app = openApp({characters: [kid], activeId: kid.id}, () => 0.76);
  app.submit('alwyn-form', {});
  app.click('morning-roll');
  assert.match(app.screen(), /3 · The Sage.*Play as the sage/s);
  const state = app.state();
  const restored = openApp(state);
  assert.match(restored.screen(), /3 · The Sage.*Play as the sage/s);
  assert.equal(restored.normalizeImported(state.characters[0]).alwyn.morningRoll, 3);
  app.click('alwyn-age', {age: 'sage'});
  assert.match(app.screen(), /The Sage · Roleplay/);
  app.click('nav', {screen: 'magic'});
  app.click('quick-roll');
  app.change('', {id: 'quick-dice-type', value: 'custom'});
  assert.match(app.element('quick-roll-panel-roll').innerHTML, /id="quick-dice-result" class="dice-area dice-result-panel"[\s\S]*name="count"/);
  app.submit('quick-dice-form', {count: '2', sides: '4', modifier: '-1'});
  const result = app.element('quick-dice-result');
  assert.match(result.innerHTML, /<strong class="dice-result">7<\/strong>.*2d4-1/s);
  assert.equal((result.innerHTML.match(/class="roll-die"/g) || []).length, 2);
  app.change('', {form: {id: 'quick-dice-form', fields: {count: '2', sides: '10', modifier: '-1'}}});
  assert.match(result.innerHTML, /2d10-1/);
  assert.doesNotMatch(result.innerHTML, /class="roll-die"/);
  assert.deepEqual(app.state(), {...state, age: 'sage'});
});

test('closing a spell roller also dismisses its details and expanded Spellbook', () => {
  const seed = openApp();
  const kid = seed.fresh('Alwyn (Kid)');
  const [available, unavailable] = [
    {id: 'old', name: 'Crosswind', verb: 'Minor channel', sub: 'Elemental energies', category: 'Damage', mag: '0'},
    {id: 'locked', name: 'Unprepared spell', verb: 'Modify emotions', sub: 'Sapient beings', category: 'Attack', mag: '0'},
  ];
  kid.spells = [available, unavailable];
  const app = openApp({characters: [kid], activeId: kid.id});
  app.click('nav', {screen: 'magic'});
  assert.match(app.screen(), /Expand spellbook/);
  app.click('magic-filter', {filter: 'Attack'});
  app.change('[data-hide-unavailable]', {checked: true});
  app.click('spell-library');
  assert.equal(app.element('modal-title').textContent, 'Full spellbook');
  assert.match(app.element('modal-content').innerHTML, /View Crosswind/);
  assert.match(app.element('modal-content').innerHTML, /data-filter="Attack"/);
  assert.doesNotMatch(app.element('modal-content').innerHTML, /Unprepared spell/);
  assert.doesNotMatch(app.element('modal-content').innerHTML, /type="search"/);
  app.click('spell-open', {id: available.id}, true);
  app.click('close-modal');
  assert.equal(app.element('modal-title').textContent, 'Full spellbook');
  assert.match(app.element('modal-content').innerHTML, /View Crosswind/);
  assert.doesNotMatch(app.element('modal-content').innerHTML, /Unprepared spell/);
  app.click('spell-open', {id: available.id}, true);
  app.click('spell-roll-open', {id: available.id});
  assert.match(app.element('modal-content').innerHTML, /Roll damage/);
  app.click('close-modal');
  assert.equal(app.element('modal').dataset.view, '');
  assert.equal(app.state().characters[0].spells[0].category, 'Damage');
});

test('a spell can save a damage formula and roll separately from weapon moves', () => {
  const kid = openApp().fresh('Alwyn (Kid)');
  const app = openApp({characters: [kid], activeId: kid.id}, () => 0.5);
  app.submit('spell-form', {
    name: 'Crosswind', verb: 'Minor channel', sub: 'Elemental energies',
    category: 'Attack', mag: '0', effect: 'A gust', note: '', damage: '2D6 + 1',
  });
  const spell = app.state().characters[0].spells[0];
  assert.equal(spell.damage, '2d6+1');
  app.click('spell-open', {id: spell.id});
  assert.match(app.element('modal-content').innerHTML, /A gust/);
  app.click('spell-roll-open', {id: spell.id});
  assert.match(app.element('modal-content').innerHTML, /name="formula" value="2d6\+1"/);
  assert.match(app.element('modal-content').innerHTML, /id="spell-roll-panel-damage" hidden/);
  app.submit('spell-cast-form', {mag: '0', extra: 'normal'}, {id: spell.id});
  app.click('roller-tab', {tab: 'damage'});
  assert.equal(app.element('spell-roll-panel-cast').hidden, true);
  assert.equal(app.element('spell-roll-panel-damage').hidden, false);
  app.submit('spell-damage-form', {formula: spell.damage, mode: 'normal'});
  assert.match(app.element('spell-damage-form-result').innerHTML, /class="dice-result">9</);
  app.click('roller-tab', {tab: 'cast'});
  assert.equal(app.element('spell-roll-panel-cast').hidden, false);
  assert.match(app.element('cast-result').innerHTML, /class="dice-result">10</);
  app.click('close-modal');
  app.click('nav', {screen: 'play'});
  app.change('', {id: 'dice-type', value: 'move-trade-blows'});
  assert.doesNotMatch(app.screen(), /data-action="trade-damage"/);
  app.click('quick-roll');
  assert.doesNotMatch(app.element('modal-content').innerHTML,/quick-damage-form/);
  assert.equal(app.state().characters[0].hp, kid.hp);
});

test('legacy age spellbooks merge once, retaining conflicts and independent conditions', () => {
  const kid = openApp().fresh('Alwyn');
  const noble = structuredClone(kid), sage = structuredClone(kid);
  kid.conditions.Angry = 'marked';
  noble.conditions.Distracted = 'locked';
  noble.spells[0].effect = 'A different version of the same spell';
  kid.alwyn = {name:'Alwyn', forms:{noble, sage}, personality:{}, overview:''};
  const app = openApp({characters:[kid], activeId:kid.id});
  const profile = app.state().characters[0];
  assert.equal(profile.alwyn.schemaVersion, 2);
  assert.equal(profile.spells.length, kid.spells.length + 1);
  assert.equal(new Set(profile.spells.map(spell => spell.id)).size, profile.spells.length);
  assert.equal(profile.alwyn.forms.noble.conditions.Distracted, 'locked');
  assert.equal(profile.alwyn.forms.sage.conditions.Distracted, 'clear');
  assert.equal(profile.alwyn.forms.noble.spells, undefined);
  assert.deepEqual(openApp(app.state()).state(), app.state());
  app.click('spell-delete', {id:profile.spells[0].id});
  assert.equal(openApp(app.state()).state().characters[0].spells.length, profile.spells.length - 1);
});

test('all Alwyn ages share spell edits while schools and forgotten schools remain separate', () => {
  const kid = openApp().fresh('Alwyn');
  const app = openApp({characters:[kid], activeId:kid.id});
  app.submit('alwyn-form', {});
  app.submit('spell-form', {name:'Shared gust',verb:'Minor channel',sub:'Elemental energies',category:'Attack',mag:'0',effect:'A gust',note:'',damage:'1d8'});
  const spell = app.state().characters[0].spells[0];
  app.click('forget', {school:'Evocation'});
  app.click('alwyn-age', {age:'noble'});
  app.click('nav', {screen:'magic'});
  assert.match(app.screen(), /View Shared gust/);
  assert.doesNotMatch(app.screen(), /Forgotten until Make Camp/);
  app.submit('spell-form', {...spell,name:'Shared storm'}, {id:spell.id});
  app.click('alwyn-age', {age:'sage'});
  app.click('nav', {screen:'magic'});
  assert.match(app.screen(), /Shared storm/);
  assert.match(app.screen(), /School unavailable/);
  const profile = app.state().characters[0];
  assert.equal(profile.spells.filter(entry=>entry.id===spell.id).length, 1);
  assert.deepEqual(profile.forgotten, ['Evocation']);
  assert.deepEqual(profile.alwyn.forms.sage.prepared, ['Illusion','Divination','Abjuration']);
  const imported = app.normalizeImported(profile);
  assert.equal(imported.spells[0].name, 'Shared storm');
  assert.deepEqual(imported.alwyn.forms.sage.prepared, profile.alwyn.forms.sage.prepared);
});

test('permanent conditions belong to one age and survive clearing, camp, outburst, and import', () => {
  const kid = openApp().fresh('Alwyn');
  const app = openApp({characters:[kid],activeId:kid.id});
  app.submit('alwyn-form', {});
  app.submit('permanent-conditions-form', {Angry:'on'});
  app.click('condition', {condition:'Angry',state:'clear'});
  app.element('camp-condition').value='Angry';
  app.click('camp-confirm');
  assert.equal(app.state().characters[0].conditions.Angry,'locked');
  app.click('alwyn-age', {age:'noble'});
  app.submit('permanent-conditions-form', {Insecure:'on'});
  app.click('condition',{condition:'Angry',state:'marked'});
  app.element('limit-condition').value='Exhausted';
  app.click('limit-confirm');
  const profile=app.state().characters[0];
  assert.equal(profile.conditions.Angry,'locked');
  assert.equal(profile.alwyn.forms.noble.conditions.Angry,'clear');
  assert.equal(profile.alwyn.forms.noble.conditions.Insecure,'locked');
  assert.equal(profile.alwyn.forms.sage.conditions.Insecure,'clear');
  const imported=app.normalizeImported(profile);
  assert.deepEqual(Array.from(imported.permanentConditions),['Angry']);
  assert.deepEqual(Array.from(imported.alwyn.forms.noble.permanentConditions),['Insecure']);
  app.click('alwyn-age',{age:'prodigy'});
  app.click('nav',{screen:'play'});
  app.submit('play-roll-form', {source: 'INT', mag: '0', extra: 'normal'}, {id: 'move-cast-a-spell'});
  assert.match(app.element('play-roll-result').innerHTML,/Discarded die/);
});

test('spell damage remains available in the spell roller',()=>{
  const kid=openApp().fresh('Alwyn');
  const spell=kid.spells.find(spell=>spell.name==='Arcane Dart');
  const app=openApp({characters:[kid],activeId:kid.id},()=>0.5);
  app.click('spell-open',{id:spell.id});
  app.click('spell-roll-open',{id:spell.id});
  assert.match(app.element('modal-content').innerHTML,/name="formula" value="1d4"/);
  app.submit('spell-damage-form',{formula:'d8+2',mode:'minimum'});
  assert.match(app.element('spell-damage-form-result').innerHTML,/class="dice-result">3</);
  app.submit('spell-damage-form',{formula:'0d6',mode:'normal'});
  assert.match(app.element('spell-damage-form-result').textContent,/Choose the damage dice/);
});

test('dice selectors contain only 1–5 dice and −1 to +5 without option groups', () => {
  const app = openApp(null, () => 0.5);
  const values = select => [...select.matchAll(/<option value="([^"]+)"/g)].map(match => Number(match[1]));
  const check = (html, count, bonus) => {
    const countSelect = html.match(count)[1];
    const bonusSelect = html.match(bonus)[1];
    assert.deepEqual(values(countSelect), [1, 2, 3, 4, 5]);
    assert.deepEqual(values(bonusSelect), [-1, 0, 1, 2, 3, 4, 5]);
    assert.doesNotMatch(bonusSelect, /optgroup/);
  };
  app.click('quick-roll');
  app.change('', {id: 'quick-dice-type', value: 'custom'});
  const quickRoll = app.element('quick-roll-panel-roll').innerHTML;
  check(quickRoll, /<select name="count" data-roll-select>([\s\S]*?)<\/select>/, /<select name="modifier" data-roll-select>([\s\S]*?)<\/select>/);
  const freeSides = quickRoll.match(/<select name="sides" data-roll-select>([\s\S]*?)<\/select>/)[1];
  assert.deepEqual(values(freeSides), [3, 4, 6, 8, 10, 12, 20]);
  app.click('spell-edit');
  check(app.element('modal-content').innerHTML, /<select data-damage-count data-roll-select>([\s\S]*?)<\/select>/, /<select data-damage-modifier data-roll-select>([\s\S]*?)<\/select>/);
  const damageSides = app.element('modal-content').innerHTML.match(/<select data-damage-sides data-roll-select>([\s\S]*?)<\/select>/)[1];
  assert.deepEqual(values(damageSides), [3, 4, 6, 8, 10, 12, 20]);
  app.submit('spell-damage-form', {formula: '6d6', mode: 'normal'});
  assert.match(app.element('spell-damage-form-result').textContent, /Choose up to 5 dice/);
});

test('Play tools and the top bar share move choices, inputs, and outcomes', () => {
  const app = openApp(null, () => 0.5);
  app.click('nav', {screen: 'play'});
  const options = (html, id) => html.match(new RegExp(`<select id="${id}"[^>]*>([\\s\\S]*?)<\\/select>`))[1];
  app.click('quick-roll');
  const content = () => app.element('modal-content').innerHTML;
  const main = options(app.screen(), 'dice-type');
  assert.match(main, /^<option value="move-cast-a-spell"[^>]*>Cast a Spell<\/option><option value="move-trade-blows"/);
  assert.doesNotMatch(main, /value="custom"/);
  assert.equal(options(content(), 'quick-dice-type').split('<option value="custom"')[0], main);
  app.click('close-modal');
  app.change('', {id: 'dice-type', value: 'move-defy-danger'});
  assert.match(app.screen(), /Choose a stat/);
  app.submit('play-roll-form', {choice: 'DEX', extra: 'normal'}, {id: 'move-defy-danger'});
  assert.match(app.element('play-roll-result').innerHTML, /class="dice-result">9</);
  assert.match(app.element('play-roll-outcome').innerHTML, /Partial success.*prevail/s);
  app.click('quick-roll');
  assert.match(content(), /value="DEX" selected>DEX<.*Partial success/s);
  app.change('', {id: 'quick-dice-type', value: 'move-cast-a-spell'});
  app.submit('reference-roll-form', {source: 'INT', mag: '1', extra: 'normal'}, {id: 'move-cast-a-spell'});
  app.click('close-modal');
  assert.match(app.screen(), /name="mag".*value="1" selected>1<.*Full success/s);
  app.click('quick-roll');
  app.change('', {id: 'quick-dice-type', value: 'custom'});
  app.submit('quick-dice-form', {count: '2', sides: '4', modifier: '1'});
  assert.match(app.element('quick-dice-result').innerHTML, /class="dice-result">7</);
  app.click('close-modal');
  assert.match(app.screen(), /name="mag".*value="1" selected>1<.*Full success/s);
  app.click('quick-roll');
  assert.match(content(), /class="dice-result">7</);
});

test('legacy Alwyn gear migrates once and only equipped items grant effects or presets', () => {
  const kid = openApp().fresh('Alwyn · The Kid');
  kid.equipment = ['potion', 'dagger'];
  kid.used.potion = 1;
  kid.inventory = [{...item('existing', 'Potion of healing'), details: 'From the healer'}];
  const app = openApp({characters: [kid], activeId: kid.id}, () => 0.5);
  app.click('nav', {screen: 'equipment'});
  assert.doesNotMatch(app.screen(), /Equipment &amp; focus|Razor dagger/);
  const get = name => app.state().characters[0].inventory.find(item => item.name === name);
  const potion = get('Potion of healing');
  const needles = get('Small acupuncture needles');
  const skull = get('Bejeweled skull cap');
  assert.equal(potion.details, 'From the healer');
  assert.equal(potion.uses, 0);
  assert.equal(potion.maxUses, 1);
  assert.equal(needles.damage, '1d4');
  assert.ok(needles.equipped && needles.weapon);
  assert.equal(skull.bonuses.armor, 1);
  app.submit('character-record-form', {name: 'Charm Bow', equipped: 'true', weapon: 'true',
    damage: '1d8', keywords: 'precise, #far', uses: '3', maxUses: '4', 'bonus-CHA': '2', 'bonus-hp': '2'},
  {key: 'inventory', id: 'charm-bow'});
  app.click('inventory-use', {id: 'charm-bow'});
  assert.equal(get('Charm Bow').uses, 2);
  assert.deepEqual(get('Charm Bow').keywords, ['#precise', '#far']);
  app.click('nav', {screen: 'play'});
  app.click('trade-damage',{total:'8'});
  assert.match(app.element('modal-content').innerHTML, /Small acupuncture needles · 1d4/);
  assert.match(app.element('modal-content').innerHTML, /Charm Bow · 1d8/);
  app.click('close-modal');
  app.change('', {id: 'dice-type', value: 'move-pull-strings'});
  app.submit('play-roll-form', {extra: 'normal'}, {id: 'move-pull-strings'});
  assert.match(app.element('play-roll-result').innerHTML, /class="dice-result">10</);
  app.click('heal-full');
  assert.equal(app.state().characters[0].hp, 9);
  app.submit('character-record-form', {name: 'Charm Bow', equipped: 'false', weapon: 'true',
    damage: '1d8', 'bonus-CHA': '2'}, {key: 'inventory', id: 'charm-bow'});
  app.click('trade-damage',{total:'8'});
  assert.doesNotMatch(app.element('modal-content').innerHTML, /Charm Bow · 1d8/);
  app.click('close-modal');
  app.submit('play-roll-form', {extra: 'normal'}, {id: 'move-pull-strings'});
  assert.match(app.element('play-roll-result').innerHTML, /class="dice-result">8</);
  assert.equal(app.state().characters[0].hp, 7);
  app.click('record-delete', {key: 'inventory', id: skull.id});
  const restored = openApp(app.state());
  assert.doesNotMatch(restored.screen(), /1 Armor/);
  assert.equal(restored.state().characters[0].inventory.filter(item => item.name === potion.name).length, 1);
  assert.ok(!restored.state().characters[0].inventory.some(item => item.name === skull.name));
});

test('Alwyn receives the replacement needles once even if a device had no legacy dagger selected', () => {
  const root = openApp().fresh('Alwyn');
  root.inventoryVersion = 1;
  root.inventory = [item('gear', 'Adventuring gear')];
  root.alwyn = {name:'Alwyn', schemaVersion:2, personality:{}, forms:{}};
  const app = openApp({characters: [root], activeId: root.id});
  const getNeedles = profile => profile.characters[0].inventory.filter(item => item.name === 'Small acupuncture needles');
  const needles = getNeedles(app.state());
  assert.equal(needles.length, 1);
  assert.ok(needles[0].equipped && needles[0].weapon);
  assert.ok(app.state().characters[0].inventory.some(item => item.name === 'Adventuring gear'));
  assert.equal(getNeedles(openApp(app.state()).state()).length, 1);
  app.click('record-delete', {key:'inventory', id:needles[0].id});
  assert.equal(getNeedles(openApp(app.state()).state()).length, 0);
});

test('navigation keeps Play tools second and Equipment directly available on mobile', () => {
  const app=openApp();
  const desktop=app.element('nav-desktop').innerHTML;
  assert.ok(desktop.indexOf('data-screen="play"')<desktop.indexOf('data-screen="magic"'));
  assert.ok(desktop.indexOf('data-screen="equipment"')<desktop.indexOf('data-screen="paths"'));
  const mobile=app.element('nav-mobile').innerHTML;
  assert.deepEqual([...mobile.matchAll(/data-screen="([^"]+)"/g)].map(match=>match[1]),['sheet','play','magic','equipment']);
  const pages = {sheet:'Character sheet', play:'Play tools', magic:'Spellbook', paths:'Paths & growth',
    equipment:'Equipment & inventory', notes:'Relationship & Struggle',
    characters:'Character library', saves:'App & saves'};
  for(const [screen, title] of Object.entries(pages)){
    app.click('nav',{screen});
    assert.equal(app.element('page-title').textContent, title);
    assert.match(app.screen(), /class="card\b/, screen);
    assert.doesNotMatch(app.screen(), /class="(?:pagehead|eyebrow|workspace-intro)"/, screen);
    const stack=[];
    for(const match of app.screen().matchAll(/<(\/?)([a-z][a-z0-9-]*)\b[^>]*>/gi)){
      const tag=match[2].toLowerCase();
      if(['input','img','br','hr','path','circle','rect'].includes(tag)||match[0].endsWith('/>'))continue;
      if(match[1])assert.equal(stack.pop(),tag,screen+' closing '+tag);
      else stack.push(tag);
    }
    assert.equal(stack.length,0,screen+' unclosed tags');
    app.click('quick-roll');
    assert.equal(app.element('modal-title').textContent,'Roll dice');
    app.click('close-modal');
  }
  app.click('nav',{screen:'magic'});
  assert.doesNotMatch(app.screen(),/id="quick-dice-form"/);
  assert.match(app.screen(),/spellbook-scroll/);
  app.click('more-nav');
  const routes = html => [...html.matchAll(/data-screen="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(routes(app.element('nav-mobile').innerHTML), ['sheet','play','magic','equipment']);
  assert.deepEqual(routes(app.element('modal-content').innerHTML), ['encyclopedia','notes','paths','characters','saves']);
  assert.deepEqual(routes(app.element('nav-desktop').innerHTML), ['sheet','play','magic','equipment','encyclopedia','notes','paths','characters','saves']);
});

test('Play Tools lists every class and characters can acquire and retain multiclass Paths', () => {
  const app=openApp();
  app.click('nav', {screen:'play'});
  app.click('workspace-section', {section:'moves'});
  app.click('rules-category', {category: 'Classes'});
  assert.match(app.screen(), /aria-label="Reference categories"/);
  assert.match(app.screen(),/Barbarian/);
  assert.match(app.screen(),/Wizard/);
  app.submit('new-character-form',{name:'Swordsage',className:'Fighter',multiclassPath:'Illusionist'});
  const profile=app.state().characters.find(character=>character.name==='Swordsage');
  assert.equal(profile.hp,10);
  assert.equal(profile.className,'Fighter');
  assert.equal(profile.focus,'');
  assert.deepEqual(profile.paths,['Illusionist']);
  app.click('class-path',{path:'Fighter::bulwark'});
  app.click('class-move',{path:'Fighter::bulwark',move:'Fighter::bulwark::armiger'});
  const restored=app.normalizeImported(app.state().characters.find(character=>character.id===profile.id));
  assert.deepEqual(restored.paths,['Illusionist','Fighter::bulwark']);
  assert.deepEqual(restored.moves,['Fighter::bulwark::armiger']);
  app.click('nav', {screen:'play'});
  app.click('workspace-section', {section:'moves'});
  app.click('rules-category', {category:'Class moves'});
  const results = () => app.screen().split('id="rules-results"')[1];
  for (const id of ['class-fighter', 'ability-wizard-illusionist-0', 'ability-fighter-bulwark-0', 'ability-fighter-bulwark-1']) {
    assert.ok(results().includes(`data-id="${id}"`), id);
  }
  assert.doesNotMatch(results(), /data-id="(?:class-wizard|ability-fighter-bulwark-2|move-defy-danger)"/);
  app.click('rules-category', {category:'Your moves'});
  for (const id of ['class-fighter', 'ability-wizard-illusionist-0', 'ability-fighter-bulwark-0', 'ability-fighter-bulwark-1', 'move-defy-danger']) {
    assert.ok(results().includes(`data-id="${id}"`), id);
  }
  assert.doesNotMatch(results(), /data-id="(?:class-wizard|ability-fighter-bulwark-2)"/);
  app.click('class-path',{path:'Fighter::bulwark'});
  assert.doesNotMatch(results(), /data-id="ability-fighter-bulwark-/);
  assert.deepEqual(app.state().characters.find(character=>character.id===profile.id).moves,[]);
});

test('starting choices create editable inventory records for multiple classes', () => {
  const app = openApp();
  app.submit('new-character-form', {name:'Quartermaster', className:'Fighter',
    'starter-main':'starter:Fighter:Yew longbow', 'starter-first':'starter:Fighter:Medicine',
    'starter-second':'starter:Fighter:Medicine'});
  const {inventory} = app.state().characters.find(character => character.name === 'Quartermaster');
  assert.deepEqual(inventory.map(item => item.name), ['Yew longbow', 'Medicine']);
  assert.equal(inventory[0].damage, '1d6');
  assert.equal(inventory[0].equipped, true);
  assert.equal(inventory[1].uses, 2);
});

test('reference dialogs show complete move outcomes, Path abilities, and keywords', () => {
  const app = openApp();
  app.click('nav', {screen:'play'});
  app.click('workspace-section', {section:'moves'});
  assert.doesNotMatch(app.screen(), /data-category="Magic"/);
  assert.match(app.screen(), /data-id="move-trade-blows" aria-haspopup="dialog"/);
  app.click('reference-open', {id:'move-trade-blows'});
  const dialog = () => app.element('modal-content').innerHTML;
  assert.match(dialog(), /10\+ · Full success/);
  assert.match(dialog(), /7-9 · Partial success/);
  assert.match(dialog(), /6- · Miss/);
  assert.match(dialog(), /You inflict max dmg/);
  assert.match(dialog(), /After choices have been made/);
  app.click('reference-open', {id:'path-wizard-illusionist'});
  assert.match(dialog(), /Mirror Image/);
  app.click('reference-open', {id:'ability-wizard-illusionist-3'});
  assert.equal(app.element('modal-title').textContent, 'Mirror Image');
  assert.match(dialog(), /mark a Condition/i);
  app.click('reference-open', {id:'tag-piercing'});
  assert.match(dialog(), /ignores armor and shield protection/i);
});

test('equipment catalog adds editable records with dice, uses, armor, and tags', () => {
  const app = openApp();
  app.click('nav', {screen:'play'});
  app.click('workspace-section', {section:'moves'});
  app.click('rules-category', {category:'Equipment'});
  app.change('', {id:'rules-family', value:'Artifacts'});
  assert.match(app.element('rules-results').innerHTML, /Lazurite Dragon Orb/);
  assert.doesNotMatch(app.element('rules-results').innerHTML, /Alchemy jug/);
  app.click('reference-open', {id:'starting-ancestral-longsword'});
  assert.match(app.element('modal-content').innerHTML, /Add to inventory/);
  app.click('reference-add-item', {id:'starting-ancestral-longsword'});
  app.click('reference-add-item', {id:'gear-medium-armor'});
  app.click('reference-add-item', {id:'magic-item-potion-of-flying'});
  const inventory = app.state().characters[0].inventory;
  assert.deepEqual(inventory.slice(0, 4).map(item => item.name), ['Potion of flying','Medium armor','Ancestral longsword','Shield']);
  assert.equal(inventory[0].uses, 1);
  assert.equal(inventory[1].bonuses.armor, 2);
  assert.equal(inventory[2].damage, '1d6');
  assert.deepEqual(inventory[2].keywords, ['#close']);
  assert.ok(!inventory[2].equipped);
  assert.equal(inventory[3].uses, 1);
});

test('Amnesia tracking saves across Alwyn’s ages, reloads, and imports', () => {
  const kid = openApp().fresh('Alwyn');
  const app = openApp({characters:[kid],activeId:kid.id});
  app.submit('alwyn-form', {});
  app.click('nav', {screen:'notes'});
  assert.doesNotMatch(app.screen(), /Shared journal/);
  assert.doesNotMatch(app.screen(), /Struggle · Amnesia/);
  app.swipe({dx:-105, dy:8});
  assert.match(app.screen(), /Struggle · Amnesia/);
  assert.match(app.screen(), /Memories 0 \/ 5/);
  assert.match(app.screen(), /mark 1 XP and the GM advances a Threat/);
  app.click('edit-struggle');
  assert.match(app.element('modal-content').innerHTML, /Shards used this session/);
  app.submit('struggle-form', {progress:'2', used:'on', prompts:'A ruined tower', notes:'Remembered the key'});
  app.click('alwyn-age', {age:'sage'});
  assert.match(app.screen(), /Memories 2 \/ 5/);
  assert.match(app.screen(), /Remembered the key/);
  const state = app.state();
  const restored = openApp(state);
  restored.click('nav', {screen:'notes'});
  restored.click('workspace-section', {section:'struggle'});
  assert.match(restored.screen(), /Shards used this session/);
  assert.equal(restored.normalizeImported(state.characters[0]).struggle.progress, 2);
});

test('reference pop-ups format move choices and show advancement picks by level', () => {
  const app = openApp();
  const dialog = () => app.element('modal-content').innerHTML;
  app.click('reference-open', {id:'move-defy-danger'});
  assert.match(dialog(), /<ul class="reference-list"><li>\+STR if you power through/);
  assert.match(dialog(), /Partial success<\/h3>[\s\S]*?<li>The effort drains or rattles you/);
  app.click('reference-open', {id:'move-comfort-or-support'});
  assert.match(dialog(), /<li>Did you explore, change, or reaffirm/);
  assert.match(dialog(), /<p>For each [“"]Yes/);
  app.click('reference-open', {id:'class-wizard'});
  assert.match(dialog(), /Level 5\+<\/h4>/);
  assert.match(dialog(), /Gain a Path Move<\/span><span class="pill">8 picks/);
  assert.match(dialog(), /Level 10\+<\/h4>/);
  assert.match(dialog(), /Change your Class/);
});

test('shopping lives under GM and starter items share standard equipment filters', () => {
  const app = openApp();
  app.click('nav', {screen:'play'});
  app.click('workspace-section', {section:'moves'});
  app.click('rules-category', {category:'Equipment'});
  assert.doesNotMatch(app.screen(), /<option value="Starting gear"/);
  assert.doesNotMatch(app.screen(), /Treasure, Wealth and purchases/);
  app.change('', {id:'rules-family', value:'Weapons'});
  const results = () => app.element('rules-results').innerHTML;
  assert.match(results(), /Ancestral longsword/);
  assert.match(results(), /Razor dagger/);
  assert.doesNotMatch(results(), /Bejeweled skull cap/);
  app.change('', {id:'rules-family', value:'Armor'});
  assert.match(results(), /Bejeweled skull cap/);
  assert.match(results(), /Light armor/);
  app.click('rules-category', {category:'GM'});
  assert.match(app.screen(), /Treasure, Wealth and purchases/);
});

test('inventory refills limited items and shows all their keyword definitions', () => {
  const app = openApp();
  app.click('nav', {screen:'equipment'});
  const potionRow = app.screen().match(/data-id="starter-potion" aria-label="View Potion of healing"[^>]*>([\s\S]*?)<\/button>/)[1];
  assert.match(potionRow, /Qty 1/);
  assert.match(potionRow, /1\/1 uses/);
  app.click('inventory-open', {id:'starter-potion'});
  assert.match(app.element('modal-content').innerHTML, /1\/1 uses/);
  app.click('inventory-use', {id:'starter-potion'});
  assert.equal(app.state().characters[0].inventory.find(item => item.id === 'starter-potion').uses, 0);
  assert.equal(app.element('inventory-row-uses-starter-potion').textContent, '0/1 uses');
  app.click('inventory-refill', {id:'starter-potion'});
  assert.equal(app.state().characters[0].inventory.find(item => item.id === 'starter-potion').uses, 1);
  assert.equal(app.element('inventory-row-uses-starter-potion').textContent, '1/1 uses');
  app.click('reference-add-item', {id:'starting-razor-dagger'});
  const dagger = app.state().characters[0].inventory.find(item => item.name === 'Razor dagger');
  app.click('nav', {screen:'equipment'});
  assert.match(app.screen(), /aria-label="View Razor dagger"/);
  assert.match(app.screen(), /aria-label="Edit Razor dagger"/);
  assert.doesNotMatch(app.screen(), /inventory-refill/);
  assert.doesNotMatch(app.screen(), /aria-label="Use one charge of Razor dagger"/);
  assert.match(app.screen(), /<span class="inventory-keyword">#piercing<\/span>/);
  assert.doesNotMatch(app.screen(), /class="small muted">[^<]*#piercing/);
  app.click('inventory-open', {id:dagger.id});
  const dialog = app.element('modal-content').innerHTML;
  assert.equal(app.element('modal-title').textContent, 'Razor dagger');
  assert.match(dialog, /<dt>Damage<\/dt><dd>1d4/);
  for (const word of dagger.keywords) assert.ok(dialog.includes('<h3>' + word + '</h3>'), word);
  assert.match(dialog, /ignores armor and shield protection/i);
});

test('mobile age selector changes Alwyn view and the journal renders only the selected tab', () => {
  const app = openApp();
  app.submit('alwyn-form', {});
  const picker = app.element('mobile-age-picker');
  assert.equal(picker.hidden, false);
  assert.match(picker.innerHTML, /value="overview" selected/);
  app.change('', {id:'mobile-age-picker', value:'sage'});
  assert.equal(app.state().age, 'sage');
  assert.match(picker.innerHTML, /value="sage" selected/);
  app.click('nav', {screen:'notes'});
  assert.match(app.screen(), /No relationships yet/);
  assert.doesNotMatch(app.screen(),/data-section="bonds"/);
  assert.match(app.screen(), /No active bonds/);
  assert.doesNotMatch(app.screen(), /Champions|Add debt/);
  assert.doesNotMatch(app.screen(), /Shared campaign journal/);
  app.change('', {id:'mobile-age-picker', value:'overview'});
  assert.match(picker.innerHTML, /value="overview" selected/);
  assert.equal(app.element('page-title').textContent, 'Alwyn overview');
});


test('Equipment separates inventory and the Treasure Track without duplicate headings', () => {
  const character = openApp().fresh('Test character');
  character.inventory = [item('gem', 'Kept in inventory')];
  character.inventoryVersion = 2;
  const ui = openApp({characters: [character], activeId: character.id});
  ui.click('nav', {screen: 'equipment'});
  assert.match(ui.screen(), /data-section="inventory" aria-pressed="true">Inventory/);
  assert.match(ui.screen(), /data-section="treasure" aria-pressed="false">Treasure Track/);
  assert.doesNotMatch(ui.screen(), /Shared inventory|<h2>Inventory<\/h2>/);
  assert.match(ui.screen(), /Kept in inventory|Add item/);
  ui.click('workspace-section', {section: 'treasure'});
  assert.match(ui.screen(), /data-section="treasure" aria-pressed="true">Treasure Track/);
  assert.doesNotMatch(ui.screen(), /<h[1-6]>Treasure Track<\/h[1-6]>/);
  assert.match(ui.screen(), /Current Wealth/);
  assert.equal((ui.screen().match(/class="treasure-box(?: filled)?"/g) || []).length, 40);
  assert.equal((ui.screen().match(/class="treasure-box filled"/g) || []).length, 4);
  assert.doesNotMatch(ui.screen(), /Kept in inventory|Add item/);
  ui.click('reference-open', {id: 'rules-wealth'});
  assert.equal(ui.element('modal-title').textContent, 'Treasure, Wealth and purchases');
  ui.click('workspace-section', {section: 'inventory'});
  assert.match(ui.screen(), /Kept in inventory/);
});

test('Treasure Track promotes, drops a tier on spending, and saves across reload and import', () => {
  const c = openApp().fresh('New character');
  const ui = openApp({characters: [c], activeId: c.id});
  ui.click('nav', {screen: 'equipment'});
  ui.click('workspace-section', {section: 'treasure'});
  const tick = (delta) => ui.click('treasure-step', {delta: String(delta)});
  for (let i = 0; i < 5; i++) tick(1);
  assert.match(ui.screen(), /5 of 6 marks toward Modest/);
  tick(1);
  assert.match(ui.screen(), /<strong>Modest<\/strong>\s*<span class="small muted">0 of 8 marks toward Comfortable/);
  assert.deepEqual([ui.state().characters[0].wealth, ui.state().characters[0].treasure], ['Modest', 0]);
  tick(-1);
  assert.match(ui.screen(), /5 of 6 marks toward Modest/);
  const saved = ui.state();
  const reloaded = openApp(saved);
  reloaded.click('nav', {screen: 'equipment'});
  reloaded.click('workspace-section', {section: 'treasure'});
  assert.match(reloaded.screen(), /5 of 6 marks toward Modest/);
  const imported = ui.normalizeImported(saved.characters[0]);
  assert.deepEqual([imported.wealth, imported.treasure], ['Poor', 5]);
});

test('Treasure Track respects both limits and preserves established legacy standing', () => {
  const legacy = openApp().fresh('Established character');
  legacy.wealth = 'Rich';
  legacy.treasure = 11;
  const ui = openApp({characters: [legacy], activeId: legacy.id});
  ui.click('nav', {screen: 'equipment'});
  ui.click('workspace-section', {section: 'treasure'});
  assert.match(ui.screen(), /11 of 12 marks toward Aristocratic/);
  assert.match(ui.screen(), /class="xp-progress" max="12" value="11"/);
  ui.click('treasure-step', {delta: '1'});
  ui.click('treasure-step', {delta: '1'});
  assert.deepEqual([ui.state().characters[0].wealth, ui.state().characters[0].treasure], ['Aristocratic', 0]);
  assert.match(ui.screen(), /aria-label="Mark one Treasure" disabled/);
  for (let i = 0; i < 42; i++) ui.click('treasure-step', {delta: '-1'});
  assert.deepEqual([ui.state().characters[0].wealth, ui.state().characters[0].treasure], ['Broke', 0]);
  assert.match(ui.screen(), /aria-label="Remove one Treasure" disabled/);
  const invalid = ui.normalizeImported({...legacy, wealth: 'unrecognized', treasure: -6});
  assert.deepEqual([invalid.wealth, invalid.treasure], ['Poor', 0]);
});

test('Alwyn shares one Treasure Track between ages while other characters remain independent', () => {
  const alwyn = openApp().fresh('Alwyn'), other = openApp().fresh('Companion');
  alwyn.alwyn = {schemaVersion: 2, name: 'Alwyn', personality: {}, forms: {noble: {...alwyn}, sage: {...alwyn}}};
  const ui = openApp({characters: [alwyn, other], activeId: alwyn.id});
  ui.click('nav', {screen: 'equipment'});
  ui.click('workspace-section', {section: 'treasure'});
  ui.click('treasure-step', {delta: '1'});
  ui.click('alwyn-age', {age: 'sage'});
  assert.match(ui.screen(), /1 of 6 marks toward Modest/);
  ui.click('treasure-step', {delta: '1'});
  ui.click('alwyn-age', {age: 'noble'});
  assert.match(ui.screen(), /2 of 6 marks toward Modest/);
  ui.click('character-switch', {id: other.id});
  ui.click('nav', {screen: 'equipment'});
  assert.match(ui.screen(), /0 of 6 marks toward Modest/);
  assert.equal(ui.state().characters[0].treasure, 2);
});

test('Browse Struggles opens the matching reference category in Play Tools', () => {
  const app = openApp();
  app.click('nav', {screen:'notes'});
  app.click('workspace-section', {section:'struggle'});
  assert.match(app.screen(), /Browse Struggles/);
  app.click('journal-struggles');
  assert.equal(app.element('page-title').textContent, 'Play tools');
  assert.match(app.screen(), /aria-pressed="true"\s+data-action="rules-category" data-category="Struggles"/);
  assert.match(app.screen(), /Amnesia/);
});

function bardApp(str = 1, dex = 2) {
  const c = openApp().fresh('Vykk');
  Object.assign(c, {className:'Bard', spells:[], paths:['Bard::diplomat'],
    moves:['Bard::diplomat::countercharm'], stats:{STR:str, DEX:dex, INT:0, CHA:2, WIS:0},
    inventoryVersion:2, inventory:[
      {id:'cane', name:'Sword cane', equipped:true, weapon:true, damage:'1d8+1'},
      {id:'samples', name:'Samples', maxUses:2, uses:2, description:'Private performance notes'},
    ]});
  return openApp({activeId:c.id, characters:[c]}, () => 0.5);
}

test('a noncaster can use both popup-only rolls without replacing the main move',()=>{
  const app=bardApp();
  app.click('nav',{screen:'play'});
  app.change('',{id:'dice-type',value:'move-defy-danger'});
  const picker=()=>app.screen().match(/<select id="dice-type"[^>]*>([\s\S]*?)<\/select>/)[1];
  assert.match(picker(), /^<option value="move-trade-blows"/);
  assert.doesNotMatch(picker(), /move-cast-a-spell|value="custom"/);
  app.click('quick-roll');
  const html=app.element('modal-content').innerHTML;
  assert.match(html, /id="quick-dice-type"[^>]*><option value="move-trade-blows"/);
  assert.match(html,/move-cast-a-spell/);
  assert.match(html,/value="custom"/);
  app.change('',{id:'quick-dice-type',value:'move-cast-a-spell'});
  app.submit('reference-roll-form',{source:'INT',mag:'0',extra:'normal'},{id:'move-cast-a-spell'});
  app.click('close-modal');
  app.click('nav',{screen:'play'});
  assert.match(picker(), /value="move-defy-danger" selected/);
  assert.doesNotMatch(app.screen(),/name="mag"|id="quick-dice-form"/);
  app.click('class-path',{path:'Bard::dabbler'});
  app.click('class-move',{path:'Bard::dabbler',move:'Bard::dabbler::a-kind-of-magic'});
  assert.match(picker(), /^<option value="move-cast-a-spell"[^>]*>Cast a Spell<\/option><option value="move-trade-blows"/);
  assert.match(picker(), /value="move-defy-danger" selected/);
});

test('noncasters start on Trade Blows and gain Spellbook from actual magic access', () => {
  for (const [str,dex,value] of [[1,2,'DEX'],[2,0,'STR'],[1,1,'']]) {
    const app = bardApp(str,dex);
    app.click('nav',{screen:'play'});
    assert.match(app.screen(), /value="move-trade-blows" selected/);
    assert.ok(app.screen().includes('value="' + value + '" selected'));
    for (const id of ['nav-desktop','nav-mobile']) assert.doesNotMatch(app.element(id).innerHTML,/Spellbook/);
    app.click('class-path',{path:'Bard::dabbler'});
    assert.doesNotMatch(app.element('nav-mobile').innerHTML,/Spellbook/);
    app.click('class-move',{path:'Bard::dabbler',move:'Bard::dabbler::a-kind-of-magic'});
    assert.match(app.element('nav-mobile').innerHTML,/Spellbook/);
  }
});

test('Trade Blows rolls immediately and only offers maximum on 10+',()=>{
  const app=bardApp();
  for (const total of [6,7,9,10,12]) {
    app.click('trade-damage',{total:String(total)});
    const html=app.element('modal-content').innerHTML;
    assert.doesNotMatch(html,/Outcome choice|name="outcome"|id="exchange-roll" disabled/);
    assert.equal(html.includes('Max Damage'),total>=10);
    assert.match(html,/value="cane" selected>Sword cane · 1d8\+1/);
    app.submit('exchange',{weapon:'cane'},{total});
    assert.match(app.element('exchange-result').innerHTML,/class="dice-result">6</);
    app.submit('exchange',{weapon:'cane'},{total},{value:'maximum'});
    const result=app.element('exchange-result').innerHTML;
    if(total>=10) assert.match(result,/class="dice-result">9<.*Maximum/s);
    else assert.match(result,/trade-placeholder/);
  }
});

test('Trade Blows supports the same custom dice controls and excludes unequipped weapons', () => {
  const app=bardApp();
  app.submit('character-record-form',{name:'Stowed blade',equipped:'false',weapon:'true',damage:'1d12'},
    {key:'inventory',id:'stowed'});
  app.click('trade-damage',{total:'10'});
  const html=app.element('modal-content').innerHTML;
  assert.doesNotMatch(html,/Stowed blade/);
  assert.match(html,/name="count" data-roll-select/);
  assert.match(html,/name="sides" data-roll-select/);
  assert.match(html,/name="modifier" data-roll-select/);
  app.submit('exchange',{weapon:'custom',count:'2',sides:'8',modifier:'3'},{total:'10'},{value:'maximum'});
  assert.match(app.element('exchange-result').innerHTML,/class="dice-result">19<\/strong>/);
  app.submit('exchange',{weapon:'custom',count:'0',sides:'8',modifier:'3'},{total:'10'});
  assert.match(app.element('exchange-result').innerHTML,/trade-placeholder/);
  assert.equal(app.element('exchange-roll').disabled,true);
  app.submit('character-record-form',{name:'Sword cane',equipped:'false',weapon:'true',damage:'1d8+1'},
    {key:'inventory',id:'cane'});
  app.click('trade-damage',{total:'10'});
  assert.match(app.element('modal-content').innerHTML,/value="custom" selected>Custom dice/);
  assert.doesNotMatch(app.element('modal-content').innerHTML,/id="trade-custom" hidden/);
});

test('Trade Blows result opens damage, omits the follow-up line and clears when fields change', () => {
  const app=bardApp();
  app.click('nav',{screen:'play'});
  assert.match(app.screen(),/value="DEX" selected>DEX<\/option>/);
  assert.doesNotMatch(app.screen(),/ranged or precise|STR · melee/);
  assert.doesNotMatch(app.screen(),/data-action="trade-damage"/);
  app.submit('play-roll-form',{choice:'DEX',extra:'normal'},{id:'move-trade-blows'});
  const outcome = () => app.element('play-roll-outcome');
  assert.equal(outcome().hidden,false);
  assert.match(outcome().innerHTML,/reference-outcome hit.*data-action="trade-damage" data-total="10"/s);
  assert.doesNotMatch(outcome().innerHTML,/After choices have been made/);
  app.click('trade-damage',{total:'10'});
  assert.equal(app.element('modal').dataset.view,'exchange');
  app.click('close-modal');
  app.click('nav',{screen:'sheet'});
  app.click('nav',{screen:'play'});
  assert.match(app.screen(),/id="play-roll-outcome".*data-action="trade-damage" data-total="10"/s);
  app.change('',{form:{id:'play-roll-form',dataset:{id:'move-trade-blows'},fields:{choice:'STR',extra:'normal'}}});
  assert.equal(outcome().hidden,true);
  assert.equal(outcome().innerHTML,'');
});

test('Limited uses persist across Rules and reload, with separate reset periods', () => {
  let app = bardApp();
  app.click('nav',{screen:'play'});
  app.click('workspace-section',{section:'moves'});
  app.click('rules-category',{category:'Class moves'});
  assert.match(app.screen(),/Countercharm/);
  app.click('reference-open',{id:'ability-bard-diplomat-2'});
  app.click('limit-use',{key:'ability-bard-diplomat-2:0'});
  app.click('reference-open',{id:'move-comfort-or-support'});
  app.click('limit-use',{key:'move-comfort-or-support:0'});
  app.click('inventory-use',{id:'samples'});
  app = openApp(app.state());
  app.click('nav',{screen:'play'});
  app.click('workspace-section',{section:'moves'});
  app.click('rules-category',{category:'Your moves'});
  assert.doesNotMatch(app.screen(), /uses-badge|limit-counter/);
  assert.match(app.screen(), /Countercharm/);
  app.click('reference-open',{id:'ability-bard-diplomat-2'});
  assert.match(app.element('modal-content').innerHTML,/0\/1 · scene/);
  app.click('close-modal');
  app.click('reference-open',{id:'move-comfort-or-support'});
  assert.match(app.element('modal-content').innerHTML,/0\/1 · session/);
  app.click('close-modal');
  app.click('quick-status');
  assert.match(app.element('modal-content').innerHTML,/Next scene/);
  assert.doesNotMatch(app.element('modal-content').innerHTML,/Permanent conditions/);
  app.click('renew',{period:'scene'});
  const c = () => app.state().characters[0];
  assert.equal(c().spent['ability-bard-diplomat-2:0'],0);
  assert.equal(c().spent['move-comfort-or-support:0'],1);
  app.click('close-modal');
  app.click('nav',{screen:'sheet'});
  assert.match(app.screen(),/New session/);
  app.click('renew',{period:'session'});
  assert.equal(c().spent['move-comfort-or-support:0'],0);
  assert.equal(c().inventory[1].uses,1);
  app.click('nav',{screen:'equipment'});
  assert.doesNotMatch(app.screen(),/Private performance/);
  app.click('inventory-open',{id:'samples'});
  assert.match(app.element('modal-content').innerHTML,/Private performance/);
  assert.equal(app.normalizeImported(c()).inventory[1].description,'Private performance notes');
});

test('class paths have a single-path filter and retain multiclass choices', () => {
  const app = bardApp();
  app.click('nav',{screen:'paths'});
  assert.doesNotMatch(app.screen(),/Berserker|Build plan|Advancement history/);
  app.change('',{id:'single-path-filter',value:'Bard::diplomat'});
  assert.match(app.screen(),/Countercharm/);
  assert.doesNotMatch(app.screen(),/A Kind of Magic|Style Is Everything/);
  app.click('path-class',{class:'Barbarian'});
  assert.match(app.screen(),/Berserker/);
  assert.doesNotMatch(app.screen(),/Countercharm/);
});

test('equipment search intersects family and leaves other references alone', () => {
  const app = bardApp();
  app.click('nav',{screen:'play'});
  app.click('workspace-section',{section:'moves'});
  app.click('rules-category',{category:'Equipment'});
  app.input('',{id:'equipment-search',value:'dagger'});
  const results = () => app.element('rules-results').innerHTML;
  assert.match(results(),/>Dagger</);
  assert.doesNotMatch(results(),/Adventuring gear/);
  app.change('',{id:'rules-family',value:'Armor'});
  assert.doesNotMatch(results(),/>Dagger</);
  app.click('rules-category',{category:'Your moves'});
  assert.doesNotMatch(app.screen(),/id="equipment-search"/);
});

test('item descriptions and scene refills survive edits and reloads', () => {
  const app = bardApp();
  app.submit('character-record-form',{name:'Samples', details:'Public', description:'Secret', maxUses:'2', uses:'1', refresh:'scene'}, {key:'inventory',id:'samples'});
  const restored = openApp(app.state());
  restored.click('nav',{screen:'equipment'});
  assert.match(restored.screen(),/Public/);
  assert.doesNotMatch(restored.screen(),/Secret/);
  restored.click('renew',{period:'scene'});
  const item = restored.state().characters[0].inventory.find(i => i.id === 'samples');
  assert.equal(item.uses,2);
  assert.equal(item.description,'Secret');
});

test('advancement tracking respects level gates, cumulative quotas, and saved history', () => {
  let app = bardApp();
  const record = (level,kind,detail) => app.submit('advancement-form',{kind,detail},{level:String(level)});
  const c = () => app.state().characters[0];
  app.click('nav',{screen:'paths'});
  app.click('growth-section',{section:'advancements'});
  assert.match(app.screen(),/0\/1 level-up choices recorded/);
  app.click('advancement-edit',{level:'2'});
  assert.match(app.element('modal-content').innerHTML,/value="multiclass"\s+disabled/);
  record(2,'multiclass','Illusionist');
  assert.equal(c().levelChoices,undefined);
  record(2,'stat2','DEX');
  assert.equal(c().levelChoices[2].detail,'DEX');
  assert.equal(c().stats.DEX,2);
  assert.match(app.screen(),/1\/1 level-up choices recorded/);
  app.submit('level-form',{level:'3'});
  record(3,'stat2','CHA');
  app.submit('level-form',{level:'4'});
  record(4,'stat2','STR');
  assert.equal(c().levelChoices[4],undefined);
  record(4,'path','Diplomat');
  app.submit('level-form',{level:'5'});
  record(5,'stat2','STR');
  assert.equal(c().levelChoices[5].detail,'STR');
  app = openApp(app.state());
  app.click('nav',{screen:'paths'});
  app.click('growth-section',{section:'advancements'});
  assert.match(app.screen(),/4\/4 level-up choices recorded/);
  assert.deepEqual(app.normalizeImported(c()).levelChoices,c().levelChoices);
  app.click('advancement-edit',{level:'4'});
  record(4,'stat2','STR');
  assert.equal(c().levelChoices[4].kind,'path');
  app.click('advancement-clear',{level:'3'});
  assert.equal(c().levelChoices[3],undefined);
});

test('sheet hides profile sections but keeps saved information and session reset', () => {
  const c = openApp().fresh('Test');
  Object.assign(c,{pronouns:'they/them',player:'Test user',backstory:{history:'Hidden history'},origins:{background:'Hidden origin'}});
  const app = openApp({activeId:c.id,characters:[c]});
  assert.doesNotMatch(app.screen(),/Pronouns|Player name|Character backstory|Character background|Hidden history|Hidden origin/);
  assert.match(app.screen(),/New session/);
  assert.equal(app.state().characters[0].backstory.history,'Hidden history');
});

test('leveling up opens the advancement record with the new level', () => {
  const c = openApp().fresh('Test');
  c.xp = 5;
  const app = openApp({activeId:c.id,characters:[c]});
  app.click('level-up');
  assert.equal(app.state().characters[0].level,3);
  assert.match(app.element('modal-content').innerHTML,/data-level="3"/);
});

test('Ledger keeps debts separate by direction, with settlement, import and deletion', () => {
  let app = openApp(bardApp().state());
  const open = () => {
    app.click('nav', {screen:'notes'});
    app.click('workspace-section', {section:'relationships'});
    assert.match(app.screen(), /Add relationship.*Bonds/s);
    assert.doesNotMatch(app.screen(), /Add debt|data-section="bonds"|Owed to me/);
    app.click('nav',{screen:'ledger'});
    app.click('workspace-section',{section:'debts'});
  };
  open();
  assert.match(app.screen(), /Add debt/);
  const add = (fields, id='') => app.submit('character-record-form', fields, {key:'debts',id});
  const favor = {name:'Captain', details:'A passage <home>', direction:'owe'};
  add(favor);
  add({name:'Merchant', details:'10 silver', direction:'owed'});
  add({...favor, details:' '});
  app = openApp(app.state());
  open();
  assert.match(app.screen(), /I owe · 1.*Captain.*Owed to me · 1.*Merchant/s);
  const id = app.state().characters[0].debts[1].id;
  add({...favor, settled:'yes'}, id);
  assert.match(app.screen(), /I owe · 0.*Settled · 1.*Captain/s);
  const copy = app.normalizeImported(app.state().characters[0]);
  assert.equal(copy.debts.length,2);
  assert.equal(copy.debts[1].settled,true);
  add(favor,id);
  assert.doesNotMatch(app.screen(), /Settled ·/);
  app.click('record-delete',{key:'debts',id});
  assert.equal(app.state().characters[0].debts.length,1);
  assert.doesNotMatch(app.screen(), /Captain/);
});

test('Countercharm separates the scene protection from the miss and roll', () => {
  const app = bardApp();
  const id = 'ability-bard-diplomat-2';
  app.click('reference-open', {id});
  const html = app.element('modal-content').innerHTML;
  assert.match(html, /reference-outcome miss.*GM makes a Move\.<\/p><\/section>.*<h3>Once per scene · No roll<\/h3>.*external influence.*emotional magic.*Prevent a Condition.*1\/1 · scene/s);
  assert.equal(html.match(/data-action="limit-use"/g).length, 1);
  app.click('limit-use', {key:id + ':0'});
  assert.match(app.element('limit-controls').innerHTML,/Prevent a Condition.*0\/1 · scene/s);
  app.click('reference-roll-open', {id});
  app.submit('reference-roll-form', {extra:'normal'}, {id});
  assert.match(app.element('reference-roll-outcome').innerHTML,/Full success/);
  assert.equal(app.state().characters[0].spent[id + ':0'],1);
  const miss = openApp(app.state(), () => 0);
  miss.submit('reference-roll-form', {extra:'normal'}, {id});
  const outcome = miss.element('reference-roll-outcome').innerHTML;
  assert.match(outcome,/Miss.*GM makes a Move/s);
  assert.doesNotMatch(outcome,/Once per scene|external influence|limit-use/);
});

test('Favor sizes work without notes and survive import', () => {
  const app = openApp(bardApp().state());
  app.click('nav', {screen:'ledger'});
  app.click('workspace-section', {section:'debts'});
  for (const size of ['Small','Average','Big','Outstanding']) {
    app.submit('character-record-form',{name:'Captain',direction:'owe',size},{key:'debts',id:''});
    assert.match(app.screen(),new RegExp(size+' favor'));
    const debt = app.normalizeImported(app.state().characters[0]).debts[0];
    assert.equal(debt.size,size);
    assert.equal(debt.settled,false);
  }
});

test('Untrusting is only available to Vykk', () => {
  for (const name of ['Vykk-draygo','Vykk','Other']) {
    const state = bardApp().state();
    state.characters[0].name = name;
    const app = openApp(state);
    app.click('record-edit',{key:'debts'});
    const form = app.element('modal-content').innerHTML || '';
    assert.equal(form.includes('Outstanding favor'),name !== 'Other');
    assert.equal(form.includes('data-key="debts"'),name !== 'Other');
    app.click('close-modal');
    app.click('journal-struggles');
    assert.equal(app.screen().includes('Untrusting'),name !== 'Other');
    app.click('reference-track-struggle',{id:'struggle-untrusting'});
    assert.equal(app.state().characters[0].struggle?.id === 'struggle-untrusting',name !== 'Other');
  }
});

test('Ledger is Vykk-only and follows known moves, debts and active Struggle', () => {
  const state = bardApp().state();
  const c = state.characters[0];
  const ledger = () => {
    const app = openApp(state);
    app.click('nav',{screen:'ledger'});
    return app;
  };
  let app = ledger();
  assert.match(app.element('nav-mobile').innerHTML,/Equipment.*Ledger.*More/s);
  assert.match(app.screen(),/Add debt.*>Abilities<.*Perform Your Art.*The Oldest Game.*Countercharm/s);
  assert.equal(app.screen().split('data-id="ability-bard-diplomat-0"').length,2);
  app.click('reference-open',{id:'class-bard'});
  assert.match(app.element('modal-content').innerHTML,/perform your art for an audience/i);
  app.click('close-modal');
  assert.doesNotMatch(app.screen(),/Friends in High Places|Parley!|Untrusting|Cards on the Table/);
  c.moves.push('Bard::diplomat::friends-in-high-places','Bard::diplomat::parley');
  c.struggle = {id:'struggle-untrusting',resolved:false};
  c.debts = [{id:'d1',name:'Marla',size:'Big',direction:'owe'}];
  app = ledger();
  for (const title of ['Marla','Big favor','Friends in High Places','Parley!','Untrusting'])
    assert.ok(app.screen().includes(title),title);
  app.click('reference-open',{id:'ability-bard-diplomat-3'});
  assert.match(app.element('modal-title').textContent,/Friends in High Places/);
  c.struggle.resolved = true;
  assert.doesNotMatch(ledger().screen(),/Untrusting/);
  c.name = 'Other';
  app = ledger();
  assert.doesNotMatch(app.element('nav-mobile').innerHTML,/Ledger/);
  assert.doesNotMatch(app.screen(),/Add debt|Debt abilities/);
});

test('ledger migration retires only generated profiles and routes their notes to People',()=>{
  const state=bardApp().state(),c=state.characters[0],id='entry-ledger-one',old='rel-ledger-'+id;
  c.ledgerAffiliations=[id];
  c.worldEntries=[{id,type:'Person',name:'Mira',body:'Mentor',links:[old,'subject-house-lucente']}];
  c.debts=[{id:'one',name:'Mira',direction:'owe',size:'Big',personId:id}];
  c.relationships=[{id:'ledger-'+id,name:'Mira',depth:2},{id:'player',name:'Mira',depth:3}];
  c.worldNotes=[{id:'n',title:'Meeting',body:'@[Mira]',links:[old],refs:[{label:'Mira',id:old}]}];
  c.worldConnections=[[old,'subject-greywatch'],[old,id]];
  const app=openApp(openApp(state).state()),saved=app.state().characters[0];
  assert.deepEqual(saved.relationships,[{id:'player',name:'Mira',depth:3,personId:id}]);
  assert.equal(saved.retiredLedgerProfiles.length,1);
  assert.deepEqual(saved.worldEntries[0].links,['subject-house-lucente']);
  assert.deepEqual(saved.worldNotes[0].links,[id]);
  assert.equal(saved.worldNotes[0].refs[0].id,id);
  assert.deepEqual(saved.worldConnections,[[id,'subject-greywatch']]);
  app.click('graph',{id});
  assert.ok(app.graphState().layout.nodes.some(n=>n.role==='direct' && n.item.id==='debt-one'));
});

test('debt person picker selects a specific existing person and can reassign the debt',()=>{
  const state=bardApp().state(),c=state.characters[0];
  c.worldEntries=['kingdom-of-aldermark','subject-house-lucente'].map((group,i)=>({
    id:'entry-'+i,type:'Person',name:'Mira',body:'Saved',links:[group]}));
  const app=openApp(state);
  const pick=(index,id='')=>{
    app.click('record-edit',{key:'debts',id});
    assert.match(app.element('modal-content').innerHTML,/id="debt-person"/);
    let name='';
    app.input('',{id:'debt-person',value:'@Mira',focus(){name=this.value}});
    assert.match(app.element('mentions').innerHTML,/Kingdom of Aldermark.*House Lucente/s);
    app.click('mention',{index:String(index)});
    assert.equal(name,'Mira');
    const personId=app.element('debt-person-id').value;
    app.submit('character-record-form',{name,personId,direction:'owed',size:'Small'},{key:'debts',id});
    assert.equal(app.state().characters[0].debts[0].personId,'entry-'+index);
  };
  pick(0);
  pick(1,app.state().characters[0].debts[0].id);
  const saved=openApp(app.state()).state().characters[0];
  assert.equal(saved.worldEntries.length,2);
  assert.equal(saved.debts[0].personId,'entry-1');
  assert.equal(saved.relationships.length,0);
});

test('@debt searches graph and editors and removes links when the debt is deleted',()=>{
  const state=bardApp().state();
  state.characters[0].debts=[{id:'d',name:'Mira',size:'Big',direction:'owe',details:'Voyage'}];
  const app=openApp(state),id='subject-greywatch';
  app.click('graph',{id});
  app.click('graph-add');
  app.input('',{id:'graph-query',value:'@debt voyage'});
  assert.match(app.element('mentions').innerHTML,/Mira · Big favor.*I owe/s);
  app.click('mention',{index:'0'});
  assert.ok(app.graphState().layout.nodes.some(n=>n.item.id==='debt-d' && n.role==='direct'));
  app.click('graph-add');
  app.input('',{id:'graph-query',value:'@debt'});
  assert.doesNotMatch(app.element('mentions').innerHTML,/data-id="debt-d"/);
  app.click('entry-edit');
  app.input('',{id:'entry-body',value:'@debt Mira',focus(){},setRangeText(){}});
  app.click('mention',{index:'0'});
  app.submit('world-entry-form',{type:'Info',name:'Record',body:'Voyage'});
  assert.deepEqual(app.state().characters[0].worldEntries[0].links,['debt-d']);
  app.click('world-note-edit');
  app.input('',{id:'note-body',value:'@debt'});
  assert.match(app.element('mentions').innerHTML,/data-id="debt-d"/);
  app.click('record-delete',{key:'debts',id:'d'});
  assert.deepEqual(app.state().characters[0].worldEntries[0].links,[]);
  assert.deepEqual(app.state().characters[0].worldConnections,[]);
});

test('Vykk debts reuse people, link in both directions and preserve personal text across reload and import',()=>{
  const state=bardApp().state(),c=state.characters[0];
  c.name='Vykk-draygo';
  c.worldEntries=[{id:'entry-existing',name:'Mira',type:'Person',body:'Original biography'}];
  c.debts=[
    {id:'one',name:'Mira',relationship:'Mentor',direction:'owe',size:'Big'},
    {id:'two',name:'Captain Grey',relationship:'Captain',direction:'owe',size:'Outstanding'},
    {id:'three',name:'Nell',relationship:'Friend',direction:'owed',size:'Average'}
  ];
  const app=openApp(state),saved=app.state().characters[0];
  assert.equal(saved.worldEntries.length,3);
  assert.equal(saved.worldEntries[0].body,'Original biography');
  assert.equal(saved.debts[0].personId,'entry-existing');
  const person=saved.debts[1].personId;
  app.click('debt-open',{id:'two'});
  assert.doesNotMatch(app.element("modal-content").innerHTML,/data-action="lore-go"/);
  app.click("graph",{id:"debt-two"});
  assert.ok(app.graphState().layout.nodes.some(n=>n.item.id===person));
  app.click('lore-go',{id:person});
  assert.match(app.screen(),/data-action="person-debts".*View 1 active debt/s);
  app.click('person-debts',{id:person});
  assert.match(app.element('modal-content').innerHTML,/data-action="debt-open" data-id="two".*Outstanding favor/s);
  app.click('graph',{id:person});
  assert.match(app.element('modal-content').innerHTML,/data-id="debt-two"/);
  app.click('graph-explore',{id:'debt-two'});
  assert.ok(app.graphState().layout.nodes.some(n=>n.item.id===person && n.role==='previous'));
  app.click('lore-go',{id:'debt-two'});
  assert.match(app.element('modal-content').innerHTML,/Edit debt/);
  app.submit('character-record-form',{...c.debts[1],settled:'yes'},{key:'debts',id:'two'});
  app.submit('character-record-form',{name:'captain grey',size:'Small',direction:'owed'},{key:'debts',id:''});
  const restored=openApp(app.state());
  const copy=restored.normalizeImported(restored.state().characters[0]);
  assert.equal(copy.worldEntries.length,3);
  assert.equal(copy.debts.filter(d=>d.personId===person).length,2);
  restored.click('lore-go',{id:person});
  assert.match(restored.screen(),/View 1 active debt and settled debts/);
  restored.click('person-debts',{id:person});
  assert.match(restored.element('modal-content').innerHTML,/I owed · Settled/);
  restored.click('record-delete',{key:'debts',id:'two'});
  assert.ok(restored.state().characters[0].worldEntries.some(e=>e.id===person));
  restored.click('graph',{id:person});
  assert.doesNotMatch(restored.element('modal-content').innerHTML,/debt-two/);
  c.name='Other';
  const other=openApp(state);
  assert.equal(other.state().characters[0].worldEntries.length,1);
  other.click('graph',{id:'entry-existing'});
  assert.doesNotMatch(other.element('modal-content').innerHTML,/debt-one/);
});

test('People use organization headings before places and keep regional links',()=>{
  const state=bardApp().state(),c=state.characters[0];
  const place='kingdom-of-aldermark',org='subject-house-lucente',id='entry-agent';
  c.worldEntries=[{id,type:'Person',name:'Test agent',body:'A biography',links:[place,org]}];
  const app=openApp(state);
  const group=name=>app.allEntries().find(e=>e.name===name).group;
  assert.equal(group('Test agent'),'House Lucente');
  assert.equal(group('Aurelio Lucente'),'House Lucente');
  assert.equal(group('Marshal Hadrian Crake'),'The Ironsworn');
  assert.equal(group('Osric Vane'),'Kingdom of Aldermark');
  app.click('graph',{id});
  assert.ok(app.graphState().layout.nodes.some(n=>n.role==='direct' && n.item.id===place));
  app.click('entry-edit',{id});
  app.click('toggle-link',{id:org});
  app.submit('world-entry-form',{type:'Person',name:'Test agent',body:'A biography'},{id});
  assert.equal(group('Test agent'),'Kingdom of Aldermark');
  const next=app.state();
  next.characters[0].worldConnections=[[org,id]];
  const restored=openApp(next);
  assert.equal(restored.allEntries().find(e=>e.id===id).group,'House Lucente');
});

test('Info sections respect organization links in either direction, regional topics and overviews',()=>{
  const state=bardApp().state(),c=state.characters[0];
  c.worldEntries=[
    {id:'entry-info',type:'Info',name:'Accounts',body:'Shared records',links:['kingdom-of-aldermark']},
    {id:'entry-topic',type:'Info',name:'Customs',body:'Local rules',links:[]},
    {id:'entry-org',type:'Organization',name:'A guild',body:'Members',links:['entry-topic']}
  ];
  c.worldConnections=[['subject-house-lucente','entry-info'],['the-five-powers','subject-house-lucente']];
  const app=openApp(state);
  const group=name=>app.allEntries().find(e=>e.name===name).group;
  assert.equal(group('Accounts'),'House Lucente');
  assert.equal(group('Customs'),'A guild');
  assert.equal(group('Bread-Right'),'Kingdom of Aldermark');
  assert.equal(group('The Five Powers'),'World overview');
  assert.equal(group('The Clerics of the Six (draft)'),'The Order');
  assert.equal(group('Shipping lanes and the Confederation'),'Trade Confederation');
  app.click('nav',{screen:'encyclopedia'});
  app.click('world-type',{type:'Info'});
  assert.match(app.screen(),/<h2>House Lucente<\/h2>.*Accounts/s);
});

test('opening a dense connection fits every direct card on a phone',()=>{
  const app=bardApp();
  app.click('graph',{id:'the-five-powers'});
  for(const id of ['kingdom-of-aldermark','free-state-of-vendrel']){
    app.click('graph-explore',{id});
    const {layout,camera}=app.graphState();
    for(const n of layout.nodes.filter(n=>n.role!=='secondary')){
      assert.ok((Math.abs(n.x)+66)*camera.z<=390/2-14);
      assert.ok((Math.abs(n.y)+39)*camera.z<=520/2-15);
    }
    app.click('graph-back');
  }
});

test('Vykk ledger cards keep descriptions in the detail dialog', () => {
  const app = openApp(bardApp().state());
  app.click('nav',{screen:'ledger'});
  const fields = {name:'Marla',relationship:'Former captain',size:'Big',direction:'owe',details:'Secret <passage>'};
  app.submit('character-record-form', fields, {key:'debts',id:''});
  const id = app.state().characters[0].debts[0].id;
  assert.match(app.screen(),/debt-open.*Marla.*Former captain.*Big favor/s);
  assert.doesNotMatch(app.screen(),/Secret/);
  app.click('debt-open',{id});
  assert.match(app.element('modal-content').innerHTML,/Edit debt.*Secret &lt;passage&gt;/s);
  app.click('record-edit',{key:'debts',id});
  assert.match(app.element('modal-content').innerHTML,/Former captain.*Secret &lt;passage&gt;/s);
  app.submit('character-record-form',{...fields,size:'',amount:'10',settled:'yes'}, {key:'debts',id});
  const copy = app.normalizeImported(app.state().characters[0]);
  assert.equal(copy.debts[0].amount,'10 Treasure');
  assert.equal(copy.debts[0].relationship,'Former captain');
  assert.match(app.screen(),/Settled.*10 Treasure/s);
  assert.doesNotMatch(app.screen(),/Secret/);
});

test('Path cards open individual rules and only explicit actions change learned moves', () => {
  const app = bardApp();
  app.click('nav',{screen:'paths'});
  const card = id => app.screen().split('data-id="'+id+'"')[1].split('</div>')[0];
  assert.doesNotMatch(app.screen(), /Full Path rules/);
  assert.match(card('ability-bard-diplomat-0'), /The Oldest Game.*Learned.*Starting ability/s);
  assert.match(card('ability-bard-diplomat-2'), /Countercharm.*Learned.*ability-preview/s);
  const data = {path:'Bard::diplomat',move:'Bard::diplomat::countercharm',id:'ability-bard-diplomat-2'};
  const saved = app.state().characters[0].moves;
  app.click('path-ability', data);
  assert.match(app.element('modal-content').innerHTML,/Once per scene · No roll/s);
  assert.deepEqual(app.state().characters[0].moves,saved);
  app.click('close-modal');
  app.click('class-move',data);
  assert.match(card(data.id), /aria-pressed="false".*Learn</s);
  app.click('path-ability', data);
  assert.doesNotMatch(app.element('modal-content').innerHTML,/data-action="class-move"/);
  app.click('close-modal');
  app.click('class-move',data);
  assert.match(card(data.id), /Learned/);
});

test('Every class and multiclass ability card links to its own full rules', () => {
  const app = bardApp();
  const source = {window:{}};
  for (const file of ['./rules-data.js','./reference-data.js'])
    vm.runInNewContext(fs.readFileSync(require.resolve(file),'utf8'),source);
  const entries = source.window.ARCANUM_REFERENCE;
  app.click('nav',{screen:'paths'});
  for (const rule of Object.values(source.window.ARCANUM_RULES.RULES)) {
    app.click('path-class',{class:rule.name === 'Bard' ? '' : rule.name});
    const cards = [...app.screen().matchAll(/data-action="path-ability" data-id="([^"]+)"\s+data-path="([^"]+)" data-move="([^"]*)"/g)];
    const expected = rule.paths.flatMap(p => entries.find(e=>e.id==='path-'+rule.name.toLowerCase()+'-'+p.id).links.map(link=>link[0]));
    assert.deepEqual(cards.map(m=>m[1]).sort(),Array.from(expected).sort());
    for (const [,id,path,move] of cards) {
      app.click('path-ability',{id,path,move});
      assert.equal(app.element('modal-title').textContent,entries.find(e=>e.id===id).name);
      if (rule.name !== 'Bard') assert.doesNotMatch(app.element('modal-content').innerHTML,/data-action="class-move"/);
      app.click('close-modal');
    }
  }
});

test('Sheet edits base attributes only on save and shows XP progress', () => {
  const app = bardApp();
  app.click('nav',{screen:'sheet'});
  assert.match(app.screen(),/Mick's lock.*Temporary hit points/s);
  assert.doesNotMatch(app.screen(),/data-action="stat"|starting spread|Perform Your Art|Extra max HP/);
  const initial = app.state().characters[0].stats;
  app.click('edit-attributes');
  const form = app.element('modal-content').innerHTML;
  for (const name of ['STR','DEX','INT','WIS','CHA']) assert.ok(form.includes('name="'+name+'"'));
  app.click('close-modal');
  assert.deepEqual(app.state().characters[0].stats,initial);
  app.click('edit-attributes');
  app.submit('attribute-form',{STR:'2',DEX:'0',CHA:'3'});
  assert.deepEqual(app.state().characters[0].stats,{...initial,STR:2,DEX:0});
  app.click('xp',{value:'4'});
  assert.match(app.screen(),/class="xp-progress"[^>]*value="4" max="5"/);
});

test('Move shortcuts wait for a manual roll and leave descriptions accessible', () => {
  const app = bardApp();
  app.click('nav',{screen:'play'});
  app.click('workspace-section',{section:'moves'});
  assert.match(app.screen(), /data-action="move-roll"\s+data-move="ability-bard-diplomat-2"/);
  assert.doesNotMatch(app.screen(), /data-move="move-comfort-or-support"/);
  const dialog = () => app.element('modal-content').innerHTML;
  app.click('move-roll',{move:'ability-bard-diplomat-2'});
  assert.doesNotMatch(dialog(),/class="dice-result"|Full success/);
  app.submit('reference-roll-form',{extra:'normal'},{id:'ability-bard-diplomat-2'});
  assert.match(app.element('reference-roll-outcome').innerHTML,/Full success/);
  app.click('close-modal');
  app.click('move-roll',{move:'move-trade-blows'});
  assert.doesNotMatch(dialog(),/class="dice-result"|trade-damage/);
  app.submit('reference-roll-form',{choice:'DEX',extra:'normal'},{id:'move-trade-blows'});
  assert.match(app.element('reference-roll-outcome').innerHTML,/trade-damage/);
  app.click('close-modal');
  app.click('move-roll',{move:'move-defy-danger'});
  assert.match(dialog(),/Choose a stat/);
  assert.doesNotMatch(dialog(),/Full success|Partial success/);
  app.click('close-modal');
  app.click('reference-open',{id:'ability-bard-diplomat-2'});
  assert.match(dialog(),/Once per scene · No roll/);
});

test('Color themes offer matching palettes, persist on reload and leave character data unchanged', () => {
  let app = bardApp();
  const before = app.state().characters;
  for (const theme of ['dark','light']) {
    for (const palette of ['Arcanum','Cobalt','Evergreen','Parchment']) {
      app.click('nav',{screen:'saves'});
      assert.equal(app.screen().match(/data-action="theme"/g).length,8);
      app.click('theme',{theme,palette});
      app = openApp(app.state());
      app.click('nav',{screen:'saves'});
      const choices = [...app.screen().matchAll(/data-action="theme" data-theme="([^"]+)" data-palette="([^"]+)"\s+aria-pressed="true"/g)];
      assert.deepEqual(choices.map(m=>m.slice(1)),[[theme,palette]]);
      assert.deepEqual(app.state().characters,before);
    }
  }
});

test('XP pips set and remove XP without step buttons', () => {
  const app = bardApp();
  app.click('nav',{screen:'sheet'});
  assert.doesNotMatch(app.screen(),/xp-minus|xp-plus|Marked, locked, and permanent|Mick proof/);
  assert.equal(app.screen().match(/data-action="xp"/g).length,5);
  app.click('xp',{value:'5'});
  assert.match(app.screen(),/data-action="level-up"/);
  app.click('xp',{value:'5'});
  assert.equal(app.state().characters[0].xp,4);
  app.click('xp',{value:'1'});
  app.click('xp',{value:'1'});
  assert.equal(app.state().characters[0].xp,0);
});

test('Rollable move cards omit the chevron and other cards retain it', () => {
  const app = bardApp();
  app.click('nav',{screen:'play'});
  app.click('workspace-section',{section:'moves'});
  const card = id => app.screen().split('id="rules-results"')[1].split('data-id="'+id+'"')[1].split('</button>')[0];
  assert.doesNotMatch(card('move-trade-blows'),/<svg/);
  assert.match(card('move-aid-a-pc'),/<svg/);
});

test('Each sheet tile opens a manual roll for its own stat with only the modifier selector', () => {
  const app = bardApp();
  app.click('nav',{screen:'sheet'});
  const before = app.state().characters[0].stats;
  for (const stat of Object.keys(before)) {
    assert.ok(app.screen().includes('data-action="attribute-roll" data-stat="'+stat+'"'));
    app.click('attribute-roll',{stat});
    const html = app.element('modal-content').innerHTML;
    assert.equal(app.element('modal-title').textContent,stat+' roll');
    assert.equal(html.match(/<select /g).length,1);
    assert.match(html,/Normal.*Advantage.*Disadvantage/s);
    assert.doesNotMatch(html,/class="dice-result"/);
    for (const extra of ['normal','advantage','disadvantage']) {
      app.submit('attribute-roll-form',{extra},{stat});
      const result = app.element('attribute-result').innerHTML;
      assert.ok(result.includes('class="dice-result">'+(8+before[stat])+'<'));
      assert.equal(result.includes('Discarded die'),extra!=='normal');
      app.change('',{form:{id:'attribute-roll-form',dataset:{stat},fields:{extra}}});
      assert.doesNotMatch(app.element('attribute-result').innerHTML,/class="dice-result"/);
    }
    app.click('close-modal');
  }
  assert.deepEqual(app.state().characters[0].stats,before);
});

test('Attribute rolls apply gear and conditions, and advantage cancels disadvantage', () => {
  const state = bardApp().state();
  const c = state.characters[0];
  c.conditions.Distracted = 'marked';
  c.inventory[0].bonuses = {WIS:1};
  const app = openApp(state,()=>0.5);
  app.click('attribute-roll',{stat:'WIS'});
  assert.match(app.element('modal-content').innerHTML,/Disadvantage · Distracted/);
  app.submit('attribute-roll-form',{extra:'normal'},{stat:'WIS'});
  assert.match(app.element('attribute-result').innerHTML,/Discarded die.*WIS \(\+1\)/s);
  app.submit('attribute-roll-form',{extra:'advantage'},{stat:'WIS'});
  assert.doesNotMatch(app.element('attribute-result').innerHTML,/Discarded die/);
});

test('journal explains the Struggle before effects and leaves debt actions in the Ledger', () => {
  const app = bardApp();
  app.click('reference-track-struggle',{id:'struggle-untrusting'});
  const page = app.screen();
  assert.match(page,/Everything has a price[\s\S]*You keep a ledger[\s\S]*Benefit[\s\S]*extra Sense Motive[\s\S]*Drawback[\s\S]*Full rules & prompts/);
  assert.equal(page.split('You keep a ledger').length,2);
  assert.doesNotMatch(page,/struggle-step|Record a debt|data-key="debts"/);
});

test('journal steps preserve notes, share limited uses and stop on resolution', () => {
  const app = bardApp();
  app.click('reference-track-struggle',{id:'struggle-amnesia'});
  app.submit('struggle-form',{progress:'4', notes:'Tower'});
  app.click('struggle-step',{delta:'1'});
  app.click('struggle-step',{delta:'1'});
  assert.match(app.screen(),/Memories 5 \/ 5/);
  app.click('limit-use',{key:'struggle-amnesia:0'});
  assert.match(app.screen(),/Shards used this session/);
  app.click('renew',{period:'session'});
  assert.match(app.screen(),/Shards available this session/);
  assert.match(app.screen(),/Tower/);
  app.submit('struggle-form',{progress:'5',resolved:'on'});
  assert.doesNotMatch(app.screen(),/struggle-step|Shards available/);
  app.click('struggle-step',{delta:'-1'});
  assert.equal(app.state().characters[0].struggle.progress,5);
});

test('Renowned starts at 1 Fame and can drop to −1', () => {
  const app = bardApp();
  app.click('reference-track-struggle',{id:'struggle-renowned'});
  assert.match(app.screen(),/Fame 1 \/ 3/);
  for(let i=0;i<3;i++) app.click('struggle-step',{delta:'-1'});
  assert.match(app.screen(),/Fame -1 \/ 3/);
});

test('optional relationship Bonds persist, open rules and can be cleared', () => {
  const app = bardApp();
  app.click('nav',{screen:'notes'});
  app.click('workspace-section',{section:'relationships'});
  app.click('relationship-new');
  const form = app.element('modal-content').innerHTML;
  assert.doesNotMatch(form,/<select name="bondId"/);
  assert.match(form,/aria-label="Bond, No Bond"/);
  assert.equal(form.match(/data-action="choose-bond" data-id="bond-/g).length,7);
  app.click('choose-bond',{id:'bond-rivals'});
  assert.equal(app.element('bond-value').value,'bond-rivals');
  assert.equal(app.element('bond-picker').open,false);
  assert.match(app.element('bond-picker').innerHTML,/data-id="bond-rivals" aria-pressed="true"/);
  const fields = {name:'Kai', description:'Old friend', depth:'2'};
  app.submit('relationship-form',{...fields,bondId:'bond-rivals'},{index:''});
  assert.match(app.screen(),/data-action="relationship-open"[^>]*>[\s\S]*Rivals/);
  assert.doesNotMatch(app.screen(),/Old friend/);
  assert.doesNotMatch(app.screen(),/Always a Competition/);
  app.click('relationship-open',{index:'0'});
  const profile = app.element('modal-content').innerHTML;
  assert.match(profile,/Old friend[\s\S]*Bond · Rivals/);
  assert.doesNotMatch(profile,/history-form|What happened|<details|Always a Competition/);
  assert.match(profile,/data-action="relationship-bond" data-id="bond-rivals"/);
  assert.doesNotMatch(profile,/data-action="relationship-edit"/);
  assert.equal(app.element('modal-relationship-edit').hidden,false);
  assert.equal(app.element('modal-relationship-edit').dataset.index,'0');
  assert.match(fs.readFileSync(require.resolve('./index.html'),'utf8'),/id="modal-relationship-edit"[^>]*data-action="relationship-edit".*?<\/button><button id="modal-close"/);
  assert.equal(profile.match(/data-action="relationship-depth"/g).length,4);
  app.click('relationship-depth',{index:'0',depth:'3'});
  assert.equal(app.state().characters[0].relationships[0].depth,3);
  assert.match(app.element('profile-depth').innerHTML,/data-depth="3" aria-pressed="true"/);
  app.click('relationship-depth',{index:'0',depth:'2'});
  app.click('relationship-bond',{id:'bond-rivals'});
  assert.match(app.screen(),/Rivals[\s\S]*Kai/);
  assert.equal(app.element('modal-title').textContent,'Rivals');
  assert.equal(app.element('modal-relationship-edit').hidden,true);
  assert.match(app.element('modal-content').innerHTML,/Always a Competition/);
  const saved = app.state();
  assert.equal(app.normalizeImported(saved.characters[0]).relationships[0].bondId,'bond-rivals');
  const restored = openApp(saved);
  restored.click('nav',{screen:'notes'});
  restored.click('workspace-section',{section:'relationships'});
  restored.click('relationship-edit',{index:'0'});
  assert.match(restored.element('modal-content').innerHTML,/aria-label="Bond, Rivals"/);
  restored.click('choose-bond',{id:''});
  assert.equal(restored.element('bond-value').value,'');
  restored.submit('relationship-form',{...fields,bondId:''},{index:'0'});
  assert.doesNotMatch(restored.screen(),/Rivals|Old friend/);
  restored.click('relationship-open',{index:'0'});
  assert.match(restored.element('modal-content').innerHTML,/Old friend/);
  assert.doesNotMatch(restored.element('modal-content').innerHTML,/Bond ·|relationship-bond/);
  assert.deepEqual(restored.state().characters[0].relationships,[{...fields,depth:2,personId:saved.characters[0].relationships[0].personId,id:saved.characters[0].relationships[0].id}]);
});

test('inventory row spends a single use and disables at zero until refilled', () => {
  const app = bardApp();
  app.click('nav',{screen:'equipment'});
  assert.match(app.screen(),/inventory-spend" data-action="inventory-use" data-id="samples"/);
  app.click('inventory-use',{id:'samples'});
  assert.equal(app.element('inventory-row-uses-samples').textContent,'1/2 uses');
  assert.equal(app.element('inventory-spend-samples').disabled,false);
  app.click('inventory-use',{id:'samples'});
  assert.equal(app.element('inventory-spend-samples').disabled,true);
  app.click('inventory-open',{id:'samples'});
  assert.match(app.element('modal-content').innerHTML,/0\/2 uses/);
  app.click('inventory-refill',{id:'samples'});
  assert.equal(app.element('inventory-spend-samples').disabled,false);
});

test('manual level changes require the editor and preserve XP', () => {
  const app = bardApp();
  app.click('xp',{value:'3'});
  const before = app.state().characters[0];
  assert.doesNotMatch(app.screen(),/data-action="level"/);
  assert.match(app.screen(),/data-action="edit-level"[^>]*>Mick's lock/);
  app.click('edit-level');
  assert.match(app.element('modal-content').innerHTML,/id="level-form"/);
  app.submit('level-form',{level:'100'});
  assert.equal(app.state().characters[0].level,before.level);
  app.submit('level-form',{level:'4'});
  const after = app.state().characters[0];
  assert.equal(after.level,4);
  assert.equal(after.hp,before.hp+2);
  assert.equal(after.xp,3);
});

test('condition cards follow status changes and Struggles reuse outcome styling', () => {
  const app = bardApp();
  for (const state of ['marked','locked','clear']) {
    app.click('condition',{condition:'Angry',state});
    assert.ok(app.screen().includes(`class="condition ${state}"><div class="condition-top"><strong>Angry`));
  }
  app.click('reference-track-struggle',{id:'struggle-untrusting'});
  assert.match(app.screen(),/reference-outcome hit"><h3>Benefit/);
  assert.match(app.screen(),/reference-outcome miss"><h3>Drawback/);
});

test('Encyclopedia searches the bundled campaign and opens maps offline', () => {
  const app = bardApp();
  app.click('nav',{screen:'encyclopedia'});
  assert.equal(app.element('page-title').textContent,'Encyclopedia');
  assert.doesNotMatch(app.screen(),/<details|FIVE HUNDRED/);
  assert.equal(app.screen().match(/data-action="world-type"/g).length,6);
  assert.doesNotMatch(app.screen(),/data-section="documents"/);
  app.click('world-type',{type:'Document'});
  assert.match(app.screen(),/Emergency Obsidional Warrant/);
  const warrant = app.screen().match(/data-action="lore-go" data-id="([^"]+)"/)[1];
  app.click('lore-go',{id:warrant});
  assert.match(app.screen(),/FIVE HUNDRED/);
  app.click('world-back');
  const search = value => {
    app.input('#lore-search',{id:'lore-search',value});
    return app.element('lore-results').innerHTML;
  };
  assert.match(search('oSRic'),/Osric Vane/);
  assert.doesNotMatch(search('osric'),/Lands Across the Sea/);
  assert.match(search('not-a-real-place'),/No matches/);
  assert.match(search(''),/Emergency Obsidional Warrant/);
  app.click('world-type',{type:'Place'});
  assert.match(search('obsidional warrant'),/Emergency Obsidional Warrant/);
  app.click('lore-go',{id:warrant});
  assert.match(app.screen(),/FIVE HUNDRED/);
  app.click('workspace-section',{section:'maps'});
  assert.equal(app.screen().match(/data-action="atlas-open"/g).length,3);
  assert.doesNotMatch(app.screen(),/FIVE HUNDRED/);
  for (const id of ['world','town','carrow']) {
    app.click('atlas-open',{id});
    assert.equal(app.element('modal').dataset.view,'atlas-preview');
    assert.match(app.element('modal-content').innerHTML,/data-action="atlas-expand"/);
    app.click('atlas-expand',{id});
    const orientation = id === 'town' ? 'portrait' : 'landscape';
    assert.ok(app.element('modal-content').innerHTML.includes('data-orientation="'+orientation+'"'));
    assert.ok(app.element('modal-content').innerHTML.includes('./atlas/'+id+'.webp'));
  }
});

test('App information links to the publisher’s Beta v3 rules and Word export', () => {
  const app = bardApp();
  app.click('nav',{screen:'saves'});
  assert.match(app.screen(),/App information[\s\S]*Read rules[\s\S]*export\?format=docx/);
});

test('condition cards cycle once per press and explicit choices stay independent', () => {
  const app = bardApp();
  const condition = 'Angry';
  assert.match(app.screen(),/data-action="cycle-condition" data-condition="Angry"/);
  for (const state of ['marked','locked','clear']) {
    app.click('cycle-condition',{condition});
    assert.equal(app.state().characters[0].conditions.Angry,state);
  }
  app.click('quick-status');
  app.click('condition',{condition,state:'locked'});
  app.click('cycle-condition',{condition});
  assert.match(app.element('modal-content').innerHTML,/data-condition="Angry" data-state="clear" aria-pressed="true"/);
  app.click('condition',{condition,state:'marked'});
  app.click('condition',{condition,state:'marked'});
  assert.equal(app.state().characters[0].conditions.Angry,'marked');
  const saved = app.state();
  saved.characters[0].permanentConditions = ['Angry'];
  saved.characters[0].conditions.Angry = 'locked';
  const fixed = openApp(saved);
  assert.doesNotMatch(fixed.screen(),/data-action="cycle-condition" data-condition="Angry"/);
  fixed.click('cycle-condition',{condition});
  assert.equal(fixed.state().characters[0].conditions.Angry,'locked');
});

test('World lists every region, local sites and map-only places and searches full guides', () => {
  const app = bardApp();
  app.click('nav',{screen:'encyclopedia'});
  for (const name of ['Kharvesk','Aldermark','Vendrel','Eolass','Cartolia','Thessar','Carrow','The Harrow']) assert.ok(app.screen().includes(name),name);
  assert.doesNotMatch(app.screen(),/Greywatch|Free Row|Northgate|Carrowgate|Frostwall|Northreach/);
  for (const region of ['Kingdom of Aldermark','Tsardom of Kharvesk','The Carrow Republic','Free State of Vendrel']) {
    assert.equal(app.screen().split(region).length-1,1);
  }
  for (const [site,region] of [['Greywatch','Kingdom of Aldermark'],['Free Row','Free State of Vendrel'],['Northgate','The Carrow Republic'],['The Frostwall','Tsardom of Kharvesk']]) {
    app.input('',{id:'lore-search',value:site});
    const results = app.element('lore-results').innerHTML;
    assert.ok(results.includes(region));
    const id = 'subject-'+site.toLowerCase().replaceAll(' ','-');
    assert.ok(results.includes('data-id="'+id+'"'));
    app.click('lore-go',{id});
    assert.ok(app.screen().includes('<h2>'+region+'</h2>'));
    assert.ok(app.screen().toLowerCase().includes('<mark class="place-match">'+site.toLowerCase()+'</mark>'),site);
  }
  app.click('lore-go',{id:'free-state-of-vendrel'});
  assert.match(app.screen(),/data-section="world" aria-pressed="true"/);
  assert.match(app.screen(),/House Lucente/);
  assert.doesNotMatch(app.screen(),/<details|Horsemanship|Add note/);
  app.click('lore-go',{id:'kingdom-of-aldermark'});
  assert.match(app.screen(),/Government[\s\S]*Horsemanship[\s\S]*Recent History/);
  assert.doesNotMatch(app.screen(),/<details|House Lucente/);
  for (const [value,region] of [['Lucente','Vendrel'],['heavy cavalry','Aldermark'],['Edmund Hallam','Carrow'],['Lectors','Eolass']]) {
    app.input('#lore-search',{id:'lore-search',value});
    assert.ok(app.element('lore-results').innerHTML.includes(region));
  }
  app.click('lore-go',{id:'subject-northgate'});
  assert.match(app.screen(),/data-action="atlas-open" data-id="carrow"/);
});

test('World subjects open directly, including legacy links to named timeline events',()=>{
  const app = bardApp();
  app.click('nav',{screen:'encyclopedia'});
  for(const [type,name] of [['Person','Hadrian Crake'],['Organization','House Lucente'],['Event','The Harrowfall'],['Info','Bread-Right']]){
    app.click('world-type',{type});
    assert.ok(app.screen().includes(name),name);
  }
  app.click('lore-go',{id:'subject-aurelio-lucente'});
  assert.match(app.screen(),/showman-inventor/);
  app.click('lore-go',{id:'subject-the-harrowfall'});
  assert.match(app.screen(),/During a battle/);
});

test('notes have no category and filter by linked Info and Document entries',()=>{
  const app = bardApp();
  app.click('nav',{screen:'encyclopedia'});
  app.click('workspace-section',{section:'notes'});
  for(const type of ['Info','Document']){
    app.click('world-note-edit');
    const form = app.element('modal-content').innerHTML;
    assert.doesNotMatch(form,/name="type"|choose-note-type|note-type/);
    app.input('',{id:'note-body',value:'@'+type});
    assert.match(app.element('mentions').innerHTML,type==='Info'?/Bread-Right/:/Warrant/);
    const key=app.element('mentions').innerHTML.match(/data-id="([^"]+)"/)[1];
    app.submit('world-note-form',{['link-'+key]:'on',title:'Saved '+type});
    assert.equal(app.state().characters[0].worldNotes[0].type,undefined);
    app.click('choose-note-filter',{type});
    assert.ok(app.element('lore-results').innerHTML.includes('Saved '+type));
    app.click('world-note-edit',{id:app.state().characters[0].worldNotes[0].id});
    assert.ok(app.element('modal-content').innerHTML.includes('name="link-'+key+'"'));
  }
});

test('character world notes link to multiple entries, survive import and support edits and deletion', () => {
  const app = bardApp();
  app.click('nav',{screen:'encyclopedia'});
  app.click('workspace-section',{section:'notes'});
  app.click('world-note-edit');
  assert.doesNotMatch(app.element('modal-content').innerHTML,/checkbox|Two years ago|Town plan/);
  app.click('toggle-link',{id:'free-state-of-vendrel'});
  assert.match(app.element('lore-selection').innerHTML,/name="link-free-state-of-vendrel"/);
  app.click('toggle-link',{id:'free-state-of-vendrel'});
  assert.equal(app.element('lore-selection').innerHTML,'');
  const fields = {type:'Person',title:'Celia <Vey>',body:'Check the pier','link-free-state-of-vendrel':'on','link-map-town':'on','link-this-year-3-ah':'on'};
  app.submit('world-note-form',fields);
  const saved = app.state();
  const [note] = saved.characters[0].worldNotes;
  assert.equal(note.links.length,3);
  assert.deepEqual(Array.from(app.normalizeImported(saved.characters[0]).worldNotes[0].links),note.links);
  const restored = openApp(saved);
  restored.click('nav',{screen:'encyclopedia'});
  for (const section of ['world','maps','notes']) {
    restored.click('workspace-section',{section});
    if (section === 'world') restored.click('lore-go',{id:'free-state-of-vendrel'});
    assert.equal((restored.screen().match(/Add note/g) || []).length,section === 'notes' ? 1 : 0);
    restored.input('#lore-search',{id:'lore-search',value:'Celia'});
    assert.equal((restored.element('lore-results').innerHTML.match(/Add note/g) || []).length,section === 'notes' ? 1 : 0);
    assert.equal(restored.screen().includes('Celia &lt;Vey&gt;'),section === 'notes');
    assert.equal(restored.element('lore-results').innerHTML.includes('Celia &lt;Vey&gt;'),section === 'notes');
    assert.doesNotMatch(restored.screen(),/Check the pier/);
  }
  restored.click('world-note-open',{id:note.id});
  assert.match(restored.element('modal-content').innerHTML,/class="icon-btn" data-action="world-note-edit"[^>]*aria-label="Edit note"/);
  assert.doesNotMatch(restored.element('modal-content').innerHTML,/>Edit note</);
  assert.match(restored.element('modal-content').innerHTML,/Check the pier/);
  assert.doesNotMatch(restored.element('modal-content').innerHTML,/lore-target|Free State of Vendrel|Town plan/);
  restored.click('graph',{id:'note-'+note.id});
  assert.ok(restored.graphState().layout.nodes.some(n=>n.item.id==='free-state-of-vendrel'));
  restored.click('lore-go',{id:'free-state-of-vendrel'});
  assert.match(restored.screen(),/region-guide/);
  restored.click('world-note-edit',{id:note.id});
  restored.submit('world-note-form',{type:'Event',title:'Meeting',body:'Pier 9','link-map-town':'on'},{id:note.id});
  assert.equal(restored.state().characters[0].worldNotes.length,1);
  assert.doesNotMatch(restored.element('lore-results').innerHTML,/Meeting/);
  restored.click('workspace-section',{section:'notes'});
  restored.input('#lore-search',{id:'lore-search',value:'pier 9'});
  assert.match(restored.element('lore-results').innerHTML,/Meeting/);
  restored.click('world-note-delete',{id:note.id});
  assert.deepEqual(restored.state().characters[0].worldNotes,[]);
});

test('sheet disadvantage label stays out of layout and the page clips horizontal overflow', () => {
  const css = fs.readFileSync(require.resolve('./styles.css'),'utf8');
  assert.match(css,/\.stats-grid \.stat-penalty\s*\{\s*position:absolute/);
  assert.match(css,/html, body \{ overflow-x:clip/);
  const app = bardApp();
  app.click('cycle-condition',{condition:'Angry'});
  assert.match(app.screen(),/Roll INT 0 with disadvantage/);
});

test('history and linked notes follow a renamed relationship through import and deletion', () => {
  const app = bardApp();
  app.click('nav',{screen:'notes'});
  const person = {name:'Elias',description:'Captain',depth:'2',bondId:'bond-rivals'};
  app.submit('relationship-form',person,{index:''});
  const id = app.state().characters[0].relationships[0].id;
  app.click('relationship-open',{index:'0'});
  assert.doesNotMatch(app.element('modal-content').innerHTML,/What happened/);
  const legacy = app.state().characters[0];
  legacy.relationships[0].history = [{text:'We met in port',time:1000},{text:'Made a <promise>',time:2000}];
  const migrated = app.normalizeImported(legacy);
  assert.equal(migrated.worldNotes.length,2);
  assert.ok(migrated.worldNotes[0].body.includes('We met in port'));
  assert.deepEqual(Array.from(migrated.worldNotes[0].links),['rel-'+id]);
  assert.equal(app.normalizeImported(migrated).worldNotes.length,2);
  app.click('nav',{screen:'encyclopedia'});
  app.click('workspace-section',{section:'notes'});
  app.click('world-note-edit');
  app.input('',{id:'note-body',value:'@rel'});
  assert.match(app.element('mentions').innerHTML,/data-id="rel-.*Elias/s);
  app.submit('world-note-form',{title:'At sea',body:'A storm',type:'Event',['link-rel-'+id]:'on','link-map-town':'on'});
  app.click('nav',{screen:'notes'});
  app.submit('relationship-form',{...person,name:'Elias Vane'},{index:'0'});
  const copy = app.normalizeImported(app.state().characters[0]);
  copy.worldNotes.push(...migrated.worldNotes);
  const restored = openApp({characters:[copy],activeId:copy.id});
  restored.click('nav',{screen:'notes'});
  assert.match(restored.screen(),/Add relationship.*Bonds/s);
  assert.match(restored.screen(),/Rivals[\s\S]*Elias Vane/);
  restored.click('nav',{screen:'encyclopedia'});
  restored.click('workspace-section',{section:'notes'});
  assert.match(restored.screen(),/Elias Vane/);
  restored.click('lore-go',{id:'rel-'+id});
  assert.doesNotMatch(restored.element('modal-content').innerHTML,/At sea|We met in port/);
  restored.click('relationship-notes',{id:'rel-'+id});
  assert.match(restored.screen(),/At sea[\s\S]*We met in port/);
  restored.click('relationship-delete',{index:'0'});
  assert.deepEqual(restored.state().characters[0].worldNotes[0].links,['map-town']);
});

test('note search combines type and linked subjects and removes deleted cross-links', () => {
  const app = bardApp();
  app.click('nav',{screen:'encyclopedia'});
  app.click('workspace-section',{section:'notes'});
  app.submit('world-note-form',{title:'New guild',type:'Organization',body:'At the docks'});
  const id = app.state().characters[0].worldNotes[0].id;
  app.click('world-note-edit');
  assert.doesNotMatch(app.element('modal-content').innerHTML,/link-search|House Lucente/);
  const filter = app.screen().match(/<details id="note-filter"[\s\S]*?<\/details>/)[0];
  assert.equal(filter.match(/data-action="choose-note-filter"/g).length,10);
  assert.doesNotMatch(app.screen(),/data-action="note-filter"/);
  const suggest=value=>app.input('',{id:'note-body',value});
  suggest('@org');
  assert.doesNotMatch(app.element('mentions').innerHTML,/Aurelio Lucente/);
  assert.match(app.element('mentions').innerHTML,/House Lucente/);
  suggest('@person');
  assert.match(app.element('mentions').innerHTML,/Aurelio Lucente/);
  assert.doesNotMatch(app.element('mentions').innerHTML,/Harrowfall/);
  suggest('@note');
  assert.ok(app.element('mentions').innerHTML.includes('note-'+id));
  app.submit('world-note-form',{title:'Secret meeting',type:'Event',body:'At night',['link-note-'+id]:'on','link-subject-house-lucente':'on'});
  app.element('note-filter').open = true;
  app.click('choose-note-filter',{type:'Organization'});
  assert.equal(app.element('note-filter').open,false);
  assert.match(app.element('note-filter').innerHTML,/data-type="Organization" aria-pressed="true"/);
  app.input('',{id:'lore-search',value:'New guild'});
  assert.match(app.element('lore-results').innerHTML,/Secret meeting/);
  assert.doesNotMatch(app.element('lore-results').innerHTML,/<strong>New guild/);
  app.click('lore-go',{id:'note-'+id});
  assert.match(app.element('modal-content').innerHTML,/At the docks/);
  app.click('world-note-delete',{id});
  assert.deepEqual(app.state().characters[0].worldNotes[0].links,['subject-house-lucente']);
});

test('a place linked from a relationship note opens the Encyclopedia guide',()=>{
  const app = bardApp();
  app.click('nav',{screen:'notes'});
  app.submit('relationship-form',{name:'Mira',description:'First mate',depth:'1'},{index:''});
  const rel = app.state().characters[0].relationships[0];
  app.submit('world-note-form',{title:'Voyage',type:'Event',['link-rel-'+rel.id]:'on','link-free-state-of-vendrel':'on'});
  app.click('relationship-open',{index:'0'});
  assert.match(app.element('modal-content').innerHTML,/person-tools.*Open person in Encyclopedia.*data-action="graph".*comment-count.*View 1 note.*First mate/s);
  assert.doesNotMatch(app.element('modal-content').innerHTML,/Voyage/);
  app.click('relationship-notes',{id:'rel-'+rel.id});
  assert.match(app.screen(),/Voyage/);
  app.click('world-note-open',{id:app.state().characters[0].worldNotes[0].id});
  app.click('lore-go',{id:'free-state-of-vendrel'});
  assert.match(app.screen(),/region-guide/);
});

test('relationship filter uses exact IDs, combines with types and prelinks new notes only',()=>{
  const app = bardApp();
  app.click('nav',{screen:'notes'});
  app.submit('relationship-form',{name:'Mira',depth:'1'},{index:''});
  const key = 'rel-'+app.state().characters[0].relationships[0].id;
  app.click('relationship-notes',{id:key});
  assert.match(app.screen(),/No linked notes yet/);
  app.click('world-note-edit');
  assert.equal(app.element('modal').dataset.view,'note-editor');
  assert.ok(app.element('modal-content').innerHTML.includes('name="link-'+key+'"'));
  assert.doesNotMatch(app.element('modal-content').innerHTML,/link-done/);
  app.submit('world-note-form',{title:'First meeting',type:'Event',['link-'+key]:'on'});
  app.submit('world-note-form',{title:'Mira Bay','link-free-state-of-vendrel':'on'});
  const results = ()=>app.element('lore-results').innerHTML;
  assert.match(results(),/First meeting/);
  assert.doesNotMatch(results(),/Mira Bay/);
  app.click('choose-note-filter',{type:'Place'});
  assert.doesNotMatch(results(),/First meeting|Mira Bay/);
  app.click('world-note-edit',{id:app.state().characters[0].worldNotes[0].id});
  assert.ok(!app.element('modal-content').innerHTML.includes('name="link-'+key+'"'));
  app.click('close-modal');
  app.click('clear-person-filter');
  assert.match(results(),/Mira Bay/);
  assert.doesNotMatch(results(),/First meeting/);
});

test('top bar opens all Encyclopedia notes from any screen and resets relationship filters',()=>{
  const html = fs.readFileSync(require.resolve('./index.html'),'utf8');
  assert.match(html,/aria-label="Open notes"[^>]*data-action="open-notes".*?data-action="quick-roll"/);
  const app = bardApp();
  app.click('nav',{screen:'notes'});
  app.submit('relationship-form',{name:'Mira',depth:'1'},{index:''});
  const key = 'rel-'+app.state().characters[0].relationships[0].id;
  app.click('relationship-notes',{id:key});
  app.click('world-note-edit');
  assert.ok(app.element('modal-content').innerHTML.includes('name="link-'+key+'"'));
  app.click('close-modal');
  for (const screen of ['sheet','play','equipment','notes','encyclopedia']) {
    app.click('nav',{screen});
    app.click('open-notes');
    assert.match(app.screen(),/Search notes/);
    assert.match(app.screen(),/My notes/);
    assert.doesNotMatch(app.screen(),/Mira/);
    app.click('world-note-edit');
    assert.ok(!app.element('modal-content').innerHTML.includes('name="link-'+key+'"'));
    app.click('close-modal');
  }
});

test('a profile opened from Encyclopedia links straight to Champions in Bonds',()=>{
  const app = bardApp();
  app.submit('relationship-form',{name:'Mira',depth:'3',bondId:'bond-champions'},{index:''});
  const rel = app.state().characters[0].relationships[0];
  app.click('nav',{screen:'encyclopedia'});
  app.click('lore-go',{id:'rel-'+rel.id});
  assert.match(app.element('modal-content').innerHTML,/data-action="relationship-bond" data-id="bond-champions"/);
  app.click('relationship-bond',{id:rel.bondId});
  assert.equal(app.element('modal-title').textContent,'Champions');
  assert.match(app.element('modal-content').innerHTML,/One Vision/);
  app.click('close-modal');
  assert.match(app.screen(),/Champions[\s\S]*Mira/);
});

test('mobile map requests fullscreen with the correct orientation and exits on close',async()=>{
  const app = bardApp();
  const locks = [];
  const active = app.simulateFullscreen(value=>locks.push(value));
  for (const id of ['world','town','carrow']) {
    app.click('atlas-open',{id});
    await Promise.resolve();
    assert.equal(active(),false);
    assert.equal(app.element('modal').dataset.view,'atlas-preview');
    assert.ok(app.element('modal-content').innerHTML.includes('./atlas/'+id+'.webp'));
    app.click('atlas-expand',{id});
    assert.equal(app.element('modal').dataset.view,'atlas');
    await Promise.resolve();
    assert.equal(active(),true);
    app.click('close-modal');
    assert.equal(active(),false);
  }
  assert.deepEqual(locks,['landscape','portrait','landscape']);
});

test('Encyclopedia shortcuts prelink the specific subject and preserve the article', () => {
  const app = bardApp();
  app.click('nav',{screen:'encyclopedia'});
  const link = 'subject-osric-vane';
  app.click('lore-go',{id:link});
  const before = app.screen();
  assert.match(before,/data-action="quick-note" data-link="subject-osric-vane"/);
  app.click('quick-note',{link});
  const editor = app.element('modal-content').innerHTML;
  assert.match(editor,/name="link-subject-osric-vane"/);
  assert.doesNotMatch(editor,/name="type"/);
  app.submit('world-note-form',{type:'Person',title:'A clue','link-subject-osric-vane':'on'});
  assert.deepEqual(app.state().characters[0].worldNotes[0].links,[link]);
  assert.equal(app.screen(),before);
  app.click('lore-go',{id:'subject-greywatch'});
  assert.match(app.screen(),/data-link="subject-greywatch"/);
  app.click('quick-note',{link:'subject-greywatch'});
  assert.match(app.element('modal-content').innerHTML,/name="link-subject-greywatch"/);
  app.click('toggle-link',{id:'subject-greywatch'});
  assert.equal(app.element('lore-selection').innerHTML,'');
  app.click('close-modal');
  app.click('workspace-section',{section:'maps'});
  assert.match(app.screen(),/data-link="map-world"/);
  app.click('quick-note',{link:'map-world'});
  assert.match(app.element('modal-content').innerHTML,/name="link-map-world"/);
  app.click('close-modal');
  app.click('open-notes');
  app.click('world-note-edit');
  assert.doesNotMatch(app.element('modal-content').innerHTML,/name="link-/);
});

test('offline Word2Vec expands gear and world vocabulary while respecting family filters',()=>{
  const app = bardApp();
  app.click('nav',{screen:'play'});
  app.click('workspace-section',{section:'moves'});
  app.click('rules-category',{category:'Equipment'});
  const gear = value=>{
    app.input('',{id:'equipment-search',value});
    return app.element('rules-results').innerHTML;
  };
  assert.match(gear('knife'),/>Dagger</);
  assert.match(gear('healing elixir'),/>Potion of healing</);
  app.change('',{id:'rules-family',value:'Armor'});
  assert.doesNotMatch(gear('knife'),/>Dagger</);
  app.click('nav',{screen:'encyclopedia'});
  app.input('',{id:'lore-search',value:'harbour'});
  assert.match(app.element('lore-results').innerHTML,/Port Vendrel/);
  app.input('',{id:'lore-search',value:'atlas'});
  assert.match(app.element('lore-results').innerHTML,/World map/);
});

test('notes rank literal matches above related words and keep type filters',()=>{
  const app = bardApp();
  app.click('open-notes');
  for (const [title,type] of [['Knife','Info'],['Dagger','Place'],['Sailor','Person']]) {
    app.click('world-note-edit');
    app.submit('world-note-form',{title,body:'',['link-'+(type==='Place'?'free-state-of-vendrel':'subject-osric-vane')]:'on'});
  }
  app.input('',{id:'lore-search',value:'knife'});
  const result = ()=>app.element('lore-results').innerHTML;
  assert.match(result(),/Knife[\s\S]*Dagger/);
  assert.doesNotMatch(result(),/Sailor/);
  app.element('lore-search').value='knife';
  app.click('choose-note-filter',{type:'Place'});
  assert.match(result(),/Dagger/);
  assert.doesNotMatch(result(),/Knife|Sailor/);
});

test('lore search shows distinct excerpts and jumps to the selected paragraph',()=>{
  const app = bardApp();
  app.click('nav',{screen:'encyclopedia'});
  app.input('',{id:'lore-search',value:'Mon'});
  const html = app.element('lore-results').innerHTML;
  const money = 'bad with <mark class="place-match">mon</mark>ey';
  assert.equal(html.split(money).length,2);
  assert.match(html,/Decisions take <mark class="place-match">mon<\/mark>ths/);
  const hit = [...html.matchAll(/data-id="([^"]+)" data-passage="([^"]+)">([\s\S]*?)<\/button>/g)].find(row=>row[3].includes(money));
  assert.match(hit[3],/Major Houses/);
  app.click('lore-go',{id:hit[1],passage:hit[2]});
  assert.ok(app.screen().includes(money));
  assert.equal(app.screen().split('<mark class="place-match">').length,2);
  app.click('world-back');
  assert.equal(app.element('lore-search').value,'Mon');
  assert.equal(app.element('lore-results').innerHTML,html);
  app.input('',{id:'lore-search',value:'harbour'});
  assert.match(app.element('lore-results').innerHTML,/Port Vendrel/);
});

test('Bonds groups active relationships and drops the last cleared assignment',()=>{
  const app = bardApp();
  app.click('nav',{screen:'notes'});
  for (const name of ['Kai','Mae']) app.submit('relationship-form',{name,depth:'1',bondId:'bond-rivals'},{index:''});
  assert.doesNotMatch(app.screen(),/data-section="bonds"/);
  assert.equal(app.screen().match(/data-id="bond-rivals"/g).length,1);
  assert.match(app.screen(),/Kai · Mae/);
  assert.doesNotMatch(app.screen(),/Champions|Siblings/);
  app.submit('relationship-form',{name:'Kai',depth:'1',bondId:''},{index:'0'});
  assert.match(app.screen(),/Rivals[\s\S]*Mae/);
  assert.doesNotMatch(app.screen(),/Rivals.*Kai/s);
  app.submit('relationship-form',{name:'Mae',depth:'1',bondId:''},{index:'1'});
  assert.match(app.screen(),/No active bonds/);
  assert.doesNotMatch(app.screen(),/Rivals/);
});

test('sheet name is edited only through the pencil dialog',()=>{
  const app = bardApp();
  app.click('nav',{screen:'sheet'});
  assert.match(app.screen(),/data-action="rename-character"/);
  assert.doesNotMatch(app.screen(),/data-bind="name"|hero-controls/);
  assert.match(app.screen(),/cols-2 sheet-sections/);
  const before = app.state().characters[0].name;
  app.click('rename-character');
  assert.ok(app.element('modal-content').innerHTML.includes('value="'+before+'"'));
  app.click('close-modal');
  assert.equal(app.state().characters[0].name,before);
  app.click('rename-character');
  app.submit('rename-character-form',{name:'   '});
  assert.equal(app.state().characters[0].name,before);
  app.submit('rename-character-form',{name:'  Kai & Mira  '});
  assert.match(app.screen(),/Kai &amp; Mira/);
  assert.equal(openApp(app.state()).state().characters[0].name,'Kai & Mira');
});

test('every Struggle shows signed effect cards in Rules and the journal',()=>{
  const app = bardApp();
  const data = {window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('./reference-data.js'),'utf8'),data);
  const entries = data.window.ARCANUM_REFERENCE.filter(e=>e.group==='Struggle');
  assert.equal(entries.length,23);
  for (const {id,body} of entries) {
    const signs = body.split('\n').filter(line=>line.includes(')') && line.includes(' —')).map(line=>line.split(' —')[0].trim().split(' ').at(-1));
    const expected = signs.map(sign=>sign==='(+)' ? 'hit' : sign==='(-)' ? 'miss' : 'partial');
    const cards = html=>[...html.matchAll(/class="reference-outcome (\w+)"/g)].map(m=>m[1]);
    app.click('reference-open',{id});
    const html = app.element('modal-content').innerHTML;
    assert.deepEqual(cards(html),expected,id);
    assert.match(html,/Questions/);
    if (id==='struggle-amnesia') assert.match(html,/±<\/span> Shards[\s\S]*5 Memories/);
    if (id==='struggle-emotionally-scarred') assert.match(html,/Instincts[\s\S]*Fight:[\s\S]*Flee:[\s\S]*Freeze:/);
    app.click('reference-track-struggle',{id});
    assert.deepEqual(cards(app.screen().split('Full rules & prompts').at(-1)),expected,id);
  }
});

test('Inventory catalog lists all items, searches within categories and saves bundles or custom gear',()=>{
  const app = bardApp();
  app.click('nav',{screen:'equipment'});
  app.click('workspace-section',{section:'inventory'});
  assert.match(app.screen(),/data-action="item-catalog"/);
  app.click('item-catalog');
  const content = ()=>app.element('modal-content').innerHTML;
  assert.equal(content().match(/data-action="catalog-add"/g).length,140);
  assert.match(content(),/catalog-search-row.*catalog-search.*Create custom item.*Custom<\/button>/s);
  assert.match(content(),/Includes Shield/);
  app.input('',{id:'catalog-search',value:'knife'});
  const results = ()=>app.element('catalog-results').innerHTML;
  assert.match(results(),/>Dagger</);
  app.change('',{id:'catalog-family',value:'Armor'});
  assert.doesNotMatch(results(),/>Dagger</);
  app.input('',{id:'catalog-search',value:''});
  assert.match(results(),/Medium armor/);
  app.change('',{id:'catalog-family',value:'Weapons'});
  assert.match(results(),/Ancestral longsword/);
  app.click('catalog-add',{id:'starting-ancestral-longsword'});
  assert.equal(app.element('modal').dataset.view,'');
  assert.match(app.screen(),/Ancestral longsword/);
  const saved = app.state().characters[0].inventory;
  assert.deepEqual(saved.slice(0,2).map(i=>i.name),['Ancestral longsword','Shield']);
  assert.equal(saved[0].damage,'1d6');
  app.click('item-catalog');
  app.click('catalog-add',{id:'magic-item-potion-of-flying'});
  assert.equal(app.state().characters[0].inventory[0].uses,1);
  app.click('item-catalog');
  app.click('record-edit',{key:'inventory'});
  assert.match(content(),/Item name/);
  app.submit('character-record-form',{name:'Copper token',quantity:'2'},{key:'inventory'});
  assert.ok(app.state().characters[0].inventory.some(i=>i.name==='Copper token' && i.quantity===2));
});

test('Defy Danger defaults to highest effective stat and explains the actual penalty',()=>{
  const state=bardApp().state(), c=state.characters[0];
  c.conditions.Distracted='marked';
  c.inventory[0].bonuses={WIS:3};
  const app=openApp(state,()=>0.5);
  app.click('nav',{screen:'play'});
  app.change('',{id:'dice-type',value:'move-defy-danger'});
  assert.match(app.screen(),/value="WIS" selected>WIS/);
  assert.match(app.screen(),/dice-minor.*roll-disadvantage.*Disadvantage · Distracted/s);
  app.click('quick-roll');
  assert.match(app.element('modal-content').innerHTML,/Disadvantage · Distracted/);
  app.submit('reference-roll-form',{choice:'WIS',extra:'advantage'},{id:'move-defy-danger'});
  assert.doesNotMatch(app.element('reference-roll-result').innerHTML,/roll-disadvantage|Discarded die/);
  assert.match(app.element('reference-roll-result').innerHTML,/data-outcome="hit"/);
  app.submit('reference-roll-form',{choice:'INT',extra:'normal'},{id:'move-defy-danger'});
  assert.doesNotMatch(app.element('reference-roll-result').innerHTML,/roll-disadvantage/);
  assert.match(app.element('reference-roll-result').innerHTML,/data-outcome="partial"/);
  const miss=openApp(state,()=>0);
  miss.submit('attribute-roll-form',{extra:'normal'},{stat:'INT'});
  assert.match(miss.element('attribute-result').innerHTML,/data-outcome="miss"/);
});

test('player entries have searchable passages and retain linked comments across reloads',()=>{
  const app=bardApp();
  app.click('nav',{screen:'encyclopedia'});
  app.click('entry-edit');
  app.submit('world-entry-form',{name:'The Crossing',type:'Event',body:'We spotted a silver kestrel.'},{id:''});
  const id=app.state().characters[0].worldEntries[0].id;
  app.input('',{id:'lore-search',value:'kestrel'});
  assert.match(app.element('lore-results').innerHTML,/data-passage=.*kestrel/s);
  app.click('lore-go',{id});
  app.click('quick-note',{link:id});
  app.submit('world-note-form',{type:'Event',title:'',body:'A good omen',['link-'+id]:'on'});
  const restored=openApp(app.state());
  restored.click('lore-go',{id});
  assert.match(restored.screen(),/1 comment/);
  restored.click('entry-comments',{id});
  assert.match(restored.screen(),/A good omen/);
  restored.click('entry-delete',{id});
  const c=restored.state().characters[0];
  assert.equal(c.worldEntries.length,0);
  assert.deepEqual(c.worldNotes[0].links,[]);
  assert.equal(c.worldNotes[0].body,'A good omen');
});

test('catalog pricing survives reload without repeating weapon stats',()=>{
  const app=bardApp();
  app.click('item-catalog');
  assert.match(app.element('modal-content').innerHTML,/Comfortable \(3\)/);
  app.click('catalog-add',{id:'gear-sword-cane'});
  const restored=openApp(app.state());
  restored.click('inventory-open',{id:restored.state().characters[0].inventory[0].id});
  const html=restored.element('modal-content').innerHTML;
  assert.match(html,/Comfortable \(3\)/);
  assert.equal(html.match(/1d6/g)?.length,1);
  assert.equal(html.match(/#precise/g)?.length,1);
});

test('manual disadvantage shows only inside the roll panel and clears on normal rolls',()=>{
  const app=bardApp();
  app.click('quick-roll');
  const html=app.element('modal-content').innerHTML;
  assert.doesNotMatch(html,/roll-penalty|roll-warning/);
  for (const extra of ['disadvantage','normal']){
    app.submit('reference-roll-form',{choice:'DEX',extra},{id:'move-trade-blows'});
    const panel=app.element('reference-roll-result').innerHTML;
    assert.equal(panel.includes('roll-disadvantage'),extra==='disadvantage');
    assert.doesNotMatch(panel,/Distracted|Frightened/);
  }
});

test('mentions search, insert and group people under their first linked region with backlinks',()=>{
  const app=bardApp();
  app.click('nav',{screen:'encyclopedia'});
  app.click('entry-edit');
  const editor=app.element('modal-content').innerHTML;
  assert.match(editor,/entry-body/);
  assert.doesNotMatch(editor,/link-picker|link-category|Maps/);
  const options=()=>app.element('mentions').innerHTML;
  app.input('',{id:'entry-body',value:'@person'});
  assert.match(options(),/Osric Vane/);
  assert.doesNotMatch(options(),/Kingdom of Aldermark/);
  app.input('',{id:'entry-body',value:'@person osric'});
  assert.doesNotMatch(options(),/Aurelio Lucente/);
  let body='';
  app.input('',{id:'entry-body',value:'A local. @aldermark',focus(){},setRangeText(t,a,b){body=this.value.slice(0,a)+t+this.value.slice(b)}});
  assert.match(options(),/Kingdom of Aldermark/);
  app.click('mention',{index:'0'});
  assert.equal(body.trim(),'A local.');
  assert.match(app.element('lore-selection').innerHTML,/Remove Kingdom of Aldermark/);
  app.submit('world-entry-form',{name:'Test01',type:'Person',body});
  const saved=app.state(),entry=saved.characters[0].worldEntries[0];
  assert.deepEqual(entry.links,['kingdom-of-aldermark']);
  const restored=openApp(saved);
  restored.click('lore-go',{id:entry.id});
  assert.doesNotMatch(restored.screen(),/inline-mention/);
  assert.equal(entry.body,'A local.');
  restored.click('world-back');
  assert.match(restored.screen(),/Kingdom of Aldermark.*Osric Vane.*Test01.*The Carrow Republic/s);
  assert.doesNotMatch(restored.screen(),/My entries/);
  restored.click('graph',{id:'kingdom-of-aldermark'});
  assert.match(restored.element('modal-content').innerHTML,/node-map.*<line.*Test01/s);
  restored.click('entry-edit',{id:entry.id});
  restored.input('',{id:'entry-body',value:'@person'});
  assert.doesNotMatch(restored.element('mentions').innerHTML,/Test01/);
  restored.submit('world-entry-form',{name:'Test01',type:'Person',body:'Updated'},{id:entry.id});
  assert.deepEqual(restored.state().characters[0].worldEntries[0].links,['kingdom-of-aldermark']);
  restored.click('entry-edit',{id:entry.id});
  restored.click('toggle-link',{id:'kingdom-of-aldermark'});
  restored.submit('world-entry-form',{name:'Test01',type:'Person',body:'No links'},{id:entry.id});
  assert.deepEqual(restored.state().characters[0].worldEntries[0].links,[]);
});

test('existing links migrate into the editor and campaign overrides preserve IDs and restore',()=>{
  const state=bardApp().state(),id='kingdom-of-aldermark';
  state.characters[0].worldEntries=[{id:'entry-1',name:'Old local',type:'Person',body:'Notes',links:[id,'map-town']}];
  const app=openApp(state);
  app.click('entry-edit',{id:'entry-1'});
  assert.match(app.element('modal-content').innerHTML,/Remove Kingdom of Aldermark/);
  app.click('lore-go',{id});
  assert.match(app.screen(),/data-action="jump-heading"[^>]*>Government/);
  assert.doesNotMatch(app.screen(),/Jump to a place/);
  let jumped=false;
  app.element('topic-0').scrollIntoView=()=>{jumped=true};
  app.click('jump-heading',{index:'0'});
  assert.ok(jumped);
  app.click('entry-edit',{id});
  assert.match(app.element('modal-content').innerHTML,/## Government/);
  app.submit('world-entry-form',{name:'New realm',type:'Place',body:'Now changed.\n\n## Leaders\nNew king.'},{id});
  const restored=openApp(app.state());
  restored.click('lore-go',{id});
  assert.match(restored.screen(),/New realm.*Leaders.*New king/s);
  restored.click('lore-go',{id:'entry-1'});
  assert.doesNotMatch(restored.screen(),/inline-mention/);
  assert.match(restored.screen(),/New realm.*Old local.*Connections · 1/s);
  restored.click('entry-edit',{id:'entry-1'});
  assert.match(restored.element('modal-content').innerHTML,/Remove New realm/);
  restored.click('entry-reset',{id});
  assert.match(restored.screen(),/Kingdom of Aldermark.*Government/s);
  assert.deepEqual(restored.state().characters[0].worldEntries[0].links,[id,'map-town']);
});

test('mention prefixes fall back to categories only without matching names',()=>{
  const app=bardApp();
  app.click('entry-edit');
  const search=value=>{
    app.input('',{id:'entry-body',value});
    return app.element('mentions').innerHTML;
  };
  for (const q of ['@org','@organizatio','@Organizations','@org lucente']) {
    assert.match(search(q),/House Lucente/);
    assert.doesNotMatch(search(q),/Aurelio Lucente/);
  }
  assert.match(search('@pers'),/Osric Vane/);
  assert.match(search('@plac'),/Kingdom of Aldermark/);
  app.submit('world-entry-form',{name:'Organ recital',body:'Music',type:'Event'});
  app.click('entry-edit');
  assert.match(search('@org'),/Organ recital/);
  assert.doesNotMatch(search('@org'),/House Lucente/);
  assert.match(search('@organiz'),/House Lucente/);
  assert.match(search('@zzz'),/No matches/);
});

test('graph opens the selected entry only through the center node',()=>{
  const app=bardApp();
  app.click('graph',{id:'kingdom-of-aldermark'});
  const graph=app.element('modal-content').innerHTML;
  assert.equal(graph.match(/data-action="lore-go"/g).length,1);
  assert.match(graph,/class="graph-node"[^>]*data-action="lore-go" data-id="kingdom-of-aldermark"/);
});

test('note mentions replace the picker, survive reload and unlink when removed',()=>{
  const app=bardApp();
  app.click('open-notes');
  app.click('world-note-edit');
  const html=app.element('modal-content').innerHTML;
  assert.doesNotMatch(html,/Link to|link-category|link-picker/);
  assert.match(html,/note-body/);
  let body='';
  app.input('',{id:'note-body',value:'Ask @person osric',focus(){},setRangeText(t,a,b){body=this.value.slice(0,a)+t+this.value.slice(b)}});
  app.click('mention',{index:'0'});
  assert.equal(body.trim(),'Ask');
  assert.match(app.element('lore-selection').innerHTML,/Remove Osric Vane/);
  app.submit('world-note-form',{title:'Question',body,'link-subject-osric-vane':'on'});
  const restored=openApp(app.state());
  const note=restored.state().characters[0].worldNotes[0];
  assert.deepEqual(note.links,['subject-osric-vane']);
  restored.click('world-note-open',{id:note.id});
  assert.match(restored.element('modal-content').innerHTML,/person-tools.*class="icon-btn" data-action="graph" data-id="note-.*Connections · 1.*world-note-edit.*record-details/s);
  assert.doesNotMatch(restored.element('modal-content').innerHTML,/inline-mention|graph-open/);
  restored.click('world-note-edit',{id:note.id});
  assert.match(restored.element('modal-content').innerHTML,/name="link-subject-osric-vane"/);
  restored.click('toggle-link',{id:'subject-osric-vane'});
  assert.doesNotMatch(restored.element('lore-selection').innerHTML,/Osric Vane/);
  restored.submit('world-note-form',{title:'Question',body:'Ask later'},{id:note.id});
  assert.deepEqual(restored.state().characters[0].worldNotes[0].links,[]);
});

test('graph adds persistent two-way connections, previews on hold and disconnects',()=>{
  const app=bardApp(), id='subject-osric-vane', other='subject-aurelio-lucente';
  app.click('graph',{id});
  app.click('graph-add');
  app.input('',{id:'graph-query',value:'@person aurelio'});
  assert.match(app.element('mentions').innerHTML,/Aurelio Lucente/);
  app.click('mention',{index:'0'});
  assert.deepEqual(app.state().characters[0].worldConnections,[[id,other]]);
  const restored=openApp(app.state());
  restored.click('graph',{id:other});
  assert.match(restored.element('modal-content').innerHTML,/Osric Vane/);
  const node={dataset:{id,action:'graph'},isConnected:true};
  const target={closest:()=>node};
  restored.fire('pointerdown',{target,button:0,clientX:1,clientY:4});
  restored.fire('pointermove',{clientX:40,clientY:4});
  restored.longPress();
  assert.equal(restored.element('node-preview').innerHTML,undefined);
  restored.fire('pointerdown',{target,button:0});
  restored.longPress();
  assert.match(restored.element('node-preview').innerHTML,/Osric Vane.*Disconnect/s);
  restored.fire('click',{target,preventDefault(){}});
  assert.match(restored.element('modal-content').innerHTML,/data-action="lore-go" data-id="subject-aurelio-lucente"/);
  restored.click('graph-add');
  restored.input('',{id:'graph-query',value:'Osric'});
  assert.doesNotMatch(restored.element('mentions').innerHTML,/Osric Vane/);
  restored.click('graph-remove',{id});
  assert.deepEqual(restored.state().characters[0].worldConnections,[]);
});

test('mention filters cover every target type in notes, entries and graph search',()=>{
  const app=bardApp();
  app.submit('relationship-form',{name:'Mira',depth:'1'},{index:''});
  app.submit('world-note-form',{title:'Dockside',body:'A clue'});
  for(const id of ['note-body','entry-body','graph-query']){
    if(id==='graph-query'){
      app.click('graph',{id:'subject-osric-vane'});
      app.click('graph-add');
    } else app.click(id==='entry-body'?'entry-edit':'world-note-edit');
    const search=value=>{
      app.input('',{id,value});
      return app.element('mentions').innerHTML;
    };
    for(const [type,queries] of Object.entries({
      Place:['place','places'],Person:['person','person aurelio'],Event:['event','events'],
      Organization:['organization','organizations'],Info:['info'],Document:['docu','document','documents'],
      Note:['note','notes'],Relationship:['rel','rela','relat','relationship','relationships','REL Mira','rela mir']
    })){
      for(const query of queries){
        const html=search('@'+query);
        const types=[...html.matchAll(/<small>(.*?)<\/small>/g)].map(m=>m[1]);
        assert.deepEqual([...new Set(types)],[type],id+' '+query+' '+html.slice(0,140));
      }
    }
    assert.equal(search('@map').includes('<small>Map</small>'),id==='note-body');
  }
});

test('empty relationship filter explains the source and refreshes after adding a relationship',()=>{
  const app=bardApp();
  app.click('world-note-edit');
  app.input('',{id:'note-body',value:'@rel'});
  assert.match(app.element('mentions').innerHTML,/No relationships saved/);
  app.submit('relationship-form',{name:'Mira',depth:'0'},{index:''});
  app.click('world-note-edit');
  app.input('',{id:'note-body',value:'@rela'});
  assert.match(app.element('mentions').innerHTML,/Mira/);
});

test('connection-only lines and parent cards stay out of articles, with edges intact',()=>{
  const app=bardApp();
  app.click('lore-go',{id:'subject-osric-vane'});
  assert.doesNotMatch(app.screen(),/Regional guide|class="ledger-row"/);
  app.click('entry-edit');
  app.submit('world-entry-form',{type:'Person',name:'Test01',body:'A local.\n\n@[Kingdom of Aldermark]'});
  assert.doesNotMatch(app.screen(),/inline-mention|Regional guide/);
  assert.match(app.screen(),/aria-label="Connections · 1".*A local/s);
  const entry=app.state().characters[0].worldEntries[0];
  app.click('graph',{id:entry.id});
  assert.match(app.element('modal-content').innerHTML,/Kingdom of Aldermark/);
});

test('graph tools precede the nodes and selection guards stay inside the graph',()=>{
  const app=bardApp();
  app.click('graph',{id:'kingdom-of-aldermark'});
  assert.match(app.element('modal-content').innerHTML,/data-action="graph-add".*class="graph-stage".*class="graph-controls"/s);
  for (const event of ['selectstart','contextmenu']) {
    for (const inside of [true,false]) {
      let blocked=false;
      const target={closest:selector=>inside && ['.graph-stage','#node-preview'].includes(selector) ? {} : null};
      app.fire(event,{target,preventDefault(){blocked=true}});
      assert.equal(blocked,inside);
    }
  }
});

test('removed map placeholders stay out of the directory and mentions',()=>{
  const app=bardApp();
  app.click('nav',{screen:'encyclopedia'});
  assert.doesNotMatch(app.screen(),/Ysmere|The Collegium|<h2>World map/);
  app.click('entry-edit');
  app.input('',{id:'entry-body',value:'@place'});
  const options=app.element('mentions').innerHTML;
  assert.doesNotMatch(options,/Ysmere|The Collegium/);
  assert.match(options,/Northgate/);
});

test('all campaign entries open with content and matching bidirectional graph edges',()=>{
  const app=bardApp();
  app.click('nav',{screen:'encyclopedia'});
  const entries=app.allEntries();
  const ids=new Set(entries.map(e=>e.id));
  assert.equal(ids.size,entries.length);
  assert.equal(entries.filter(e=>e.heading).length,16);
  const links=new Map();
  for(const e of entries){
    assert.ok(e.body.trim(),e.name);
    if(e.parent) assert.ok(ids.has(e.parent),e.name);
    app.click('lore-go',{id:e.id});
    assert.ok(app.screen().includes('data-action="graph" data-id="'+e.id+'"'),e.name);
    assert.doesNotMatch(app.screen(),/>undefined<|\[object Object\]|into the The Carrow|credit\.\./);
    for(const [i] of (e.guide?.topics||[]).entries()){
      assert.ok(app.screen().includes('id="topic-'+i+'"'),e.name);
    }
    app.click('graph',{id:e.id});
    const {origin,nodes,edges}=app.graphState().layout;
    assert.equal(origin.item.id,e.id);
    assert.equal(new Set(nodes.map(n=>n.item.id)).size,nodes.length);
    const direct=nodes.filter(n=>n.role==='direct');
    assert.ok(direct.length,e.name);
    assert.equal(edges.filter(edge=>edge.kind==='spoke').length,direct.length);
    links.set(e.name,new Set(direct.map(n=>n.item.name)));
    for(const [i,a] of nodes.entries())for(const b of nodes.slice(i+1)){
      assert.ok(Math.abs(a.x-b.x)>=132 || Math.abs(a.y-b.y)>=78,e.name);
    }
  }
  for(const [source,targets] of links)for(const target of targets){
    assert.notEqual(source,target);
    assert.ok(links.get(target)?.has(source),source+' / '+target);
  }
  for(const [source,target] of [['House Lucente','Aurelio Lucente'],['Greywatch','Marshal Hadrian Crake'],
    ['Emergency Obsidional Warrant','House Castellane'],['The Harrowfall','Osric Vane'],
    ['The gold rush','The Covenant of the One'],['The Northreach','Unrest in the Northreach']]){
    assert.ok(links.get(source).has(target),source);
  }
});

test('subject excerpts stay focused and older note links survive in the graph',()=>{
  const state=bardApp().state();
  state.characters[0].worldNotes=[{id:'old',title:'Report',body:'',links:['subject-the-harrowfall']}];
  const app=openApp(state);
  const body=name=>app.allEntries().find(e=>e.name===name).body;
  assert.match(body('The Ironsworn'),/Marshal Hadrian Crake/);
  assert.doesNotMatch(body('The Ironsworn'),/rose to prominence/);
  assert.match(body('The Order'),/registry of oaths/);
  assert.doesNotMatch(body('Lowlands'),/Heavy cavalry/);
  assert.doesNotMatch(body('Free Row'),/Long Quay/);
  app.click('graph',{id:'note-old'});
  assert.ok(app.graphState().layout.nodes.some(n=>n.role==='direct' && n.item.name==='The Harrowfall'));
});

test('The Five Powers connects to every realm in both directions, including edited Aldermark',()=>{
  const saved=bardApp().state();
  saved.characters[0].worldEntries=[{id:'kingdom-of-aldermark',name:'Aldermark',type:'Place',body:'Updated',links:[]}];
  const app=openApp(saved),id='the-five-powers';
  const direct=()=>Array.from(app.graphState().layout.nodes).filter(n=>n.role==='direct').map(n=>n.item.id);
  app.click('graph',{id});
  const realms=direct();
  assert.deepEqual(realms.sort(),['free-state-of-vendrel','isle-of-eolass','kingdom-of-aldermark','the-carrow-republic','tsardom-of-kharvesk']);
  for(const realm of realms){
    app.click('graph',{id:realm});
    assert.ok(direct().includes(id));
  }
});

test('overseas overview mirrors Places and The Harrow keeps its Harrowfall link',()=>{
  const app=bardApp();
  const direct=id=>{
    app.click('graph',{id});
    return Array.from(app.graphState().layout.nodes).filter(n=>n.role==='direct').map(n=>n.item.id);
  };
  for(const [id,name,count] of [['lands-across-the-sea','Lands Across the Sea',2]]){
    const entries=app.allEntries();
    assert.ok(entries.some(e=>e.id===id && e.name===name && e.type==='Info' && e.group==='World overview'));
    const members=Array.from(entries).filter(e=>e.type==='Place' && e.group===name).map(e=>e.id);
    assert.equal(members.length,count);
    assert.deepEqual(direct(id).sort(),members.sort());
    for(const place of members) assert.ok(direct(place).includes(id));
  }
  assert.ok(direct('subject-the-harrow').includes('three-years-ago-the-harrowfall-0-ah'));
});

test('the return arrow marks only the previous node and follows Back',()=>{
  const app=bardApp(), html=()=>app.element('modal-content').innerHTML;
  app.click('graph',{id:'subject-the-harrow'});
  assert.doesNotMatch(html(),/graph-return-arrow/);
  app.click('graph-explore',{id:'kingdom-of-aldermark'});
  assert.match(html(),/aria-label="Back to The Harrow"/);
  assert.equal(html().match(/graph-return-arrow/g).length,1);
  assert.match(html(),/<small><svg class="graph-return-arrow"[^]*?<\/svg>Place<\/small><span>The Harrow<\/span>/);
  app.click('graph-explore',{id:'subject-the-harrow'});
  assert.doesNotMatch(html(),/graph-return-arrow/);
  assert.equal(app.graphState().layout.origin.item.name,'The Harrow');
});

test('graph filters combine categories on one canvas and survive navigation',()=>{
  const app=bardApp(),id='kingdom-of-aldermark';
  const html=()=>app.element('modal-content').innerHTML;
  const filter=type=>app.click('graph-filter',{type});
  const types=()=>[...html().matchAll(/<small>([^<]+)<\/small><span>/g)].map(m=>m[1]);
  app.click('graph',{id});
  assert.match(html(),/graph-filters/);
  filter('Person');
  assert.deepEqual(types(),['Person','Person','Person','Place']);
  assert.match(html(),/Kingdom of Aldermark/);
  assert.doesNotMatch(html(),/link-pager/);
  filter('Info');
  assert.doesNotMatch(html(),/link-pager/);
  assert.ok(types().slice(0,-1).every(t=>['Person','Info'].includes(t)));
  assert.equal(types().length,10);
  filter('Person');
  assert.deepEqual(types(),['Info','Info','Info','Info','Info','Info','Place']);
  filter('');
  assert.equal(app.graphState().layout.nodes.filter(n=>n.role==='direct').length,19);
  filter('Person');
  app.click('graph-explore',{id:'subject-osric-vane'});
  assert.match(html(),/data-role="previous"[^>]*data-id="kingdom-of-aldermark"/);
  assert.match(html(),/graph-filters/);
  app.click('graph-back');
  assert.deepEqual(types(),['Person','Person','Person','Place']);
});

test('graph keeps context at a border town, supports breadcrumb jumps and draws cross-links',()=>{
  const app=bardApp(),id='kingdom-of-aldermark';
  app.click('graph',{id});
  app.click('graph-explore',{id:'subject-greywatch'});
  const {nodes,edges}=app.graphState().layout;
  assert.ok(nodes.some(n=>n.role==='secondary' && n.item.id==='subject-osric-vane'));
  assert.ok(nodes.some(n=>n.role==='direct' && n.item.name==='The Ironsworn'));
  assert.equal(edges.filter(e=>e.kind==='return').length,1);
  assert.equal(new Set(nodes.map(n=>n.item.id)).size,nodes.length);
  app.click('graph-explore',{id:'subject-osric-vane'});
  app.click('graph-back',{index:'0'});
  assert.equal(app.graphState().layout.origin.item.id,id);
  const saved=app.state();
  saved.characters[0].worldConnections=[['subject-greywatch','subject-osric-vane']];
  const restored=openApp(saved);
  restored.click('graph',{id});
  assert.ok(restored.graphState().layout.edges.some(e=>e.kind==='cross'));
});

test('graph cards stay separate and gestures preserve the camera on Back',()=>{
  const app=bardApp();
  for(let count=1;count<=30;count++){
    for(let angle=0;angle<6.3;angle+=.1){
      const nodes=[{x:0,y:0},...app.graphRing(count,angle)];
      nodes.forEach((a,i)=>assert.ok(nodes.slice(i+1).every(b=>Math.abs(a.x-b.x)>=144||Math.abs(a.y-b.y)>=78)));
    }
  }
  app.click('graph',{id:'kingdom-of-aldermark'});
  const events={},map={style:{},querySelectorAll:()=>[]};
  const viewport={clientWidth:390,clientHeight:520,focus(){},querySelector:()=>map,
    addEventListener:(name,fn)=>events[name]=fn,setPointerCapture(){},
    getBoundingClientRect:()=>({left:0,top:0,width:390,height:520})};
  app.mountGraph(viewport,app.graphState().layout,null,null);
  const pointer=(name,pointerId,clientX)=>events[name]({pointerId,button:0,clientX,clientY:260,target:{closest:()=>null}});
  const initial=app.graphState().camera;
  pointer('pointerdown',1,100);
  pointer('pointermove',1,130);
  assert.equal(app.graphState().camera.x,30);
  pointer('pointerdown',2,200);
  pointer('pointermove',2,270);
  pointer('pointerup',2,270);
  pointer('pointerup',1,130);
  const moved=app.graphState().camera;
  assert.equal(moved.z,initial.z*2);
  let suppressed=false;
  events.click({detail:1,preventDefault(){},stopPropagation(){suppressed=true}});
  assert.ok(suppressed);
  app.click('graph-fit');
  assert.ok(app.graphState().camera.z<moved.z);
  app.click('graph-center');
  assert.deepEqual(app.graphState().camera,initial);
  app.click('graph-in');
  events.keydown({key:'ArrowUp',preventDefault(){}});
  const saved=app.graphState().camera;
  assert.equal(saved.y,48);
  assert.ok(saved.z>initial.z);
  app.click('graph-explore',{id:'subject-greywatch'});
  app.click('graph-back');
  assert.deepEqual(app.graphState().camera,saved);
});

test('dice overlay receives the actual results once, including discarded dice',()=>{
  const app=bardApp(), calls=[];
  app.onAnimation(result=>calls.push(JSON.parse(JSON.stringify(result))));
  app.click('quick-roll');
  app.submit('reference-roll-form',{choice:'DEX',extra:'disadvantage'},{id:'move-trade-blows'});
  assert.deepEqual(calls.pop(),{dice:[4,4,4],sides:6,total:10,mod:2,omitted:0});
  app.submit('quick-dice-form',{count:'2',sides:'20',modifier:'-1'});
  assert.deepEqual(calls.pop(),{dice:[11,11],sides:20,total:21,mod:-1});
  app.submit('spell-damage-form',{formula:'2d8+1',mode:'higher'});
  assert.deepEqual(calls.pop(),{dice:[5,5],sides:8,total:11,mod:1,dropped:[5,5]});
  app.submit('exchange',{weapon:'cane'},{total:'10'},{value:'maximum'});
  app.click('quick-roll');
  assert.equal(calls.length,0);
});

test('move totals and outcome text wait together for the dice to land',()=>{
  const app=bardApp();
  let land;
  app.onAnimation((payload,done)=>{land=done; return true;});
  app.click('quick-roll');
  const result=app.element('reference-roll-result'),outcome=app.element('reference-roll-outcome');
  const before=[result.innerHTML,outcome.innerHTML];
  app.submit('reference-roll-form',{choice:'DEX',extra:'normal'},{id:'move-trade-blows'});
  assert.deepEqual([result.innerHTML,outcome.innerHTML],before);
  land();
  assert.match(result.innerHTML,/dice-result">10/);
  assert.match(outcome.innerHTML,/Full success/);
});

test('legacy leading links become removable editor connections without prefixing prose',()=>{
  const state=bardApp().state(),id='entry-legacy',place='kingdom-of-aldermark';
  state.characters[0].worldEntries=[{id,name:'Test',type:'Person',body:'@[Kingdom of Aldermark] this is a test',
    refs:[{label:'Kingdom of Aldermark',id:place}],links:[place]}];
  const app=openApp(state);
  app.click('lore-go',{id});
  assert.match(app.screen(),/aria-label="Connections · 1".*this is a test/s);
  assert.doesNotMatch(app.screen(),/inline-mention|Kingdom of Aldermark this is a test/);
  app.click('entry-edit',{id});
  const editor=app.element('modal-content').innerHTML;
  assert.match(editor,/Remove Kingdom of Aldermark/);
  assert.match(editor,/>this is a test<\/textarea>/);
  assert.doesNotMatch(editor,/@\[Kingdom/);
});

test('Ledger people stay through settlement, search by affiliation and stay separate from PC relationships',()=>{
  const state=bardApp().state(), c=state.characters[0];
  delete c.knownPeople;
  c.debts=[{id:'one',name:'Celia Marr',direction:'owed',size:'Big'},
    {id:'two',name:'Celia Marr',direction:'owe',size:'Small',settled:true},
    {id:'three',name:'Old contact',direction:'owe',size:'Small',settled:true}];
  const app=openApp(state);
  app.click('nav',{screen:'ledger'});
  app.click('workspace-section',{section:'people'});
  assert.match(app.screen(),/data-section="people".*data-section="debts"/s);
  assert.match(app.screen(),/House Lucente.*Celia Marr.*1 debt/s);
  assert.match(app.screen(),/Old contact/);
  assert.match(app.screen(),/Osric Vane/);
  app.input('',{id:'ledger-search',value:'lucente'});
  assert.doesNotMatch(app.element('ledger-results').innerHTML,/Old contact/);
  assert.match(app.element('ledger-results').innerHTML,/Celia Marr/);
  const id=app.allEntries().find(p=>p.name==='Celia Marr').id;
  app.click('ledger-person',{id});
  assert.match(app.element('modal-content').innerHTML,/View 1 active debt and settled debts/);
  assert.doesNotMatch(app.element('modal-content').innerHTML,/Big favor/);
  app.click('person-debts',{id});
  assert.match(app.element('modal-content').innerHTML,/Owed to me.*Big favor.*Settled/s);
  assert.doesNotMatch(app.element('modal-content').innerHTML,/Remove from Ledger/);
  app.submit('character-record-form',{...c.debts[0],settled:'yes'},{key:'debts',id:'one'});
  app.click('ledger-person',{id});
  assert.doesNotMatch(app.element('modal-content').innerHTML,/Remove from Ledger/);
  const restored=openApp(app.state());
  restored.click('nav',{screen:'ledger'});
  restored.click('workspace-section',{section:'people'});
  assert.match(restored.screen(),/Celia Marr/);
  assert.ok(restored.allEntries().some(p=>p.id===id));
  assert.equal(restored.state().characters[0].debts.length,3);
  assert.equal(restored.state().characters[0].relationships.length,0);
});

test('Ledger adds existing and new People and tracks encyclopedia edits by ID',()=>{
  const app=bardApp();
  app.click('nav',{screen:'ledger'});
  app.click('workspace-section',{section:'people'});
  assert.match(app.screen(),/Osric Vane/);
  app.click('ledger-create');
  assert.match(app.element('modal-content').innerHTML,/data-ledger="true"/);
  app.submit('world-entry-form',{name:'Mira',type:'Person',body:'Merchant'},{id:'',ledger:'true'});
  assert.match(app.screen(),/Mira.*Merchant/s);
  const key=app.allEntries().find(p=>p.name==='Mira').id;
  app.click('lore-go',{id:key});
  assert.doesNotMatch(app.screen(),/ledger-toggle|Remove from Ledger/);
  app.click('entry-edit',{id:key});
  app.submit('world-entry-form',{name:'Mira Dawn',type:'Person',body:'First mate'},{id:key});
  const next=openApp(app.state());
  next.click('nav',{screen:'ledger'});
  next.click('workspace-section',{section:'people'});
  assert.match(next.screen(),/Mira Dawn.*First mate/s);
  assert.match(next.screen(),/Osric Vane/);
  assert.doesNotMatch(next.screen(),/Merchant/);
});

test('Ledger searches the full profile, settled favors and linked notes without duplicating notes',()=>{
  const state=bardApp().state(), c=state.characters[0], id='entry-ledger-test';
  c.knownPeople=[id];
  c.ledgerAffiliations=[id];
  c.worldEntries=[{id,name:'Celia Marr',type:'Person',body:'Procurement agent · Friend\n\n## Background\nTest history'}];
  c.debts=[{id:'test',personId:id,name:'Celia Marr',relationship:'Friend',direction:'owed',size:'Small',settled:true,details:'Recovered <cargo>'}];
  c.worldNotes=[{id:'n',title:'Delivery',body:'Red wax seal',links:[id,'debt-test']}];
  const app=openApp(state);
  app.click('nav',{screen:'ledger'});
  app.click('workspace-section',{section:'people'});
  for(const value of ['Test history','cargo','wax seal']){
    app.input('',{id:'ledger-search',value});
    assert.match(app.element('ledger-results').innerHTML,/Celia Marr/);
  }
  app.click('ledger-person',{id});
  const html=app.element('modal-content').innerHTML;
  const checkIcons=(markup,actions)=>{
    for(const action of actions){
      const button=markup.split('data-action="'+action+'"')[1].split('</button>')[0];
      assert.match(button,/aria-label="[^"]+"[^>]*><svg.*<\/svg>$/s);
    }
  };
  checkIcons(html,['graph','ledger-edit']);
  assert.doesNotMatch(html,/data-action="lore-go"/);
  assert.equal(html.match(/Friend/g).length,1);
  app.click('debt-open',{id:'test'});
  checkIcons(app.element('modal-content').innerHTML,['graph']);
  assert.doesNotMatch(app.element('modal-content').innerHTML,/data-action="lore-go"/);
  assert.match(html,/View 0 active debts and settled debts.*Background.*Test history.*Delivery/s);
  assert.doesNotMatch(html,/Recovered &lt;cargo&gt;|Debt history/);
  app.click('person-debts',{id});
  assert.match(app.element('modal-content').innerHTML,/Settled.*Recovered &lt;cargo&gt;/s);
  assert.equal(html.split('Red wax seal').length,2);
  app.click('lore-go',{id});
  assert.match(app.screen(),/class="icon-btn comment-count debt-count" data-action="person-debts"/);
  const edited=app.state();
  edited.characters[0].worldEntries[0].body='Procurement agent · Friend';
  assert.equal(openApp(edited).allEntries().find(e=>e.id===id).body,'Procurement agent · Friend');
});

test('Ledger bookmarks retain live entries and notes independently of the people list',()=>{
  const app=bardApp();
  app.click('nav',{screen:'ledger'});
  assert.match(app.screen(),/data-section="people".*data-section="debts".*data-section="bookmarks"/s);
  const id='subject-osric-vane';
  app.click('lore-go',{id});
  assert.match(app.screen(),/data-action="bookmark-toggle"/);
  app.click('bookmark-toggle',{id});
  app.click('quick-note',{link:id});
  app.submit('world-note-form',{title:'Reminder',body:'At noon',['link-'+id]:'on'},{id:''});
  const note=app.state().characters[0].worldNotes[0];
  app.click('world-note-open',{id:note.id});
  assert.match(app.element('modal-content').innerHTML,/data-action="bookmark-toggle"/);
  app.click('bookmark-toggle',{id:'note-'+note.id});
  const next=openApp(app.state());
  next.click('nav',{screen:'ledger'});
  next.click('workspace-section',{section:'bookmarks'});
  assert.match(next.screen(),/Reminder.*At noon.*Osric Vane/s);
  assert.doesNotMatch(next.screen(),/data-action="bookmark-toggle"/);
  next.click('lore-go',{id});
  assert.match(next.screen(),/aria-label="Remove bookmark"/);
  next.click('bookmark-toggle',{id});
  next.click('nav',{screen:'ledger'});
  next.click('workspace-section',{section:'bookmarks'});
  assert.doesNotMatch(next.screen(),/Osric Vane/);
  assert.match(next.screen(),/Reminder/);
  assert.ok(next.allEntries().some(e=>e.id===id));
  next.click('workspace-section',{section:'people'});
  assert.match(next.screen(),/Osric Vane/);
});

test('Ledger comments link to the selected debt and appear in the person history',()=>{
  const state=bardApp().state(),c=state.characters[0];
  c.debts=[{id:'cargo',name:'Mira',size:'Big',direction:'owed'}];
  const app=openApp(state);
  app.click('nav',{screen:'ledger'});
  assert.doesNotMatch(app.screen(),/data-link="debt-cargo"/);
  app.click('debt-open',{id:'cargo'});
  assert.match(app.element('modal-content').innerHTML,/data-action="quick-note" data-link="debt-cargo".*ledger-summary/s);
  app.click('quick-note',{link:'debt-cargo'});
  assert.match(app.element('modal-content').innerHTML,/name="link-debt-cargo"/);
  app.submit('world-note-form',{body:'Payment on Friday','link-debt-cargo':'on'},{id:''});
  app.click('debt-open',{id:'cargo'});
  assert.match(app.element('modal-content').innerHTML,/comment-count.*View 1 note.*Payment on Friday/s);
  app.click('ledger-person',{id:app.state().characters[0].debts[0].personId});
  assert.match(app.element('modal-content').innerHTML,/Linked notes.*Payment on Friday/s);
});

test('Vykk restores hidden active contacts, protects both directions and ignores old membership lists',()=>{
  const state=bardApp().state(), c=state.characters[0], id='entry-existing';
  c.knownPeople=['subject-osric-vane'];
  c.worldEntries=[{id,type:'Person',name:'Celia Marr',body:'My edited history'}];
  c.debts=[{id:'a',personId:id,name:'Celia Marr',size:'Big',direction:'owe'},
    {id:'b',personId:id,name:'Celia Marr',size:'Average',direction:'owed'},
    {id:'c',personId:null,name:'Missing sailor',size:'Small',direction:'owe'}];
  const app=openApp(state);
  app.click('nav',{screen:'ledger'});
  app.click('workspace-section',{section:'people'});
  assert.match(app.screen(),/Celia Marr.*My edited history.*2 debts/s);
  assert.match(app.screen(),/Missing sailor/);
  assert.match(app.screen(),/Osric Vane/);
  app.submit('character-record-form',{...c.debts[0],settled:'yes'},{key:'debts',id:'a'});
  app.click('entry-edit',{id});
  assert.doesNotMatch(app.element('modal-content').innerHTML,/data-action="entry-delete"/);
  app.click('entry-delete',{id});
  app.submit('world-entry-form',{name:'Celia Marr',body:'Changed',type:'Place'},{id});
  assert.equal(app.allEntries().find(p=>p.id===id).type,'Person');
  app.submit('character-record-form',{...c.debts[1],settled:'yes'},{key:'debts',id:'b'});
  app.submit('character-record-form',c.debts[1],{key:'debts',id:'b'});
  assert.equal(app.allEntries().filter(p=>p.name==='Celia Marr').length,1);
});

test('New characters of every class keep shared Encyclopedia actions without Vykk tools',()=>{
  const source={window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('./rules-data.js'),'utf8'),source);
  const classes=Object.keys(source.window.ARCANUM_RULES.RULES);
  assert.ok(classes.includes('Bard'));
  for(const className of classes){
    const app=openApp();
    app.submit('new-character-form',{name:'Traveler',className});
    const c=app.state().characters.find(p=>p.name==='Traveler');
    assert.equal(c.className,className);
    assert.equal(c.debts,undefined);
    for(const nav of ['nav-mobile','nav-desktop']) assert.doesNotMatch(app.element(nav).innerHTML,/Ledger/);
    app.click('nav',{screen:'notes'});
    app.click('workspace-section',{section:'relationships'});
    assert.match(app.screen(),/Add relationship/);
    assert.doesNotMatch(app.screen(),/Add debt|data-key="debts"|Owed to me/);
    for(const id of ['subject-osric-vane','subject-house-lucente']){
      app.click('lore-go',{id});
      assert.match(app.screen(),/person-tools.*entry-edit.*quick-note/s);
      assert.doesNotMatch(app.screen(),/bookmark-toggle|ledger-toggle|debt-open/);
      if(id==='subject-osric-vane') assert.match(app.screen(),/class="icon-btn" data-action="graph"/);
    }
  }
});

test('Legacy non-Vykk records stay private and cannot be opened, edited or deleted through Ledger actions',()=>{
  const state=bardApp().state(), c=state.characters[0];
  c.name='Another bard';
  c.debts=[{id:'old',name:'Old creditor',size:'Big',direction:'owe'}];
  const app=openApp(state);
  app.click('nav',{screen:'notes'});
  assert.doesNotMatch(app.screen(),/Old creditor|Add debt/);
  app.click('record-edit',{key:'debts',id:'old'});
  assert.doesNotMatch(app.element('modal-content').innerHTML || '',/Edit debt|Old creditor/);
  app.submit('character-record-form',{name:'Changed',size:'Small',direction:'owe'},{key:'debts',id:'old'});
  app.click('record-delete',{key:'debts',id:'old'});
  assert.equal(app.state().characters[0].debts[0].name,'Old creditor');
});

test('Renaming into and out of Vykk updates Ledger access immediately',()=>{
  const app=openApp();
  app.submit('rename-character-form',{name:'Vykk-draygo'});
  app.click('nav',{screen:'ledger'});
  app.click('workspace-section',{section:'people'});
  assert.match(app.screen(),/Add person/);
  app.submit('rename-character-form',{name:'Other'});
  app.click('nav',{screen:'notes'});
  assert.doesNotMatch(app.screen(),/Add debt|ledger-toggle/);
  assert.doesNotMatch(app.element('nav-mobile').innerHTML,/Ledger/);
});

test('Add item combines type, exact price, unlisted and text search, resetting on reopen',()=>{
  const app=openApp();
  app.click('item-catalog');
  const modal=()=>app.element('modal-content').innerHTML;
  const rows=()=>app.element('catalog-results').innerHTML;
  const price=value=>app.change('',{id:'catalog-price',value});
  const type=value=>app.change('',{id:'catalog-family',value});
  assert.match(modal(),/id="catalog-family".*All types.*Magic items.*id="catalog-price".*All prices.*Broke.*Poor.*Modest.*Comfortable.*Rich.*Unlisted.*<\/select>/s);
  let total=0;
  for(const cost of ['Broke (0)','Poor (1)','Modest (2)','Comfortable (3)','Rich (4)','Unlisted']){
    price(cost);
    const prices=[...rows().matchAll(/Price · ([^<]+)/g)];
    assert.ok(prices.length && prices.every(m=>m[1]===cost));
    total+=prices.length;
  }
  assert.equal(total,140);
  type('Magic items');
  assert.match(rows(),/Adamantine armor/);
  assert.doesNotMatch(rows(),/Ancestral longsword/);
  price('Poor (1)');
  assert.match(rows(),/>0 items</);
  type('Gear');
  app.input('',{id:'catalog-search',value:'Adventuring gear'});
  assert.match(rows(),/Adventuring gear/);
  assert.doesNotMatch(rows(),/Alchemical vials/);
  app.click('close-modal');
  app.click('item-catalog');
  assert.match(modal(),/>140 items</);
});

test('Every Encyclopedia entry type has one Connections icon before Edit targeting the selected entry',()=>{
  const app=bardApp();
  const entries=app.allEntries();
  for(const type of ['Document','Place','Organization','Person','Event','Info']){
    const entry=entries.find(e=>e.type===type && (type!=='Document'||e.name==='Emergency Obsidional Warrant'));
    assert.ok(entry,type);
    app.click('lore-go',{id:entry.id});
    const html=app.screen();
    assert.equal(html.split('data-action="graph"').length,2,type);
    assert.ok(html.includes('class="icon-btn" data-action="graph" data-id="'+entry.id+'"'),type);
    assert.match(html,/person-tools.*data-action="graph"[^>]*><svg.*?<\/svg><\/button>\s*<button[^>]*data-action="entry-edit"/s);
  }
});

test('Legacy note tokens become removable connections while preserving sentences',()=>{
  const state=bardApp().state(),id='subject-osric-vane';
  state.characters[0].worldNotes=[{id:'old',title:'Meeting',body:'@[Osric Vane]\nAsk @[Osric Vane] tomorrow.',links:[id],refs:[{id,label:'Osric Vane'}]}];
  const app=openApp(state);
  app.click('world-note-edit',{id:'old'});
  const html=app.element('modal-content').innerHTML;
  assert.match(html,/Remove Osric Vane/);
  assert.match(html,/>\s*Ask Osric Vane tomorrow\.<\/textarea>/);
  assert.doesNotMatch(html,/@\[/);
});

test('Vykk sees every Encyclopedia person exactly once, including new people without debts',()=>{
  const state=bardApp().state(),c=state.characters[0];
  c.knownPeople=[];
  c.debts=[];
  const app=openApp(state);
  app.click('entry-edit');
  app.submit('world-entry-form',{type:'Person',name:'Mira Finch',body:'Harbour pilot'},{id:''});
  app.click('nav',{screen:'ledger'});
  app.click('workspace-section',{section:'people'});
  const ids=[...app.screen().matchAll(/data-action="ledger-person" data-id="([^"]+)"/g)].map(m=>m[1]);
  const expected=Array.from(app.allEntries().filter(p=>p.type==='Person'),p=>p.id);
  assert.deepEqual(ids.sort(),expected.sort());
  assert.match(app.screen(),/Mira Finch.*Harbour pilot/s);
  assert.doesNotMatch(app.screen(),/ledger-toggle|ledger-browse|1 debt/);
  assert.deepEqual(app.state().characters[0].debts,[]);
});

test('Ledger pencil edits a shared campaign profile and returns to the filtered People tab',()=>{
  const app=bardApp();
  const id=app.allEntries().find(e=>e.name==='Admiral Dario Alvarenga').id;
  app.click('nav',{screen:'ledger'});
  app.click('workspace-section',{section:'people'});
  app.input('',{id:'ledger-search',value:'Dario'});
  app.click('ledger-person',{id});
  const modal=()=>app.element('modal-content').innerHTML;
  assert.match(modal(),/person-tools.*data-action="ledger-edit".*Edit person/s);
  app.click('ledger-edit',{id});
  assert.match(modal(),/data-ledger="true".*Admiral Dario.*data-action="ledger-person".*Cancel/s);
  app.click('ledger-person',{id});
  assert.match(modal(),/shipbuilder/);
  app.click('ledger-edit',{id});
  app.submit('world-entry-form',{type:'Person',name:'Dario Alvarenga',body:'Explorer\n## History\nFirst voyage'},{id,ledger:'true'});
  assert.match(app.screen(),/ledger-search" value="Dario".*Dario Alvarenga/s);
  assert.match(modal(),/Explorer.*History.*First voyage/s);
  app.click('lore-go',{id});
  assert.match(app.screen(),/Explorer.*First voyage/s);
});

test('Documents use organization headings before places, including reverse and graph links',()=>{
  const state=bardApp().state(), c=state.characters[0];
  c.worldEntries=[
    {id:'entry-letter',type:'Document',name:'Letter of mark',body:'Credentials',links:['subject-house-lucente']},
    {id:'entry-register',type:'Document',name:'Register',body:'Records',links:['the-carrow-republic']},
    {id:'entry-pass',type:'Document',name:'Pass',body:'Permit',links:[]},
    {id:'entry-guild',type:'Organization',name:'Guild',body:'Office',links:['entry-pass']},
    {id:'entry-local',type:'Document',name:'Notice',body:'Rules',links:['the-carrow-republic']},
    {id:'entry-loose',type:'Document',name:'Loose sheet',body:'Unknown',links:[]}
  ];
  c.worldConnections=[['entry-register','subject-house-lucente']];
  const app=openApp(state);
  const group=name=>app.allEntries().find(e=>e.name===name).group;
  assert.equal(group('Letter of mark'),'House Lucente');
  assert.equal(group('Register'),'House Lucente');
  assert.equal(group('Pass'),'Guild');
  assert.equal(group('Notice'),'The Carrow Republic');
  assert.equal(group('Loose sheet'),'Other documents');
  app.click('nav',{screen:'encyclopedia'});
  app.click('world-type',{type:'Document'});
  assert.match(app.screen(),/<h2>House Lucente<\/h2>.*Letter of mark/s);
});

test('Campaign intro, warrant and regional NPCs appear once in Ledger People without adding debts',()=>{
  const app=bardApp(), entries=app.allEntries();
  app.click('nav',{screen:'ledger'});
  app.click('workspace-section',{section:'people'});
  const names=['Osric Vane','Duke Baldric Ashgrove','Marshal Hadrian Crake','Prime Minister Edmund Hallam',
    'Aurelio Lucente','Ettore Garrone','Lady Corinna Delcanto','Admiral Dario Alvarenga',
    'Master Factor V. Corvo','Military Governor of Eastlik Grindfort','Prophet of the Covenant of the One',
    'First Speaker of the Carrow Republic','Former head of government of Carrow'];
  for(const name of names){
    const people=entries.filter(e=>e.type==='Person' && e.name===name);
    assert.equal(people.length,1,name);
    assert.equal(app.screen().split('data-action="ledger-person" data-id="'+people[0].id+'"').length,2,name);
  }
  assert.deepEqual(app.state().characters[0].debts,[]);
  const corvo=entries.find(e=>e.name==='Master Factor V. Corvo');
  assert.equal(corvo.group,'House Castellane');
  app.click('graph',{id:corvo.id});
  const direct=app.graphState().layout.nodes.filter(n=>n.role==='direct').map(n=>n.item.name);
  assert.ok(direct.includes('Emergency Obsidional Warrant') && direct.includes('House Castellane'));
});

test('Campaign profiles describe individuals and preserve uncertainty and player edits',()=>{
  const app=bardApp();
  const people=app.allEntries().filter(e=>e.type==='Person');
  assert.ok(people.every(e=>e.body?.trim()));
  assert.match(people.find(e=>e.name==='Osric Vane').body,/fate remains unknown/);
  assert.match(people.find(e=>e.name.startsWith('Prophet')).body,/claims to have survived/);
  assert.match(people.find(e=>e.name==='Admiral Dario Alvarenga').body,/^Admiral Dario Alvarenga is a shipbuilder/);
  const state=app.state(),c=state.characters[0],id='entry-ledger-local';
  c.ledgerStories=[id];
  c.worldEntries=[{id,type:'Person',name:'Celia Marr',body:'My notes\n\n## Background\nMy own writing'}];
  c.debts=[{id:'local',name:'Celia Marr',personId:id,direction:'owe',size:'Big'}];
  assert.equal(openApp(state).state().characters[0].worldEntries[0].body,c.worldEntries[0].body);
});

test('Ledger combines organization and place filters with search and keeps distinct debt roles',()=>{
  const state=bardApp().state(), c=state.characters[0], id='entry-pilot';
  c.worldEntries=[{id,type:'Person',name:'Mira',body:'Pilot · Friend',links:['subject-house-lucente']}];
  c.debts=['Friend','Mentor','Mentor'].map((relationship,i)=>({id:'d'+i,name:'Mira',personId:id,relationship,direction:'owe',size:'Big'}));
  const app=openApp(state);
  app.click('nav',{screen:'ledger'});
  app.click('workspace-section',{section:'people'});
  assert.match(app.screen(),/All organizations.*House Lucente.*All places.*Free State of Vendrel/s);
  const filter=(ledgerFilter,value)=>app.change('',{dataset:{ledgerFilter},value});
  const rows=()=>app.element('ledger-results').innerHTML;
  filter('Organization','subject-house-lucente');
  assert.match(rows(),/Aurelio Lucente.*Mira/s);
  assert.doesNotMatch(rows(),/Dario Alvarenga|Osric Vane/);
  filter('Place','kingdom-of-aldermark');
  assert.match(rows(),/No people match/);
  filter('Place','free-state-of-vendrel');
  assert.match(rows(),/Aurelio Lucente.*Mira/s);
  app.input('',{id:'ledger-search',value:'Pilot'});
  assert.match(rows(),/Mira/);
  assert.doesNotMatch(rows(),/Aurelio Lucente/);
  app.click('ledger-person',{id});
  const html=app.element('modal-content').innerHTML;
  assert.match(html,/View 3 active debts/);
  assert.doesNotMatch(html,/data-action="debt-open"|Debt history/);
  app.click('person-debts',{id});
  const list=app.element('modal-content').innerHTML;
  assert.equal(list.match(/data-action="debt-open"/g).length,3);
  assert.match(list,/Friend.*Mentor/s);
  app.click('person-debt-add',{id});
  assert.match(app.element('modal-content').innerHTML,/value="Mira".*value="entry-pilot"/s);
  app.input('',{id:'ledger-search',value:''});
  filter('Organization','');
  assert.match(rows(),/Dario Alvarenga/);
  assert.doesNotMatch(rows(),/Osric Vane/);
  filter('Place','');
  assert.match(rows(),/Osric Vane/);
});

test('People search opens Ledger results outside the people directory and clears back to filtered people',()=>{
  const state=bardApp().state(),c=state.characters[0];
  c.debts=[{id:'one',personId:null,name:'Dockyard',size:'Big',details:'Indigo shipment',direction:'owe',settled:true}];
  c.worldNotes=[{id:'a',title:'Route',body:'Indigo delivery',links:['debt-one']},
    {id:'b',title:'Private reminder',body:'Indigo deadline',links:[]}];
  c.ledgerBookmarks=['note-b','kingdom-of-aldermark'];
  const app=openApp(state);
  app.click('nav',{screen:'ledger'});
  app.click('workspace-section',{section:'people'});
  app.change('',{dataset:{ledgerFilter:'Organization'},value:'subject-house-lucente'});
  const search=value=>{
    app.input('',{id:'ledger-search',value});
    return app.element('ledger-results').innerHTML;
  };
  const results=search('INDIGO');
  assert.match(results,/Debts.*data-action="debt-open" data-id="one".*Settled/s);
  assert.match(results,/Bookmarks.*data-id="note-b".*Private reminder/s);
  assert.match(results,/Linked notes.*data-action="world-note-open" data-id="a"/s);
  app.click('debt-open',{id:'one'});
  assert.match(app.element('modal-content').innerHTML,/Indigo shipment/);
  assert.match(search('Aldermark'),/Bookmarks.*data-id="kingdom-of-aldermark"/s);
  assert.match(search('The Oldest Game'),/Abilities.*data-action="reference-open"/s);
  const restored=search('');
  assert.match(restored,/Aurelio Lucente/);
  assert.doesNotMatch(restored,/Dockyard|Private reminder|Dario Alvarenga/);
});

test('Harrow overview links, edits, comments and bookmarks migrate to one place',()=>{
  const state=bardApp().state(), c=state.characters[0], place='subject-the-harrow', old='harrow-region';
  c.worldEntries=[{id:old,type:'Info',name:'Harrow region',body:'Expedition log',links:['subject-osric-vane']},
    {id:place,type:'Place',name:'The Harrow',body:'My description',links:[old]},
    {id:'entry-log',type:'Document',name:'Log',body:'Notes',links:[old,place]}];
  c.worldNotes=[{id:'n',title:'Camp',body:'Location',links:[old],refs:[{label:'Harrow region',id:old}]}];
  c.worldConnections=[[old,place],[old,'subject-osric-vane'],['subject-osric-vane',place]];
  c.ledgerBookmarks=[old,place];
  const app=openApp(openApp(state).state()), saved=app.state().characters[0];
  assert.ok(!app.allEntries().some(e=>e.id===old));
  assert.deepEqual(saved.ledgerBookmarks,[place]);
  assert.equal(saved.worldConnections.length,1);
  assert.equal(saved.worldNotes.length,2);
  assert.equal(saved.worldNotes[0].refs[0].id,place);
  assert.deepEqual(saved.worldEntries.find(e=>e.id==='entry-log').links,[place]);
  app.click('lore-go',{id:place});
  assert.match(app.screen(),/person-tools.*comment-count.*View 2 comments.*My description/s);
  app.click('entry-comments',{id:place});
  assert.match(app.screen(),/Camp/);
  assert.match(app.screen(),/Notes on the Harrow/);
});

test('Debt bookmarks open the correct debt, follow edits and settlement, and clear on deletion',()=>{
  const state=bardApp().state(),c=state.characters[0];
  c.debts=['a','b'].map(id=>({id,name:'Mira',direction:'owe',size:'Big',details:'Cargo '+id}));
  const app=openApp(state);
  app.click('nav',{screen:'ledger'});
  app.click('debt-open',{id:'b'});
  assert.match(app.element('modal-content').innerHTML,/data-action="bookmark-toggle" data-id="debt-b"/);
  app.click('bookmark-toggle',{id:'debt-b'});
  const next=openApp(app.state());
  next.click('nav',{screen:'ledger'});
  next.click('workspace-section',{section:'bookmarks'});
  assert.match(next.screen(),/debt-b.*Mira.*Big favor.*Cargo b/s);
  assert.doesNotMatch(next.screen(),/Cargo a|bookmark-toggle/);
  next.click('lore-go',{id:'debt-b'});
  assert.match(next.element('modal-content').innerHTML,/Remove bookmark.*Cargo b/s);
  next.click('record-edit',{key:'debts',id:'b'});
  next.submit('character-record-form',{...c.debts[1],size:'Small',settled:'yes'},{key:'debts',id:'b'});
  assert.match(next.screen(),/Small favor.*Settled/s);
  next.click('record-delete',{key:'debts',id:'b'});
  assert.deepEqual(next.state().characters[0].ledgerBookmarks,[]);
  assert.doesNotMatch(next.screen(),/debt-b/);
});

test('PC relationships create one linked Person, retain identity through edits and leave the profile on removal',()=>{
  for(const app of [bardApp(),openApp()]){
    const fields={name:'Rowan',description:'Travel companion',depth:'1'};
    app.submit('relationship-form',fields,{index:''});
    const state=app.state(), c=state.characters.find(x=>x.id===state.activeId);
    const {id,personId}=c.relationships[0];
    assert.ok(personId);
    const next=openApp(state);
    assert.equal(next.allEntries().filter(e=>e.name==='Rowan').length,1);
    for(const [a,b] of [[personId,'rel-'+id],['rel-'+id,personId]]){
      next.click('graph',{id:a});
      assert.ok(next.graphState().layout.nodes.some(n=>n.role==='direct' && n.item.id===b));
    }
    next.click('entry-edit',{id:personId});
    next.submit('world-entry-form',{type:'Person',name:'Rowan Grey',body:'Detailed biography'},{id:personId});
    assert.equal(next.state().characters.find(x=>x.id===state.activeId).relationships[0].name,'Rowan Grey');
    next.submit('relationship-form',{...fields,name:'Rowan Vale',description:'Friend'},{index:'0'});
    const person=next.allEntries().find(e=>e.id===personId);
    assert.equal(person.name,'Rowan Vale');
    assert.equal(person.body,'Detailed biography');
    next.click('relationship-delete',{index:'0'});
    assert.ok(next.allEntries().some(e=>e.id===personId));
  }
});

test('Existing PCs reuse a unique matching personal entry and expose relationship notes in Ledger',()=>{
  const state=bardApp().state(), c=state.characters[0];
  c.worldEntries=[{id:'entry-ally',type:'Person',name:'Rowan',body:'My own history'}];
  c.relationships=[{id:'ally',name:'Rowan',depth:1,description:'Friend'}];
  c.worldNotes=[{id:'visit',title:'Visit',body:'A new route',links:['rel-ally']}];
  const app=openApp(openApp(state).state());
  assert.equal(app.state().characters[0].relationships[0].personId,'entry-ally');
  assert.equal(app.allEntries().filter(e=>e.name==='Rowan').length,1);
  app.click('nav',{screen:'ledger'});
  app.click('workspace-section',{section:'people'});
  app.click('ledger-person',{id:'entry-ally'});
  assert.match(app.element('modal-content').innerHTML,/My own history.*A new route/s);
});

test('Legacy depth-zero PCs with no description appear last in both People directories',()=>{
  const state=bardApp().state(), c=state.characters[0];
  c.relationships=['Cass','Pip'].map(name=>({id:name.toLowerCase(),name,depth:0,description:''}));
  c.relationships[1].personId='entry-missing';
  const app=openApp(openApp(state).state());
  app.click('nav',{screen:'encyclopedia'});
  app.click('world-type',{type:'Person'});
  const html=app.screen();
  assert.match(html,/<h2>Player characters<\/h2>.*Cass.*Player character · Depth 0.*Pip.*Player character · Depth 0/s);
  assert.ok(html.indexOf('Player characters')>html.indexOf('House Lucente'));
  for(const [i,r] of app.state().characters[0].relationships.entries()){
    assert.deepEqual(Array.from(app.allEntries().filter(e=>e.type==='Person' && e.name===r.name),e=>e.id),[r.personId]);
    app.input('#lore-search',{id:'lore-search',value:r.name});
    assert.ok(app.element('lore-results').innerHTML.includes('data-id="'+r.personId+'"'));
    app.click('relationship-open',{index:String(i)});
    assert.ok(app.element('modal-content').innerHTML.includes('data-id="'+r.personId+'"'));
  }
  app.click('nav',{screen:'ledger'});
  app.click('workspace-section',{section:'people'});
  assert.match(app.screen(),/House Lucente.*Player characters.*Cass.*Pip/s);
});

test('Relationship actions stay above depth and expose zero notes and a direct profile link',()=>{
  const app=bardApp();
  app.submit('relationship-form',{name:'Cass',depth:'0',description:''},{index:''});
  const {personId}=app.state().characters[0].relationships[0];
  app.click('relationship-open',{index:'0'});
  const html=app.element('modal-content').innerHTML;
  assert.match(html,/person-tools.*data-action="lore-go".*class="icon-btn" data-action="graph".*comment-count.*View 0 notes.*profile-depth/s);
  assert.doesNotMatch(html,/>View notes<|graph-open/);
  app.click('lore-go',{id:personId});
  assert.match(app.screen(),/Cass.*entry-edit/s);
});

test('Debt and Ledger note counters open exactly the notes shown in each profile',()=>{
  const state=bardApp().state(),c=state.characters[0];
  c.debts=[{id:'cargo',name:'Mira',direction:'owed',size:'Big',personId:'entry-mira'}];
  c.worldEntries=[{id:'entry-mira',type:'Person',name:'Mira',body:'Harbor pilot'}];
  c.worldNotes=['debt-cargo','entry-mira','map-world'].map((id,i)=>({id:'n'+i,title:'Logbook '+i,body:'Report',links:[id]}));
  const app=openApp(state);
  app.click('debt-open',{id:'cargo'});
  assert.match(app.element('modal-content').innerHTML,/data-action="ledger-person" data-id="entry-mira".*View 1 note.*ledger-summary debt-summary/s);
  app.click('entry-comments',{id:'debt-cargo'});
  assert.match(app.screen(),/Logbook 0/);
  assert.doesNotMatch(app.screen(),/Logbook [12]/);
  app.click('debt-open',{id:'cargo'});
  app.click('ledger-person',{id:'entry-mira'});
  assert.match(app.element('modal-content').innerHTML,/ledger-notes.*View 2 notes.*Harbor pilot/s);
  app.click('ledger-notes',{id:'entry-mira'});
  assert.match(app.screen(),/Logbook 0/);
  assert.match(app.screen(),/Logbook 1/);
  assert.doesNotMatch(app.screen(),/Logbook 2/);
});

test('Debt amount changes on the card persist without changing its linked person or history',()=>{
  const state=bardApp().state(),c=state.characters[0];
  c.debts=[{id:'ship',name:'Mira',direction:'owe',size:'Big',details:'Crossing',settled:true}];
  c.worldNotes=[{id:'crossing',title:'Ship log',body:'Passage',links:['debt-ship']}];
  const app=openApp(state);
  app.click('debt-open',{id:'ship'});
  const before=app.state().characters[0].debts[0];
  const card=()=>app.element('modal-content').innerHTML;
  assert.match(card(),/Open Mira in Ledger.*quick-debt-size.*selected>Big favor/s);
  assert.doesNotMatch(card(),/ledger-summary ledger-row/);
  app.change('',{id:'quick-debt-size',dataset:{id:'ship'},value:'Small'});
  assert.deepEqual(app.state().characters[0].debts[0],{...before,size:'Small'});
  app.submit('quick-debt-form',{amount:'15'},{id:'ship'});
  assert.match(card(),/selected>15 Treasure.*Ship log/s);
  const debt=openApp(app.state()).state().characters[0].debts[0];
  assert.equal(debt.amount,'15 Treasure');
  assert.equal(debt.personId,before.personId);
  assert.equal(debt.settled,true);
  assert.equal(debt.details,'Crossing');
});

test('Old custom amounts survive edits until a new Treasure amount is chosen',()=>{
  const state=bardApp().state(), c=state.characters[0];
  c.debts=[{id:'old',name:'Mira',direction:'owed',amount:'10 silver'}];
  const app=openApp(state);
  app.click('record-edit',{key:'debts',id:'old'});
  assert.match(app.element('modal-content').innerHTML,/selected>10 silver.*Custom Treasure/s);
  const edit=(size,amount)=>app.submit('character-record-form',{size,amount,name:'Mira',direction:'owed',details:'Changed'},{key:'debts',id:'old'});
  edit('legacy','');
  assert.equal(app.state().characters[0].debts[0].amount,'10 silver');
  for(const invalid of ['0','-1','2.5','12 silver','']){
    edit('',invalid);
    assert.equal(app.state().characters[0].debts[0].amount,'10 silver');
  }
  edit('','3');
  assert.equal(app.state().characters[0].debts[0].amount,'3 Treasure');
  app.click('record-edit',{key:'debts',id:'old'});
  assert.match(app.element('modal-content').innerHTML,/selected>Custom Treasure.*name="amount".*value="3"/s);
});

test('Settle one debt from its popup and reopen it from its bookmark without losing links',()=>{
  const state=bardApp().state(), c=state.characters[0];
  c.debts=['a','b'].map(id=>({id,name:'Mira',direction:'owed',amount:'3 Treasure',details:'Cargo '+id}));
  c.worldNotes=[{id:'memo',title:'Dock memo',body:'Freight',links:['debt-b']}];
  c.ledgerBookmarks=['debt-b'];
  const app=openApp(state);
  app.click('nav',{screen:'ledger'});
  assert.doesNotMatch(app.screen(),/debt-status|debt-list-row/);
  app.click('debt-open',{id:'b'});
  assert.match(app.element('modal-content').innerHTML,/data-action="debt-status" data-id="b".*Settle debt with Mira/s);
  app.click('debt-status',{id:'b',status:'settled'});
  assert.match(app.screen(),/Owed to me · 1.*Settled · 1/s);
  assert.doesNotMatch(app.screen(),/debt-status/);
  assert.match(app.element('modal-content').innerHTML,/Reopen debt with Mira/);
  const next=openApp(app.state());
  const saved=next.state().characters[0];
  assert.deepEqual(saved.debts.map(d=>d.settled),[false,true]);
  assert.equal(saved.treasure,c.treasure);
  next.click('nav',{screen:'ledger'});
  next.click('workspace-section',{section:'bookmarks'});
  assert.match(next.screen(),/Debts · 1.*3 Treasure.*Settled/s);
  next.click('lore-go',{id:'debt-b'});
  assert.match(next.element('modal-content').innerHTML,/Reopen debt.*Dock memo/s);
  next.click('debt-status',{id:'b',status:'active'});
  assert.match(next.element('modal-content').innerHTML,/Settle debt.*Dock memo/s);
  assert.equal(next.state().characters[0].debts[1].settled,false);
  assert.doesNotMatch(next.screen(),/Settled/);
  next.click('ledger-person',{id:saved.debts[1].personId});
  assert.match(next.element('modal-content').innerHTML,/View 2 active debts/);
});

test('Bookmarks group live entries by type with newest first within each category',()=>{
  const state=bardApp().state(),c=state.characters[0];
  c.worldEntries=['Document','Info','Document','Person','Place','Event','Organization'].map((type,i)=>({id:'entry-'+i,type,name:'Saved '+i,body:'Body'}));
  c.worldNotes=[{id:'memo',title:'Dock memo',body:'Freight',links:[]}];
  c.ledgerBookmarks=['missing','note-memo',...c.worldEntries.map(e=>e.id)];
  const app=openApp(state);
  app.click('nav',{screen:'ledger'});
  app.click('workspace-section',{section:'bookmarks'});
  assert.match(app.screen(),/Notes · 1.*Dock memo.*Documents · 2.*Saved 0.*Saved 2.*Info · 1.*Saved 1.*People · 1.*Places · 1.*Events · 1.*Organizations · 1/s);
  assert.doesNotMatch(app.screen(),/Debts · 0|bookmark-toggle/);
});

function senseApp(random=()=>0.5,uses=2){
  const state=bardApp().state(),c=state.characters[0];
  c.inventory=[{name:'Artistic samples',id:'art',maxUses:2,uses}];
  c.worldEntries=[{name:'Mira',id:'entry-mira',type:'Person',body:'Pilot'}];
  c.struggle={id:'struggle-untrusting',resolved:false};
  const app=openApp(state,random);
  app.click('nav',{screen:'ledger'});
  app.click('workspace-section',{section:'sense'});
  return app;
}
test('Sense Motive saves one question, shows its answer under Findings, filters, edits and deletes',()=>{
  const app=senseApp(), personId='entry-mira', modal=()=>app.element('modal-content').innerHTML;
  assert.match(app.screen(),/sense-search.*sense-filter.*Questions · 0.*Findings · 0/s);
  app.click('sense-question',{id:''});
  assert.match(modal(),/Choose a person.*sense-body/s);
  app.submit('sense-form',{personId,body:'Who was onboard?'},{field:'question'});
  const id=app.state().characters[0].inquiries[0].id;
  app.click('ledger-person',{id:personId});
  assert.match(modal(),/Sense Motive · 1 pending question/);
  app.click('sense-open',{id:personId});
  assert.match(modal(),/Artistic sample.*Questions · 1.*Who was onboard/s);
  app.click('sense-answer',{id},true);
  assert.match(modal(),/Mira.*Who was onboard.*sense-body/s);
  app.submit('sense-form',{personId,body:'The pilot <and> crew'},{id,field:'finding',popup:'true'});
  assert.match(modal(),/Questions · 0.*Findings · 1.*<summary>The pilot &lt;and&gt; crew.*Original question.*Who was onboard/s);
  app.submit('sense-form',{personId:'subject-osric-vane',body:'Watch the ship'},{field:'finding'});
  app.change('',{id:'sense-filter',value:personId});
  assert.doesNotMatch(app.element('sense-results').innerHTML,/Watch the ship/);
  app.input('',{id:'sense-search',value:'onboard'});
  assert.match(app.element('sense-results').innerHTML,/Findings · 1/);
  const copy=app.normalizeImported(app.state().characters[0]);
  assert.equal(copy.inquiries.length,2);
  const next=openApp(app.state());
  next.click('nav',{screen:'ledger'});
  next.click('workspace-section',{section:'people'});
  next.input('',{id:'ledger-search',value:'onboard'});
  assert.match(next.element('ledger-results').innerHTML,/Mira/);
  next.click('sense-edit',{id});
  next.submit('sense-form',{personId,body:'Pilot only'},{field:'finding',id});
  assert.equal(next.state().characters[0].inquiries[0].question,'Who was onboard?');
  next.click('sense-delete',{id});
  assert.equal(next.state().characters[0].inquiries.length,1);
});

test('Sense Motive @ connections link the person and mentioned subject in the graph',()=>{
  const app=senseApp(),personId='entry-mira';
  app.click('sense-finding',{id:personId});
  const field={id:'sense-body',value:'Met @osric',focus(){},setRangeText(text,start,end){this.value=this.value.slice(0,start)+text+this.value.slice(end)}};
  app.fire('input',{target:field});
  app.click('mention',{index:'0'});
  assert.match(field.value,/@\[Osric Vane\]/);
  app.submit('sense-form',{personId,body:field.value},{field:'finding'});
  const row=app.state().characters[0].inquiries[0];
  assert.deepEqual(row.links,['subject-osric-vane']);
  assert.match(app.screen(),/inline-mention.*data-id="subject-osric-vane"/s);
  for(const id of [personId,'subject-osric-vane']){
    app.click('graph',{id});
    assert.ok(app.graphState().layout.nodes.some(n=>n.item.id==='sense-'+row.id && n.role==='direct'));
  }
  app.click('lore-go',{id:'sense-'+row.id});
  assert.match(app.element('modal-content').innerHTML,/Met @\[Osric Vane\]/);
});

test('Samples regenerate for free, spend exactly one use on roll, and respect Untrusting and NPC restrictions',()=>{
  const app=senseApp(()=>0.99,1), id='entry-mira', modal=()=>app.element('modal-content').innerHTML;
  const uses=()=>app.state().characters[0].inventory[0].uses;
  app.submit('sense-form',{personId:id,body:'What do they want?'},{field:'question'});
  app.click('sense-sample',{id,objective:'Secrets'});
  assert.match(modal(),/The black receipt.*Roll with ADV/s);
  app.click('sense-sample',{id,objective:'Secrets',previous:'The black receipt'});
  assert.doesNotMatch(modal(),/The black receipt/);
  assert.equal(uses(),1);
  let finish;
  app.onAnimation((payload,done)=>{assert.equal(payload.dice.length,3);finish=done;return true});
  const target={id:'sense-roll-form',fields:{},dataset:{id,sample:'true'}};
  app.fire('submit',{target,preventDefault(){}});
  app.fire('submit',{target,preventDefault(){}});
  finish();
  assert.equal(uses(),0);
  assert.match(modal(),/WIS.*advantage.*3 questions.*Untrusting.*Record finding.*What do they want/s);
  app.click('sense-sample',{id});
  assert.match(modal(),/No uses left/);
  assert.doesNotMatch(modal(),/Roll with ADV/);
  app.submit('sense-roll-form',{},{id,sample:'true'});
  assert.equal(uses(),0);
  const pc=senseApp();
  pc.submit('relationship-form',{name:'Pip',depth:'0'},{index:''});
  const pcId=pc.state().characters[0].relationships[0].personId;
  pc.click('sense-sample',{id:pcId});
  assert.match(pc.element('modal-content').innerHTML,/only to NPCs/);
  pc.submit('sense-roll-form',{},{id:pcId,sample:'true'});
  assert.equal(pc.state().characters[0].inventory[0].uses,2);
});

test('Sense Motive normal rolls respect question limits, sample inventory and Vykk scope',()=>{
  for(const [random,count] of [[0,1],[0.5,2],[0.99,3]]){
    const app=senseApp(()=>random);
    app.click('sense-roll',{id:'entry-mira'});
    app.submit('sense-roll-form',{extra:'normal'},{id:'entry-mira',sample:'false'});
    assert.match(app.element('modal-content').innerHTML,new RegExp(count+' questions? · '));
    assert.equal(app.state().characters[0].inventory[0].uses,2);
  }
  const state=senseApp().state();
  state.characters[0].struggle.resolved=true;
  const resolved=openApp(state,()=>0);
  resolved.submit('sense-roll-form',{extra:'normal'},{id:'entry-mira'});
  assert.match(resolved.element('modal-content').innerHTML,/0 questions/);
  state.characters[0].name='Other';
  const other=openApp(state);
  other.click('lore-go',{id:'entry-mira'});
  assert.doesNotMatch(other.screen(),/sense-open/);
  other.submit('sense-form',{personId:'entry-mira',body:'No'},{field:'question'});
  other.submit('sense-roll-form',{},{id:'entry-mira',sample:'true'});
  assert.equal(other.state().characters[0].inquiries,undefined);
  assert.equal(other.state().characters[0].inventory[0].uses,2);
});

test('Sense Motive retains the person link across renames and protects the notebook from orphaned records',()=>{
  const app=senseApp(),id='entry-mira';
  app.submit('sense-form',{personId:id,body:'Why the delay?'},{field:'question'});
  app.click('entry-delete',{id});
  app.submit('world-entry-form',{name:'Mira',body:'Journal',type:'Document'},{id});
  assert.equal(app.allEntries().find(p=>p.id===id).type,'Person');
  app.submit('world-entry-form',{name:'Mira Grey',body:'Pilot',type:'Person'},{id});
  app.click('lore-go',{id});
  assert.match(app.screen(),/Mira Grey.*sense-open.*1 pending question/s);
  app.click('sense-open',{id});
  assert.match(app.element('modal-content').innerHTML,/Why the delay/);
});

test('An Artistic sample cancels WIS disadvantage and cannot be spent again with no uses left',()=>{
  const state=senseApp(()=>0.5,1).state(),c=state.characters[0];
  for(const key of Object.keys(c.conditions)) c.conditions[key]='marked';
  const app=openApp(state);
  let dice=0;
  app.onAnimation(payload=>{dice=payload.dice.length;return false;});
  app.submit('sense-roll-form',{},{id:'entry-mira',sample:'true'});
  assert.equal(dice,2);
  assert.equal(app.state().characters[0].inventory[0].uses,0);
  app.submit('sense-roll-form',{},{id:'entry-mira',sample:'true'});
  assert.equal(app.state().characters[0].inventory[0].uses,0);
});

test('Quick questions cycle in sets of three, prefill the editor and save once per person',()=>{
  const app=senseApp(),id='entry-mira',modal=()=>app.element('modal-content').innerHTML;
  assert.equal(app.screen().match(/data-action="sense-ask"/g).length,3);
  assert.equal(app.state().characters[0].inquiries,undefined);
  const panel={};
  app.fire('click',{preventDefault(){},target:{closest:()=>({
    dataset:{action:'sense-more',id:'',topic:'Secrets'},
    closest:selector=>selector==='.sense-ideas'?panel:null
  })}});
  assert.match(panel.outerHTML,/Which part of their story.*Who are they trying to protect/s);
  app.click('sense-keep',{id:'',topic:'Secrets',index:'2'});
  assert.match(modal(),/Choose a person.*<textarea[^>]*>Who are they trying to protect\?/s);
  app.click('sense-open',{id});
  const pick={id,topic:'Quick read',index:'1'};
  app.click('sense-keep',pick,true);
  app.click('sense-keep',pick,true);
  const [r]=app.state().characters[0].inquiries;
  assert.equal(r.question,'What are they holding back?');
  assert.equal(r.personId,id);
  app.click('sense-ask',pick,true);
  assert.ok(modal().includes('data-id="'+r.id+'"'));
  app.submit('sense-form',{personId:id,body:'The name of the captain.'},{id:r.id,field:'finding',popup:'true'});
  assert.equal(app.state().characters[0].inquiries.length,1);
  assert.match(modal(),/Questions · 0.*Findings · 1.*The name of the captain/s);
  app.click('sense-keep',{...pick,id:'subject-osric-vane'});
  assert.equal(app.state().characters[0].inquiries.length,2);
});

test('Answer a sample-inspired prompt and continue the same roll without spending another use',()=>{
  const app=senseApp(()=>0.99),id='entry-mira',modal=()=>app.element('modal-content').innerHTML;
  app.click('sense-sample',{id,objective:'Leverage'});
  assert.match(modal(),/data-topic="Leverage"/);
  app.submit('sense-roll-form',{},{id,sample:'true',topic:'Leverage'});
  assert.match(modal(),/3 questions.*What could I offer to change their mind/s);
  app.click('sense-ask',{id,topic:'Leverage',index:'0'},true);
  const prompt='What could I offer to change their mind?';
  assert.ok(modal().includes('name="prompt" value="'+prompt+'"'));
  assert.equal(app.state().characters[0].inquiries,undefined);
  app.submit('sense-form',{personId:id,body:'Safe passage',prompt},{id:'',field:'finding',popup:'true'});
  assert.match(modal(),/sense-result.*3 questions.*Whose word would sway them/s);
  const c=app.state().characters[0];
  assert.equal(c.inventory[0].uses,1);
  assert.equal(c.inquiries[0].question,prompt);
  assert.equal(c.inquiries[0].finding,'Safe passage');
});

test('Vendrel and House Castellane share searchable details about patronage',()=>{
  const app=bardApp(), entries=app.allEntries();
  const house=entries.find(e=>e.name==='House Castellane');
  assert.equal(house.type,'Organization');
  const place=entries.find(e=>e.name==='Free State of Vendrel');
  assert.ok(place.guide.topics.flat(2).includes(house.body));
  assert.match(house.body,/public works.*patron.*arts.*banking and credit.*lower profile/s);
  app.click('nav',{screen:'encyclopedia'});
  app.input('#lore-search',{id:'lore-search',value:'public works'});
  assert.match(app.element('lore-results').innerHTML,/House Castellane/);
  const state=app.state(), c=state.characters[0];
  c.worldEntries=[{id:house.id,type:'Organization',name:house.name,body:'My own notes'}];
  c.ledgerBookmarks=[house.id];
  const restored=openApp(state);
  assert.equal(restored.allEntries().find(e=>e.id===house.id).body,'My own notes');
  assert.ok(restored.state().characters[0].ledgerBookmarks.includes(house.id));
});

test('Cartolia trade history is searchable on the existing place card',()=>{
  const app=bardApp();
  const places=app.allEntries().filter(e=>e.name.startsWith('Cartolia'));
  assert.equal(places.length,1);
  const [place]=places;
  assert.equal(place.type,'Place');
  app.click('nav',{screen:'encyclopedia'});
  app.input('#lore-search',{id:'lore-search',value:'exclusive trading rights'});
  assert.ok(app.element('lore-results').innerHTML.includes('data-id="'+place.id+'"'));
  app.click('lore-go',{id:place.id});
  assert.match(app.screen(),/Alchemy.*raids at sea.*Alvengas.*trading post/s);
});
