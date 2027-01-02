/* Arcanum: offline-first DW2 Beta v3 Wizard keeper with optional Drive sync. */
(()=>{'use strict';
const STORAGE='arcanum_dw2_v3_v1';
const REFERENCE = window.ARCANUM_RULES || {};
const tableReference = (window.ARCANUM_REFERENCE || []).map(entry => {
  if (entry.group === 'Shopping rules' || entry.family === 'Services') return {...entry, category: 'GM'};
  if (entry.family !== 'Starting gear') return entry;
  const family = entry.item.weapon ? 'Weapons' : entry.item.armor ? 'Armor' : 'Gear';
  return {...entry, family};
});
const referenceById = new Map(tableReference.map(entry => [entry.id, entry]));
const CLASS_RULES = REFERENCE.RULES || {Wizard:{name:'Wizard',hp:6,startingDescription:'Prepare three schools and weave the arcane.',paths:[]}};
const SCHOOLS=[
{id:'Abjuration',sub:'Magic itself',verbs:['Temporarily disable','Protect from'],desc:'Wards, suppression and protection'},
{id:'Conjuration',sub:'Objects or outsiders',verbs:['Briefly create','Momentarily summon'],desc:'Temporary objects and summoned outsiders'},
{id:'Divination',sub:'Past, present and future visions',verbs:['Convey','Discern'],desc:'Information, foresight and visions'},
{id:'Enchantment',sub:'Sapient beings',verbs:['Modify emotions','Temporarily charm'],desc:'Charm and influence'},
{id:'Evocation',sub:'Elemental energies',verbs:['Lesser sculpt','Minor channel'],desc:'Fire, ice, lightning, wind and other elements'},
{id:'Illusion',sub:'Sights and/or sounds',verbs:['Cloak','Disguise'],desc:'Sensory deception and concealment'},
{id:'Necromancy',sub:'Unlife',verbs:['Briefly bestow','Radiate'],desc:'Undead and unlife'},
{id:'Transmutation',sub:'Matter',verbs:['Momentarily alter','Repair'],desc:'Physical alterations and restoration'}
];
const PATHS=[
{id:'Illusionist',school:'Illusion',extra:['Make permanent','Substantiate'],tag:'Master deception and perception',starting:'Illusion Magic + Trickster',startingDesc:'Always prepare Illusion in addition to your normal three schools; add Make permanent and Substantiate. Once per scene, clear a Condition when someone believes a lie caused by your illusion.',moves:[
{id:'Alter Perception',desc:'Touch a person or object to alter one perceptible aspect without Cast a Spell; mark a Condition if unwilling. Lasts until dismissed or scene end.'},
{id:'Fool Me Once…',desc:'After someone falls for your illusion, gain advantage and use INT instead of CHA for your next Pull Strings on them. You can share this benefit with involved allies.'},
{id:'Mirror Image',desc:'When you would suffer damage, mark a Condition to prevent it all and reveal your actual position somewhere #near.'},
{id:'The Mirror Stares Back',desc:'Ask a question as if you Sensed Motive the first time an NPC falls for your illusion. Overcharge illusory copies into independent, lasting imitations by marking a Condition.'}]},
{id:'Evoker',school:'Evocation',extra:['Detonate','Magnify'],tag:'Shape devastating elemental magic',starting:'Evocation Magic + Mental Reserves',startingDesc:'Always prepare Evocation in addition to your normal three schools; add Detonate and Magnify. Mark a Condition to instantly prepare a school within your normal limit.',moves:[
{id:'Contingency',desc:'Mark 1–3 Conditions to prepare a spell or Move for a specific trigger, then resolve with a roll modified by Conditions marked.'},
{id:'Elemental Cloak',desc:'Mark 1–3 Conditions for fiery retaliation, icy protection, rock armor, or wild-gale mobility.'},
{id:'Instant Fireball!',desc:'Mark 1–3 Conditions; a #near target and creatures #close to them suffer that many d6 piercing damage.'},
{id:'Power Weapon',desc:'Mark 1–3 Conditions and roll to shape an elemental weapon (1d6, three uses). Trade Blows with it using INT.'}]},
{id:'Necromancer',school:'Necromancy',extra:['Corrupt','Drain'],tag:'Command unlife and forbidden powers',starting:'Necromantic Magic + Rise and Serve',startingDesc:'Always prepare Necromancy in addition to your normal three schools; add Corrupt and Drain. Create a loyal skeleton, zombie or ghoul when your spell kills a living creature.',moves:[
{id:'A Ghost at the Feast',desc:'Create a ghost, shade or shadow instead of a physical undead. Mark a Condition to create both.'},
{id:'Lifeforce Is a Resource',desc:'Gain a special 7–9 spell option: suffer 1 piercing damage. Mark a Condition to redistribute HP between yourself and nearby undead.'},
{id:'Sanctum to Unlife',desc:'Perform a special ritual that imbues a location with unholy power and grants defined benefits.'},
{id:'Shed this Mortal Coil',desc:'Gain a phylactery and the secrets of lichdom.'}]}
];
const CONDITIONS=[{name:'Angry',stat:'INT',desc:'Disadvantage on INT rolls'},{name:'Distracted',stat:'WIS',desc:'Disadvantage on WIS rolls'},{name:'Exhausted',stat:'STR',desc:'Disadvantage on STR rolls'},{name:'Frightened',stat:'DEX',desc:'Disadvantage on DEX rolls'},{name:'Insecure',stat:'CHA',desc:'Disadvantage on CHA rolls'}];
const STARTER_SPELLS=[
{name:'Brief Invisibility',verb:'Cloak',sub:'Sights and/or sounds',category:'Defense',mag:'0',effect:'Hide yourself from view for a few seconds; longer duration raises magnitude.',note:'Concept only; GM approves exact effect.'},
{name:'Windstep',verb:'Minor channel',sub:'Elemental energies',category:'Mobility',mag:'?',effect:'Channel a small gust to assist a jump or make space during a retreat.',note:'Whether it can propel a character needs GM approval.'},
{name:'False Wall',verb:'Disguise',sub:'Sights and/or sounds',category:'Control',mag:'?',effect:'Make a real opening appear blocked to misdirect pursuers.',note:'Visual deception does not create a solid obstacle.'},
{name:'Fire Ward',verb:'Protect from',sub:'Elemental energies',category:'Defense',mag:'?',effect:'Ward yourself against a specified elemental threat such as fire.',note:'Armor, shield or resistance benefits depend on GM ruling.'},
{name:'Temporary Rope',verb:'Briefly create',sub:'Objects or outsiders',category:'Utility',mag:'?',effect:'Create a temporary rope to negotiate a dangerous obstacle.',note:'Size, duration, and strength are GM decisions.'},
{name:'Arcane Suppression',verb:'Temporarily disable',sub:'Magic itself',category:'Control',mag:'?',effect:'Attempt to interrupt an active magical ward or trap briefly.',note:'The ward’s power determines the magnitude.'},
{name:'Spectral Staircase',verb:'Substantiate',sub:'Sights and/or sounds',category:'Mobility',mag:'?',effect:'Attempt to make illusory steps tangible enough to climb.',note:'Ambitious Path concept, requires explicit GM approval.'},
{name:'Arcane Dart',verb:'Minor channel',sub:'Elemental energies',category:'Damage',mag:'0',effect:'A small magical projectile; the rules list a MAG 0 magical dart as 1d4 damage.',note:'GM confirms the specific Evocation implementation.'}
];
const FOCI = [
  {id: 'skull', name: 'Bejeweled skull cap', details: 'Arcane focus.', equipped: true, bonuses: {armor: 1}},
  {id: 'grimoire', name: 'Delicate grimoire', details: 'Arcane focus. Once per session, prepare a school instantly.', equipped: true, maxUses: 1},
  {id: 'staff', name: 'Unwieldy staff', details: 'Arcane focus.', equipped: true, weapon: true, damage: '1d6', keywords: ['#close', '#hand', '#two-handed']},
];
const EQUIPMENT = [
  {id: 'gear', name: 'Adventuring gear', maxUses: 3, details: 'Mark a use for a useful mundane item.'},
  {id: 'books', name: 'Bag of books', maxUses: 3, details: 'Mark a use to find useful information.'},
  {id: 'dagger', name: 'Razor dagger', equipped: true, weapon: true, damage: '1d4', keywords: ['#precise', '#piercing', '#thrown']},
  {id: 'potion', name: 'Potion of healing', maxUses: 1, details: 'Heal half max HP or clear a locked Condition.'},
  {id: 'provisions', name: 'Provisions', maxUses: 3, details: 'Mark once while you Comfort or Support.'},
];
const attributes = ['STR', 'DEX', 'INT', 'WIS', 'CHA'];
const itemBonusLabels = {armor: 'Armor', hp: 'Max HP', STR: 'STR', DEX: 'DEX', INT: 'INT', WIS: 'WIS', CHA: 'CHA'};
const diceCountMax = 5;
const diceBonusMin = -1;
const diceBonusMax = 5;
const wealthTiers = [
  {name: 'Broke', start: 0, boxes: 4}, {name: 'Poor', start: 4, boxes: 6},
  {name: 'Modest', start: 10, boxes: 8}, {name: 'Comfortable', start: 18, boxes: 10},
  {name: 'Rich', start: 28, boxes: 12}, {name: 'Aristocratic', start: 40, boxes: 0}
];
const maxTreasureMarks = wealthTiers.at(-1).start;
const PRIMARY_NAV=[
  {id:'sheet',label:'Sheet',icon:'user'},
  {id:'play',label:'Play tools',icon:'dice'},
  {id:'magic',label:'Spellbook',icon:'sparkles'},
  {id:'equipment',label:'Equipment',icon:'shield'},
  {id:'ledger',label:'Ledger',icon:'book'}
];
const MORE_NAV=[
  {id:'encyclopedia',label:'Encyclopedia',icon:'atlas'},
  {id:'notes',label:'Relationship & Struggle',icon:'book'},
  {id:'paths',label:'Paths & growth',icon:'layers'},
  {id:'stronghold',label:'Stronghold',icon:'castle'},
  {id:'characters',label:'Character library',icon:'user'},
  {id:'saves',label:'App & saves',icon:'save'}
];
const NAV=[...PRIMARY_NAV, ...MORE_NAV];
const SYMBOLS={
'castle':'<path d="M3 21V4h3v3h3V4h2v7h2V4h2v3h3V4h3v17h-7v-4a2 2 0 0 0-4 0v4Z"/>',
'minus':'<path d="M5 12h14"/>',
'fit':'<path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5"/>',
'target':'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
'note':'<path d="M13 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8"/><path d="m18 3 3 3-10 10-4 1 1-4Z"/>',
'atlas':'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
'user':'<path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/>',
'sparkles':'<path d="m12 3 1.9 6.1L20 11l-6.1 1.9L12 19l-1.9-6.1L4 11l6.1-1.9z"/><path d="m19 19 1 2 1-2 2-1-2-1-1-2-1 2-2 1z"/>',
'layers':'<path d="m12 2 9 5-9 5-9-5z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
'dice':'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1" fill="currentColor"/><circle cx="16" cy="16" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
'book':'<path d="M4 19V5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2Z"/><path d="M4 17c0-1 1-2 3-2h12"/>',
'download':'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
'upload':'<path d="M12 17V5m-5 5 5-5 5 5M4 17v4h16v-4"/>',
'moon':'<path d="M20.9 13a9 9 0 0 1-9.9-9.9A9 9 0 1 0 20.9 13Z"/>',
'plus':'<path d="M12 5v14M5 12h14"/>',
'x':'<path d="m18 6-12 12M6 6l12 12"/>',
'check':'<path d="m5 12 4 4L19 6"/>',
'shield':'<path d="m12 22 8-5V6l-8-4-8 4v11l8 5Z"/>',
'heart':'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
'chevron':'<path d="m9 18 6-6-6-6"/>',
'save':'<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M7 3v7h10V3M7 21v-8h10v8"/>',
'refresh':'<path d="M3 12a9 9 0 0 1 15-6l3 3M21 3v6h-6M21 12a9 9 0 0 1-15 6l-3-3M3 21v-6h6"/>',
'printer':'<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/>',
'copy':'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
'flame':'<path d="M12 22c5 0 8-3.6 8-8 0-3-1-5-4-8-.5 3-2 4-3 5 0-4-1-6-4-9 0 4-4 7-4 12 0 4.4 3 8 7 8Z"/>',
'arrow':'<path d="M5 12h14m-6-6 6 6-6 6"/>',
'warning':'<path d="m12 2 10 18H2L12 2Z"/><path d="M12 9v4m0 4h.01"/>',
'bookmark':'<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z"/>',
'search':'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
'spark':'<path d="m10 3 2.5 6.5L19 12l-6.5 2.5L10 21l-2.5-6.5L1 12l6.5-2.5ZM19 2v6m-3-3h6"/>',
'eye':'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
'network':'<circle cx="12" cy="5" r="3"/><circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/><path d="M11 8l-5 7m7-7 5 7M8 18h8"/>',
'comments':'<path d="M20 13a4 4 0 0 1-4 4H9l-6 4V7a4 4 0 0 1 4-4h9a4 4 0 0 1 4 4Z"/><path d="M7 8h9M7 12h6"/>',
'comment-add':'<path d="M20 13a4 4 0 0 1-4 4H9l-6 4V7a4 4 0 0 1 4-4h9a4 4 0 0 1 4 4Z"/><path d="M8 10h7m-3.5-3.5v7"/>',
'edit':'<path d="m16 5 3 3M4 20l4-.8L20 7a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"/>',
'check-circle':'<circle cx="12" cy="12" r="10"/><path d="m7 12 3 3 6-6"/>',
'sun':'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4 4l2 2m12 12 2 2M2 12h2m16 0h2M4 20l2-2M18 6l2-2"/>',
'delete':'<path d="M4 7h16m-10 4v6m4-6v6M7 7l1 14h8l1-14M9 7V4h6v3"/>'
};
const ico=(name,cls='')=>`<svg class="${cls}" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SYMBOLS[name]||SYMBOLS.sparkles}</svg>`;
const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const uid=()=>('c'+Date.now().toString(36)+Math.random().toString(36).slice(2,8));
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
function fresh(name='Unnamed Wizard') {return {id:uid(),name,pronouns:'',player:'',level:2,stats:{STR:-1,DEX:1,INT:2,WIS:0,CHA:0},hp:7,hpBonus:0,armorBonus:0,xp:0,className:'Wizard',permanentConditions:[],conditions:{Angry:'clear',Distracted:'clear',Exhausted:'clear',Frightened:'clear',Insecure:'clear'},origins:{ancestry:'',community:'',background:'',look:'',portrait:''},relationships:[],prepared:['Abjuration','Conjuration','Evocation'],forgotten:[],paths:['Illusionist'],moves:[],focus:'skull',equipment:['gear','potion'],used:{gear:0,books:0,potion:0,provisions:0,grimoire:0},wealth:'Poor',treasure:0,spells:STARTER_SPELLS.map(x=>({...x,id:uid(),example:true})),notes:'',inventory:[],journalEntries:[],backstory:{},sessionNotes:'',advancements:[],createdAt:Date.now(),updatedAt:Date.now()};}
let volatile=false;
let db;
try{const raw=localStorage.getItem(STORAGE);db=raw?JSON.parse(raw):{version:1,activeId:null,characters:[],theme:'dark'};if(!db||!Array.isArray(db.characters))throw Error('Invalid backup');}catch(e){db={version:1,activeId:null,characters:[],theme:'dark'};volatile=true;}
if(!db.characters.length){const c=fresh();db.characters.push(c);db.activeId=c.id;}
if(!db.characters.some(c=>c.id===db.activeId))db.activeId=db.characters[0].id;
let screen='sheet',magicFilter='All',toastTimer,saveTimer;
let customDice = {count: 1, sides: 6, modifier: 0, dice: [], total: 0};
let popupOnlyRoll = null;
let rollType = 'move-cast-a-spell', sharedRollFields = {}, sharedRollResult = null;
let castTrigger;
let libraryTrigger;
let libraryReturn;
let hideUnavailable = false;
let pathClassFilter = '', pathOnly = '', growthSection = 'paths', equipmentQuery = '', toolOwner = '';
const spellCategories = ['Defense', 'Mobility', 'Control', 'Attack', 'Utility', 'Other'];
const diceSides = [3, 4, 6, 8, 10, 12, 20];
const currentCharacter=()=>db.characters.find(c=>c.id===db.activeId)||db.characters[0];
const ages = [
  {id: 'prodigy', name: 'The Prodigy', years: '14–15', style: 'Wind Dancer', stat: 'DEX', schools: ['Illusion', 'Evocation', 'Divination']},
  {id: 'noble', name: 'The Noble', years: '25–30', style: 'Grand Illusionist', stat: 'CHA', schools: ['Illusion', 'Enchantment', 'Evocation']},
  {id: 'sage', name: 'The Sage', years: '60–70', style: 'Immovable Archmage', stat: 'WIS', schools: ['Illusion', 'Divination', 'Abjuration']},
];
const ageFields = ['name', 'stats', 'origins', 'prepared', 'paths', 'moves', 'conditions', 'permanentConditions', 'forgotten', 'notes', 'backstory', 'sessionNotes', 'advancements', 'advancementNotes', 'buildPlan', 'levelChoices'];
const activeAge = () => ages.find(age => age.id === db.age) || ages[0];
function characterName(c) {
  if (!c.alwyn) return c.name || 'Unnamed Wizard';
  const name = c.alwyn.name || 'Alwyn';
  return c.name?.endsWith(' (device copy)') ? name + ' (device copy)' : name;
}

function current() {
  const root = currentCharacter();
  const form = root.alwyn?.forms?.[activeAge().id];
  if (!form) return root;

  // Route shared sheet actions through the same character record used by saves and exports.
  const stats = new Proxy(form.stats, {
    get: (local, key) => (key === 'INT' ? root.stats : local)[key],
    set(local, key, value) {
      (key === 'INT' ? root.stats : local)[key] = value;
      return true;
    },
  });
  return new Proxy(root, {
    get: (character, key) => key === 'stats' ? stats : (ageFields.includes(key) ? form : character)[key],
    set(character, key, value) {
      (ageFields.includes(key) ? form : character)[key] = value;
      return true;
    },
  });
}

if (currentCharacter().alwyn) screen = 'alwyn';
const pageTitles={stronghold:'Stronghold',ledger:'Ledger',alwyn:'Alwyn overview',sheet:'Character sheet',magic:'Spellbook',paths:'Paths & growth',play:'Play tools',notes:'Relationship & Struggle',encyclopedia:'Encyclopedia',equipment:'Equipment & inventory',characters:'Character library',saves:'App & saves'};
function driveCharacters() {
  return db.characters.map(({updatedAt, ...character}) => character);
}

function isBlankCharacter() {
  function compare(character) {
    const {id, createdAt, updatedAt, spells, ...fields} = character;
    return JSON.stringify({...fields, spells: spells.map(({id, ...spell}) => spell)});
  }
  if (db.characters.length !== 1) return false;
  const blank = migrateCharacter(fresh());
  const existing = compare(db.characters[0]);
  // Older builds initialized untouched sheets at Modest before the track existed.
  return existing === compare(blank) || existing === compare({...blank, wealth: 'Modest'});
}

function persist() {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(db));
    volatile = false;
  } catch {
    volatile = true;
    toast('Browser storage unavailable or full. Export a JSON backup.');
  }
  showSaveStatus();
}

function showSaveStatus() {
  updateStatus(volatile ? 'Local save failed' : db.drive ? driveSync?.headline() || 'Saved locally' : 'Saved locally');
  const message = document.getElementById('drive-status');
  const button = document.getElementById('drive-button');
  const disconnect = document.getElementById('drive-disconnect');
  if (message) message.textContent = driveSync.status();
  if (button) {
    button.textContent = driveSync.button();
    button.disabled = driveSync.disabled();
  }
  if (disconnect) {
    disconnect.parentElement.hidden = !db.drive;
    disconnect.disabled = driveSync.disabled();
  }
}

const driveSync = window.createArcanumDriveSync?.({
  characters: driveCharacters,
  isBlank: isBlankCharacter,
  canApply: () => !document.activeElement?.matches('input, textarea, select, [contenteditable]')
    && document.getElementById('modal-scrim').classList.contains('hidden'),
  link: () => db.drive,
  setLink(link) {
    db.drive = link;
    persist();
  },
  apply(characters, link) {
    const wasGrouped = Boolean(currentCharacter().alwyn);
    db.characters = characters.map(migrateCharacter);
    db.drive = link;
    if (!characters.some(character => character.id === db.activeId)) db.activeId = characters[0].id;
    if (!wasGrouped && currentCharacter().alwyn) screen = 'alwyn';
    render();
    persist();
  },
  newId: uid,
  showStatus: showSaveStatus,
});

const save=()=>{clearTimeout(saveTimer);saveTimer=null;current().updatedAt=Date.now();persist();driveSync?.queue();};
const scheduleSave=()=>{updateStatus('Saving…');clearTimeout(saveTimer);saveTimer=setTimeout(save,360)};
function updateStatus(t){const e=document.getElementById('save-status');if(e)e.textContent=t;}
function toast(t){const el=document.getElementById('toast');el.textContent=t;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3500)}
const equipmentBonus = (c, stat) => c.inventory.reduce((total, item) => total + (item.equipped ? item.bonuses?.[stat] || 0 : 0), 0);
const effectiveStat = (c, stat) => (Number(c.stats[stat]) || 0) + equipmentBonus(c, stat);
const maxHp=c=>Math.max(1,(CLASS_RULES[c.className || 'Wizard']?.hp || 6)+Math.min(10,Math.max(0,(Number(c.level)||1)-1))+(Number(c.hpBonus)||0)+equipmentBonus(c,'hp'));
const armor=c=>Math.max(0,(Number(c.armorBonus)||0)+equipmentBonus(c,'armor'));
const hasPath=(c,id)=>c.paths.includes(id);
const bonusSchools=c=>PATHS.filter(p=>hasPath(c,p.id)).map(p=>p.school);
const allPrepared=c=>[...new Set([...c.prepared,...bonusSchools(c)])].filter(id=>!c.forgotten.includes(id));
const availableVerbs=c=>[...new Set(SCHOOLS.filter(s=>allPrepared(c).includes(s.id)).flatMap(s=>[...s.verbs,...((c.className || 'Wizard') === 'Wizard' ? PATHS.find(p=>p.school===s.id&&hasPath(c,p.id))?.extra||[] : [])]))];
const availableSubs=c=>SCHOOLS.filter(s=>allPrepared(c).includes(s.id)).map(s=>s.sub);
const conditionStat=c=>Object.fromEntries(CONDITIONS.map(x=>[x.stat,c.conditions[x.name]!== 'clear']));
const conditionCount=c=>Object.values(c.conditions).filter(v=>v==='marked'||v==='locked').length;
const fmtSign=n=>n>0?'+'+n:String(n);
function hasMagic(c) {
  return ['Wizard','Cleric'].includes(c.className) || c.spells.length > 0 ||
    c.paths.some(key => ['Wizard','Cleric'].includes(classPathByKey(key)?.className) || key === 'Druid::animist') ||
    c.moves.some(key => ['Bard::dabbler::a-kind-of-magic','Paladin::inquisitor::nomosmancy'].includes(key));
}

function renderNav() {
  const magic = hasMagic(current());
  const visible = entry => (entry.id !== 'magic' || magic) && (entry.id !== 'ledger' || isVykk(current()));
  const button = (entry, mobile = false) => `<button class="${mobile ? 'mobile-tab' : 'nav-item'} ${screen === entry.id ? 'active' : ''}" data-action="nav" data-screen="${entry.id}" aria-current="${screen === entry.id ? 'page' : 'false'}">${ico(entry.icon)}<span>${entry.label}</span></button>`;
  document.getElementById('nav-desktop').innerHTML = NAV.filter(visible).map(entry => button(entry)).join('');
  document.getElementById('nav-mobile').innerHTML = PRIMARY_NAV.filter(visible).map(entry => button(entry,true)).join('') + `<button class="mobile-tab ${MORE_NAV.some(entry => entry.id === screen) ? 'active' : ''}" data-action="more-nav" aria-haspopup="dialog">${ico('layers')}<span>More</span></button>`;
}
function render() {
  const root = currentCharacter();
  ensurePlayerPeople(current());
  if (toolOwner !== root.id + ':' + root.className) resetCharacterTools();
  if (screen === 'ledger' && !isVykk(current())) screen = 'sheet';
  if (screen === 'magic' && !hasMagic(current())) screen = 'sheet';
  if (screen === 'alwyn' && !root.alwyn) screen = 'sheet';
  document.documentElement.dataset.theme = db.theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.palette = palettes.includes(db.palette) ? db.palette : palettes[0];
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  document.getElementById('page-title').dataset.page = screen;
  document.getElementById('page-title').textContent = pageTitles[screen];
  const mobileAge = document.getElementById('mobile-age-picker');
  mobileAge.hidden = !root.alwyn;
  mobileAge.innerHTML = root.alwyn ? [
    diceOption('overview', screen === 'alwyn' ? 'overview' : activeAge().id, 'Alwyn overview'),
    ...ages.map(age => diceOption(age.id, screen === 'alwyn' ? 'overview' : activeAge().id, age.name)),
  ].join('') : '';
  document.getElementById('page-eyebrow').textContent = (
    root.alwyn && screen !== 'alwyn' ? characterName(root) + ' · ' + activeAge().name : characterName(root)
  ).toUpperCase();
  renderNav();
  const target = document.getElementById('screen');
  target.dataset.age = root.alwyn && screen !== 'alwyn' ? activeAge().id : '';
  const pages = {stronghold:renderStronghold, ledger:renderLedger, alwyn: renderAlwyn, sheet: renderSheet, magic: renderMagic, paths: renderClassPaths, play: renderPlay, notes: renderNotes, encyclopedia: renderEncyclopedia, equipment:renderEquipment, characters:renderCharacterLibrary, saves:renderSaves};
  target.innerHTML = (root.alwyn ? renderAgeNav() : '') + pages[screen]();
}
const field=(label,path,v,placeholder='',type='text')=>`<label class="input-wrap"><span class="field-label">${label}</span><input class="input" data-bind="${path}" type="${type}" placeholder="${esc(placeholder)}" value="${esc(v)}" ${type==='number'?'step="1"':''}/></label>`;
const select=(label,path,val,options)=>`<label class="input-wrap"><span class="field-label">${label}</span><select data-bind="${path}">${options.map(o=>{const value=typeof o==='object'?o.id:o,label=typeof o==='object'?o.name:o;return `<option value="${esc(value)}" ${val===value?'selected':''}>${esc(label)}</option>`}).join('')}</select></label>`;
const pill=(label,type='')=>`<span class="pill ${type}">${esc(label)}</span>`;
const infoCard=(title,body,action='')=>`<section class="card"><div class="card-title"><h2>${title}</h2>${action}</div>${body}</section>`;

function renderAgeNav() {
  return `<nav class="age-nav" aria-label="Alwyn's ages">
    <button class="age-tab" data-action="alwyn-overview" aria-pressed="${screen === 'alwyn'}">
      <strong>Alwyn</strong><span>Overview</span>
    </button>
    ${ages.map(age => `<button class="age-tab" data-action="alwyn-age" data-age="${age.id}"
      aria-pressed="${screen !== 'alwyn' && activeAge().id === age.id}">
      <strong>${age.name}</strong><span>Age ${age.years}</span>
    </button>`).join('')}
  </nav>`;
}

function chooseAlwynAge(id, mobile = false) {
  if (!currentCharacter().alwyn) return;
  const age = ages.find(entry => entry.id === id);
  if (id === 'overview') screen = 'alwyn';
  else if (age) {
    db.age = age.id;
    if (screen === 'alwyn') screen = 'sheet';
    magicFilter = 'All';
    resetCharacterTools();
    persist();
  } else return;
  render();
  const selector = mobile ? '#mobile-age-picker' : age ? `.age-tab[data-age="${age.id}"]` : '[data-action="alwyn-overview"]';
  document.querySelector(selector)?.focus({preventScroll: true});
  window.scrollTo({top: 0});
}

function renderAlwyn() {
  const root = currentCharacter();
  const {alwyn} = root;
  return `<section class="card age-overview">
      ${alwyn.overview ? `<p class="age-summary">${esc(alwyn.overview)}</p>` : ''}
      <dl class="age-resources" aria-label="Shared resources">
        <div><dt>Level</dt><dd>${esc(root.level)}</dd></div>
        <div><dt>HP</dt><dd>${esc(root.hp)} / ${maxHp(root)}</dd></div>
        <div><dt>XP</dt><dd>${esc(root.xp)} / 5</dd></div>
        <div><dt>${esc(activeAge().name)} Conditions</dt><dd>${conditionCount(current()) || 'Clear'}</dd></div>
      </dl>
      <div class="flex-row overview-actions">
        <button class="btn" data-action="alwyn-edit">${ico('edit')} Edit profile</button>
        <button class="btn" data-action="nav" data-screen="equipment">Equipment</button>
        <button class="btn" data-action="nav" data-screen="notes">${ico('book')} Relationship & Struggle</button>
      </div>
    </section>
    ${morningRollCard(alwyn.morningRoll)}
    <section aria-labelledby="ages-title">
      <div class="age-section-head"><h2 id="ages-title">The three ages</h2></div>
      <div class="age-grid">${ages.map(age => {
        const sheet = alwyn.forms[age.id] || root;
        const portrait = sheet.origins.portrait;
        return `<article class="card age-preview" data-age="${age.id}">
          <div class="age-preview-head">
            ${portrait ? `<img src="${esc(portrait)}" alt="" loading="lazy">` : ''}
            <div><p class="micro muted">Age ${age.years}</p><h3>${age.name}</h3><p class="small">${age.style}</p></div>
          </div>
          ${alwyn.personality[age.id] ? `<p class="age-personality">${esc(alwyn.personality[age.id])}</p>` : ''}
          <p class="small muted">${conditionCount(sheet)} active Conditions</p><p class="small muted">${sheet.prepared.length ? esc(sheet.prepared.join(' · ')) : 'No prepared schools'}</p>
          <button class="btn age-open" data-action="alwyn-age" data-age="${age.id}">Open ${age.name.toLowerCase()} sheet</button>
        </article>`;
      }).join('')}</div>
    </section>
    ${infoCard('Character backstory', `<div class="age-backstories">${ages.map(age => {
      const story = (alwyn.forms[age.id] || root).backstory;
      const entries = storyFields.filter(([key]) => story?.[key]);
      return `<details class="reference-entry"><summary><strong>${age.name}</strong></summary>
        ${entries.length ? entries.map(([key, label]) => `<h3>${label}</h3><p class="age-summary">${esc(story[key])}</p>`).join('') : '<p class="muted">No backstory recorded.</p>'}
      </details>`;
    }).join('')}</div>`)}`;
}

function morningRollCard(value) {
  const age = ages[value - 1];
  return `<div class="morning-roll">${infoCard('Morning age roll', `
    <div class="block-stack">
      <p class="small muted">${ages.map((entry, i) => `${i + 1} · ${entry.name}`).join(' &nbsp; / &nbsp; ')}</p>
      <div class="flex-row morning-actions">
        <button class="btn primary" data-action="morning-roll">${ico('dice')} ${age ? 'Roll again (d3)' : 'Roll morning d3'}</button>
        <div class="morning-result" role="status">${age ? `<strong>${value} · ${age.name}</strong>` : ''}</div>
        ${age ? `<button class="btn" data-action="alwyn-age" data-age="${age.id}">Play as ${age.name.toLowerCase()}</button>` : ''}
      </div>
    </div>`)}</div>`;
}

function ageRoleplay() {
  const {alwyn} = currentCharacter();
  if (!alwyn) return '';
  const age = activeAge();
  return infoCard(`${age.name} · Roleplay`, `<div class="block-stack">
    <p class="small muted">${age.style} · Age ${age.years}</p>
    ${alwyn.personality[age.id] ? `<p class="age-summary">${esc(alwyn.personality[age.id])}</p>` : ''}
    <div><button class="btn" data-action="alwyn-edit">Edit profile</button></div>
  </div>`);
}

function alwynModal() {
  const root = currentCharacter();
  const profile = root.alwyn;
  const choices = db.characters.filter(entry => entry.id !== root.id && !entry.alwyn);
  const options = choices.map(entry => `<option value="${esc(entry.id)}">${esc(characterName(entry))}</option>`).join('');
  modal(profile ? 'Edit Alwyn’s profile' : 'Set up Alwyn’s three ages', `<form id="alwyn-form">
    <div class="block-stack">
      ${!profile ? `<p class="para small">This sheet becomes the Prodigy. Use an existing sheet for each remaining age or create it. The Prodigy’s progress becomes shared, and carried items from selected sheets come with you.</p>
        ${options ? `<div class="field-grid">${ages.slice(1).map(age => `<label><span class="field-label">${age.name} sheet</span>
          <select name="sheet-${age.id}"><option value="">Create an age sheet</option>${options}</select></label>`).join('')}</div>` : ''}` : ''}
      <label><span class="field-label">Alwyn overview</span><textarea name="overview" maxlength="3500" placeholder="What connects Alwyn’s three ages?">${esc(profile?.overview || '')}</textarea></label>
      ${ages.map(age => `<label><span class="field-label">${age.name} · Personality &amp; memories</span>
        <textarea name="${age.id}" maxlength="3500" placeholder="How does Alwyn act, fight, and remember his past at this age?">${esc(profile?.personality[age.id] || '')}</textarea></label>`).join('')}
      ${profile ? ages.map(age => `<details class="reference-entry"><summary><strong>${age.name} backstory</strong></summary>
        <div class="block-stack backstory-fields">${backstoryFields(profile.forms[age.id] || root, age.id)}</div></details>`).join('') : ''}
    </div>
    <div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Cancel</button>
      <button type="submit" class="btn primary">${profile ? 'Save profile' : 'Create Alwyn profile'}</button></div>
  </form>`);
}

function copyAgeFields(character) {
  return structuredClone(Object.fromEntries(ageFields.map(key => [key, character[key]])));
}

function newAgeSheet(root, age) {
  const form = fresh('Alwyn · ' + age.name);
  form.stats = {STR: -1, DEX: 0, INT: root.stats.INT, WIS: 0, CHA: 0, [age.stat]: 1};
  form.origins = {...root.origins, look: '', portrait: ''};
  form.prepared = age.schools.slice();
  form.paths = [];
  form.spells = [];
  return form;
}

function createAlwyn(root, selection) {
  const forms = {};
  const mergedIds = new Set();
  for (const age of ages.slice(1)) {
    const id = selection.get('sheet-' + age.id);
    const source = db.characters.find(entry => entry.id === id && entry.id !== root.id && !entry.alwyn);
    if (source && mergedIds.has(source.id)) throw new Error('Choose a different sheet for each age.');
    if (source) mergedIds.add(source.id);
    forms[age.id] = {...copyAgeFields(source || newAgeSheet(root, age)), spells: structuredClone(source?.spells || [])};
  }

  const merged = db.characters.filter(entry => mergedIds.has(entry.id));
  root.worldConnections=[...(root.worldConnections || []),...merged.flatMap(source=>source.worldConnections || [])];
  for (const key of ['inventory', 'worldNotes', 'worldEntries', 'debts']) {
    const records = new Map((root[key] || []).map(record => [record.id, record]));
    for (const record of merged.flatMap(source => source[key] || [])) {
      const existing = records.get(record.id);
      if (!existing) records.set(record.id, record);
      else if (key === 'inventory' && record.id.startsWith('starter-') && record.name === existing.name) {
        records.set(record.id, {...existing, uses: Math.min(existing.uses, record.uses)});
      }
      else if (JSON.stringify(existing) !== JSON.stringify(record)) {
        const id = uid();
        records.set(id, {...record, id});
      }
    }
    root[key] = [...records.values()];
  }
  const relationships = new Map(root.relationships.map(rel => [JSON.stringify(rel), rel]));
  for (const source of merged) {
    for (const rel of source.relationships) relationships.set(JSON.stringify(rel), rel);
  }
  root.relationships = [...relationships.values()];
  db.characters = db.characters.filter(entry => !mergedIds.has(entry.id));
  return {name: 'Alwyn', forms, overview: '', personality: {}};
}

function saveAlwynProfile(form) {
  const root = currentCharacter();
  const data = new FormData(form);
  try {
    root.alwyn ||= createAlwyn(root, data);
  } catch (error) {
    toast(error.message);
    return;
  }
  migrateCharacter(root);
  root.alwyn.overview = String(data.get('overview') || '').trim().slice(0, 3500);
  root.alwyn.personality = Object.fromEntries(ages.map(age => [age.id, String(data.get(age.id) || '').trim().slice(0, 3500)]));
  for (const age of ages) {
    const sheet = root.alwyn.forms[age.id] || root;
    for (const [key] of storyFields) {
      const name = `story-${age.id}-${key}`;
      if (data.has(name)) {
        sheet.backstory ||= {};
        sheet.backstory[key] = String(data.get(name)).trim();
      }
    }
  }
  if (!db.age) db.age = 'prodigy';
  save();
  closeModal();
  screen = 'alwyn';
  render();
}

const storyFields = [
  ['history', 'Personal history', 'Where did you come from?'],
  ['goals', 'Goals & motivations', 'What do you want, and why?'],
  ['events', 'Defining events', 'What moments shaped you?']
];

function backstoryCard(c) {
  return infoCard('Character backstory', `<div class="block-stack">${backstoryFields(c)}</div>`);
}

function backstoryFields(c, ageId) {
  return storyFields.map(([key, label, prompt]) => {
    const binding = ageId ? `name="story-${ageId}-${key}"` : `data-bind="backstory.${key}"`;
    return `<label><span class="field-label">${label}</span><textarea ${binding} placeholder="${prompt}">${esc(c.backstory?.[key] || '')}</textarea></label>`;
  }).join('');
}

function inventoryRow(item) {
  const description = item.details.replace(/#[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu, tag =>
    item.keywords.some(keyword => keyword.toLowerCase() === tag.toLowerCase()) ? '' : tag);
  const preview = description.trim().replace(/\s+/g, ' ').replace(/\s+([,.;])/g, '$1');
  return `<div class="group-item inventory-row">
    <button type="button" class="inventory-open" data-action="inventory-open" data-id="${esc(item.id)}" aria-label="View ${esc(item.name)}" aria-haspopup="dialog">
      <strong>${esc(item.name)}</strong>${preview ? `<span class="small muted">${esc(preview)}</span>` : ''}
      <span class="inventory-meta">
        <span>Qty ${item.quantity}</span>${item.equipped ? '<span class="inventory-keyword">Equipped</span>' : ""}
        ${item.maxUses ? `<span class="uses-badge" id="inventory-row-uses-${esc(item.id)}" aria-live="polite">${item.uses}/${item.maxUses} uses</span>` : ''}
        ${item.keywords.map(tag => `<span class="inventory-keyword">${esc(tag)}</span>`).join('')}
      </span>
    </button>
    ${item.maxUses ? `<button type="button" class="btn inventory-spend" data-action="inventory-use" data-id="${esc(item.id)}"
      id="inventory-spend-${esc(item.id)}" aria-label="Use one charge of ${esc(item.name)}" ${item.uses ? '' : 'disabled'}>Use</button>` : ''}
    <button type="button" class="inventory-edit" data-action="record-edit" data-key="inventory" data-id="${esc(item.id)}"
      aria-label="Edit ${esc(item.name)}" title="Edit ${esc(item.name)}">${ico('edit')}</button>
  </div>`;
}

function inventoryCard(c) {
  return `<section class="card" aria-label="Inventory"><div class="block-stack">
    <div><button class="btn" data-action="item-catalog" aria-haspopup="dialog">${ico('plus')} Add item</button></div>
    <div class="group-list">${(c.inventory || []).map(inventoryRow).join('') || '<div class="empty">No carried items yet</div>'}</div>
  </div></section>`;
}

function itemNumberField(label, name, value, min, max) {
  return `<label><span class="field-label">${label}</span><input class="input" type="number" name="${name}" min="${min}" max="${max}" value="${value ?? ''}"></label>`;
}

function itemFields(record) {
  return `<label><span class="field-label">Quantity</span><input class="input" name="quantity" type="number" required min="1" max="999999" step="1" value="${record?.quantity ?? 1}"></label>
    <label><span class="field-label">Location (optional)</span><input class="input" name="location" maxlength="100" placeholder="Backpack, belt, worn" value="${esc(record?.location || '')}"></label>
    <label><span class="field-label">Status</span><select name="equipped">
      ${diceOption('false', Boolean(record?.equipped), 'In bag')}${diceOption('true', Boolean(record?.equipped), 'Equipped')}</select></label>
    <label><span class="field-label">Item type</span><select name="weapon" id="inventory-type">
      ${diceOption('false', Boolean(record?.weapon), 'Item')}${diceOption('true', Boolean(record?.weapon), 'Weapon')}</select></label>
    ${itemNumberField('Uses remaining', 'uses', record?.maxUses ? record.uses : '', 0, 999)}
    <label><span class="field-label">Refill uses</span><select name="refresh">${[["","Manually"],["scene","Next scene"],["session","New session"]].map(([v,t]) => diceOption(v,record?.refresh || "",t)).join("")}</select></label>
    ${itemNumberField('Maximum uses', 'maxUses', record?.maxUses || '', 0, 999)}
    <label class="full"><span class="field-label">Keywords</span><input class="input" name="keywords" maxlength="240" placeholder="#precise, #thrown" value="${esc(record?.keywords.join(', ') || '')}"></label>
    <div id="inventory-damage" class="full" ${record?.weapon ? '' : 'hidden'}>${damageDiceControls('damage', record?.damage, 'Has damage dice')}</div>
    <details class="reference-entry full" ${Object.keys(record?.bonuses || {}).length ? 'open' : ''}><summary><strong>Stat bonuses when equipped</strong></summary>
      <div class="field-grid item-fields">${Object.entries(itemBonusLabels).map(([stat, label]) => itemNumberField(label, 'bonus-' + stat, record?.bonuses[stat], -20, 20)).join('')}</div>
    </details>`;
}

function openRecord(key, id) {
  const inventory = key === 'inventory';
  const noun = inventory ? 'item' : 'entry';
  const record = (current()[key] || []).find(entry => entry.id === id);
  if (key === 'debts') return debtModal(record);
  modal(`${record ? 'Edit' : 'Add'} ${noun}`, `<form id="character-record-form" data-key="${key}" data-id="${esc(record?.id || '')}">
    <div class="field-grid"><label class="full"><span class="field-label">${inventory ? 'Item name' : 'Entry title'}</span>
    <input class="input" name="name" required maxlength="120" value="${esc(record?.name || '')}"></label>
    ${inventory ? itemFields(record) : `<label><span class="field-label">Session date</span><input class="input" name="date" type="date" value="${esc(record?.date || '')}"></label>`}
    <label class="full"><span class="field-label">${inventory ? 'Short notes on card' : 'Entry'}</span><textarea name="details">${esc(record?.details || '')}</textarea></label>
    ${inventory ? `<label class="full"><span class="field-label">Description · details only</span><textarea rows="6" name="description">${esc(record?.description || "")}</textarea></label>` : ""}</div>
    <div class="modal-actions">${record ? `<button type="button" class="btn danger" data-action="record-delete" data-key="${key}" data-id="${esc(record.id)}">Delete</button>` : ''}
    <button type="button" class="btn" data-action="close-modal">Cancel</button><button type="submit" class="btn primary">Save ${noun}</button></div></form>`);
}

function itemInteger(value, min, max) {
  const number = Number(value);
  return Number.isInteger(number) ? clamp(number, min, max) : 0;
}

function isVykk(c) {
  return /^vykk(?:[- ]draygo)?(?: \\(device copy\\))?$/i.test(characterName(c).trim());
}
function visibleReference(entry, c) {
  return entry.id !== 'struggle-untrusting' || isVykk(c);
}
const favorSizes = ['Small', 'Average', 'Big', 'Outstanding'];
function cleanRecord(key, record, id) {
  const name = typeof record?.name === 'string' ? record.name.trim().slice(0, 120) : '';
  if (!name) return null;
  let details = typeof record.details === 'string' ? record.details : '';
  if (key === 'debts') {
    const size = favorSizes.includes(record.size) ? record.size : '';
    const relationship = typeof record.relationship === 'string' ? record.relationship.trim().slice(0, 80) : '';
    const amount = !size && typeof record.amount === 'string' ? record.amount.trim().slice(0, 40) : '';
    if ((!size && !amount && !details.trim()) || !['owe','owed'].includes(record.direction)) return null;
    return {id, name, ...(typeof record.personId==='string' || record.personId===null ? {personId:record.personId} : {}), details: details.trim(), ...(size ? {size} : {}), relationship, amount, direction: record.direction,
      settled: record.settled === true || record.settled === 'yes'};
  }
  if (key === 'inventory') {
    const source = catalogSource({...record,name});
    let description = typeof record.description === 'string' ? record.description : '';
    const legacyCatalog = source && isCatalogText(source,details);
    if (legacyCatalog) {
      const clean = catalogDescription(source);
      if (!description || description === details) {
        description = clean;
        details = '';
      } else details = clean;
    }
    const location = typeof record.location === 'string' ? record.location.trim().slice(0, 100) : '';
    const equipped = record.equipped === true || record.equipped === 'true';
    const weapon = record.weapon === true || record.weapon === 'true';
    const inferred = (details || description).match(/once per (session|scene)/i)?.[1]?.toLowerCase();
    const refresh = ['scene','session',''].includes(record.refresh) ? record.refresh : inferred;
    const remaining = itemInteger(record.uses, 0, 999);
    const capacity = record.maxUses === '' || record.maxUses == null ? remaining : itemInteger(record.maxUses, 0, 999);
    const maxUses = capacity || (refresh ? 1 : 0);
    const uses = !capacity || record.uses === '' || record.uses == null ? maxUses : Math.min(remaining, maxUses);
    const keywords = [...new Set((Array.isArray(record.keywords) ? record.keywords.join(' ') : String(record.keywords ?? ''))
      .split(/[\s,]+/).map(word => word.replace(/^#+/, '').slice(0, 40)).filter(Boolean).map(word => '#' + word))].slice(0, 20);
    const bonuses = Object.fromEntries(Object.keys(itemBonusLabels).map(stat =>
      [stat, itemInteger(record.bonuses?.[stat] ?? record['bonus-' + stat], -20, 20)]).filter(([, value]) => value));
    return {
      id, name, details, location, ...(description ? {description} : {}), ...(source && (legacyCatalog || record.catalogId === source.id) ? {catalogId:source.id} : {}), quantity: itemInteger(record.quantity, 1, 999999) || 1,
      ...(refresh || inferred ? {refresh} : {}),
      equipped, weapon, maxUses, uses, keywords, bonuses, damage: weapon ? parseDamageFormula(record.damage)?.formula || '' : '',
    };
  }
  const date = typeof record.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(record.date) ? record.date : '';
  return {id, name, details, date};
}

function startingGearRecord(item, used = 0) {
  const uses = item.maxUses ? item.maxUses - itemInteger(used, 0, item.maxUses) : 0;
  return {...item, uses, id: 'starter-' + item.id};
}

function isNeedleItem(record) {
  return /\bacu(?:pu|po)ncture needles\b/i.test(record?.name);
}

function migrateInventory(character) {
  const records = Array.isArray(character.inventory) ? [...character.inventory] : [];
  const version = Number(character.inventoryVersion) || 0;
  const dagger = EQUIPMENT.find(item => item.id === 'dagger');
  const needles = {...dagger, name: 'Small acupuncture needles', keywords: []};
  if (version < 1) {
    const selected = [FOCI.find(item => item.id === character.focus),
      ...EQUIPMENT.filter(item => character.equipment?.includes?.(item.id))].filter(Boolean);
    const alwyn = character.alwyn || /\balwyn\b/i.test(character.name);
    for (const item of selected) {
      // Alwyn's needles replace the legacy dagger slot and inherit its damage dice.
      const template = alwyn && item.id === 'dagger' ? needles : item;
      const starter = startingGearRecord(template, character.used?.[item.id]);
      const index = records.findIndex(record => String(record?.name ?? '').trim().toLowerCase() === starter.name.toLowerCase()
        || (alwyn && item.id === 'dagger' && isNeedleItem(record)));
      if (index < 0) records.push(starter);
      else records[index] = {...starter, ...records[index]};
    }
  }
  if (version < 2 && character.alwyn && !records.some(isNeedleItem)) {
    const index = records.findIndex(record => record?.id === 'starter-dagger');
    if (index < 0) records.push(startingGearRecord(needles));
    else if (records[index].name === dagger.name) records[index] = {...records[index], name: needles.name, keywords: needles.keywords};
    else records.push(startingGearRecord({...needles, id: 'alwyn-needles'}));
  }
  if (version < 2) character.inventoryVersion = 2;
  character.inventory = records.map((record, index) => cleanRecord('inventory', record,
    typeof record?.id === 'string' && record.id ? record.id : 'inventory-' + index)).filter(Boolean);
}

function attributeTile(c, stat, condition) {
  const gear = equipmentBonus(c, stat);
  const value = fmtSign(effectiveStat(c, stat));
  const penalty = c.conditions[condition] !== 'clear';
  return `<button type="button" class="stat" data-action="attribute-roll" data-stat="${stat}"
    aria-label="Roll ${stat} ${value}${penalty ? ' with disadvantage' : ''}" aria-haspopup="dialog">
    <span class="stat-name">${stat}</span>
    <span class="stat-value">${value}</span>
    ${gear ? `<span class="micro muted">Gear ${fmtSign(gear)}</span>` : ''}
    ${penalty ? '<span class="stat-penalty">Disadv.</span>' : ''}
  </button>`;
}

function rollIndicator({mode, condition, atLimit}) {
  if (mode !== 'disadvantage') return '';
  const cause = [condition?.name, atLimit && 'Magnitude'].filter(Boolean).join(' + ');
  return `<strong class="roll-disadvantage" title="Roll 3d6 and keep the lowest two">${ico('warning')} Disadvantage${cause ? ' · '+esc(cause) : ''}</strong>`;
}

function openAttributeRoll(button) {
  const stat = button.dataset.stat;
  if (!attributes.includes(stat)) return;
  castTrigger = button;
  const spec = moveRollSpec(current(), stat, 'normal', null);
  modal(stat + ' roll', `<form id="attribute-roll-form" data-stat="${stat}" class="reference-roll-form">
    ${diceResultPanel('attribute-result', diceResultContent(null, referenceRollCaption(spec), spec))}
    ${rollModifierSelect('name="extra"')}
    <button class="btn primary btn-wide" type="submit" data-roll-charge title="Hold for more momentum">${ico('dice')} Roll ${stat}</button>
  </form>`, 'attribute-roll');
  document.getElementById('modal-close').focus?.({preventScroll:true});
}

function updateAttributeRoll(form, roll = false) {
  const stat = form.dataset.stat;
  if (!attributes.includes(stat)) return;
  const spec = moveRollSpec(current(), stat, new FormData(form).get('extra'), null);
  const result = roll ? resolveMoveRoll(spec) : null;
  revealRoll(form, moveDice(result), () => {
    document.getElementById('attribute-result').innerHTML = diceResultContent(result, referenceRollCaption(spec), spec);
  });
}

function renderSheet(){const c=current(),mx=maxHp(c),count=conditionCount(c),stats=CONDITIONS.reduce((a,x)=>(a[x.stat]=x.name,a),{});return `<div class="page-actions hide-mobile"><button class="btn" data-action="print">${ico('printer')} Print</button></div>` +
`<section class="card hero"><div class="hero-inner"><div class="hero-top"><button class="avatar" data-action="portrait" title="Change character portrait" aria-label="Change character portrait">${c.origins.portrait?`<img src="${esc(c.origins.portrait)}" alt="Character portrait" style="width:100%;height:100%;border-radius:inherit;object-fit:cover"/>`:'✦'}</button><div><div class="sheet-name"><h2 class="hero-name">${esc(c.name||'Unnamed Wizard')}</h2><button type="button" class="icon-btn" data-action="rename-character" aria-label="Edit character name" title="Edit character name" aria-haspopup="dialog">${ico('edit')}</button></div><div class="hero-meta">${pill(`Level ${c.level} ${c.className || 'Wizard'}`,'accent')}${c.paths.length?c.paths.map(p=>pill(p,'mint')).join(''):pill('No Path acquired')}${pill(`${armor(c)} Armor`)}</div></div></div>${c.level<2&&c.paths.length?'<div class="hero-sub">Rules check: Wizard Paths are normally gained through advancements after level 1.</div>':''}</div></section>`+
`<div class="cols-2 sheet-sections"><div class="block-stack">
${ageRoleplay()}
${infoCard('Attributes',`<div class="stats-grid">${attributes.map(stat=>attributeTile(c, stat, stats[stat])).join('')}</div>`, '<button class="btn tiny mick-lock" data-action="edit-attributes" aria-haspopup="dialog">Mick\'s lock</button>')}
</div><div class="block-stack">
${infoCard('Hit points & armor',`<div class="meter-row"><div><div class="field-label">Current HP</div><div class="meter-value">${clamp(c.hp,0,mx)} <span>/ ${mx}</span></div></div><div class="hp-ctrl"><button class="step-btn" data-action="hp" data-delta="-1" aria-label="Lose one HP">−</button><button class="step-btn" data-action="hp" data-delta="1" aria-label="Gain one HP">+</button></div></div><div class="progress"><div class="progress-fill" style="width:${clamp(c.hp/mx*100,0,100)}%"></div></div><div class="flex-spread"><span class="micro muted">Armor: <strong style="color:var(--text)">${armor(c)}</strong></span><span class="micro muted">Max HP: ${mx}</span></div><div class="field-grid" style="margin-top:15px">${field('Temporary hit points','hpBonus',c.hpBonus,'0','number')}${field('Extra Armor modifier','armorBonus',c.armorBonus,'0','number')}</div><div class="flex-row" style="margin-top:12px"><button class="btn" data-action="heal-full">${ico('heart')} Full heal</button><button class="btn" data-action="make-camp">${ico('refresh')} Make Camp</button></div>`)}
${conditionsPanel(c)}
${infoCard('Experience & level',`<div class="flex-spread"><div><div class="field-label">Level</div><div class="meter-value">${c.level}</div></div><button class="btn tiny mick-lock" data-action="edit-level" aria-haspopup="dialog">Mick's lock</button></div><div class="separator"></div><div class="field-label">XP · ${c.xp} / 5</div><progress class="xp-progress" aria-label="Experience toward next level" value="${c.xp}" max="5"></progress><div class="pips">${[1,2,3,4,5].map(i=>`<button class="pip ${c.xp>=i?'filled':''}" data-action="xp" data-value="${i}" aria-label="Set XP to ${c.xp === i ? i-1 : i}" aria-pressed="${c.xp>=i}">${c.xp>=i?'✦':'·'}</button>`).join('')}</div>${c.xp>=5?`<button class="btn primary btn-wide" style="margin-top:12px" data-action="level-up">Level up</button>`:''}<button class="btn btn-wide" style="margin-top:12px" data-action="renew" data-period="session">New session</button><div class="footnote" style="margin-top:14px">Leveling increases maximum and current HP by 1 (up to +10 from levels), resets XP, and gives one Advancement to choose. Track advancements on Paths.</div>`)}
</div></div>`;
}
function schoolBlock(s,c){const owned=bonusSchools(c).includes(s.id),active=allPrepared(c).includes(s.id),checked=c.prepared.includes(s.id),forgotten=c.forgotten.includes(s.id),availability=owned?'Path bonus':checked?'Prepared':'Not prepared';const ext=PATHS.find(p=>p.school===s.id&&hasPath(c,p.id));return `<div class="group-item"><label class="school-card ${active?'active':''} ${owned?'disabled':''}" style="flex:1"><input hidden type="checkbox" data-school="${s.id}" ${checked||owned?'checked':''} ${owned?'disabled':''}/><div class="school-check">✓</div><div><div class="school-name">${s.id} ${owned?pill('Path bonus','accent'):''}</div><div class="school-desc">Substance: ${esc(s.sub)}</div><div class="school-verbs">Verbs: ${esc([...s.verbs,...(ext?.extra||[])].join(' · '))}</div>${forgotten?'<div class="school-lock">Forgotten until Make Camp</div>':''}</div></label>${forgotten?`<button class="btn tiny" data-action="remember" data-school="${s.id}">Restore</button>`:active?`<button class="btn tiny" data-action="forget" data-school="${s.id}">Forget</button>`:pill(availability)}</div>`}
const workspaceSections = {
  stronghold:[['play','Actions'],['team','Followers'],['growth','Growth']],
  ledger:[['people','People'],['debts','Debts'],['bookmarks','Bookmarks']],
  encyclopedia: [['world','World'],['maps','Maps'],['notes','Notes']],
  magic: [['spells', 'Spells'], ['schools', 'Schools']],
  play: [['roll', 'Roll'], ['moves', 'Rules']],
  notes: [['relationships', 'Relationships'], ['struggle', 'Struggle']],
  equipment: [['inventory', 'Inventory'], ['treasure', 'Treasure Track']],
};
const selectedSection = {stronghold:'play',ledger:'debts',encyclopedia:'world', magic: 'spells', play: 'roll', notes: 'relationships', equipment: 'inventory'};

function workspaceNav(page) {
  const style = {stronghold:'journal-nav',ledger:'journal-nav', encyclopedia:'journal-nav', notes: 'journal-nav', play: 'play-nav', equipment: 'equipment-nav'}[page] || 'mobile-workspace';
  return `<nav class="workspace-nav ${style}" aria-label="${pageTitles[page]} sections" data-workspace-nav>
    ${workspaceSections[page].map(([id, label]) => `<button type="button" data-action="workspace-section"
      data-section="${id}" aria-pressed="${selectedSection[page] === id}">${label}</button>`).join('')}
  </nav>`;
}

function workspacePanel(page, id, content) {
  const inactive = selectedSection[page] === id ? '' : ' workspace-inactive';
  return `<div class="block-stack workspace-panel${inactive}">${content}</div>`;
}

function selectWorkspaceSection(id, trigger) {
  if (!workspaceSections[screen]?.some(([section]) => section === id) || selectedSection[screen] === id) return;
  if (screen === 'encyclopedia') { worldEntry = ''; worldQuery = ''; }
  selectedSection[screen] = id;
  render();
  const nextNav = document.querySelector('[data-workspace-nav]');
  window.scrollTo({top:0,behavior:'instant'});
  if (trigger) nextNav?.querySelector('[aria-pressed="true"]')?.focus({preventScroll: true});
}

function swipeSection(page, section, {dx, dy, elapsed, scrollDelta}) {
  if (Math.abs(dx) < 72 || Math.abs(dy) > 36 || Math.abs(dx) < 2 * Math.abs(dy)
      || Math.abs(scrollDelta) > 12 || elapsed > 850) return;
  const sections = workspaceSections[page];
  const index = sections.findIndex(([id]) => id === section);
  if (index >= 0) return sections[index + (dx < 0 ? 1 : -1)]?.[0];
}

let workspaceTouch;
document.addEventListener('touchstart', event => {
  workspaceTouch = undefined;
  if (event.touches.length !== 1 || !workspaceSections[screen] || !window.matchMedia('(max-width: 720px)').matches
      || !event.target.closest('.magic-layout, .play-layout, .journal-layout, .equipment-layout, .encyclopedia, [data-workspace-nav]')
      || event.target.closest('input, select, textarea, [contenteditable]')) return;
  const touch = event.touches[0];
  if (touch.clientX < 24 || touch.clientX > window.innerWidth - 24) return;
  workspaceTouch = {page: screen, section: selectedSection[screen], id: touch.identifier,
    x: touch.clientX, y: touch.clientY, scrollY: window.scrollY, time: event.timeStamp};
}, {passive: true});
document.addEventListener('touchcancel', () => { workspaceTouch = undefined; }, {passive: true});
document.addEventListener('touchend', event => {
  const start = workspaceTouch;
  workspaceTouch = undefined;
  if (!start || event.touches.length || start.page !== screen || start.section !== selectedSection[screen]) return;
  const end = Array.from(event.changedTouches).find(touch => touch.identifier === start.id);
  if (!end) return;
  const next = swipeSection(screen, start.section, {dx: end.clientX - start.x, dy: end.clientY - start.y,
    elapsed: event.timeStamp - start.time, scrollDelta: window.scrollY - start.scrollY});
  if (!next) return;
  if (event.cancelable) event.preventDefault();
  selectWorkspaceSection(next);
}, {passive: false});

function renderMagic(){const c=current();return `<div class="cols-2 magic-layout">${workspacePanel('magic', 'schools', `${infoCard('Prepared schools',`<div class="flex-spread" style="margin-bottom:13px"><span class="small muted">Choose up to 3 standard schools. Your owned Paths add bonus prepared schools.</span>${pill(`${c.prepared.length}/3 normal`,'accent')}</div><div class="group-list">${SCHOOLS.map(s=>schoolBlock(s,c)).join('')}</div><div class="flex-row" style="margin-top:13px"><button class="btn tiny" data-action="make-camp">${ico('refresh')} Make Camp</button><span class="micro muted">Changing schools normally happens when you Make Camp.</span></div>`)}
${infoCard('Available combinations',`<div class="cols-3" style="grid-template-columns:repeat(3,1fr);gap:9px"><div class="stat" style="padding:13px 4px"><div class="stat-name">Verbs</div><div class="stat-value">${availableVerbs(c).length}</div></div><div class="stat" style="padding:13px 4px"><div class="stat-name">Substances</div><div class="stat-value">${availableSubs(c).length}</div></div><div class="stat" style="padding:13px 4px"><div class="stat-name">Pairings</div><div class="stat-value">${availableVerbs(c).length*availableSubs(c).length}</div></div></div><div class="separator"></div><p class="small muted">All pairings are concepts, not automatically permitted spells. The GM approves feasibility, range, duration, and Magnitude.</p><button class="btn btn-wide" data-action="spell-new">${ico('sparkles')} Open spell builder</button>`)}
`)}${workspacePanel('magic', 'spells', `<section class="card spellbook-panel">
  <div class="card-title spellbook-header"><h2>Spellbook</h2>
    <button class="btn tiny workspace-desktop" data-action="spell-library" aria-haspopup="dialog">Expand spellbook</button>
    <button class="btn primary" data-action="spell-new">${ico('plus')} New spell</button></div>
  <div class="spellbook-scroll" tabindex="0" role="region" aria-label="Saved spells">${renderSpellList(c)}</div>
</section>`)}</div>` + workspaceNav('magic');}
function mainRollAllowed(id) {
  return id !== 'custom' && (id !== 'move-cast-a-spell' || hasMagic(current()));
}
function playRollCard(popup = false) {
  // A character can lose spell access while a spell roll is selected.
  if (!mainRollAllowed(rollType)) {
    rollType = 'move-trade-blows';
    sharedRollFields = {};
    sharedRollResult = null;
  }
  const local = popup && popupOnlyRoll;
  const selected = local ? local.id : rollType;
  const priority = hasMagic(current()) ? ['move-cast-a-spell', 'move-trade-blows'] : ['move-trade-blows'];
  const moves = coreRollMoves.filter(move => popup || mainRollAllowed(move.id));
  const rank = move => priority.includes(move.id) ? priority.indexOf(move.id) : priority.length;
  moves.sort((a,b) => rank(a) - rank(b));
  const title = popup ? '' : '<div class="card-title"><h2>Dice roller</h2></div>';
  const picker = rollSelect('Roll type', `id="${popup ? 'quick-' : ''}dice-type"`,
    moves.map(({id, name}) => diceOption(id, selected, name)).join('') + (popup ? diceOption('custom', selected, 'Custom dice') : ''));
  if (selected === 'custom') {
    return `<section class="${popup ? '' : 'card '}play-roll-card">${title}
      ${diceResultPanel('quick-dice-result', customDiceResult(customDice))}
      ${picker}
      <form id="quick-dice-form" class="quick-dice-form">
        ${dicePoolControls(customDice)}
        <button type="submit" data-roll-charge title="Hold for more momentum" class="btn primary btn-wide">${ico('dice')} Roll dice</button>
      </form>
    </section>`;
  }
  return `<section class="${popup ? '' : 'card '}play-roll-card">
    ${title}${referenceRollForm(referenceById.get(selected), {
      prefix: popup ? 'reference-roll' : 'play-roll',
      picker, fields: {mag: '0', ...(local ? local.fields : sharedRollFields)}, result: local ? local.result : sharedRollResult,
    })}
  </section>`;
}

function bestAttack(c) {
  const difference = effectiveStat(c, 'STR') - effectiveStat(c, 'DEX');
  return difference > 0 ? 'STR' : difference < 0 ? 'DEX' : '';
}

function tradeWeapons(c) {
  return c.inventory.filter(i => i.equipped && i.weapon && parseDamageFormula(i.damage));
}

function tradeFormula(data) {
  const source = data.get('weapon');
  if (source !== 'custom') return parseDamageFormula(tradeWeapons(current()).find(i=>i.id===source)?.damage);
  const count = Number(data.get('count')), sides = Number(data.get('sides')), modifier = Number(data.get('modifier'));
  if (!Number.isInteger(count) || count < 1 || count > diceCountMax || !diceSides.includes(sides)
    || !Number.isInteger(modifier) || modifier < diceBonusMin || modifier > diceBonusMax) return null;
  return parseDamageFormula(`${count}d${sides}${modifier ? fmtSign(modifier) : ''}`);
}

function tradeResult(result, formula) {
  return `<span class="trade-result-label">Damage inflicted</span>${result ? damageResultContent(result,formula)
    : `<strong class="dice-result trade-placeholder">—</strong><div class="dice-minor">${esc(formula || 'Choose dice')}</div>`}`;
}

function openTrade(total) {
  if (!Number.isFinite(total)) return;
  const weapons = tradeWeapons(current());
  const selected = weapons[0]?.id || 'custom';
  const presets = weapons.map(i => diceOption(i.id, selected, i.name+' · '+i.damage)).join('') + diceOption('custom',selected,'Custom dice');
  modal('Trade Blows · '+total, `<form id="exchange" class="trade-form" data-total="${total}">
    ${diceResultPanel('exchange-result', tradeResult(null,weapons[0]?.damage || '1d6'))}
    ${rollSelect('Weapon', 'id="trade-weapon" name="weapon"', presets)}
    <div id="trade-custom" ${selected==='custom'?'':'hidden'}>${dicePoolControls({count:1,sides:6,modifier:0})}</div>
    <div class="trade-options">
      <button type="submit" data-roll-charge title="Hold for more momentum" class="btn primary btn-wide" id="exchange-roll">${ico('dice')} Roll Damage</button>
      ${total >= 10 ? '<button type="submit" class="btn btn-wide" id="exchange-max" value="maximum">Max Damage</button>' : ''}
    </div>
  </form>`,'exchange');
}

function updateTrade(form, mode) {
  const data = new FormData(form);
  const formula = tradeFormula(data);
  const output = document.getElementById('exchange-result');
  document.getElementById('trade-custom').hidden = data.get('weapon') !== 'custom';
  document.getElementById('exchange-roll').disabled = !formula;
  const maximum = document.getElementById('exchange-max');
  if (maximum) maximum.disabled = !formula;
  const allowed = mode === 'normal' || (mode === 'maximum' && Number(form.dataset.total) >= 10);
  const result = allowed && formula ? damageRoll(formula,mode) : null;
  revealRoll(form, damageDice(result, formula), () => {
    output.innerHTML = tradeResult(result, formula?.formula);
  });
}
// Stable reference IDs keep one counter across the rules, shortcuts and character saves.
const limitNames = {
  'ability-bard-diplomat-2': ['Prevent a Condition'],
  'ability-cleric-warpriest-0': ['Divine Shield','Rebuke'],
  'ability-cleric-caregiver-0': ['Battlefield Medic'],
  'ability-wizard-illusionist-0': ['Trickster'],
  'ability-bard-swashbuckler-0': ['Reset Panache'],
  'struggle-amnesia': ['Shards'],
  'struggle-emotionally-scarred': ['Instincts'],
  'struggle-forbidden-romance': ['The Power of Love'],
  'struggle-lost-heritage': ['Seeker'],
  'struggle-reformed': ['Reparation'],
  'struggle-secret-identity': ['Scion'],
  'struggle-treasure-obsession': ['On the Trail'],
  'struggle-vengeful': ['Unwavering'],
  'struggle-innocent': ['Wide-Eyed','Impressionable'],
  'bond-student-teacher': ['Words of Wisdom','Just Like We Practiced']
};

const abilityPools = {
  'ability-bard-swashbuckler-0': ['Panache',3],
  'ability-druid-animist-3': ['Lifeforce',2],
  'ability-fighter-tactician-0': ['Prep',3],
  'ability-paladin-questing-knight-4': ['Squire XP',5],
  'ability-ranger-beastmaster-1': ['Loyalty',3],
  'ability-ranger-deadeye-0': ['Aim',4],
  'ability-rogue-burglar-1': ['Luck',3],
  'ability-rogue-spy-0': ['Mask',3],
};

function limitsFor(entry, c) {
  if (!entry || !/^(move|ability|struggle|bond)-/.test(entry.id)) return [];
  const limits = Array.from(entry.body.matchAll(/\b(?:once per|times per) (scene|session)\b/gi), ([,period], index) => {
    const key = entry.id + ':' + index;
    const max = entry.id === 'ability-bard-dabbler-0' ? Math.max(1, effectiveStat(c,'INT')) : 1;
    const struggle = currentStruggle(c);
    const shards = entry.id === 'struggle-amnesia' && struggle?.id === entry.id;
    const spent = shards ? Number(Boolean(struggle.used)) : Number(c.spent?.[key]) || 0;
    return {key, id:entry.id, label:limitNames[entry.id]?.[index] || entry.name, period:period.toLowerCase(),
      left:clamp(max-spent,0,max), max, shards};
  });
  if (abilityPools[entry.id]) {
    const [label,max] = abilityPools[entry.id];
    const key = entry.id + ':pool';
    const start = label === 'Luck' ? Math.max(1,effectiveStat(c,'WIS')) : 0;
    const left = clamp(Number(c.pools?.[key] ?? start) || 0,0,max);
    limits.push({id:entry.id, label, key, max, left, period:'pool'});
  }
  return limits;
}

function setSpent(c, limit, spent) {
  if (limit.period === 'pool') (c.pools ||= {})[limit.key] = limit.max - spent;
  else if (limit.shards) c.struggle = {...currentStruggle(c), used:Boolean(spent)};
  else (c.spent ||= {})[limit.key] = spent;
}

function limitRow(limit) {
  const label = esc(limit.label);
  const counter = limit.period === "pool";
  return `<div class="limit-row">
    <span>${label}</span>
    <span class="small muted limit-counter">${limit.left}/${limit.max}${counter ? "" : " · "+limit.period}</span>
    ${counter ? `<div class="pool-controls">${[-1,1].map(delta => `<button class="btn" data-action="limit-use" data-key="${esc(limit.key)}" data-delta="${delta}" aria-label="${delta > 0 ? "Add" : "Remove"} one ${label}" ${limit.left + delta < 0 || limit.left + delta > limit.max ? "disabled" : ""}>${delta > 0 ? "+" : "−"}</button>`).join("")}</div>` : `<button class="btn" data-action="limit-use" data-key="${esc(limit.key)}">${limit.left ? "Use" : "Reset"}</button>`}
  </div>`;
}

function renew(c, period) {
  if (period === 'session' && !confirm('Refresh session and scene uses? Consumables stay unchanged.')) return;
  for (const entry of tableReference) for (const limit of limitsFor(entry,c)) {
    if (limit.period !== 'pool' && limit.left < limit.max && (period === 'session' || limit.period === 'scene')) setSpent(c,limit,0);
  }
  for (const item of c.inventory) {
    if (item.refresh && (period === 'session' || item.refresh === 'scene')) item.uses = item.maxUses;
  }
  save(); render();
  if (document.getElementById("modal").dataset.view === "quick-status") document.getElementById("modal-content").innerHTML = quickStatusContent();
  toast(period === 'scene' ? 'Scene uses refreshed.' : 'New session started.');
}

function renderPlay() {
  return `<div class="play-workspace">
    <div class="play-layout">
      ${workspacePanel('play', 'roll', playRollCard())}
      ${selectedSection.play === 'moves' ? renderRules() : ''}
    </div>
    ${workspaceNav('play')}
  </div>`;
}
// Redirect the retired Info overview to the existing Place.
function mergeHarrowOverview(c){
  const old='harrow-region', place='subject-the-harrow';
  const redirect=id=>id===old ? place : id;
  const unique=ids=>[...new Set(ids.map(redirect))];
  const overview=c.worldEntries?.find(e=>e.id===old);
  if(overview){
    c.worldEntries=c.worldEntries.filter(e=>e!==overview);
    // Retain personal edits separately, even when the place already has edits.
    if(overview.name!=='Harrow region' || overview.body.trim()!=='The Harrow'){
      const notes=c.worldNotes ||= [];
      let id='harrow-overview';
      while(notes.some(n=>n.id===id)) id+='-1';
      notes.push({id,title:overview.name==='Harrow region'?'Notes on the Harrow':overview.name,
        body:overview.body,refs:overview.refs,links:[place,...overview.links]});
    }
  }
  for(const item of [...(c.worldEntries || []),...(c.worldNotes || [])]){
    if(item.links?.includes(old)) item.links=unique(item.links).filter(id=>id!==item.id);
    for(const ref of item.refs || []) if(ref.id===old) ref.id=place;
  }
  if(Array.isArray(c.ledgerBookmarks) && c.ledgerBookmarks.includes(old)) c.ledgerBookmarks=unique(c.ledgerBookmarks);
  if(overview || c.worldConnections?.some(pair=>pair.includes(old))){
    const edges=new Map();
    for(const pair of [...(c.worldConnections || []),...(overview?.links || []).map(id=>[place,id])]){
      const [a,b]=pair.map(redirect);
      if(a!==b) edges.set(JSON.stringify([a,b].sort()),[a,b]);
    }
    c.worldConnections=[...edges.values()];
  }
}

function migrateCharacter(character) {
  if (character.worldConnections) character.worldConnections = (Array.isArray(character.worldConnections) ? character.worldConnections : [])
    .filter(pair=>Array.isArray(pair) && pair.length===2 && pair[0]!==pair[1] && pair.every(id=>typeof id==='string'));
  if (character.worldEntries) {
    const entries = new Map();
    for (const entry of Array.isArray(character.worldEntries) ? character.worldEntries : []) {
      if (!entry || typeof entry.id !== 'string' || (!/^entry-[a-zA-Z0-9_-]+$/.test(entry.id) && !worldById.has(entry.id) && entry.id!=='harrow-region') ||
          !loreTypes.includes(entry.type) || typeof entry.name !== 'string' || typeof entry.body !== 'string') continue;
      entries.set(entry.id,{id:entry.id,type:entry.type,name:entry.name.slice(0,120),body:entry.body.slice(0,64000),
        refs:Array.isArray(entry.refs) ? entry.refs.filter(r=>typeof r?.id==='string' && typeof r.label==='string') : [],
        links:Array.isArray(entry.links) ? [...new Set(entry.links.filter(link=>typeof link === 'string' && link !== entry.id))] : []});
    }
    character.worldEntries = [...entries.values()];
  }
  if (character.worldNotes) character.worldNotes = (Array.isArray(character.worldNotes) ? character.worldNotes : [])
    .filter(n=>n && typeof n.id === 'string' && typeof n.title === 'string' && typeof n.body === 'string')
    .map(({type,...note})=>{
      if (note.refs) note.refs=Array.isArray(note.refs) ? note.refs.filter(r=>typeof r?.id==='string' && typeof r.label==='string') : [];
      if (!Array.isArray(note.links)) note.links=[];
      return note;
    });
  // Retire the notebook once, keeping written questions and answers as linked notes.
  if(Array.isArray(character.inquiries)){
    const redirects=new Map();
    for(const r of character.inquiries){
      if(!r || typeof r.id!=='string' || !/^[a-zA-Z0-9_-]+$/.test(r.id) ||
        typeof r.personId!=='string' || typeof r.question!=='string' || typeof r.finding!=='string' || !(r.question || r.finding)) continue;
      const notes=character.worldNotes ||= [];
      let id='inquiry-'+r.id;
      while(notes.some(n=>n.id===id)) id+='-1';
      redirects.set('sense-'+r.id,'note-'+id);
      const refs=Array.isArray(r.refs)?r.refs.filter(ref=>typeof ref?.id==='string' && typeof ref.label==='string'):[];
      notes.push({id,title:(r.question || r.finding).slice(0,72),
        body:[r.question,r.finding].filter(Boolean).join('\n\n'),refs,
        links:[...new Set([r.personId,...refs.map(ref=>ref.id)])]});
    }
    const redirect=id=>redirects.get(id) || id;
    for(const pair of character.worldConnections || []) {
      pair[0]=redirect(pair[0]);
      pair[1]=redirect(pair[1]);
    }
    delete character.inquiries;
  }
  mergeHarrowOverview(character);
  // Preserve legacy records without creating debt data on ordinary sheets.
  if(isVykk(character) || character.debts !== undefined){
    character.debts = (Array.isArray(character.debts) ? character.debts : [])
      .map(d => cleanRecord('debts', d, typeof d?.id === 'string' && d.id || uid())).filter(Boolean);
  }
  migrateInventory(character);
  const seen = new Set();
  character.relationships = (Array.isArray(character.relationships) ? character.relationships : [])
    .filter(r=>r && typeof r === 'object').map(r=>{
      let id = typeof r.id === 'string' && /^[a-zA-Z0-9_-]+$/.test(r.id) ? r.id : uid();
      while (seen.has(id)) id += '-' + seen.size;
      seen.add(id);
      // Retire the old chat once, preserving timestamps and the relationship link.
      const {history,...profile} = r;
      if (Array.isArray(history)) for (const entry of history) {
        if (!entry || typeof entry.text !== 'string') continue;
        const notes = character.worldNotes ||= [];
        let noteId = 'update-'+id+'-'+notes.length;
        while (notes.some(note=>note.id === noteId)) noteId += '-1';
        const date = new Date(entry.time);
        const stamp = Number.isFinite(date.getTime()) ? date.toLocaleString() : '';
        notes.push({id:noteId,title:entry.text.trim().slice(0,72) || 'Relationship update',
          body:[stamp,entry.text].filter(Boolean).join('\n\n'),links:['rel-'+id]});
      }
      return {...profile,id};
    });
  initializeLedger(character);
  ensurePlayerPeople(character);
  // Move older journal records once, keeping their original date in the note.
  if (Array.isArray(character.journalEntries) && character.journalEntries.length) {
    const notes = character.worldNotes ||= [];
    for (const entry of character.journalEntries) {
      if (!entry || typeof entry !== 'object') continue;
      notes.push({id:'journal-'+uid()+'-'+notes.length, title:entry.name || 'Journal entry',
        body:[entry.date,entry.details].filter(Boolean).join('\n\n'),links:[]});
    }
    character.journalEntries = [];
  }
  applyTreasureMarks(character, treasureMarks(character));
  character.className = CLASS_RULES[character.className] ? character.className : 'Wizard';
  character.permanentConditions = validPermanent(character.permanentConditions);
  if (character.alwyn && character.alwyn.schemaVersion !== 2) {
    const spells = [], seen = new Set(), ids = new Set();
    for (const sheet of [character, ...Object.values(character.alwyn.forms || {})]) {
      for (const spell of sheet.spells || []) {
        const fingerprint = JSON.stringify(Object.fromEntries(Object.entries(spell).filter(([key]) => !['id', 'example'].includes(key)).sort(([a], [b]) => a.localeCompare(b))));
        if (seen.has(fingerprint)) continue;
        seen.add(fingerprint);
        const entry = structuredClone(spell);
        if (!entry.id || ids.has(entry.id)) entry.id = uid();
        ids.add(entry.id);
        spells.push(entry);
      }
      sheet.conditions = {...character.conditions, ...sheet.conditions};
      sheet.permanentConditions = validPermanent(sheet.permanentConditions);
      sheet.forgotten = Array.isArray(sheet.forgotten) ? sheet.forgotten : [...(character.forgotten || [])];
    }
    character.spells = spells;
    for (const form of Object.values(character.alwyn.forms || {})) delete form.spells;
    character.alwyn.schemaVersion = 2;
  }
  for (const sheet of [character, ...Object.values(character.alwyn?.forms || {})]) {
    sheet.conditions = Object.fromEntries(CONDITIONS.map(({name}) => [name, ['clear', 'marked', 'locked'].includes(sheet.conditions?.[name]) ? sheet.conditions[name] : 'clear']));
    sheet.permanentConditions = validPermanent(sheet.permanentConditions);
    for (const name of sheet.permanentConditions) sheet.conditions[name] = 'locked';
  }
  return character;
}

function validPermanent(value) {
  return [...new Set(Array.isArray(value) ? value.filter(name => CONDITIONS.some(condition => condition.name === name)) : [])];
}

function hitPointControls(c) {
  return `<div class="meter-row">
    <div><div class="field-label">Current HP</div><div class="meter-value" aria-live="polite">${c.hp}<span> / ${maxHp(c)}</span></div></div>
    <div class="hp-ctrl">
      <button class="step-btn" data-action="hp" data-delta="-1" aria-label="Lose one HP">−</button>
      <button class="step-btn" data-action="hp" data-delta="1" aria-label="Gain one HP">+</button>
      <button class="btn" data-action="heal-full">Full heal</button>
    </div>
  </div>`;
}

function quickStatusContent() {
  const c = current();
  return `<div class="block-stack quick-status">
    ${c.alwyn ? `<div class="small muted">${esc(activeAge().name)}</div>` : ''}
    ${hitPointControls(c)}
    ${conditionsPanel(c, true)}
    <div class="quick-status-actions">
      <button class="btn" data-action="make-camp">${ico('refresh')} Make Camp</button>
      <button class="btn" data-action="renew" data-period="scene">Next scene</button>
      ${conditionCount(c) >= CONDITIONS.length ? '<button class="btn danger" data-action="reach-limit">Reach Your Limit</button>' : ''}
    </div>
  </div>`;
}

function updateCombatStatus(trigger) {
  save();
  render();
  if (document.getElementById('modal').dataset.view !== 'quick-status') return;
  document.getElementById('modal-content').innerHTML = quickStatusContent();
  const {action, delta, condition, state} = trigger.dataset;
  const buttons = document.querySelectorAll('#modal-content button[data-action]');
  Array.from(buttons).find(button => button.dataset.action === action && button.dataset.delta === delta
    && button.dataset.condition === condition && button.dataset.state === state)?.focus({preventScroll: true});
}

const nextCondition = {clear:'marked',marked:'locked',locked:'clear'};

function conditionsPanel(c, quick = false) {
  return infoCard('Conditions', `${!quick && c.alwyn ? `<p class="small muted">${esc(activeAge().name)} only.</p>` : ''}
    <div class="condition-list">${CONDITIONS.map(condition => {
      const fixed = c.permanentConditions?.includes(condition.name);
      return `<div class="condition ${c.conditions[condition.name]}"><div class="condition-top"><strong>${condition.name}</strong>${pill(fixed ? 'Permanent' : condition.stat, fixed ? 'danger' : '')}</div>
        ${fixed ? '' : `<button type="button" class="condition-cycle" data-action="cycle-condition" data-condition="${condition.name}"
          aria-label="${condition.name} is ${c.conditions[condition.name]}. Set to ${nextCondition[c.conditions[condition.name]] || 'clear'}"></button>`}
        ${quick ? '' : `<p class="condition-sub">${condition.desc}</p>`}${quick && fixed ? '' : `<div class="condition-actions">${['clear', 'marked', 'locked'].map(state =>
          `<button class="choice-btn ${c.conditions[condition.name] === state ? 'selected' : ''}" data-action="condition" data-condition="${condition.name}" data-state="${state}" aria-pressed="${c.conditions[condition.name] === state}" aria-label="${state === 'clear' ? 'Clear' : state === 'marked' ? 'Mark' : 'Lock'} ${condition.name}" ${fixed ? 'disabled' : ''}>${state === 'clear' ? 'Clear' : state === 'marked' ? 'Mark' : 'Lock'}</button>`).join('')}</div>`}</div>`;
    }).join('')}</div>${quick ? '' : `<div class="flex-row" style="margin-top:14px">${pill(`${conditionCount(c)} / 5 active`)}
      <button class="btn tiny" data-action="permanent-conditions">Permanent conditions</button>
      <button class="btn tiny" data-action="reach-limit" ${conditionCount(c) < 5 ? 'disabled' : ''}>Reach Your Limit</button></div>`}`);
}

function permanentConditionsModal() {
  const c = current();
  modal('Permanent conditions', `<form id="permanent-conditions-form" class="block-stack"><p class="small muted">${c.alwyn ? esc(activeAge().name) + ' only. ' : ''}Choose the Conditions your GM made permanent. They remain active through camp and outbursts. Unchecking makes a Condition removable again.</p>
    ${CONDITIONS.map(({name, stat}) => `<label class="spell-availability"><input type="checkbox" name="${name}" ${c.permanentConditions?.includes(name) ? 'checked' : ''}>${name} (${stat})</label>`).join('')}
    <div class="modal-actions"><button class="btn" type="button" data-action="close-modal">Cancel</button><button class="btn primary">Save conditions</button></div></form>`);
}

function diceOption(value, selected, label = value) {
  return `<option value="${esc(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${esc(label)}</option>`;
}

function rollSelect(label, attributes, choices) {
  return `<label><span class="field-label">${label}</span><select ${attributes} data-roll-select>${choices}</select></label>`;
}

function numberOptions(first, last, selected, label = value => value) {
  return Array.from({length: last - first + 1}, (_, i) => {
    const value = first + i;
    return diceOption(value, selected, label(value));
  }).join('');
}

function diceRange(first, last, selected, label) {
  const outsideRange = selected < first || selected > last;
  return (outsideRange ? '<option value="" selected disabled>Choose</option>' : '') + numberOptions(first, last, selected, label);
}

function dicePoolControls({count, sides, modifier}, damage = false) {
  const controls = damage
    ? ['data-damage-count', 'data-damage-sides', 'data-damage-modifier']
    : ['name="count"', 'name="sides"', 'name="modifier"'];
  // Display a saved die without offering it as a choice for new rolls.
  const savedSide = damage && !diceSides.includes(sides)
    ? `<option value="${sides}" selected disabled hidden>d${sides} (preset)</option>` : '';
  return `<div class="dice-controls">
    ${rollSelect('Dice', controls[0], diceRange(1, diceCountMax, count))}
    ${rollSelect('Sides', controls[1], savedSide + diceSides.map(value => diceOption(value, sides, `d${value}`)).join(''))}
    ${rollSelect('Bonus', controls[2], diceRange(diceBonusMin, diceBonusMax, modifier, fmtSign))}
  </div>`;
}

function magnitudeSelect(attributes, selected, undecided = '') {
  const saved = Number(selected);
  const options = diceOption(undecided, selected, 'GM to decide') + numberOptions(0, 5, selected)
    + (Number.isInteger(saved) && saved > 5 ? diceOption(saved, selected) : '');
  return rollSelect('Spell magnitude', attributes, options);
}

function rollModifierSelect(attributes, selected = 'normal') {
  const options = [['normal', 'Normal'], ['advantage', 'Advantage'], ['disadvantage', 'Disadvantage']]
    .map(([value, label]) => diceOption(value, selected, label)).join('');
  return rollSelect('Roll modifier', attributes, options);
}

function damageDiceControls(name, value = '', optional = '') {
  const parsed = parseDamageFormula(value) || {count:1, sides:6, modifier:0};
  return `<fieldset class="dice-builder" data-dice-builder><legend>Damage dice</legend>
    ${optional ? `<label class="spell-availability"><input type="checkbox" data-damage-enabled ${value ? 'checked' : ''}>${optional}</label>` : ''}
    ${dicePoolControls(parsed, true)}
    <input type="hidden" name="${name}" value="${esc(value || (optional ? '' : '1d6'))}"><output class="small muted" data-damage-preview>${esc(value || (optional ? 'No damage selected' : '1d6'))}</output></fieldset>`;
}

function updateDamageDice(input) {
  const builder = input.closest('[data-dice-builder]');
  if (!builder) return;
  const enabled = builder.querySelector('[data-damage-enabled]');
  const count = Number(builder.querySelector('[data-damage-count]').value);
  const sides = Number(builder.querySelector('[data-damage-sides]').value);
  const bonus = builder.querySelector('[data-damage-modifier]').value;
  const modifier = Number(bonus);
  if (enabled && input !== enabled) enabled.checked = true;
  let value = '';
  if (!enabled || enabled.checked) {
    const formula = parseDamageFormula(`${count}d${sides}${modifier ? fmtSign(modifier) : ''}`);
    if (!formula || !bonus) return;
    value = formula.formula;
  }
  builder.querySelector('input[type="hidden"]').value = value;
  builder.querySelector('[data-damage-preview]').textContent = value || 'No damage selected';
  if (input.form?.matches('[data-damage-form]')) {
    updateDamagePreview(input.form, value);
  }
}

function spellDamageFormula(spell) {
  return parseDamageFormula(spell.damage)?.formula || parseDamageFormula((`${spell.effect || ''} ${spell.note || ''}`).match(/\b\d{1,2}d\d{1,3}(?:\s*[+-]\s*\d{1,2})?\b/i)?.[0])?.formula || '';
}

const playReferenceTabs = ['All', 'Your moves', 'Class moves', 'Extra moves', 'Bonds', 'Struggles',
  'Classes', 'Paths', 'Equipment', 'Keywords', 'GM', 'Table rules'];
const playReferenceGroups = {
  'Extra moves': ['Extra move', 'Campaign move'], Bonds: ['Bond'], 'Table rules': ['Table rules'],
};
const equipmentFamilies = ['Armor', 'Weapons', 'Gear', 'Magic items', 'Artifacts'];
let playRulesCategory = 'Your moves', playRulesFamily = 'All';

function renderRules() {
  const category = playRulesCategory, family = playRulesFamily;
  const families = category === 'Equipment' ? equipmentFamilies
    : category === 'Paths' ? Object.keys(CLASS_RULES) : [];
  const familyLabel = category === 'Equipment' ? 'Equipment type' : 'Path class';
  return `<section class="card rules-page play-moves-card">
      <div class="rules-controls">
        <nav class="tabset rules-tabs" aria-label="Reference categories">${playReferenceTabs.map(tab =>
          `<button class="tab ${category === tab ? 'active' : ''}" aria-pressed="${category === tab}"
            data-action="rules-category" data-category="${tab}">${tab}</button>`).join('')}</nav>
        ${category === "Equipment" ? `<div class="equipment-search"><input class="input" type="search" id="equipment-search" aria-label="Search equipment" placeholder="Search gear" value="${esc(equipmentQuery)}"><select id="rules-family" aria-label="Equipment type">${opts(["All", ...families], family)}</select></div>` : families.length ? `<label><span class="field-label">${familyLabel}</span><select id="rules-family">${opts(['All', ...families], family)}</select></label>` : ''}
      </div>
      <div id="rules-results">${rulesResults()}</div>
    </section>`;
}

// Score exact and partial text first. Compare whole words for semantic matches
// so short prefixes and unknown names never expand into unrelated terms.
const vectors = new Map(Object.entries(window.ARCANUM_VECTORS || {}).map(([word,v])=>{
  const length = Math.hypot(...v);
  return [word,v.map(n=>n/length)];
}));
function searchScore(query) {
  const term = query.trim().toLowerCase();
  if (!term) return ()=>1;
  const parts = term.match(/[\p{L}\p{N}]+/gu) || [];
  const weights = parts.slice(0,13).map(word=>{
    const scores = new Map([[word,1]]);
    const vector = vectors.get(word);
    if (vector && word.length >= 3) for (const [other,v] of vectors) {
      if (other === word) continue;
      const cosine = v.reduce((sum,n,i)=>sum+n*vector[i],0);
      if (cosine >= .81) scores.set(other,cosine);
    }
    return scores;
  });
  const scoreText = (name,body)=>{
    const title = String(name || '').toLowerCase();
    if (title === term) return 5;
    if (title.includes(term)) return 4;
    const text = title+' '+body.toLowerCase();
    if (text.includes(term)) return 3;
    if (!weights.length || weights.length > 12) return 0;
    const tokens = text.match(/[\p{L}\p{N}]+/gu) || [];
    let score = 0;
    for (const alternatives of weights) {
      let best = 0;
      for (const token of tokens) {
        const weight = alternatives.get(token);
        if (weight && weight > best) best = weight;
        if (best === 1) break;
      }
      if (!best) return 0;
      score += best;
    }
    return score/weights.length;
  };
  scoreText.words = new Set(weights.flatMap(options=>[...options.keys()]));
  return scoreText;
}
function ranked(items,score) {
  return items.map(item=>({item,value:score(item)})).filter(row=>row.value)
    .sort((a,b)=>b.value-a.value).map(row=>row.item);
}

function rulesResults() {
  const category = playRulesCategory, family = playRulesFamily;
  if (category === 'Your moves') {
    return characterClassMoves(current(), coreMoves.map(entry => referenceButton(entry)));
  }
  if (category === 'Class moves') return characterClassMoves(current());
  const groups = playReferenceGroups[category];
  const eligible = tableReference.filter(entry => visibleReference(entry,current()) &&
    (groups ? groups.includes(entry.group) : category === 'All' || entry.category === category) &&
    (family === 'All' || entry.family === family));
  const score = searchScore(equipmentQuery);
  const matches = category === 'Equipment' && equipmentQuery.trim()
    ? ranked(eligible,entry=>score(entry.name,[entry.group,entry.body,...entry.item?.tags || []].join(' ')))
    : eligible;
  return `<p class="small muted">${matches.length} matching entries</p><div class="reference-grid">${matches.map(entry => referenceButton(entry)).join('')
    || '<div class="empty">No matching rules.</div>'}</div>`;
}

function referenceButton(entry, name = entry.name, detail = entry.ability ? entry.group + ' · ' + entry.ability : entry.group) {
  const rollable = screen === 'play' && referenceRolls.has(entry.id);
  const card = `<button class="reference-entry reference-open" data-action="reference-open" data-id="${esc(entry.id)}" aria-haspopup="dialog">
    <span><strong>${esc(name)}</strong>${detail ? `<small class="muted">${esc(detail)}</small>` : ''}</span>${rollable ? '' : ico('chevron')}
  </button>`;
  if (!rollable) return card;
  return `<div class="move-row">${card}<button type="button" class="move-roll" data-action="move-roll"
    data-move="${esc(entry.id)}" aria-label="Roll ${esc(name)}" aria-haspopup="dialog">${ico('dice')}</button></div>`;
}

const referenceMoveAliases = {
  'ability-barbarian-outlander-3': 'treadthejeweled',
  'ability-bard-swashbuckler-2': 'amnotlefthanded',
};

function characterClassMoves(c, core = []) {
  const known = [...core];
  const classEntry = referenceById.get('class-' + c.className.toLowerCase());
  if (classEntry) known.push(referenceButton(classEntry, classEntry.group, c.className));
  for (const {ability,name,group} of characterAbilities(c)) known.push(referenceButton(ability,name,group));
  return '<div class="reference-grid">' + known.join('') + '</div>';
}

function characterAbilities(c) {
  const known = [];
  for (const key of c.paths) {
    const path = classPathByKey(key);
    if (!path) continue;
    const entry = referenceById.get('path-' + path.className.toLowerCase() + '-' + path.id);
    entry?.links?.forEach(([id, name], index) => {
      const ability = referenceById.get(id);
      const move = path.moves.find(move => normalizeMoveName(move.name) ===
        (referenceMoveAliases[id] || normalizeMoveName(name)));
      if (ability && (index === 0 || (move && c.moves.includes(pathMoveKey(path, move))))) {
        known.push({ability,name,group:path.name,hint:(index===0 ? path.starter : move)?.hint});
      }
    });
  }
  return known;
}

function referenceParagraphs(body) {
  const sections = [];
  const lines = body.trim().split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const trait = /^([\p{Lu}][\p{L}\d ’'&-]{1,44}(?:\s*\([+-]+\))?)[.·—]\s+(.+)/u;
  const pickers = /(?:\b(?:choose|pick|select|ask|answer)\b|from the following|options? (?:are|include)|requirements?|examples?|questions?)/i;
  const followup = /^(?:After (?:you|the choices)|For each|When (?:you reach|the last|you finish)|If (?:you|the)|Then |Go Out in a Blaze of Glory\b)/;
  let list = [];
  let expectingChoices = false;
  const flush = () => {
    if (!list.length) return;
    sections.push(`<ul class="reference-list">${list.map(line => `<li>${esc(line)}</li>`).join('')}</ul>`);
    list = [];
  };
  for (const line of lines) {
    if (line.startsWith('Questions: ') && line.endsWith('?')) {
      flush();
      sections.push('<h4>Questions</h4>');
      list = line.slice('Questions: '.length).split(/(?<=\?)\s+/);
      flush();
      continue;
    }
    if (line.includes('☐') && line.replace(/[☐\s]/g, '')) {
      const parts = line.split(/\s*☐\s*/);
      const choices = parts.slice(1).filter(part => part.trim());
      if (choices.length && line.includes('☐ ')) {
        flush();
        if (parts[0]) sections.push(`<p>${esc(parts[0])}</p>`);
        list = choices;
        flush();
        continue;
      }
    }
    if (expectingChoices && (!followup.test(line) || line.endsWith('?') || !list.length) && !line.endsWith(':')) {
      list.push(line);
      continue;
    }
    if (/^(?:[+](?:STR|DEX|INT|WIS|CHA)\b|[•✦]\s+)/.test(line)) {
      list.push(line.replace(/^[•✦]\s+/, ''));
      continue;
    }
    flush();
    expectingChoices = line.endsWith(':') && pickers.test(line);
    const label = line.match(trait);
    if (label && !expectingChoices) {
      sections.push(`<p><strong>${esc(label[1].trim())}</strong>${esc(line.slice(label[1].length))}</p>`);
    } else if (!/[.?!:]/.test(line) && /^[A-Z]/.test(line) && line.split(/\s+/).length <= 7) {
      sections.push(`<h4>${esc(line)}</h4>`);
    } else sections.push(`<p>${esc(line)}</p>`);
  }
  flush();
  return sections.join('');
}

function advancementTiers(body) {
  const tiers = [];
  for (const line of body.split(/\n\s*\n/).map(line => line.trim()).filter(Boolean)) {
    if (line === 'Advancements') continue;
    const unlock = line.match(/^From Level (\d+) onwards/);
    if (!tiers.length || unlock) {
      tiers.push({title: unlock ? 'Level ' + unlock[1] + '+' : 'On level-up', intro: line, options: new Map()});
      continue;
    }
    const count = (line.match(/☐/g) || []).length;
    const option = line.replace(/^[☐✦\s]+/, '').trim();
    const {options} = tiers.at(-1);
    options.set(option, (options.get(option) || 0) + count);
  }
  return `<div class="advancement-tiers">${tiers.map(({title, intro, options}, i) => `<section class="advancement-tier">
    <h4>${esc(title)}</h4>${i === 0 ? `<p>${esc(intro)}</p>` : ''}
    <ul>${Array.from(options, ([option, count]) => `<li><span>${esc(option)}</span>${count > 0
      ? `<span class="pill">${count} ${count === 1 ? 'pick' : 'picks'}</span>` : ''}</li>`).join('')}</ul>
  </section>`).join('')}</div>`;
}

function referenceSections(body) {
  const source = body.replace(/\u200b/g, '');
  const headers = [...source.matchAll(/[\u2737\u2736\u2734\u{1F7CE}]\s*on\s+(?:a\s+)?(\d+)\s*(?:[-\u2013\u2212]\s*(\d+)\+?|([+\u2013\u2212-]))[ \t]*[,.:]?[ \t]*/giu)];
  const intro = source.slice(0, headers[0]?.index).trim();
  const outcomes = headers.map((header, index) => {
    const [, first, last, sign] = header;
    const range = last ? first + '-' + last : first + (sign === '+' ? '+' : '-');
    return {range, min: last || sign === '+' ? Number(first) : -Infinity,
      max: last ? Number(last) : sign === '+' ? Infinity : Number(first),
      text: source.slice(header.index + header[0].length, headers[index + 1]?.index).trim()};
  });
  return {intro, outcomes};
}

function referenceOutcomeCard(range, content, action = '') {
  const label = {'10+': 'Full success', '7-9': 'Partial success', '6-': 'Miss'}[range];
  const type = {'10+': 'hit', '7-9': 'partial', '6-': 'miss'}[range] || '';
  return '<section class="reference-outcome ' + type + '"><h3>' + esc(range) +
    (label ? ' \u00b7 ' + label : '') + action + '</h3>' + content + '</section>';
}

// Preserve printed order, including follow-up rules and choices under each effect.
function struggleRules(body) {
  const effects = [];
  const intro = [];
  for (const line of body.split(/\r?\n/)) {
    const match = line.match(/^(.+?)\s+(\(\+\)\(-\)|\(\+-\)|\([+-]\))\s*—\s*(.*)$/);
    if (match) {
      const [,name,sign,text] = match;
      effects.push({name,sign,lines:[text]});
    } else {
      (effects.at(-1)?.lines || intro).push(line.replace(/^◆ /,'• '));
    }
  }
  const styles = {
    '(+)':['hit','+','Benefit'],
    '(-)':['miss','−','Drawback'],
    mixed:['partial','±','Benefit and drawback']
  };
  return referenceParagraphs(intro.join('\n')) + effects.map(({name,sign,lines})=>{
    const [style,symbol,label] = styles[sign] || styles.mixed;
    return `<section class="reference-outcome ${style}">
      <h3><span aria-label="${label}">${symbol}</span> ${esc(name)}</h3>
      ${referenceParagraphs(lines.join('\n'))}
    </section>`;
  }).join('');
}

function referenceText(body) {
  const {intro, outcomes} = referenceSections(body);
  const paragraphs = text => text.split(/\n\n+/).filter(Boolean).map(referenceParagraphs).join('');
  return paragraphs(intro) + outcomes.map(({range, text}) => referenceOutcomeCard(range, paragraphs(text))).join('');
}

// Some printed choice lists are shared by more than one result tier.
const sharedMoveChoices = {
  'ability-barbarian-outlander-2': ['7-9', '10+', '6-'],
  'ability-bard-swashbuckler-4': ['7-9', '10+'],
  'ability-druid-animist-1': ['6-', '10+', '7-9'],
  'ability-druid-stargazer-2': ['7-9', '10+'],
  'ability-druid-wildheart-1': ['7-9', '10+'],
  'ability-paladin-inquisitor-2': ['7-9', '10+'],
  'ability-paladin-inquisitor-4': ['7-9', '10+'],
  'ability-ranger-scout-0': ['6-', '10+', '7-9'],
  'ability-rogue-assassin-2': ['7-9', '10+'],
  'ability-rogue-spy-3': ['7-9', '10+'],
  'class-bard': ['6-', '10+', '7-9'],
};

function outcomeList(title, lines) {
  return '<h4>' + esc(title) + '</h4><ul class="reference-list">' +
    lines.map(line => '<li>' + esc(line.trim()) + '</li>').join('') + '</ul>';
}

function moveParts(entry) {
  const boundary = entry.id === 'ability-bard-diplomat-2' ? entry.body.indexOf('\nOnce per scene') : -1;
  return boundary < 0 ? {roll: entry.body} :
    {roll: entry.body.slice(0, boundary), passive: entry.body.slice(boundary).trim()};
}

function moveOutcome(entry, total) {
  const {intro, outcomes} = referenceSections(moveParts(entry).roll);
  const followupStarts = {
    'move-trade-blows': 'After choices have been made',
    'class-druid': 'While shapeshifted',
  };
  const followupStart = followupStarts[entry.id];
  const followup = followupStart && outcomes.find(part => part.text.includes('\n' + followupStart));
  const followupIndex = followup ? followup.text.indexOf('\n' + followupStart) : -1;
  const after = followup ? followup.text.slice(followupIndex).trim() : '';
  if (followup) followup.text = followup.text.slice(0, followupIndex).trim();

  const [sourceRange, ...otherRanges] = sharedMoveChoices[entry.id] || [];
  const source = outcomes.find(part => part.range === sourceRange);
  const choices = source?.text.split('\n').slice(1).filter(line => line.trim()) || [];

  const matches = outcomes.filter(part => total >= part.min && total <= part.max);
  const cards = matches.map(part => {
    let text = part.text;
    if (entry.id === 'move-face-death') text = text.split('\nGo Out in a Blaze of Glory')[0];
    if (entry.id === 'ability-druid-animist-1' && part.range === '6-') text = text.split('\n')[0];
    if (entry.id === 'ability-ranger-scout-3') text = text.split(/\n\n/)[0];
    if (part.range === sourceRange) text = text.split('\n')[0];
    const inheritedRange = text.match(/^as (?:an? )?(\d+(?:\+|[-\u2013]\d+))/i);
    const inherited = inheritedRange && outcomes.find(outcome => outcome.range === inheritedRange[1].replace('\u2013', '-'));
    let details = '';
    if (inherited) {
      details += referenceParagraphs(inherited.text);
      text = text.replace(/^as (?:an? )?\d+(?:\+|[-\u2013]\d+)\s*(?:but\s*)?/i, '');
    }
    details += referenceParagraphs(text);
    const usesChoices = otherRanges.includes(part.range) ||
      (part.range === sourceRange && entry.id !== 'ability-druid-animist-1');
    if (usesChoices && choices.length) {
      const options = choices.filter(line => !line.startsWith('These benefits last'));
      const duration = choices.find(line => line.startsWith('These benefits last'));
      details += outcomeList('Choices', options);
      if (duration) details += referenceParagraphs(duration);
    }
    if (entry.id === 'move-sense-motive' && part.range === '10+') {
      const partial = outcomes.find(outcome => outcome.range === '7-9')?.text || '';
      const reminder = partial.match(/These questions\b[\s\S]*/);
      if (reminder) details += referenceParagraphs(reminder[0]);
    }
    if (entry.id === 'move-pull-strings' && part.range === '7-9') {
      details += outcomeList('Complications by approach', intro.split('\n').slice(1));
    }
    if (entry.id === 'ability-wizard-evoker-4' && part.range === '10+') {
      const partial = outcomes.find(outcome => outcome.range === '7-9')?.text || '';
      details += referenceParagraphs(partial.replace(/^only one:\s*/i, 'Available tags: '));
    }
    const action = entry.id === 'move-trade-blows'
      ? `<button type="button" class="trade-outcome-trigger" data-action="trade-damage" data-total="${total}" aria-haspopup="dialog">Damage ${ico('chevron')}</button>` : '';
    return referenceOutcomeCard(part.range, details, action);
  });
  if (['ability-paladin-questing-knight-4', 'ability-ranger-scout-3'].includes(entry.id)) {
    cards.unshift(moveOutcome(referenceById.get('move-defy-danger'), total));
  }
  if (after && entry.id !== 'move-trade-blows') cards.push(referenceParagraphs(after));
  if (entry.id === 'move-unearth-secrets') cards.push('<p>You discover something on every result. The GM tells you what.</p>');
  if (cards.length) return cards.join('');
  if (entry.id === 'ability-cleric-oracle-0') return '<p>Keep this result as your Fate Die.</p>';
  if (entry.id === 'ability-wizard-evoker-1') return '<p>Use this total to resolve the spell or move you prepared.</p>';
  return '';
}

// Abilities that modify another move do not get a separate roll.
const referenceRolls = new Map([
  ['move-cast-a-spell', 'cast'],
  ['move-defy-danger', 'choose-stat'],
  ['move-trade-blows', 'trade'],
  ['move-spout-lore', 'questions'],
  ['move-face-death', 'unmodified'],
  ['move-undertake-a-perilous-journey', 'pace'],
  ['ability-cleric-oracle-0', 'fate-die'],
  ['ability-wizard-evoker-1', 'conditions'],
  ['ability-wizard-evoker-4', 'conditions'],
  ...Object.entries({
    STR: ['ability-paladin-inquisitor-1', 'ability-paladin-inquisitor-2', 'ability-paladin-inquisitor-4'],
    DEX: ['move-sneak-past', 'ability-bard-swashbuckler-4', 'ability-rogue-assassin-1', 'ability-rogue-assassin-2'],
    INT: ['move-unearth-secrets', 'ability-ranger-scout-0', 'ability-ranger-scout-3'],
    WIS: ['move-sense-motive', 'class-druid', 'ability-barbarian-outlander-2', 'ability-barbarian-outlander-4',
      'ability-cleric-oracle-2', 'ability-druid-stargazer-1', 'ability-druid-stargazer-2', 'ability-paladin-questing-knight-4'],
    CHA: ['move-pull-strings', 'class-bard', 'ability-barbarian-hedonist-2', 'ability-bard-diplomat-2',
      'ability-bard-diplomat-3', 'ability-bard-diplomat-4', 'ability-cleric-oracle-1', 'ability-druid-animist-1',
      'ability-druid-wildheart-1', 'ability-paladin-paragon-0', 'ability-paladin-paragon-1', 'ability-paladin-paragon-3',
      'ability-rogue-spy-0', 'ability-rogue-spy-2', 'ability-rogue-spy-3', 'ability-rogue-spy-4'],
  }).flatMap(([stat, ids]) => ids.map(id => [id, stat])),
]);

const referenceRollChoices = {
  'choose-stat': ['Stat', [['', 'Choose a stat'], ...attributes.map(stat => [stat, stat])]],
  trade: ['Attack stat', [['', 'Choose stat'], ['STR', 'STR'], ['DEX', 'DEX']]],
  questions: ['Yes answers', [[0, '0'], [1, '1'], [2, '2'], [3, '3']]],
  pace: ['Travel pace', [['', 'Choose a pace'], [-1, 'Quickly · −1'], [1, 'Regular · +1'], [2, 'Slow & careful · +2']]],
  conditions: ['Conditions marked', [[1, '1'], [2, '2'], [3, '3']]],
};

const coreMoves = tableReference.filter(entry => entry.group === 'Core move');
const coreRollMoves = coreMoves.filter(entry => referenceRolls.has(entry.id));

function castingSource(c) {
  return c.paths.includes('Druid::animist') && c.className === 'Druid' ? 'animist' : spellcastingStat(c);
}

function referenceRollSpec(code, data = new Map()) {
  const c = current();
  const extra = data.get('extra');
  const selected = data.get('choice');
  const stat = attributes.includes(code) ? code : ['choose-stat', 'trade'].includes(code) ? selected : null;
  if (code === 'fate-die') return {singleDie: true, formula: '1d6'};
  if (code === 'cast') {
    const source = data.get('source') || castingSource(c);
    const mag = data.get('mag');
    const flat = Number(data.get('answers') || 0);
    if (!mag || !/^\d+$/.test(mag)) return {problem: 'Choose the spell’s magnitude.'};
    const spec = moveRollSpec(c, source === 'animist' ? null : source, extra, Number(mag), flat);
    if (spec.tooHigh) return {problem: 'Magnitude exceeds the casting stat. Use a lesser effect or a ritual.'};
    return spec;
  }
  const choice = referenceRollChoices[code];
  if (!choice) return moveRollSpec(c, stat, extra, null);
  const value = selected ?? String(choice[1][0][0]);
  if (!value || !choice[1].some(([option]) => String(option) === value)) return {problem: 'Choose ' + choice[0].toLowerCase() + '.'};
  return moveRollSpec(c, stat, extra, null, stat ? 0 : Number(value));
}

function referenceRollCaption(spec) {
  if (spec.problem) return spec.problem;
  if (spec.singleDie) return spec.formula;
  const bonus = spec.stat ? ` + ${spec.stat} (${fmtSign(spec.modifier)})` : spec.modifier ? ' ' + fmtSign(spec.modifier) : '';
  return ['2d6' + bonus, spec.mode === 'advantage' ? 'advantage' : ''].filter(Boolean).join(' · ');
}

function referenceRollForm(entry, {prefix = 'reference-roll', picker = '', fields = {}, result = null} = {}) {
  const code = referenceRolls.get(entry.id);
  if (!code) return '';
  const choice = referenceRollChoices[code];
  const {
    mag = '', extra = 'normal', source = castingSource(current()), answers = '0',
    choice: selected = code === 'trade' ? bestAttack(current()) :
      code === 'choose-stat' ? attributes.reduce((a,b)=>effectiveStat(current(),b)>effectiveStat(current(),a)?b:a) : choice?.[1][0][0],
  } = fields;
  const label = code === 'cast' ? 'Roll to cast' : code === 'unmodified' ? 'Gamble with Death' : code === 'fate-die' ? 'Roll Fate Die' : 'Roll ' +
    (entry.category === 'Classes' ? entry.group : entry.name);
  const spec = referenceRollSpec(code, new Map([['mag', mag], ['extra', extra], ['source', source], ['answers', answers],
    ['choice', selected == null ? null : String(selected)]]));
  const outcome = result && !spec.problem ? moveOutcome(entry, result.total) : '';
  return `<form id="${prefix}-form" class="reference-roll-form" data-id="${esc(entry.id)}">
    ${diceResultPanel(`${prefix}-result`, diceResultContent(spec.problem ? null : result, referenceRollCaption(spec), spec))}
    ${picker}
    ${code !== 'fate-die' ? `<div class="field-grid">
      ${choice ? rollSelect(choice[0], 'name="choice"', choice[1].map(([value, name]) => diceOption(value, selected, name)).join('')) : ''}
      ${code === 'cast' ? rollSelect('Casting stat', 'name="source"', [...attributes.map(stat => [stat, stat]), ['animist', 'Animist (yes answers)']]
        .map(([value, name]) => diceOption(value, source, name)).join('')) + magnitudeSelect('name="mag"', mag, '') : ''}
      ${code === 'cast' ? `<div data-animist-answers ${source === 'animist' ? '' : 'hidden'}>${rollSelect('Yes answers', 'name="answers"', numberOptions(0, 3, answers))}</div>` : ''}
      ${rollModifierSelect('name="extra"', extra)}
    </div>` : ''}
    <div class="roll-actions"><button id="${prefix}-button" class="btn primary btn-wide" type="submit" data-roll-charge title="Hold for more momentum" ${spec.problem ? 'disabled' : ''}>${ico('dice')} ${esc(label)}</button></div>
    <div id="${prefix}-outcome" class="reference-body" aria-live="polite" ${outcome ? '' : 'hidden'}>${outcome}</div>
  </form>`;
}

function openReferenceRoll(id) {
  const entry = referenceById.get(id);
  if (!entry || !referenceRolls.has(id)) return;
  const title = entry.category === 'Classes' ? entry.group : entry.name;
  modal(title + ' roll', referenceRollForm(entry), 'reference-roll');
  document.getElementById('modal-close').focus?.({preventScroll: true});
}

// Only the current form may publish a result when the final die lands.
const pendingRolls = new WeakMap();
function revealRoll(form, payload, publish) {
  const token = {};
  pendingRolls.set(form, token);
  function reveal() {
    if (pendingRolls.get(form) !== token || form.isConnected === false) return;
    pendingRolls.delete(form);
    publish();
  }
  if (payload && window.animateDice?.(payload, reveal) === true) return;
  reveal();
}

function moveDice(result) {
  if (!result) return null;
  const {dice, total, mod, omitted} = result;
  return {dice, sides:6, total, mod, omitted};
}

function damageDice(result, formula) {
  if (!result || ['minimum','maximum'].includes(result.mode)) return null;
  return {...result.kept, sides:formula.sides, mod:result.modifier, dropped:result.dropped?.dice};
}

function rollReferenceSpec(spec) {
  if (!spec.singleDie) return resolveMoveRoll(spec);
  const dice = rollDice(1, 6);
  return {total: dice[0], dice, mod: 0};
}

function updateReferenceRoll(form, roll = false) {
  const code = referenceRolls.get(form.dataset.id);
  if (!code) return;
  const onPage = form.id === 'play-roll-form';
  const prefix = onPage ? 'play-roll' : 'reference-roll';
  const data = new FormData(form);
  const spec = referenceRollSpec(code, data);
  const answers = form.querySelector?.('[data-animist-answers]');
  if (answers) answers.hidden = data.get('source') !== 'animist';
  document.getElementById(`${prefix}-button`).disabled = Boolean(spec.problem);
  const result = roll && !spec.problem ? rollReferenceSpec(spec) : null;
  revealRoll(form, moveDice(result), () => {
    const output = document.getElementById(`${prefix}-result`);
    output.innerHTML = diceResultContent(result, referenceRollCaption(spec), spec);
    const outcome = document.getElementById(`${prefix}-outcome`);
    outcome.innerHTML = result ? moveOutcome(referenceById.get(form.dataset.id), result.total) : '';
    outcome.hidden = !outcome.innerHTML;
    outcome.scrollTop = 0;
    const quickPopup = document.getElementById('modal').dataset.view === 'quick-roll';
    if (quickPopup && popupOnlyRoll && !onPage) {
      popupOnlyRoll.fields = Object.fromEntries(data);
      popupOnlyRoll.result = result;
    } else if (onPage || quickPopup) {
      popupOnlyRoll = null;
      sharedRollFields = Object.fromEntries(data);
      sharedRollResult = result;
      if (quickPopup && screen === 'play') render();
    }
    if (result) {
      if (onPage) window.scrollTo({top: 0, behavior: 'instant'});
      else document.getElementById('modal-content').scrollTop = 0;
    }
  });
}

function openReference(id, trigger) {
  const entry = referenceById.get(id);
  if (!entry || !visibleReference(entry,current())) return;
  if (trigger && !trigger.closest('#modal')) castTrigger = trigger;
  const chips = entry.item ? [
    entry.cost ? 'Cost ' + entry.cost : '',
    entry.item.uses ? entry.item.uses + (entry.item.uses === 1 ? ' use' : ' uses') : '',
    entry.item.damage ? entry.item.damage + ' damage' : '',
    entry.item.armor ? '+' + entry.item.armor + ' Armor' : '',
    ...entry.item.tags,
  ].filter(Boolean) : [];
  const {roll, passive} = moveParts(entry);
  const controls = `<div id="limit-controls">${limitsFor(entry,current()).map(l => limitRow(l)).join("")}</div>`;
  modal(entry.name, `<div class="reference-dialog">
    <p class="small muted">${esc(entry.ability ? entry.group + ' · ' + entry.ability : entry.group)}</p>
    ${chips.length ? `<div class="pillbar">${chips.map(chip => pill(chip)).join('')}</div>` : ''}
    <div class="reference-body">${entry.group === 'Struggle' ? struggleRules(roll) : referenceText(roll)}</div>
    ${passive ? `<section class="reference-body reference-notes">
      <h3>Once per scene · No roll</h3>
      ${referenceText(passive)}
      ${controls}
    </section>` : controls}
    ${entry.notes ? `<section class="reference-body reference-notes" id="reference-notes"><h3>${entry.category === "Classes" ? "Advancement choices" : "At the table"}</h3>${entry.category === "Classes" ? advancementTiers(entry.notes) : referenceText(entry.notes)}</section>` : ''}
    ${entry.links ? `<div class="group-list">${entry.links.map(([target, name]) =>
      `<button class="btn reference-open" data-action="reference-open" data-id="${esc(target)}">${esc(name)}${ico('chevron')}</button>`).join('')}</div>` : ''}
    ${entry.item ? `<button class="btn primary btn-wide" data-action="reference-add-item" data-id="${esc(id)}">${ico('plus')} Add to inventory</button>` : ''}
    ${entry.group === 'Struggle' ? `<button class="btn primary btn-wide" data-action="reference-track-struggle" data-id="${esc(id)}">Track in Relationship & Struggle</button>` : ''}
  </div>`, 'reference');
  if (referenceRolls.has(id)) showModalRollButton('reference-roll-open', id, 'Roll for this move');
  document.getElementById('modal-close').focus?.({preventScroll: true});
  if (trigger?.dataset.jump === 'advancements') document.querySelector('#reference-notes')?.scrollIntoView({block:'start'});
}

const itemCatalog = tableReference.filter(entry=>entry.item).sort((a,b)=>a.name.localeCompare(b.name));
const catalogCost = entry => entry.cost || 'Unlisted';
const catalogPrices = [...new Set(itemCatalog.map(catalogCost))].sort((a,b)=>{
  const tier = price => Number(price.match(/\((\d+)\)/)?.[1] ?? Infinity);
  return tier(a)-tier(b);
});
let catalogQuery = '', catalogFamily = '', catalogPrice = '';

// Strip only catalog stat prefixes. Keep mechanical prose, including damage in effects.
function catalogDescription(source) {
  const {damage,tags,uses} = source.item;
  let text = source.body.trim().replace(/^#dangerous for the untrained/, 'Dangerous for the untrained');
  if (source.id.startsWith('starting-') || source.family === 'Artifacts' || source.family === 'Armor') {
    const name = source.name.toLowerCase();
    if (text.toLowerCase().startsWith('a '+name)) text = text.slice(2);
    if (text.toLowerCase().startsWith(name)) text = text.slice(name.length).replace(/^[. —]+/,'');
  }
  if (damage && text.toLowerCase().startsWith(damage.toLowerCase()+' dmg')) text = text.slice(damage.length+4).trim();
  if (source.bundle) text = text.replace(/\s+(?:\+|and)\s+(?:gleaming )?(shield|sling)\b.*$/i,'');
  text = text.replace(/^(?:#[\w-]+\s*)+/,prefix=>prefix.replace(/#[\w-]+/g,tag=>tags.includes(tag)?'':tag)).trim();
  if (tags.includes('#two-handed')) text = text.replace(/^two-handed\b/,'');
  if (uses) text = text.replace(/^◯+\s*uses?\.\s*/,'');
  return text.replace(/^[.,\s]+/,'').trim();
}
function catalogSource(record) {
  const source = referenceById.get(record.catalogId);
  if (source?.item) return source;
  const matches = itemCatalog.filter(entry=>entry.name.toLowerCase() === record.name.toLowerCase());
  return matches.length === 1 ? matches[0] : matches.find(entry=>isCatalogText(entry,record.details));
}
function isCatalogText(entry,text) {
  return text && (entry.body === text || entry.body.replace(/[✷✶✴🟎]/gu,'') === text);
}

function catalogRows() {
  const score = searchScore(catalogQuery);
  const available = itemCatalog.filter(entry=>
    (!catalogFamily || entry.family===catalogFamily) && (!catalogPrice || catalogCost(entry)===catalogPrice));
  const matches = ranked(available,entry=>score(entry.name,[entry.group,entry.body,...entry.item.tags].join(' ')));
  return `<div class="small muted" role="status">${matches.length === 1 ? '1 item' : matches.length+' items'}</div>` +
    matches.map(entry=>{
      const {damage,armor,uses,tags} = entry.item;
      const bundle = (entry.bundle || []).map(id=>referenceById.get(id)?.name).filter(Boolean);
      const details = [entry.group,damage,armor && armor+' armor',uses && uses+(uses===1?' use':' uses'),
        ...bundle.map(name=>'Includes '+name)].filter(Boolean);
      const description = catalogDescription(entry);
      return `<div class="catalog-row">
        <details><summary><span><strong>${esc(entry.name)}</strong><small>${esc(details.join(' · '))}</small><small class="catalog-cost">Price · ${esc(catalogCost(entry))}</small></span>${ico('chevron')}</summary>
          <div class="reference-body">${tags.length ? `<span class="small muted">${esc(tags.join(' '))}</span>` : ''}${description ? referenceText(description) : ''}</div>
        </details>
        <button type="button" class="icon-btn" data-action="catalog-add" data-id="${esc(entry.id)}"
          aria-label="Add ${esc(entry.name)} from ${esc(entry.group)}">${ico('plus')}</button>
      </div>`;
    }).join('');
}

function openItemCatalog(trigger) {
  castTrigger = trigger;
  catalogQuery = '';
  catalogFamily = catalogPrice = '';
  modal('Add item',`<div class="catalog-tools">
    <div class="catalog-search-row">
      <input class="input" type="search" id="catalog-search" placeholder="Search items" aria-label="Search items" autocomplete="off" enterkeyhint="search">
      <button class="btn" data-action="record-edit" data-key="inventory" aria-label="Create custom item" title="Create custom item">${ico('edit')} Custom</button>
    </div>
    <div id="catalog-filters">
      <select id="catalog-family" aria-label="Item type"><option value="">All types</option>${opts(equipmentFamilies,catalogFamily)}</select>
      <select id="catalog-price" aria-label="Item price"><option value="">All prices</option>${opts(catalogPrices,catalogPrice)}</select>
    </div>
  </div>
  <div id="catalog-results">${catalogRows()}</div>`,'item-catalog');
}

function refreshCatalog() {
  const list = document.getElementById('catalog-results');
  list.innerHTML = catalogRows();
  list.scrollTop = 0;
}

function addReferenceItem(id, button) {
  const entry = referenceById.get(id);
  if (!entry?.item || button.disabled) return;
  const toRecord = source => {
    const {weapon, damage, uses, tags, armor} = source.item;
    return cleanRecord('inventory', {name: source.name, catalogId:source.id, description:catalogDescription(source),
      weapon, damage, maxUses: uses, keywords: tags, bonuses: {armor}}, uid());
  };
  const items = [entry, ...(entry.bundle || []).map(id => referenceById.get(id)).filter(source => source?.item)];
  current().inventory.unshift(...items.map(toRecord));
  save();
  if (button.dataset.action === 'catalog-add') {
    closeModal();
    render();
    toast('Added ' + items.map(item=>item.name).join(' + '));
    return;
  }
  button.disabled = true;
  button.textContent = items.length === 1 ? 'Added to inventory' : `Added ${items.length} items to inventory`;
}

function openInventoryItem(item, trigger) {
  if (!item) return;
  castTrigger = trigger;
  const keywords = item.keywords.map(tag => {
    const definition = referenceById.get('tag-' + tag.slice(1).toLowerCase());
    return `<section class="reference-outcome"><h3>${esc(tag)}</h3>
      ${referenceText(definition?.body || 'Custom keyword. Use the meaning agreed at your table.')}</section>`;
  }).join('');
  const stats = [
    ['Price', catalogSource(item)?.cost || 'Unlisted'],
    ['Status', item.equipped ? 'Equipped' : 'In bag'], ['Quantity', item.quantity],
    ['Location', item.location], ['Type', item.weapon ? 'Weapon' : 'Item'], ['Damage', item.damage],
    ...Object.entries(item.bonuses).map(([stat, value]) => [itemBonusLabels[stat], fmtSign(value)]),
  ].filter(([, value]) => value !== '');
  modal(item.name, `<div class="reference-dialog">
    <dl class="inventory-facts">${stats.map(([label, value]) =>
      `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
    ${item.maxUses ? `<div class="inventory-use-controls">
      <strong id="inventory-item-uses" role="status">${item.uses}/${item.maxUses} uses</strong>
      <button class="btn" data-action="inventory-use" data-id="${esc(item.id)}" ${item.uses ? '' : 'disabled'}>Use</button>
      <button class="btn" data-action="inventory-refill" data-id="${esc(item.id)}" ${item.uses >= item.maxUses ? 'disabled' : ''}>Refill</button>
    </div>` : ''}
    ${item.details ? `<div class="reference-body">${referenceText(item.details)}</div>` : ''}
    ${item.description ? `<div class="item-description">${esc(item.description)}</div>` : ""}
    ${keywords ? `<div class="reference-body"><h3>Keywords</h3>${keywords}</div>` : ''}
  </div>`, 'reference');
  document.getElementById('modal-close').focus?.({preventScroll: true});
}

function currentStruggle(c) {
  if (c.struggle?.id === 'struggle-untrusting' && !isVykk(c)) return null;
  if (c.struggle !== undefined) return c.struggle;
  return /\balwyn\b/i.test(c.alwyn?.name || c.name) && referenceById.has('struggle-amnesia')
    ? {id: 'struggle-amnesia', progress: 0, notes: '', prompts: '', used: false, resolved: false} : null;
}

// Short table reminders. The complete text stays in the reference data.
const struggleGuide = {
  amnesia: ['Once per session, replace your last Condition with a Memory and a flashback. Mark 1 XP.', 'The GM advances a Threat. At 5 Memories, confess a truth and resolve Amnesia.'],
  betrayed: ['Take 1d4 piercing damage to ignore Condition penalties on your next roll. Sharing your betrayal can improve Comfort or Support.', 'Mark a Condition when you gain Depth with another PC.'],
  caretaker: ['With your dependent, turn one No into Yes during Comfort or Support. Mark a Condition to check on them when worried.', 'Mark a Condition if you hurt them or fail to protect them.'],
  coward: ['While Frightened, roll with advantage and mark 1 XP to flee or hide. Land or claim the final blow to clear Frightened.', 'Mark an extra Condition when you become Frightened or mark another Condition while Frightened. This does not chain.'],
  'dark-whisperer': ['Accept the voice’s advice to gain advantage on your next roll and mark 1 Whisper.', 'Reject it to roll +Whispers, then clear them. Higher rolls give the voice more control.'],
  disillusioned: ['Ask an extra Sense Motive question even on a miss. Defy Danger with advantage against deception.', 'When you Comfort or Support someone, they choose one fewer option.'],
  untrusting: ['Ask one extra Sense Motive question, even on a miss. Roll Defy Danger with advantage against deception.', 'When you receive Comfort or Support from another PC, choose one fewer option (minimum zero) unless you record a debt to them. Settle it before using this exception with them again.'],
  doomed: ['At session end, progress toward a cure or new knowledge earns 1 XP and clears 1 Condition and 1 Doom. You can also mark Doom to survive at 1 HP instead of facing death.', 'Without progress or new knowledge, mark 1 Doom and a Condition. At 5 Doom, the affliction claims you next session.'],
  'emotionally-scarred': ['Roll with advantage to prevent or de-escalate violence directly.', 'Once per scene, when hurt or witnessing unexpected violence, choose fight, flight or freeze. Mark a Condition each time you resist it until the violence or scene ends.'],
  'folk-hero': ['Ordinary people offer shelter and resources. On a 10+ defending them with Trade Blows, you can clear another PC’s Condition instead.', 'Mark a Condition if you refuse a chance to help ordinary people.'],
  'forbidden-romance': ['Once per session, share a memory of your beloved with a PC to clear Conditions equal to your Depth with them (minimum one).', 'News of danger to your beloved costs a Condition. Mark another unless you immediately go to their rescue.'],
  hunted: ['Leave evidence and mark Heat instead of a Condition. Spend 1 Treasure during downtime to clear all Heat.', 'At 3 Heat or when making camp with any Heat, roll +Heat, then clear it. Higher rolls bring hunters closer.'],
  indebted: ['Mark Debt instead of spending Treasure, or mark 1 per Wealth tier above yours. Give your creditor something they really want to clear all Debt.', 'After downtime, roll +Debt. Higher rolls mean bigger demands from collectors.'],
  innocent: ['Once per session, match the number of benefits another nearby PC receives from Comfort or Support.', 'Once per scene, mark a Condition when you reject someone’s words.'],
  loner: ['When giving or receiving Comfort or Support, ask whether you showed you care. Yes gives the recipient an extra benefit. No earns you 1 XP.', 'To Forge a Bond, both PCs need 1 extra Depth.'],
  'lost-heritage': ['Roll Unearth Secrets or Sneak Past with advantage when pursuing your heritage. Once per session, study a newly found relic and share what you learned for 1 XP.', 'Mark a Condition when you encounter a lost, incomplete part of your culture or a stolen relic.'],
  'ominous-dreams': ['Gain Wyrd equal to WIS after successful camp. Spend 1 or 2 to let a PC reroll that many dice after a terrible outcome.', 'At successful camp, recover half your usual HP, rounded down.'],
  pariah: ['Revealing your secret makes an NPC afraid. Gain advantage against afraid NPCs on Defy Danger, Pull Strings and Trade Blows.', 'Roll those moves with disadvantage against NPCs who aren’t afraid of you.'],
  reformed: ['Act selfishly to mark Guilt for advantage. Add Guilt to Trade Blows damage against people from your villainous past. Once per session, significantly help an NPC to clear 1 Guilt and a Condition.', 'Immediately mark Conditions until your marked and locked total is at least your Guilt.'],
  renowned: ['Tell a story about yourself at session start. Roll +Fame in public or to live up to it. Fulfill it for 1 Fame at session end.', 'Lose 1 Fame on a Fame roll of 9 or less. Fail the story and lose 1 Fame and mark a Condition.'],
  'secret-identity': ['Once per session, mark a resource for temporary access. Assume your real identity to clear one marked resource.', 'Each new person who learns your identity risks alerting your enemies or advancing a Threat.'],
  'treasure-obsession': ['Once per session after Spout Lore or Unearth Secrets, mark a Lead to ask about your treasure. On the fifth, ask for its exact location.', 'Only exchange Comfort or Support with PCs who promised to help find the treasure.'],
  vengeful: ['Roll damage with advantage when trading blows with your archenemy or their allies. Once per session while pursuing them, stay at 1 HP instead of facing death.', 'Mark a Condition when you take a course of action that pulls you away from vengeance.']
};

function struggleRange(entry) {
  // Fame has four steps, but its scale begins at −1.
  return entry.id === 'struggle-renowned' ? {min:-1, max:3} : {min:0, max:entry.capacity || 0};
}

function struggleMeter(entry, struggle) {
  if (!entry.capacity) return '';
  const {min,max} = struggleRange(entry);
  const value = itemInteger(struggle.progress,min,max);
  const label = esc(entry.track);
  const button = delta => `<button class="btn" data-action="struggle-step" data-delta="${delta}"
    aria-label="${delta > 0 ? 'Increase' : 'Decrease'} ${label}" ${value+delta < min || value+delta > max ? 'disabled' : ''}>${delta > 0 ? '+' : '−'}</button>`;
  return `<div class="struggle-meter">${button(-1)}<div>
    <strong aria-live="polite">${label} ${value} / ${max}</strong>
    <div aria-hidden="true">${Array.from({length:max-min},(_,i)=>`<i class="${i+min < value ? 'filled' : ''}"></i>`).join('')}</div>
    </div>${button(1)}</div>`;
}

function journalStruggle(c) {
  const struggle = currentStruggle(c);
  const entry = referenceById.get(struggle?.id);
  const browse = '<button class="btn" data-action="journal-struggles">Browse Struggles</button>';
  if (!entry) return infoCard('Struggle', `<p class="para">Choose a Struggle to see its benefits, drawbacks and tracker here.</p>${browse}`);
  const promptsAt = entry.body.indexOf('\nQuestions:');
  const premise = promptsAt < 0 ? '' : entry.body.slice(0,promptsAt).trim();
  const rules = promptsAt < 0 ? entry.body : entry.body.slice(promptsAt).trim();
  const guide = struggleGuide[entry.id.slice('struggle-'.length)];
  const amnesia = entry.id === 'struggle-amnesia';
  const limits = limitsFor(entry,c);
  return infoCard('Struggle · ' + esc(entry.name), `<div class="struggle-panel">
    <div class="struggle-tools">${browse}<button class="btn" data-action="reference-open" data-id="struggle-rules">Reveal & resolve</button></div>
    ${struggle.resolved ? pill('Resolved', 'mint') : ''}
    ${premise ? `<p class="struggle-premise">${esc(premise)}</p>` : ''}
    ${guide ? `<div class="reference-body">
      <section class="reference-outcome hit"><h3>Benefit</h3><p>${esc(guide[0])}</p></section>
      <section class="reference-outcome miss"><h3>Drawback</h3><p>${esc(guide[1])}</p></section>
    </div>` : ''}
    ${struggle.resolved ? '' : `${struggleMeter(entry,struggle)}
      ${limits.map(l=>`<div class="struggle-use"><span>${esc(l.label)} ${l.left ? 'available' : 'used'} this ${l.period}</span>
        <button class="btn" data-action="limit-use" data-key="${esc(l.key)}">${l.left ? 'Use' : 'Reset'}</button></div>`).join('')}`}
    <details ${guide ? '' : 'open'}><summary>Full rules & prompts</summary>
      <div class="reference-body">${struggleRules(rules)}</div>
      ${amnesia ? '<p>When you resolve Amnesia, Level Up, keep marked XP and lose its benefits and drawbacks.</p>' : ''}
    </details>
    ${struggle.prompts ? `<div><strong>Answers to the prompts</strong><p class="record-details">${esc(struggle.prompts)}</p></div>` : ''}
    ${struggle.notes ? `<div><strong>${amnesia ? 'Flashbacks & clues' : 'Struggle notes'}</strong><p class="record-details">${esc(struggle.notes)}</p></div>` : ''}
  </div>`, '<button class="btn" data-action="edit-struggle">Edit</button>');
}

function editStruggle(trigger) {
  const struggle = currentStruggle(current());
  const entry = referenceById.get(struggle?.id);
  if (!entry) return;
  const amnesia = entry.id === 'struggle-amnesia';
  castTrigger = trigger;
  const {min,max} = struggleRange(entry);
  const questions = entry.body.split('\n').find(line => line.startsWith('Questions: '));
  modal('Edit ' + entry.name, `<form id="struggle-form" class="block-stack">
    ${entry.capacity ? `<label><span class="field-label">${esc(entry.track)}</span>
      <select name="progress">${numberOptions(min, max, itemInteger(struggle.progress,min,max))}</select></label>` : ''}
    ${amnesia ? `<label class="spell-availability"><input type="checkbox" name="used"${struggle.used ? ' checked' : ''}>Shards used this session</label>` : ''}
    ${questions ? `<div class="reference-body">${referenceParagraphs(questions)}</div>` : ''}
    <label><span class="field-label">Answers to the prompts</span><textarea name="prompts" maxlength="12000">${esc(struggle.prompts)}</textarea></label>
    <label><span class="field-label">${amnesia ? 'Flashbacks & clues' : 'Struggle notes'}</span><textarea name="notes" maxlength="12000">${esc(struggle.notes)}</textarea></label>
    <label class="spell-availability"><input type="checkbox" name="resolved"${struggle.resolved ? ' checked' : ''}>Resolved</label>
    <div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Cancel</button><button class="btn primary">Save tracker</button></div>
  </form>`, 'reference');
}

function trackStruggle(id) {
  const entry = referenceById.get(id);
  if (entry?.group !== 'Struggle' || !visibleReference(entry,current())) return;
  const c = current();
  const old = currentStruggle(c);
  if (old?.id !== id) {
    if (old && !confirm('Replace the current Struggle and its tracker?')) return;
    c.struggle = {id, progress: id === 'struggle-renowned' ? 1 : entry.initial || 0, notes: '', prompts: '', used: false, resolved: false};
    save();
  }
  closeModal();
  screen = 'notes';
  selectedSection.notes = 'struggle';
  render();
  window.scrollTo({top: 0});
}


// Level records are separate from the character sheet, so recording an older
// advancement can never accidentally apply the same stat or ability twice.
const advancementLabels = {
  stat2: '+1 Stat (max +2)', path: 'Gain a class Path', struggle: 'Reveal a Struggle',
  move: 'Gain a Path Move', multiclass: 'Multiclass Path', item: 'Obtain a magic item',
  stat3: '+1 Stat (max +3)', artifact: 'Obtain an Artifact', class: 'Change your Class'
};

function advancementSlots(c) {
  const notes = referenceById.get('class-' + c.className.toLowerCase())?.notes || '';
  let unlock = 2;
  return notes.split(/\n\s*\n/).flatMap(line => {
    const tier = line.match(/^From Level (\d+) onwards/i);
    if (tier) unlock = Number(tier[1]);
    const count = (line.match(/☐/g) || []).length;
    if (!count && !line.includes('✦ Change your Class')) return [];
    const kind = line.includes('+1 to any Stat') ? (line.includes('max +3') ? 'stat3' : 'stat2')
      : line.includes('Multiclass') ? 'multiclass'
      : line.includes('Gain a Path Move') ? 'move'
      : line.includes('Gain a Path from your Class') ? 'path'
      : line.includes('Reveal a Struggle') ? 'struggle'
      : line.includes('Obtain a magic item') ? 'item'
      : line.includes('Obtain an Artifact') ? 'artifact'
      : line.includes('Change your Class') ? 'class' : null;
    return kind ? [{kind, unlock, count: kind === 'class' ? Infinity : count}] : [];
  });
}

function levelRecords(c) {
  const raw = c.levelChoices || {};
  return Object.fromEntries(Object.entries(raw).filter(([level,v]) =>
    Number.isInteger(Number(level)) && Number(level) >= 2 && Number(level) <= 99 &&
    Object.hasOwn(advancementLabels,v?.kind) && typeof v.detail === 'string'));
}

function tallyAdvancements(c, records = levelRecords(c), through = c.level) {
  const slots = advancementSlots(c);
  const capacity = {}, used = {};
  for (const slot of slots) if (slot.unlock <= through)
    capacity[slot.kind] = (capacity[slot.kind] || 0) + slot.count;
  let valid = true;
  for (const [level,record] of Object.entries(records).sort(([a],[b])=>Number(a)-Number(b))) {
    if (Number(level) > through) continue;
    used[record.kind] = (used[record.kind] || 0) + 1;
    const eligible = slots.filter(slot => slot.kind === record.kind && slot.unlock <= Number(level))
      .reduce((sum,slot)=>sum+slot.count,0);
    if (used[record.kind] > eligible) valid = false;
  }
  return {capacity,used,valid};
}

function legalLevelChoices(c, level) {
  const records = levelRecords(c);
  delete records[level];
  return Object.keys(advancementLabels).filter(kind =>
    tallyAdvancements(c,{...records,[level]:{kind,detail:''}}).valid);
}

function advancementSuggestions(c, kind) {
  const paths = allClassPaths();
  switch(kind) {
    case 'stat2': case 'stat3': return attributes;
    case 'path': return paths.filter(p=>p.className===c.className).map(p=>p.name);
    case 'multiclass': return paths.filter(p=>p.className!==c.className).map(p=>p.className+' · '+p.name);
    case 'move': return paths.filter(p=>p.className===c.className || c.paths.includes(p.key))
      .flatMap(p=>p.moves.map(m=>p.name+' · '+m.name));
    case 'struggle': return tableReference.filter(e=>e.group==='Struggle' && visibleReference(e,c)).map(e=>e.name);
    case 'item': case 'artifact': return tableReference.filter(e=>e.family===(kind==='item'?'Magic items':'Artifacts')).map(e=>e.name);
    case 'class': return Object.keys(CLASS_RULES).filter(k=>k!==c.className);
    default: return [];
  }
}

function detailSuggestions(c, kind) {
  return advancementSuggestions(c,kind).map(s=>`<option value="${esc(s)}"></option>`).join('');
}

function openLevelChoice(level) {
  const c = current();
  if (!Number.isInteger(level) || level < 2 || level > c.level) return;
  const record = levelRecords(c)[level];
  const legal = legalLevelChoices(c,level);
  const selected = record?.kind || '';
  modal('Level ' + level + ' advancement', `<form id="advancement-form" data-level="${level}" class="block-stack">
    <label><span class="field-label">Advancement</span><select name="kind" id="advancement-kind" required>
      <option value="">Choose an advancement</option>
      ${Object.entries(advancementLabels).map(([kind,label])=>`<option value="${kind}" ${kind===selected?'selected':''} ${legal.includes(kind)?'':'disabled'}>${esc(label)}${legal.includes(kind)?'':' · unavailable'}</option>`).join('')}
    </select></label>
    <label><span class="field-label">Specific choice</span><input class="input" name="detail" id="advancement-detail" list="advancement-suggestions" maxlength="240" placeholder="e.g. DEX or Diplomat" value="${esc(record?.detail || '')}" required>
      <datalist id="advancement-suggestions">${detailSuggestions(c,selected)}</datalist></label>
    <p class="small muted">Records your choice. Apply stat and ability changes on the Sheet or Paths if needed.</p>
    <div class="modal-actions">${record ? `<button type="button" class="btn" data-action="advancement-clear" data-level="${level}">Clear record</button>` : ''}
      <button class="btn primary" type="submit">Record choice</button></div>
    <p id="advancement-error" class="small muted" role="status"></p>
  </form>`,'advancement');
}

function advancementCard(c) {
  const records = levelRecords(c);
  const levels = Array.from({length:Math.max(0,c.level-1)},(_,i)=>i+2);
  const recorded = levels.filter(level=>records[level]).length;
  const {capacity,used,valid} = tallyAdvancements(c);
  const slots = advancementSlots(c);
  return infoCard('Advancements', `<div class="flex-spread"><span class="small muted">${recorded}/${levels.length} level-up choices recorded</span>
    <button class="btn tiny" data-action="reference-open" data-id="class-${esc(c.className.toLowerCase())}" data-jump="advancements">Full rules</button></div>
    ${recorded<levels.length ? '<p class="small muted">Record past level-ups for accurate remaining picks.</p>' : ''}
    ${!valid ? '<p class="small muted">Some recorded choices exceed their level requirements. Review your records.</p>' : ''}
    <div class="level-records">${levels.map(level=>`<button type="button" class="level-record" data-action="advancement-edit" data-level="${level}">
      <span class="level-record-number">Lv ${level}</span>
      <span>${records[level] ? `<strong>${esc(records[level].detail)}</strong><small class="muted">${esc(advancementLabels[records[level].kind])}</small>` : '<span class="muted">Choose advancement</span>'}</span>
      ${ico('chevron')}
    </button>`).join('') || '<p class="small muted">Your first advancement is at level 2.</p>'}</div>
    <h3 class="advancement-heading">Remaining options</h3>
    <div class="advancement-options">${Object.entries(advancementLabels).map(([kind,label])=>{
      const total=capacity[kind]||0, spent=used[kind]||0;
      const next=slots.find(s=>s.kind===kind&&s.unlock>c.level);
      if (!total&&!next) return '';
      return `<div class="advancement-option"><span>${esc(label)}${next&&total?`<small class="muted">More at level ${next.unlock}</small>`:''}</span>
        <span class="small ${total>spent?'':'muted'}">${total===Infinity?'Available':total ? Math.max(0,total-spent)+' / '+total+' left' : 'Level '+next.unlock}</span></div>`;
    }).join('')}</div>`);
}

function allClassPaths() {
  return Object.values(CLASS_RULES).flatMap(rule => rule.paths.map(path => ({...path, className:rule.name, key:rule.name === 'Wizard' ? path.name : rule.name + '::' + path.id})));
}

function pathAbilityCard(c, path, move, owned, wizard) {
  const starter = move === path.starter;
  const id = starter ? '' : pathMoveKey(path, move);
  const pathEntry = referenceById.get('path-' + path.className.toLowerCase() + '-' + path.id);
  const link = starter ? pathEntry.links[0] : pathEntry.links.find(([key, name]) =>
    (referenceMoveAliases[key] || normalizeMoveName(name)) === normalizeMoveName(move.name));
  const learned = owned && (starter || c.moves.includes(id));
  const summary = (starter ? wizard?.startingDesc : wizard?.moves.find(entry => entry.id === id)?.desc)
    || move.hint || referenceById.get(link[0]).body;
  return `<div class="path-ability">
    <button type="button" class="ability-open" data-action="path-ability" data-id="${esc(link[0])}"
      data-path="${esc(path.key)}" data-move="${esc(id)}" aria-haspopup="dialog"><strong>${esc(link[1])}</strong></button>
    ${starter ? `<span class="ability-status ${owned ? 'known' : ''}">${owned ? 'Learned' : 'Starting'}</span>` :
      `<button class="ability-toggle" data-action="class-move" data-path="${esc(path.key)}" data-move="${esc(id)}"
        aria-label="${learned ? 'Unlearn' : 'Learn'} ${esc(link[1])}" aria-pressed="${learned}" ${owned ? '' : 'disabled'}>${learned ? 'Learned' : 'Learn'}</button>`}
    <span class="ability-preview">${starter ? '<b>Starting ability · </b>' : ''}${esc(summary)}</span>
    ${ico('chevron')}
  </div>`;
}

function renderClassPaths() {
  const c = current();
  const ownClass = c.className || 'Wizard';
  const others = Object.keys(CLASS_RULES).filter(name => name !== ownClass);
  const paths = allClassPaths().filter(path => pathClassFilter ? path.className === pathClassFilter : path.className === ownClass || c.paths.includes(path.key));
  const selected = paths.some(p=>p.key===pathOnly) ? pathOnly : '';
  const nav = `<nav class="workspace-nav growth-nav" aria-label="Growth sections">${["paths","advancements"].map(section=>`<button type="button" data-action="growth-section" data-section="${section}" aria-pressed="${growthSection===section}">${section==="paths"?"Paths":"Advancements"}</button>`).join("")}</nav>`;
  if (growthSection === 'advancements') return advancementCard(c) + nav;
  return infoCard(esc(pathClassFilter || ownClass)+' paths', `<div class="flex-spread"><button class="btn" data-action="path-class" data-class="${pathClassFilter ? '' : others[0]}">${pathClassFilter ? 'Back to '+esc(ownClass) : 'Multiclass'}</button></div>
    <div class="path-selectors">${pathClassFilter ? `<label><span class="field-label">Multiclass</span><select id="multiclass-filter">${opts(others,pathClassFilter)}</select></label>` : ''}
    <label><span class="field-label">Show path</span><select id="single-path-filter">${diceOption('',selected,'All paths')}${paths.map(p=>diceOption(p.key,selected,p.name)).join('')}</select></label></div>`) +
    `<div class="reference-grid build-grid">${paths.filter(path=>!selected||path.key===selected).map(path => {
      const owned = c.paths.includes(path.key);
      const wizard = path.className === 'Wizard' ? PATHS.find(entry => entry.id === path.name) : null;
      return `<section class="card"><div class="path-heading"><div><span class="small muted">${path.className === ownClass ? esc(path.className) : 'Multiclass · ' + esc(path.className)}</span><h2>${esc(path.name)}</h2></div><button class="btn ${owned ? 'primary' : ''}" data-action="class-path" data-path="${esc(path.key)}">${owned ? 'Acquired' : 'Acquire'}</button></div>
        <div class="path-abilities">${[path.starter, ...path.moves].map(move =>
          pathAbilityCard(c, path, move, owned, wizard)).join('')}</div></section>`;
    }).join('')}</div>` + nav;
}

function classPathByKey(key) {
  for (const rule of Object.values(CLASS_RULES)) {
    const path = rule.paths.find(path => (rule.name === 'Wizard' ? path.name : rule.name + '::' + path.id) === key);
    if (path) return {...path, className:rule.name, key};
  }
  return null;
}

function pathMoveKey(path, move) {
  const wizard = path.className === 'Wizard' && PATHS.find(entry => entry.id === path.name);
  return wizard ? wizard.moves.find(entry => normalizeMoveName(entry.id) === normalizeMoveName(move.name))?.id || move.name
    : path.key + '::' + move.id;
}

function normalizeMoveName(name) {
  return name.replace(/[^a-z]/gi, '').toLowerCase();
}

function classPathToggle(key) {
  const c = current(), path = classPathByKey(key);
  if (!path) return;
  if (c.paths.includes(key)) {
    if (!confirm(`Remove ${path.name} and its learned moves?`)) return;
    c.paths = c.paths.filter(id => id !== key);
    const wizard = PATHS.find(entry => entry.id === key);
    c.moves = c.moves.filter(id => !id.startsWith(key + '::') && !wizard?.moves.some(move => move.id === id));
  } else {
    c.paths.push(key);
    const wizard = PATHS.find(entry => entry.id === key);
    if (wizard) c.prepared = c.prepared.filter(school => school !== wizard.school);
  }
  save(); render();
}

function renderCharacterLibrary() {
  return `<div class="page-actions"><button class="btn primary" data-action="character-new">${ico('plus')} New character</button></div>` +
    `<div class="reference-grid">${db.characters.map(character => `<article class="card ${character.id === db.activeId ? 'current-character' : ''}"><h2>${esc(characterName(character))}</h2><p class="small muted">Level ${character.level} · ${esc(character.className || 'Wizard')}${character.alwyn ? ' · Three ages' : ''}</p><div class="pillbar">${character.paths.map(path => pill(classPathByKey(path)?.name || path)).join('')}</div><div class="flex-row" style="margin-top:18px"><button class="btn primary" data-action="character-switch" data-id="${esc(character.id)}">${character.id === db.activeId ? 'Open current' : 'Open character'}</button>${character.id === db.activeId ? `<button class="btn" data-action="character-duplicate">Duplicate</button><button class="btn danger" data-action="character-delete">Delete</button>${!character.alwyn && /\balwyn\b/i.test(character.name) ? '<button class="btn" data-action="alwyn-edit">Set up Alwyn’s three ages</button>' : ''}` : ''}</div></article>`).join('')}</div>`;
}

function classStartingGear(className) {
  if (className === 'Wizard') return [FOCI, EQUIPMENT];
  const catalog = (REFERENCE.NR_CATALOG || []).filter(item => item.class === className);
  const options = category => catalog.filter(item => item.category === category).map(item => {
    const damage = item.damage || item.name.match(/\b\d{1,2}d\d{1,3}(?:[+-]\d{1,2})?\b/i)?.[0] || '';
    const weapon = item.kind === 'Weapon' || Boolean(damage);
    return {
      id: item.id, name: item.name.replace(/\s*\([^)]*\)$/, ''), details: item.description,
      equipped: weapon || Boolean(item.armor), weapon, damage, maxUses: item.uses,
      keywords: item.tags, bonuses: {armor: item.armor},
    };
  });
  return [options('Starting weapon/focus'), options('Starting equipment')];
}

function startingGearFields(className) {
  const [main, extras] = classStartingGear(className);
  const options = (items, selected) => diceOption('', selected, 'None')
    + items.map(item => diceOption(item.id, selected, item.name)).join('');
  const wizard = className === 'Wizard';
  return `<label><span class="field-label">${wizard ? 'Arcane focus' : 'Starting weapon'}</span>
    <select name="starter-main">${options(main, wizard ? 'skull' : '')}</select></label>
    <div class="field-grid"><label><span class="field-label">Starting item 1</span>
      <select name="starter-first">${options(extras, wizard ? 'gear' : '')}</select></label>
    <label><span class="field-label">Starting item 2</span>
      <select name="starter-second">${options(extras, wizard ? 'potion' : '')}</select></label></div>`;
}

function characterNewModal() {
  modal('New character', `<form id="new-character-form" class="block-stack"><label><span class="field-label">Character name</span><input class="input" name="name" required maxlength="100" placeholder="Character name"></label>
    <label><span class="field-label">Class</span><select name="className" id="new-character-class">${opts(Object.keys(CLASS_RULES), 'Wizard')}</select></label>
    <div id="new-class-summary" class="small muted">${esc(CLASS_RULES.Wizard.startingDescription)}</div>
    <details><summary>Starting equipment</summary><div id="new-character-gear" class="block-stack item-fields">${startingGearFields("Wizard")}</div></details>
    <details><summary>Multiclass (optional)</summary><p class="small muted">Select a starting Path from another class if your GM allows it. You can also acquire a multiclass Path later in Paths & growth.</p><label><span class="field-label">Additional Path</span><select name="multiclassPath"><option value="">None</option>${Object.values(CLASS_RULES).map(rule => `<optgroup label="${rule.name}">${rule.paths.map(path => `<option value="${esc(rule.name === 'Wizard' ? path.name : rule.name + '::' + path.id)}">${esc(rule.name + ' · ' + path.name)}</option>`).join('')}</optgroup>`).join('')}</select></label></details>
    <div class="modal-actions"><button class="btn" type="button" data-action="close-modal">Cancel</button><button class="btn primary">Create character</button></div></form>`);
}

function createCharacter(data) {
  const className = CLASS_RULES[data.get('className')] ? data.get('className') : 'Wizard';
  const rule = CLASS_RULES[className], character = fresh(String(data.get('name') || 'New character').trim().slice(0,100));
  character.className = className;
  character.level = 1; character.paths = []; character.hp = rule.hp;
  const path = classPathByKey(data.get('multiclassPath'));
  if (path) character.paths.push(path.key);
  const spread = rule.statsRule, stats = {...spread.locked}, primary = spread.choose[0];
  stats[primary] = spread.chosen;
  if (spread.other !== undefined) for (const stat of spread.choose) if (stat !== primary) stats[stat] = spread.other;
  const remaining = [...spread.remaining];
  for (const stat of ['STR','DEX','INT','WIS','CHA']) if (!(stat in stats)) stats[stat] = remaining.shift() ?? 0;
  character.stats = stats;
  character.prepared = className === 'Wizard' ? ['Abjuration','Evocation','Illusion'] : [];
  const [main, extras] = classStartingGear(className);
  const wizard = className === 'Wizard';
  const startingItem = (field, fallback) => data.get(field) ?? (wizard ? fallback : '');
  character.focus = startingItem('starter-main', 'skull');
  character.equipment = [...new Set([startingItem('starter-first', 'gear'), startingItem('starter-second', 'potion')])].filter(Boolean);
  character.inventory = [
    ...main.filter(item => item.id === character.focus),
    ...extras.filter(item => character.equipment.includes(item.id)),
  ].map(item => startingGearRecord(item));
  character.inventoryVersion = 2;
  if (className !== 'Wizard') character.spells = [];
  return migrateCharacter(character);
}

function resetCharacterTools() {
  selectedSection.stronghold='play';
  ledgerQuery=ledgerFilters.Organization=ledgerFilters.Place=''; selectedSection.ledger='debts';
  const c = currentCharacter();
  toolOwner = c.id + ':' + c.className;
  popupOnlyRoll = null;
  rollType = c.className === 'Wizard' ? 'move-cast-a-spell' : 'move-trade-blows';
  pathClassFilter = ''; pathOnly = ''; growthSection = 'paths';
  selectedSection.play = 'roll';
  noteFilter = 'All types';
  subjectFilter = '';
  sharedRollFields = {}; sharedRollResult = null;
}

const ledgerEffects = {
  'ability-bard-diplomat-0': 'Hold a Debt for favors and leverage, or cash it in.',
  'ability-bard-diplomat-3': 'Advantage if you owe a favor or hold a Debt.',
  'ability-bard-diplomat-4': 'Advantage if the parties owe you a Debt.',
  'ability-fighter-tactician-3': 'Choose two if you already owe them.',
  'ability-rogue-spy-3': 'An unpaid debt can give you disadvantage.',
  'ability-druid-animist-0': 'Spirits may demand a favor or sacrifice.',
  'struggle-untrusting': 'Record a debt to keep your full Comfort or Support options.',
  'struggle-indebted': 'Track the debt tied to your Struggle.'
};

function initializeLedger(character){
  if(!isVykk(character)) return;
  character.debts ||= [];
  retireLedgerProfiles(character);
  retireGeneratedStories(character);
  linkLedgerContacts(character);
}

let ledgerQuery='';
const ledgerFilters={Organization:'',Place:''};
// Draft guidelines only. Changing levels never spends treasure or removes people.
const wingTypes = new Map([
  ['Keep',['Captain','Scout','Quartermaster']],
  ['Temple',['Officiant','Caretaker','Novice']],
  ['Mage’s Tower',['Archivist','Instrument maker','Apprentice']],
  ['Establishment',['Factor','Appraiser','Courier']]
]);
// Keep the choices and their in-play explanations together.
const wingGuide = new Map([
  ['Keep',{
    intro:'Protect a place or escort travelers with a trained company.',
    pick:'company', detail:'Who or what do you defend?',
    options:[
      ['Shield guard','Your guards hold a gate or pass, even against a stronger force, until everyone behind them reaches cover.'],
      ['Road wardens','Your riders escort a group past ordinary bandits or pick up wounded explorers at a meeting point.'],
      ['River watch','Your boat crew uses a hidden landing to ferry people or one load of supplies across contested water.']],
    roles:['Leads the company and calls retreats','Patrols and reports threats','Stocks the armory and siege supplies'],
    home:['Muster','Keep your company on watch or send it on one mission within reach. Give a retreat condition. While away, they leave their usual post exposed. A staffed watch can spot an assault and close the gates.'],
    field:['Rally','Describe a practiced rescue drill. Give a player character advantage on Defy Danger to get someone else to safety.'],
    local:'Farmers signal approaching armed groups with fires. Shelter them when they signal or lose their help until you make amends.',
    attack:['Countercharge','Use a ready crew to reclaim a doorway until everyone gets through.'],
    upgrades:[['Second watch','Keep the gates staffed when your company leaves.'],['Relief column','Bring another group back on the return trip once per expedition.']]
  }],
  ['Temple',{
    intro:'Take a vow, help the faithful and earn Favor to seek omens.',
    pick:'patron and vow',detail:'How will you honor your vow?',
    options:[
      ['Geatz','Trade and travel · Pay for a stranded traveler’s passage.'],
      ['Tolun','Craft · Fix something vital to the community before accepting paid work.'],
      ['Varek','Valor · Protect a stranger from someone you fear.'],
      ['Ceren','Harvest · Share your winter stores in a shortage.'],
      ['Selvane','Moon · Stay the night with someone everyone else has abandoned.'],
      ['Ishara','Sun · Expose a damaging secret at personal cost.']],
    roles:['Conducts rites and witnesses vows','Prepares sanctuary and tends the shrine','Delivers petitions and lights vigil lamps'],
    home:['Petition','Ask for shelter, a witness or care for the injured. Or spend 1 Favor at the altar for a truthful sign about your patron’s domain. This grants no spells.'],
    resource:'Favor',rules:'Start at 0. Gain 1 when keeping your vow costs you something, up to 2. Deliberately breaking it costs all Favor and suspends Petition until you make amends.',
    field:['Keep the vow','Describe your shared rite. Give a PC advantage on a roll that upholds your vow.'],
    local:'Neighbors bring disputes to the shrine. Hear both sides fairly or they take the next dispute elsewhere.',
    attack:['Sanctuary','Ring the bell so the faithful can guide a group out along a clear route.'],
    upgrades:[['Pilgrimage','Open another refuge with a willing congregation along your route.'],['Oracle','Ask a follow-up about an omen. The GM identifies a danger or opportunity.']]
  }],
  ['Mage’s Tower',{
    intro:'Test strange finds and research a ritual. Any class can lead the tower.',
    pick:'study and first ritual',detail:'What mystery are you investigating?',
    options:[
      ['Wards','Make a bell sound at the first crossing of a Harrow-touched creature before dawn.'],
      ['Divination','Use a lost possession to see the last landmark a missing explorer saw before losing it.'],
      ['Illusion','Replay a fleeting image or sound from a recovered relic in one room.'],
      ['Transmutation','Stabilize one volatile specimen until sunrise.']],
    roles:['Checks old accounts against your notes','Maintains lenses and tools','Catalogues specimens and reactions'],
    home:['Experiment','Test a specimen for a trigger, containment method or power source. The GM gives a verified fact. Save it in your notes as a source for Spout Lore.'],
    rules:'For the ritual, any PC can bring a GM-approved font of power and meet the GM’s requirements. Repeat both steps for each casting. The tower does not unlock Cast a Spell.',
    field:['Recognize a pattern','Compare a discovery with your notes for advantage on Spout Lore or Unearth Secrets about that pattern.'],
    local:'Salvagers show you finds before auction. Give free safety advice to keep them coming.',
    attack:['Dazzle','Use mirrors to break the enemy’s line of sight in one room while allies move.'],
    upgrades:[['Lens chamber','Ask two questions per experiment.'],['Correspondence','Have an Adept flag a likely ritual risk before you use materials.']]
  }],
  ['Establishment',{
    intro:'Run a business, call in favors and earn Credit for services or construction.',
    pick:'trade',detail:'Which contact owes you a favor?',
    options:[
      ['Auction house','Collectors and appraisers can trace an item’s last owner or set up a private viewing with a buyer.'],
      ['Caravan yard','Drivers and quartermasters can reserve convoy space or cache supplies along a route.'],
      ['Tavern','Innkeepers and crews can find the last witness to an expedition or give firsthand warnings about its route.']],
    roles:['Negotiates within your limits','Checks authenticity and value','Delivers offers and gathers news'],
    home:['Call in a favor','Ask a contact for a service from your trade. Use a favor they owe you, promise one back or spend 1 Credit. Track the exchange. They can decline if it is beyond their means or against their interests.'],
    resource:'Credit',rules:'Start with 0 Credit and a favor owed to you. Each profitable season earns your level in Credit, capped at your level. A season may cover several trips. Each Credit can also cover 1 Treasure of shared construction or repairs.',
    field:['Well connected','Explain how a contact helped or introduced you. Take advantage on Pull Strings within their circle.'],
    local:'Teamsters share route records. Pass on reports of missing crews to keep their trust.',
    attack:['Switch the cargo','Reveal a decoy in place of a portable prize and say where your staff hid the original.'],
    upgrades:[['Broker','Pick another trade and name a contact in that circle.'],['Exclusive contract','Choose a partner. Their first feasible service each season costs only your wing action.']]
  }]
]);
const wingDefenses=new Map([
  ['Reinforced gate','Delay a frontal assault until attackers find another way in or breach the gate.'],
  ['Signal beacons','Warn a nearby ally. Agree on their response and arrival time.'],
  ['Hidden postern','Slip a group or portable cache outside unseen if the exit is clear.'],
  ['Iron vault','Protect one collection against fire or hurried theft. Keys or enough time can defeat it.'],
  ['Covered well','Keep drinking water available during a siege, even when sheltering neighbors.']
]);
const leaderPerks=new Map([
  ['Bard','Before a PC rolls, Aid them with a rehearsed cue for advantage without the usual cost.'],
  ['Barbarian','On 7+ breaking through an obstacle with Defy Danger, let an ally follow without facing it.'],
  ['Cleric','Use a welcome rite to Comfort or Support another PC. They get one more choice within the usual session limit.'],
  ['Druid','On 7+ using Unearth Secrets in living terrain, learn what attracted or frightened off local animals.'],
  ['Fighter','On 10+ with Trade Blows, take another distinct 10+ option.'],
  ['Paladin','Risk yourself to keep a vow. An ally who sees it can clear an unlocked Condition.'],
  ['Ranger','When scouting past danger with Defy Danger, locate a hiding place for the party.'],
  ['Rogue','On 7+ using Sneak Past on a guard, bring a willing ally along. Both face any complication.'],
  ['Wizard','On 7+ using Spout Lore about magic, get another answer on the same topic without rolling.']
]);
// Examples are prompts for the table. Only an explicitly saved order goes into the roster.
const wingPlay = new Map([
  ['Keep',{
    compare:'Send guards to hold a passage, escort travelers or ferry supplies.',
    away:'Give advantage to a rescue using a drill you practiced.',
    pick:'You command one company. Pick the job it can reliably do when you use Muster. Sending it out leaves its usual post unguarded.',
    hint:'A road, settlement or group under your protection',
    examples:['Hold the bridge until the villagers cross. Fall back if flanked.','Collect the wounded at the crossroads. Turn back if the road is blocked.','Ferry the supplies at dusk. Abort if the landing is watched.'],

  }],
  ['Temple',{
    compare:'Ask the faithful for help or spend Favor to receive a truthful omen.',
    away:'Give advantage to someone acting on your vow.',
    pick:'Choose one patron from the six gods. The vow tells you how to earn Favor and when you can help with a roll. Your patron’s domain limits what you can ask about.',
    hint:'A specific way you plan to keep this vow',
    examples:['Find passage for stranded travelers. Ask me before promising more than one fare.','Check the village forge. Stop if the roof looks unsafe.','Offer shelter to threatened strangers. Report threats instead of pursuing them.','Prepare winter rations. Report before the last reserve is opened.','Arrange a bedside vigil. Leave if the patient asks for privacy.','Gather testimony. Stop if a witness is threatened.'],
  }],
  ['Mage’s Tower',{
    compare:'Test a specimen for one fact and work toward a ritual.',
    away:'Gain advantage when investigating a pattern in your notes.',
    pick:'Choose a first research project. The effect below happens only after you find a power source and meet the GM’s ritual requirements. An experiment gives you information, not the finished ritual.',
    hint:'A question your next experiment could answer',
    examples:['Check old accounts of threshold wards. Do not test a live ward.','Find records of the missing traveler. Stay inside the archives.','Catalogue relics that preserve sound. Do not activate them.','Check the specimen seals. Report any change without opening them.'],
  }],
  ['Establishment',{
    compare:'Use a contact to arrange a service. Earn Credit to pay for help or repairs.',
    away:'Gain advantage on Pull Strings within your network.',
    pick:'Pick the network you can call on. You start with one contact who owes you a favor. Choose the services you want access to most often.',
    hint:'Name someone in this trade who owes you a favor',
    examples:['Find a buyer for the relic. Do not agree to a sale.','Check the next convoy’s route. Do not pay a deposit.','Ask returning crews about the missing party. Do not send a search party.'],
  }]
]);
function wingExample(w){
  const index=wingGuide.get(w.type)?.options.findIndex(([name])=>name===w.specialty);
  return wingPlay.get(w.type)?.examples[index] || 'Keep watch. Report danger without pursuing it.';
}
const wingArea=(label,key,value,placeholder='',limit=300)=>`<label class="input-wrap"><span class="field-label">${label}</span><textarea class="input" name="${key}" rows="2" maxlength="${limit}" placeholder="${esc(placeholder)}">${esc(value)}</textarea></label>`;
function wingForm(title,mode,body,button){
  modal(title,`<form class="wing-list wing-short" id="wing-form" data-mode="${mode}">${body}
    <button class="btn primary" type="submit">${button}</button></form>`);
}
function wingOrders(){
  const w=wingData();
  const [task,...rest]=wingExample(w).split('. ');
  wingForm(w.orders?'Edit order':'Give an order','orders',`
    <p>Give the whole team one task. Set a limit so they know when to stop and report back.</p>
    ${wingArea('What should they do?','orders',w.orders || task+'.')}
    ${wingArea('When should they stop?','limit',w.orders?w.limit:rest.join('. '),'For example, stop before spending any Treasure.')}
    <small class="muted">${w.orders?'Keep the task and stopping point separate so both are easy to check.':'These are suggestions for your wing. Edit either one before saving.'}</small>`,'Save order');
}
function wingReport(){
  const w=wingData();
  if(!w.orders) return;
  wingForm('Finish order','report',`<div class="wing-callout">${esc(w.orders)}</div>
    <p>Ask the GM what happened. Routine work succeeds with enough time, skill and supplies. If the risk exceeded your limit, the team stopped.</p>
    ${wingArea('What did the team report?','report','','Optional result or follow-up',1000)}
    <small class="muted">This closes the order and clears individual assignments. Your latest report stays here until you finish another order.</small>`,'Finish order');
}
function communityForm(){
  const w=wingData(),g=wingGuide.get(w.type);
  wingForm('Local communities','community',`<p>Choose a nearby settlement where your wing has influence. This benefit lasts while you keep your side of the bargain.</p>
    <div class="wing-callout">${g.local}</div>
    ${wingInput('Home community','community',w.community,'placeholder="Town or village name"')}
    <small class="muted">At levels 3 and 5, add a community within reach that you helped.</small>
    ${[3,5].map(n=>w.level>=n || w['community'+n]?wingInput('Level '+n+' community','community'+n,w['community'+n]):'').join('')}`,'Save communities');
}
function planForm(){
  const w=wingData();
  wingForm('Wing plans','plans',`
    ${wingInput('What are you working toward?','goal',w.goal,'placeholder="Secure a regular buyer"')}
    ${wingInput('Next step','nextStep',w.nextStep,'placeholder="Arrange a meeting"')}
    ${wingArea('Agreements and notes','notes',w.notes,'Who agreed, what it costs and what you promised',4000)}`,'Save plans');
}
const wingJobs=new Map([...wingTypes].flatMap(([type,roles])=>roles.map((role,i)=>[role,wingGuide.get(type).roles[i]])));
function wingTeam(w){
  const lead=w.followers.find(f=>f.id===w.leader);
  const count=w.followers.length, slots=w.level+2;
  const roster=w.followers.map(f=>{
    const duty=wingJobs.get(f.role);
    return `<button class="crew-member" data-action="wing-recruit" data-id="${esc(f.id)}">
      <span class="crew-title"><strong>${esc(f.name)}</strong>${f===lead?'<small>★ Lieutenant</small>':''}${ico('edit')}</span>
      <b>${esc(f.role || 'Choose a role')}</b>
      ${duty?`<span class="muted">${esc(duty)}</span>`:''}
      ${f.order?`<span class="crew-task"><b>Assignment</b> ${esc(f.order)}</span>`:''}
    </button>`;
  }).join('');
  const report=w.lastOrder;
  return infoCard(w.orders?'Current order':'Team order',`<div class="wing-list">
    <div>${lead?`<strong>${esc(lead.name)}</strong> leads the team while you’re away and reports back when you return.`:'Choose a lieutenant on a follower’s card to lead while you’re away.'}</div>
    ${w.orders?`<div class="wing-callout"><strong>Task</strong><div>${esc(w.orders)}</div>
      <strong>Stopping point</strong><div>${esc(w.limit || 'No separate limit recorded. Check the task or edit this order.')}</div></div>
      <div class="crew-actions"><button class="btn" data-action="wing-orders">${ico('edit')} Edit</button><button class="btn primary" data-action="wing-report">Finish order</button></div>`:
      `<button class="btn primary" data-action="wing-orders">${ico('plus')} Give an order</button><small class="muted">One task for the whole team. Start with a suggestion for your wing.</small>`}
    ${report?`<details><summary>Last report</summary><strong>${esc(report.task)}</strong><p>${esc(report.limit)}</p><p>${esc(report.result || 'No result recorded.')}</p></details>`:''}
  </div>`)+infoCard('Followers',`<div class="wing-list">
    ${roster}
    <button class="btn" data-action="wing-recruit">${ico('plus')} Recruit follower</button>
    <small class="muted">${count>slots?'Above the suggested capacity for this level.':slots===count?'All slots filled.':'Open slots are free to fill.'} Each level adds one slot.</small>
    <details><summary>Roles and assignments</summary>
      <p><strong>Role</strong> is their usual job. Tap their card to change it or choose who leads.</p>
      <p><strong>Assignment</strong> is their part of the current team order. It grants no extra action, combat turn, bonus or magic.</p>
      <p>Fill open slots without a roll or Downtime. Followers may travel with you or assist another wing with both leaders’ agreement. Cover their usual post or leave it vacant.</p>
    </details></div>`,pill(count+' / '+slots));
}
function wingHome(w){
  return infoCard('Back at home',`<div class="home-steps">
    <section><h3>A few safe days</h3>
      <ul><li>Enjoy Downtime with normal costs and training limits.</li><li>Refresh your wing’s home action once. Your class benefit stays spent if you used it.</li></ul></section>
    <section><h3>A full month</h3>
      <p>First ask the GM what could change while you wait. The whole month counts as one Downtime.</p>
      <ul><li>Take the benefits above.</li><li>Clear all Conditions, including locked ones.</li><li>Refresh your class benefit.</li><li>Take one political initiative for each PC who stayed.</li></ul>
      <small class="muted">Finish interrupted time before claiming the extras. Debts, promises and Struggles remain.</small></section>
    <section><h3>Political initiative</h3>
      <ol><li>Choose one change and who can grant it.</li><li>Make an offer. A willing ally can agree directly. If persuasion is needed, use Pull Strings.</li><li>Record the agreement, cost and next step below.</li></ol></section>
    </div>`)+infoCard('Wing plans',`<div class="wing-list">
      ${w.goal?`<strong>${esc(w.goal)}</strong>`:''}
      ${w.nextStep?`<div><b>Next step</b> · ${esc(w.nextStep)}</div>`:''}
      ${w.notes?`<div class="record-details">${esc(w.notes)}</div>`:''}
      <button class="btn" data-action="wing-plans">${ico('edit')} ${w.goal||w.notes||w.nextStep?'Edit plans':'Add a plan'}</button></div>`);
}

function wingChoice(action,type,title,body,value,selected){
  const guide=wingPlay.get(type);
  const effect=action==='wing-type'?`<small><b>At home</b> ${guide.compare}</small><small><b>On a trip</b> ${guide.away}</small>`:`<small>${esc(body)}</small>`;
  return `<button type="button" class="wing-row"  data-action="${action}" data-type="${esc(type)}" data-value="${esc(value)}" aria-pressed="${selected}">
    <span class="wing-badge">${ico(selected?'check':'castle')}</span><span><strong>${esc(title)}</strong>${effect}</span>${ico('chevron')}</button>`;
}
function chooseWing(){
  const w=wingData();
  modal('Choose a wing',`<div class="wing-list"><small class="muted">1 of 3 · Choose what you want to do</small>
    <p>Any class can lead any wing. Pick one home action and a separate benefit you can use once per expedition. Your class benefit stays the same.</p>
    ${[...wingGuide].map(([type,g])=>wingChoice('wing-type',type,type,g.intro,type,w.type===type)).join('')}</div>`);
}
function wingOptions(type,w){
  const options=wingGuide.get(type).options.slice();
  if(w.type===type && w.specialty && !options.some(([name])=>name===w.specialty)) options.push([w.specialty,'Keep your existing custom choice.']);
  return options;
}
function chooseSpecialty(type){
  const w=wingData(), g=wingGuide.get(type);
  if(!g) return;
  modal('Choose your '+g.pick,`<div class="wing-list"><small class="muted">2 of 3 · ${type}</small>
    <p>${wingPlay.get(type).pick}</p>
    <div class="wing-callout"><strong>At home · ${g.home[0]}</strong><small>Once per safe Downtime, before leaving or on return</small><div>${g.home[1]}</div>${g.rules?`<div>${g.rules}</div>`:''}</div>
    ${wingOptions(type,w).map(([name,text],i)=>wingChoice('wing-pick',type,name,text,i,w.type===type && name===w.specialty)).join('')}
    <p><strong>With any choice · ${g.field[0]}</strong><br>${g.field[1]} Once per expedition.</p>
    <button class="btn" data-action="wing-edit">Change wing type</button></div>`);
}
const wingInput=(label,key,value,attrs='')=>`<label class="input-wrap"><span class="field-label">${label}</span><input class="input" name="${key}" maxlength="100" value="${esc(value)}" ${attrs}></label>`;
function wingSetup(type,index){
  const w=wingData(),g=wingGuide.get(type);
  if(!g) return;
  const choice=wingOptions(type,w)[index];
  if(!choice) return;
  const [specialty,desc]=choice, same=w.type===type, roles=wingTypes.get(type);
  const starter=!w.followers.length && !w.type;
  const upgrade=w.level>=3?`<fieldset class="wing-list"><legend>Level 3 · Choose one permanent improvement</legend>
    ${g.upgrades.map(([key,text])=>`<label class="wing-option"><input type="radio" name="upgrade" value="${key}" ${same && w.upgrade===key?'checked':''} required><span><strong>${key}</strong><small>${text}</small></span></label>`).join('')}
    ${type==='Establishment'?`<label class="input-wrap wing-second"><span class="field-label">Second trade</span><select name="second">${g.options.filter(([t])=>t!==specialty).map(([t])=>`<option ${w.second===t?'selected':''}>${t}</option>`).join('')}</select></label>
      ${wingInput('Second contact or contract partner','partner',w.partner)}`:''}</fieldset>`:'';
  modal(starter?'Meet your team':'Wing settings',`<form id="wing-form" class="wing-list" data-mode="setup" data-type="${esc(type)}" data-index="${index}">
    <small class="muted">${starter?'3 of 3 · ':''}${type}</small>
    <div class="wing-callout"><strong>${esc(specialty)}</strong><div>${esc(desc)}</div>
      <small>Example order for your team</small><div>“${esc(wingExample({type,specialty}))}”</div></div>
    <p>${starter?'You can save the suggested team now. Names and plans can change later.':'Edit your plans here. To change your specialty, use Change choice below.'}</p>
    ${wingInput('Wing name (optional)','name',w.name,'placeholder="'+type+'"')}
    ${wingInput(g.detail,'detail',same?w.detail:'','placeholder="Optional"')}
    <small class="muted">${wingPlay.get(type).hint}. This guides your story and gives no extra bonus.</small>
    ${upgrade}
    ${starter?`<fieldset class="wing-list"><legend>Starting team</legend>
      <small class="muted">These three people run your wing while you travel. Each has a job. One also leads the team and reports back. Clear a name to leave a slot open.</small>
      ${roles.map((role,i)=>`<div>${wingInput(role,'starter'+i,['Mara','Oren','Tavi'][i])}<small class="muted">${g.roles[i]}</small></div>`).join('')}
      <label class="input-wrap"><span class="field-label">Lieutenant</span><select name="lead">${roles.map((role,i)=>`<option value="${i}">${role}</option>`).join('')}</select></label></fieldset>`:'<small class="muted">Your roster stays unchanged. Edit followers on the Stronghold page.</small>'}
    <small class="muted">After saving, choose your community in Actions, give orders in Followers and record plans in Growth.</small>
    <details><summary>Shared defense and priorities</summary>
      <p class="muted">Agree on one free defense together. It works while you’re away. This records your own copy.</p>
      <fieldset class="wing-list"><legend>Household defense</legend>
        ${[...wingDefenses].map(([name,effect])=>`<label class="wing-option"><input type="radio" name="defense" value="${name}" ${w.defense===name?'checked':''}><span><strong>${name}</strong><small>${effect}</small></span></label>`).join('')}
        <label class="wing-lead"><input type="radio" name="defense" value="" ${!w.defense?'checked':''}> Decide later</label>
      </fieldset>
      ${wingInput('Who operates it?','operator',w.operator)}
      ${wingInput('What would you save first?','priority',w.priority)}
    </details>
    <div class="flex-spread"><button type="button" class="btn" data-action="wing-type" data-type="${esc(type)}">${w.type?'Change choice':'Back'}</button>
    <button class="btn primary" type="submit">Save wing</button></div></form>`);
}
function finishWing(w,form,read){
  const {type,index}=form.dataset, g=wingGuide.get(type);
  if(!g) return;
  const choice=wingOptions(type,w)[index];
  if(!choice) return;
  const same=type===w.type;
  const upgrade=w.level>=3?read('upgrade'):same?w.upgrade:'';
  if(w.level>=3 && !g.upgrades.some(([key])=>key===upgrade)) return toast('Choose an improvement.');
  if(!w.followers.length && !w.type){
    wingTypes.get(type).forEach((role,i)=>{
      const name=read('starter'+i);
      if(!name) return;
      const id=uid()+'-'+i;
      w.followers.push({id,name,role,order:''});
      if(read('lead')===String(i)) w.leader=id;
    });
    w.leader ||= w.followers[0]?.id;
  }
  const second=read('second');
  selectedSection.stronghold='play';
  saveWing({...w,type,specialty:choice[0],name:read('name'),detail:read('detail'),
    defense:read('defense'),operator:read('operator'),priority:read('priority'),
    upgrade,
    second:w.level<3 && same?w.second:upgrade==='Broker' && second!==choice[0]?second:'',
    partner:type==='Establishment'?(w.level<3?w.partner:read('partner')):'',
    resource:same?w.resource:0});
}
function wingBenefits(w,g){
  const perk=leaderPerks.get(current().className);
  const communities=[w.community,w.community3,w.community5].filter(Boolean);
  const benefit=(title,description,key,timing)=>`<section class="wing-effect">
    <div class="flex-spread"><strong>${esc(title)}</strong>${key?`<button class="btn" data-action="wing-spent" data-key="${key}" aria-pressed="${!!w.spent?.[key]}">${w.spent?.[key]?'Used · Reset':'Mark used'}</button>`:''}</div>
    <p>${esc(description)}</p>${timing?`<small>${esc(timing)}</small>`:''}</section>`;
  const improvement=w.level>=3 && g.upgrades.find(([name])=>name===w.upgrade);
  const second=improvement && w.upgrade==='Broker' && g.options.find(([name])=>name===w.second);
  const cap=g.resource==='Favor'?2:w.level;
  return infoCard('What you can do',`<div class="wing-help">
    <small class="muted">Tell the GM what you do, resolve it together, then mark it used. Reset each ability when it refreshes. Track costs separately.</small>
    ${g.resource?`<div class="wing-meter"><strong>${g.resource} · ${Number(w.resource)||0} / ${cap}</strong>
    ${[-1,1].map(delta=>`<button class="icon-btn" aria-label="${delta>0?'Add':'Remove'} 1 ${g.resource}" data-action="wing-resource" data-delta="${delta}">${ico(delta>0?'plus':'minus')}</button>`).join('')}</div>`:''}
    ${benefit('At home · '+g.home[0],g.home[1],'home','Once before leaving OR on return. Refresh after safe Downtime at home.')}
    ${g.rules?`<p class="wing-callout">${g.rules}</p>`:''}
    ${benefit('On a trip · '+g.field[0],g.field[1],'field','Once per expedition, before rolling. One wing per roll. Advantage means roll 3d6 and keep the best two.')}
    ${perk?benefit(current().className+' · Leadership',perk,'class','Your class gives you one use regardless of wing. Refresh only after a safe month at home.') : ''}
    <section class="wing-effect"><div class="flex-spread"><strong>Local communities</strong>
      <button class="btn" data-action="wing-community">${communities.length?'Edit':'Choose'}</button></div>
      <p>${esc(communities.join(' · ') || 'Choose a nearby settlement to receive this benefit.')}</p>
      <small>${g.local}</small></section>
    ${benefit('Under attack · '+g.attack[0],g.attack[1],'attack','Once per attack when you are present. No roll needed.')}
    ${wingDefenses.has(w.defense)?benefit('Defense · '+w.defense,[wingDefenses.get(w.defense),w.operator?'Operated by '+w.operator+'.':'','Add another defense during safe Downtime with a project and 2 shared Treasure, or a deed agreed with the GM.'].filter(Boolean).join(' ')):''}
    ${w.priority?benefit('Save first',w.priority):''}
    ${improvement?benefit('Improvement · '+w.upgrade,[improvement[1],second?second.join(' · '):'',w.partner].filter(Boolean).join(' ')):''}
  </div>`);
}

const wingStages = [
  ['Local'], ['Settlement','Keep your first public promise'],
  ['Trade route','Secure a lasting partner and choose an improvement'],
  ['Regional','Gain a regional power’s support'],
  ['Continental','Achieve your founding ambition across borders']
];
function wingData(){
  const w=currentCharacter().stronghold || {};
  const followers=Array.isArray(w.followers)?w.followers.filter(f=>f && typeof f.name==='string' && typeof f.id==='string'):[];
  return {...w,followers,level:Number.isInteger(w.level) && wingStages[w.level-1]?w.level:1};
}
function wingScene(level,type){
  const tower=(x,y,roof=true)=>`<g transform="translate(${x} ${y})">
    <path fill="#666b9b" d="M-10 0H10V96H-10Z"/><path fill="#394064" d="M0 0H10V96H0Z"/>
    <path fill="#b3abe4" d="${roof?'M-13 0L0 -23L13 0Z':'M-12 1v-8h5v4h5v-4h4v4h5v-4h5v8Z'}"/>
    <path stroke="#ffda96" stroke-width="2.5" d="M-5 6v6m10-6v6m-10 8v6m10-6v6"/></g>`;
  return `<svg class="wing-scene" viewBox="0 0 340 120" aria-hidden="true">
    <defs><linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#161e3b"/><stop offset="1" stop-color="#aa82ad"/></linearGradient></defs>
    <path fill="url(#dusk)" d="M0 0H340V120H0Z"/>
    <circle cx="246" cy="37" r="21" fill="#ffedcb"/>
    <path stroke="#eee1ff" stroke-linecap="round" stroke-width="1.7" d="M27 30h.2M73 15h.2M94 48h.2M130 24h.2M210 18h.2M301 40h.2M276 14h.2M54 51h.2"/>
    <path fill="#53547f" d="M0 56L38 76L84 43L144 85L222 73L281 46L340 80V120H0Z"/>
    <path fill="#353959" d="M0 60L72 89L114 67L170 88L239 62L287 85L340 54V120H0Z"/>
    ${level>=5?tower(99,69)+tower(241,69):''}
    ${level>=4?tower(136,49,false)+tower(204,49,false):''}
    <path fill="#53577e" d="M115 78H225V104H115Z"/>
    ${level>=2?tower(120,72,false):''}${level>=3?tower(220,72,false):''}
    <path stroke="#ede3ff" d="M170 49V8"/><path fill="#f4b779" d="M170 8l20 5-20 5Z"/>
    ${tower(170,type==='Mage’s Tower'?36:49,type!=='Keep')}
    <path fill="#8885b5" d="M143 72H197V105H143Z"/><path fill="#393e65" d="M136 72l14-16h40l14 16Z"/>
    <path stroke="#f7cd89" stroke-width="3" d="M151 78v7m38-7v7"/>
    <path fill="#171f37" d="M0 81Q50 104 96 95L162 96V87a8 8 0 0 1 16 0V96L246 95Q287 104 340 81V120H0Z"/>
    <path fill="#69638b" d="M166 96Q192 104 158 120H195Q205 104 174 96Z"/>
    ${[8,23,36,75,259,307,324,337].map((x,i)=>`<path fill="#171f37" transform="translate(${x} ${60+i%4*8})" d="M0 0l-9 24h4l-9 19h28L5 24h4Z"/>`).join('')}
    </svg>`;
}
function renderStronghold(){
  const w=wingData(), n=w.level, next=wingStages[n], count=w.followers.length;
  const g=wingGuide.get(w.type);
  if(!g && !count) return `<section class="card wing-home wing-welcome">
    ${wingScene(n,'')}<h2>Your part of the stronghold</h2>
    <p>Your party shares a home outside the Harrow. You run one part of it, called a wing. Anyone in the party can benefit from it.</p>
    <p>Start at Level 1 for free. Pick what you can do at home and on expeditions, then put three followers in charge while you travel.</p>
    <button class="btn primary" data-action="wing-edit">Set up wing ${ico('chevron')}</button></section>`;
  const selected=g?.options.find(([name])=>name===w.specialty);
  const section=selectedSection.stronghold;
  const header=`<section class="card wing-home">
    ${section==='play'?wingScene(n,w.type):''}
    <div class="card-title"><div><small>${esc(w.type || 'My wing')} · Level ${n} · ${wingStages[n-1][0]}</small><h2>${esc(w.name || w.specialty || w.type || 'Choose a wing')}</h2></div>
    <button class="icon-btn" aria-label="Edit wing" data-action="${g?'wing-config':'wing-edit'}">${ico('edit')}</button></div>
    ${section==='play'?`<p>${w.name && w.specialty?`<strong>${esc(w.specialty)}</strong> · `:''}${esc(selected?.[1] || g?.intro)}</p>
      ${w.detail?`<strong>${esc(g?.detail)}</strong><p>${esc(w.detail)}</p>`:''}`:''}
    ${g && n>=3 && !w.upgrade?'<button class="btn wing-upgrade" data-action="wing-config">Choose level 3 improvement</button>':''}
    </section>`;
  let content='';
  if(section==='growth'){
    content=infoCard('Advance your wing',`
      <p>Reach tells you how far your team can reliably help. Meet the goal and pay at home, then tap the new level. This tracker never spends Treasure.</p>
      <div class="wing-track" role="group" aria-label="Set wing level">${wingStages.map(([reach],i)=>`<button data-action="wing-level" data-level="${i+1}" aria-label="Level ${i+1} · ${reach}" aria-pressed="${i+1===n}" class="${i+1<n?'built':''}">${i+1}</button>`).join('')}</div>
      ${next?`<div class="wing-next"><strong>Next · ${next[0]}</strong><span>${2*n} Treasure</span></div><p>${next[1]}. You gain a follower slot${[2,4].includes(n)?' and can add a community you helped within reach':''}.</p>`:'<strong>Highest wing level reached</strong>'}
      <strong>Level 3 · Pick one permanent improvement</strong>
      ${(g?.upgrades||[]).map(([name,text])=>`<p><b>${name}${w.upgrade===name?' ✓':''}</b> · ${text}</p>`).join('')}
      `)+wingHome(w);
  } else if(section==='team'){
    content=wingTeam(w);
  } else if(g) content=wingBenefits(w,g);
  return `<div class="journal-layout wing-dashboard">${header}${content}</div>${workspaceNav('stronghold')}`;
}
function wingEditor(id){
  const w=wingData(), f=w.followers.find(row=>row.id===id), roles=wingTypes.get(w.type)||[];
  const g=wingGuide.get(w.type);
  const previous=f?.role && !roles.includes(f.role);
  modal(f?'Edit follower':'Recruit follower',`<form id="wing-form" class="block-stack" data-mode="follower" data-id="${esc(f?.id)}">
    ${wingInput('Name','name',f?.name,'required')}
    <label class="wing-lead"><input type="checkbox" name="leader" ${f && f.id===w.leader?'checked':''}> Lieutenant · leads while you’re away</label>
    ${w.orders||f?.order?`<div class="wing-callout"><strong>Team order</strong><div>${esc(w.orders || 'No current order')}</div>
    ${wingInput('Individual assignment','order',f?.order,'placeholder="Optional"')}</div>`:''}
    ${roles.length?`<fieldset class="wing-list"><legend>Usual role</legend>
      ${previous?`<label class="wing-option"><input type="radio" name="job" value="${esc(f.role)}" checked><span><strong>${esc(f.role)}</strong><small>${esc(wingJobs.get(f.role)||'Current role')}</small></span></label>`:''}
      ${roles.map((role,i)=>`<label class="wing-option"><input type="radio" name="job" value="${role}" ${f?.role===role?'checked':''}><span><strong>${role}</strong><small>${g.roles[i]}</small></span></label>`).join('')}</fieldset>`:''}
    <details><summary>Custom role</summary>${wingInput('Use this role instead','role','')}</details>
    <div class="flex-spread">${f?`<button type="button" class="icon-btn" aria-label="Remove follower" data-action="wing-remove" data-id="${esc(f.id)}">${ico('delete')}</button>`:'<button type="button" class="btn" data-action="close-modal">Cancel</button>'}
    <button class="btn primary" type="submit">${f?'Save changes':'Recruit'}</button></div></form>`);
}
function saveWing(w){
  currentCharacter().stronghold=w;
  save();
  closeModal();
  render();
}
function submitWing(form){
  const w=wingData(), data=new FormData(form), {mode,id}=form.dataset;
  const read=key=>String(data.get(key)||'').trim().slice(0,key==='notes'?4000:key==='report'?1000:['orders','limit'].includes(key)?300:100);
  const name=read('name');
  if(mode==='orders'){
    const orders=read('orders');
    if(!orders) return toast('Enter a task for the team.');
    return saveWing({...w,orders,limit:read('limit')});
  }
  if(mode==='report' && w.orders) return saveWing({...w,
    lastOrder:{task:w.orders,limit:w.limit,result:read('report')},orders:'',limit:'',
    followers:w.followers.map(f=>({...f,order:''}))});
  if(mode==='community') return saveWing({...w,community:read('community'),community3:read('community3'),community5:read('community5')});
  if(mode==='plans') return saveWing({...w,goal:read('goal'),nextStep:read('nextStep'),notes:read('notes')});
  if(mode==='setup') return finishWing(w,form,read);
  if(mode!=='follower') return;
  if(!name) return toast('Enter a follower name.');
  const row={id:id || uid(),name,role:read('role') || read('job'),order:read('order')};
  if(id) w.followers=w.followers.map(f=>f.id===id?row:f);
  else {
    while(w.followers.some(f=>f.id===row.id)) row.id+='-1';
    w.followers.push(row);
  }
  if(data.get('leader')) w.leader=row.id;
  else if(w.leader===id) delete w.leader;
  saveWing(w);
}

function renderLedger() {
  if(!isVykk(current())) return '';
  const section=selectedSection.ledger;
  return '<div class="journal-layout">'+workspacePanel('ledger',section,
    section==='people' ? ledgerPeople() : section==='bookmarks' ? ledgerBookmarks() : ledgerDebts())+'</div>'+workspaceNav('ledger');
}

function activeContact(c,id){
  return !!id && isVykk(c) && c.debts?.some(d=>d.personId===id && !d.settled)
    && (c.worldEntries?.find(e=>e.id===id) || worldById.get(id))?.type==='Person';
}

function contactIcon(action,id,icon,label,pressed){
  return `<button type="button" class="icon-btn" data-action="${action}" data-id="${esc(id)}"
    aria-label="${esc(label)}" title="${esc(label)}"${pressed===undefined?'':` aria-pressed="${pressed}"`}>${ico(icon)}</button>`;
}
function bookmarkIds(c=current()){
  return isVykk(c) && Array.isArray(c.ledgerBookmarks) ? c.ledgerBookmarks : [];
}
function bookmarkButton(id){
  if(!isVykk(current())) return '';
  const saved=bookmarkIds().includes(id);
  return contactIcon('bookmark-toggle',id,'bookmark',saved?'Remove bookmark':'Bookmark in Ledger',saved);
}
function bookmarkItems(entries){
  const items=new Map(entries.map(item=>[item.id,item]));
  for(const debt of debtTargets()) items.set(debt.id,debt);
  for(const n of worldNotes()) items.set('note-'+n.id,{type:'Note',name:n.title,body:n.body});
  return items;
}
function bookmarkRow(id,item,grouped=false){
  const caption=[grouped?'':item.type,item.group].filter(Boolean).join(' · ');
  const preview=item.body.replace(/@\[([^\]]+)\]/g,'$1').slice(0,96);
  return `<button class="ledger-row bookmark-row" data-action="lore-go" data-id="${esc(id)}">
        <span class="ledger-person">${caption ? `<small class="muted">${esc(caption)}</small>` : ''}
        <strong>${esc(item.name)}</strong>${preview && preview!==item.name ? `<span class="small muted">${esc(preview)}</span>` : ''}</span>
        ${ico('chevron')}</button>`;
}
function ledgerBookmarks(){
  const items=bookmarkItems(allEntries());
  const groups=new Map();
  for(const id of bookmarkIds()){
    const item=items.get(id);
    if(!item) continue;
    const title=item.type==='Debt' ? 'Debts' : categoryNames[item.type] || item.type;
    if(!groups.has(title)) groups.set(title,[]);
    groups.get(title).push(bookmarkRow(id,item,true));
  }
  return groups.size ? `<div class="block-stack bookmark-groups">${[...groups].map(([title,rows])=>ledgerSection(title,rows)).join('')}</div>` :
    '<p class="muted">Tap the bookmark icon on a debt, note or Encyclopedia entry to keep it here.</p>';
}

function ledgerDirectory(){
  const memberships=new Map();
  const entries=allEntries(memberships);
  const people=entries.filter(p=>p.type==='Person')
    .sort((a,b)=>a.group.localeCompare(b.group)||a.name.localeCompare(b.name));
  const used=new Set();
  for(const person of people) for(const id of memberships.get(person.id) || []) used.add(id);
  const choices=entries.filter(e=>used.has(e.id)).sort((a,b)=>a.name.localeCompare(b.name));
  for(const type of Object.keys(ledgerFilters)){
    if(!choices.some(e=>e.type===type && e.id===ledgerFilters[type])) ledgerFilters[type]='';
  }
  return {people,memberships,choices,entries};
}

function ledgerFilter(type,label,choices){
  return `<select aria-label="Filter by ${type.toLowerCase()}" data-ledger-filter="${type}">
    <option value="">${label}</option>
    ${choices.filter(e=>e.type===type).map(e=>`<option value="${esc(e.id)}" ${ledgerFilters[type]===e.id?'selected':''}>${esc(e.name)}</option>`).join('')}
  </select>`;
}

function ledgerPeople() {
  const directory=ledgerDirectory();
  return `<div><div class="lore-search-row">
    <input class="input" type="search" id="ledger-search" value="${esc(ledgerQuery)}" aria-label="Search the entire Ledger" placeholder="Search Ledger…">
    <button class="btn" data-action="ledger-create">${ico('plus')} Add person</button>
  </div>
  <div class="ledger-filters">
    ${ledgerFilter('Organization','All organizations',directory.choices)}
    ${ledgerFilter('Place','All places',directory.choices)}
  </div>
  <div class="block-stack" id="ledger-results">${ledgerResults(directory)}</div></div>`;
}

function ledgerSection(name,rows){
  return rows.length ? `<section class="group-list"><h3>${esc(name)} · ${rows.length}</h3>${rows.join('')}</section>` : '';
}

// Resolve note links once per search, including notes reached through a debt.
function ledgerMatches(query,entries,people){
  const debts=current().debts;
  const targets=new Set([...people.map(p=>p.id),...current().relationships.map(r=>'rel-'+r.id),...debts.map(d=>'debt-'+d.id)]);
  const saved=new Set(bookmarkIds());
  const notesByTarget=new Map();
  const notes=[],bookmarks=[];
  const matches=text=>text.toLowerCase().includes(query);
  for(const note of worldNotes()){
    const links=noteEdges(note).filter(id=>targets.has(id));
    for(const id of links){
      if(!notesByTarget.has(id)) notesByTarget.set(id,[]);
      notesByTarget.get(id).push(note.title+' '+note.body);
    }
    if(links.length && !saved.has('note-'+note.id) && matches(note.title+' '+note.body))
      notes.push(noteRow(note));
  }
  const debtRows=debts.filter(d=>{
    const node=debtNode(d);
    return matches(node.name+' '+node.body);
  }).map(d=>ledgerRow(d,true));
  const items=bookmarkItems(entries);
  for(const id of saved){
    const item=items.get(id);
    if(!item || item.type==='Person' || item.type==='Debt') continue;
    const topics=(item.guide?.topics || []).flat(3);
    if(matches([item.name,item.type,item.group,item.body,...topics].join(' '))) bookmarks.push(bookmarkRow(id,item));
  }
  return {notesByTarget,html:ledgerSection('Debts',debtRows)+ledgerSection('Bookmarks',bookmarks)+
    ledgerSection('Linked notes',notes)+ledgerSection('Abilities',ledgerAbilities(query))};
}

function ledgerResults({entries,people,memberships}=ledgerDirectory()) {
  const c=current();
  const query=ledgerQuery.trim().toLowerCase();
  const matches=query && ledgerMatches(query,entries,people);
  const groups=new Map();
  const filters=Object.values(ledgerFilters).filter(Boolean);
  for(const p of people){
    if(!filters.every(id=>memberships.get(p.id)?.has(id))) continue;
    const role=(!p.edited && subjectDescriptions[p.name]) || p.body || playerCaption(p);
    const debts=c.debts.filter(d=>d.personId===p.id);
    let preview=role;
    if(query){
      const fields=[p.name,p.group,role,p.raw || p.body,
        ...debts.map(d=>{const node=debtNode(d);return node.name+' '+node.body;}),
        ...[p.id,...playerLinks(p.id),...debts.map(d=>'debt-'+d.id)].flatMap(id=>matches.notesByTarget.get(id) || [])];
      const match=fields.find(line=>line?.toLowerCase().includes(query));
      if(!match) continue;
      if(match!==p.name && match!==p.group){
        const start=Math.max(0,match.toLowerCase().indexOf(query)-30);
        preview=(start?'…':'')+match.slice(start).replace(/^## /gm,'');
      }
    }
    const count=debts.filter(d=>!d.settled).length;
    const heading=query ? 'People' : p.group;
    if(!groups.has(heading)) groups.set(heading,[]);
    groups.get(heading).push(`<button class="ledger-row" data-action="ledger-person" data-id="${esc(p.id)}">
      <span class="ledger-person"><strong>${esc(p.name)}</strong>
      ${query ? `<small class="muted">${esc(p.group)}${bookmarkIds().includes(p.id)?' · Bookmarked':''}</small>` : ''}
      <span class="small muted">${esc(preview.slice(0,95))}${preview.length>95?'…':''}</span></span>
      ${count ? pill(count===1?'1 debt':count+' debts','accent') : '<span></span>'}
      ${ico('chevron')}</button>`);
  }
  const rows=playerLast(groups).map(([name,items])=>ledgerSection(name,items)).join('');
  if(query) return matches.html+rows || '<p class="muted">No Ledger matches.</p>';
  return rows || '<p class="muted">'+(filters.length?'No people match your filters.':'Add a person to the Encyclopedia to see them here.')+'</p>';
}

function personNotes(person,debts){
  const ids=new Set([person.id,...playerLinks(person.id),...debts.map(d=>'debt-'+d.id)]);
  return worldNotes().filter(n=>noteEdges(n).some(id=>ids.has(id)));
}

function debtCounter(id){
  if(!isVykk(current())) return '';
  const debts=current().debts.filter(d=>d.personId===id);
  if(!debts.length) return '';
  const count=debts.filter(d=>!d.settled).length;
  const label=`View ${count} active debt${count===1?'':'s'}`+(count<debts.length?' and settled debts':'');
  return `<button type="button" class="icon-btn comment-count debt-count" data-action="person-debts" data-id="${esc(id)}"
    aria-haspopup="dialog" aria-label="${label}" title="${label}">${ico('book')}<span aria-hidden="true">${count}</span></button>`;
}

function personDebts(person){
  const debts=current().debts.filter(d=>d.personId===person.id);
  const active=debts.filter(d=>!d.settled), settled=debts.filter(d=>d.settled);
  const rows=items=>items.map(d=>{
    const preview=d.details || d.relationship || '';
    return ledgerRow(d,false,{title:debtDirection(d),subtitle:preview.length>80 ? preview.slice(0,80)+'…' : preview});
  }).join('');
  modal(person.name,`<div class="block-stack">
    <div class="group-list"><strong>Active debts · ${active.length}</strong>${rows(active)}</div>
    ${settled.length ? `<details><summary>Settled · ${settled.length}</summary><div class="group-list">${rows(settled)}</div></details>` : ''}
    ${person.type==='Person' ? `<button class="btn" data-action="person-debt-add" data-id="${esc(person.id)}">${ico('plus')} Add debt</button>` : ''}
  </div>`);
}

function ledgerPerson(person) {
  const debts=current().debts.filter(d=>d.personId===person.id);
  const notes=personNotes(person,debts);
  const paragraph=(line,source)=>`<p class="ledger-bio">${inlineMentions(line,source)}</p>`;
  modal(person.name,`<div class="block-stack person-history">
    <strong class="muted">${esc(person.group)}</strong>
    <div class="person-tools">${entryConnections(person)}${contactIcon('ledger-edit',person.id,'edit','Edit person')}${linkedNoteButton(person)}${bookmarkButton(person.id)}${debtCounter(person.id)}
      ${notes.length ? noteCounter(person.id,notes.length,'ledger-notes') : ''}</div>
    ${person.body ? paragraph(person.body,person) : ''}
    ${(person.guide?.topics || []).map(([title,lines])=>`<section><h3>${esc(title)}</h3>
      ${lines.map(line=>paragraph(line,person)).join('')}</section>`).join('')}
    ${notes.length ? `<section><h3>Linked notes</h3>${notes.map(n=>`<article>
      <button class="person-link" data-action="world-note-open" data-id="${esc(n.id)}">${esc(n.title)} ${ico('chevron')}</button>
      ${paragraph(n.body,n)}</article>`).join('')}</section>` : ''}
  </div>`);
}

function ledgerAbilities(query='') {
  const c = current();
  const cards = new Map();
  function add(entry,name,detail){
    if(!query || [name,detail,entry.name,entry.group,entry.body].join(' ').toLowerCase().includes(query))
      cards.set(entry.id,referenceButton(entry,name,detail));
  }
  const base = referenceById.get('class-' + c.className.toLowerCase());
  if (base) add(base,base.group,CLASS_RULES[c.className]?.startingDescription || c.className);
  for (const {ability,name,group,hint} of characterAbilities(c)) {
    const preview = (hint || ability.body || '').split(/[✴✷\n]/)[0].trim();
    const detail = ledgerEffects[ability.id] || (preview.length > 120 ? preview.slice(0,117).trimEnd()+'…' : preview) || group;
    add(ability,name,detail);
  }
  const struggle = currentStruggle(c);
  if (struggle && !struggle.resolved && ledgerEffects[struggle.id]) {
    const entry = referenceById.get(struggle.id);
    if (entry) add(entry,entry.name,ledgerEffects[entry.id]);
  }
  return [...cards.values()];
}

function ledgerDebts(){
  return '<div class="block-stack">' + debtCard(current()) + infoCard('Abilities',
    '<div class="reference-grid">' + ledgerAbilities().join('') + '</div>') + '</div>';
}

// The ledger owns amounts, direction and settlement. A contact is an ordinary
// editable encyclopedia entry shared by all debts with the same person.
// Match the existing ledger names locally without embedding a roster in the public app.
const contactKey=name=>String(name).trim().replace(/\s+/g,' ').toLowerCase();
function ledgerRole(name){
  let key=2166136261;
  for(const ch of contactKey(name)) key=Math.imul(key^ch.charCodeAt(0),16777619);
  switch(key>>>0){
    case 0xe3e6a18f: return 'Senior appraiser';
    case 0x85794125: return 'Procurement agent';
    case 0x9f0d6e45: case 0xae9bfab1: return 'Captain';
  }
}
function addLedgerAffiliation(c,debt,person,contacts,byId){
  if(!person || person.type!=='Person' || worldById.has(person.id)) return;
  const role=ledgerRole(debt.name);
  if(!role) return;
  // Seed editable links once. A later unlink or deletion is intentional.
  if(!Array.isArray(c.ledgerAffiliations)) c.ledgerAffiliations=[];
  if(c.ledgerAffiliations.includes(person.id)) return;
  const crew=role==='Captain';
  let organization=byId.get('subject-house-lucente');
  if(crew){
    organization=contacts.get('the silver gull') || contacts.get('silver gull');
    if(organization?.type!=='Organization'){
      let id='entry-silver-gull';
      while(byId.has(id)) id+='-1';
      organization={id,type:'Organization',name:'The Silver Gull',
        body:'The crew of the merchant ship where Vykk learned his trade.',links:[],refs:[]};
      c.worldEntries.push(organization);
      byId.set(id,organization);
      contacts.set(contactKey(organization.name),organization);
    }
  }
  if(person.id.startsWith('entry-ledger-') && person.body===(debt.relationship || 'Ledger contact')){
    person.body=[role,debt.relationship].filter(Boolean).join(' · ');
  }
  const links=person.links ||= [];
  if(!links.includes(organization.id) && !c.worldConnections?.some(pair=>pair.includes(organization.id)&&pair.includes(person.id))) links.push(organization.id);
  c.ledgerAffiliations.push(person.id);
}
// Only the old ledger migration created these IDs. Names alone cannot
// distinguish an NPC from a player character.
function retireLedgerProfiles(c){
  if(!Array.isArray(c.ledgerAffiliations)) return;
  const redirects=new Map();
  c.relationships=c.relationships.filter(profile=>{
    const personId=c.ledgerAffiliations.find(id=>typeof id==='string' && id.startsWith('entry-') &&
      (profile.id==='ledger-'+id || profile.id==='ledger-'+id+'-1'));
    if(!personId) return true;
    redirects.set('rel-'+profile.id,personId);
    // Retain any edits to the retired profile in the character backup.
    if(!Array.isArray(c.retiredLedgerProfiles)) c.retiredLedgerProfiles=[];
    c.retiredLedgerProfiles.push(profile);
    return false;
  });
  if(!redirects.size) return;
  const redirect=id=>redirects.get(id) || id;
  for(const entry of [...(c.worldEntries || []),...(c.worldNotes || [])]){
    if(entry.links) entry.links=[...new Set(entry.links.map(redirect))].filter(id=>id!==entry.id);
    for(const ref of entry.refs || []) if(ref?.id) ref.id=redirect(ref.id);
  }
  if(c.worldConnections) c.worldConnections=c.worldConnections.map(pair=>pair.map(redirect)).filter(([a,b])=>a!==b);
}
// Historical text for exact comparison only. Never seed these stories into a profile.
const legacyContactStories={
  'Procurement agent': `Before she bought equipment for House Lucente, she worked the receiving docks in Vendrel. She learned to ask the porters which crates came back unopened. These days she can usually tell Vykk which workshop is desperate for a part before its master places an order.

## With Vykk
Their friendship began over a contract neither of them liked. They still meet for breakfast on delivery days and compete to spot the worst clause in the morning’s paperwork. The loser buys. She’s one of the few people who can get Vykk to leave his ledger shut for an hour.`,
  'Senior appraiser': `He spent years sorting the contents of sailors’ sea chests for auction before House Lucente hired him to assess Harrow-touched relics. He keeps a shelf of convincing fakes in the appraisal room. The most impressive one still bears his own signature of approval.

## With Vykk
On Vykk’s first day, he gave him a sealed case and asked what it was worth. Vykk turned to the seller and asked why he was selling. That earned him a seat at the table. His mentor still reads every report twice, once for what Vykk saw and once for what he assumed.`,
  'Captain': `He worked his way up from tally clerk to captain of the Silver Gull, a merchant ship out of Vendrel. At every port he keeps a list of households willing to give a stranded sailor a bed. He can recall most of their names without looking.

## With Vykk
He taught Vykk navigation on the night watch and bargaining at the fish market. When Vykk left for House Lucente, the captain kept his old bunk free for the voyage home. His letters still end with the same line. “There’s a place for you at my table.”`
};
function retireGeneratedStories(c){
  if(!Array.isArray(c.ledgerStories)) return;
  for(const person of c.worldEntries || []){
    if(person.type!=='Person' || !person.id.startsWith('entry-ledger-') || !c.ledgerStories.includes(person.id)) continue;
    const role=ledgerRole(person.name);
    if(!role) continue;
    const suffix='\n\n## Background\n'+legacyContactStories[role];
    if(person.body.endsWith(suffix)) person.body=person.body.slice(0,-suffix.length);
  }
  delete c.ledgerStories;
}
function linkLedgerContacts(c) {
  if (!isVykk(c) || !c.debts?.length) return;
  const contacts=new Map();
  const byId=new Map(worldIndex.map(item=>[item.id,item]));
  for(const entry of c.worldEntries || []) byId.set(entry.id,entry);
  for(const entry of byId.values()){
    if(['Person','Organization'].includes(entry.type)) contacts.set(contactKey(entry.name),entry);
  }
  for(const debt of c.debts){
    if(debt.personId===null && debt.settled) continue;
    let person=byId.get(debt.personId) || contacts.get(contactKey(debt.name));
    if(!person){
      let id='entry-ledger-'+debt.id.replace(/[^a-zA-Z0-9_-]/g,'-');
      while(byId.has(id)) id+='-1';
      person={id,type:'Person',name:debt.name,body:debt.relationship || 'Ledger contact',links:[],refs:[]};
      (c.worldEntries ||= []).push(person);
      byId.set(id,person);
      contacts.set(contactKey(person.name),person);
    }
    debt.personId=person.id;
    addLedgerAffiliation(c,debt,person,contacts,byId);
  }
}
function debtDirection(debt){
  const direction=debt.direction==='owe' ? (debt.settled?'I owed':'I owe') : 'Owed to me';
  return direction+(debt.settled?' · Settled':'');
}
function debtNode(debt){
  const amount=debt.size ? debt.size+' favor' : debt.amount || 'Favor';
  return {id:'debt-'+debt.id,type:'Debt',name:debt.name+' · '+amount,
    body:[debtDirection(debt),debt.relationship,debt.details].filter(Boolean).join('\n'),
    links:debt.personId ? [debt.personId] : []};
}
function graphTargets(){
  return noteTargets().filter(t=>t.type && t.type!=='Map');
}

function debtSummary(debt,{title=debt.name,subtitle=debt.relationship || 'Relationship unspecified'}={}) {
  const amount = debt.size ? debt.size + ' favor' : debt.amount || 'Unspecified';
  return `<span class="ledger-person"><strong>${esc(title)}</strong>
    ${subtitle ? `<span class="small muted">${esc(subtitle)}</span>` : ''}</span>
    ${pill(amount, 'accent')}`;
}

function ledgerRow(debt,showDirection=false,personView) {
  return `<button type="button" class="ledger-row" data-action="debt-open" data-id="${esc(debt.id)}" aria-haspopup="dialog">
    ${debtSummary(debt,personView)}${ico('chevron')}
    ${!personView && (showDirection || debt.settled) ? `<span class="small muted">${showDirection ? debtDirection(debt) : debt.direction==="owe" ? "I owed" : "Owed to me"}</span>` : ''}
  </button>`;
}

function setDebtAmount(id,size,amount=''){
  const c=current();
  const debt=isVykk(c) && c.debts?.find(d=>d.id===id);
  if(!debt || (size ? !favorSizes.includes(size) : !amount)) return;
  if(size) debt.size=size;
  else delete debt.size;
  debt.amount=size ? '' : amount;
  save();
  render();
}

function settlementButton(debt){
  const action=debt.settled?'Reopen':'Settle';
  const label=action+' debt with '+esc(debt.name);
  return `<button type="button" class="btn" data-action="debt-status" data-id="${esc(debt.id)}"
    data-status="${debt.settled?'active':'settled'}" aria-label="${label}" title="${label}">
    ${ico(debt.settled?'refresh':'check-circle')}${action} debt</button>`;
}

function debtDetails(button) {
  const debt = current().debts?.find(d => d.id === button.dataset.id);
  if (!debt || !isVykk(current())) return;
  castTrigger = button;
  const node=debtNode(debt);
  const comments=worldNotes().filter(note=>noteEdges(note).includes(node.id));
  modal(debtDirection(debt), `<div class="block-stack">
    <div class="person-tools">
      ${debt.personId ? contactIcon('ledger-person',debt.personId,'eye','Open '+debt.name+' in Ledger') : ''}
      ${entryConnections(node)}
      ${linkedNoteButton(node)}
      <button class="icon-btn" aria-label="Edit debt" title="Edit debt" data-action="record-edit" data-key="debts" data-id="${esc(debt.id)}">${ico('edit')}</button>
      ${bookmarkButton(node.id)}
      ${comments.length ? noteCounter(node.id,comments.length) : ''}
    </div>
    <div class="ledger-summary debt-summary">
      <span class="ledger-person"><strong>${esc(debt.name)}</strong>
        ${debt.relationship ? `<span class="small muted">${esc(debt.relationship)}</span>` : ''}</span>
      <select id="quick-debt-size" data-id="${esc(debt.id)}" aria-label="Debt amount">
        ${!debt.size ? diceOption('current','current',debt.amount || 'Unspecified') : ''}
        ${favorSizes.map(size=>diceOption(size,debt.size,size+' favor')).join('')}
        <option value="custom">Custom Treasure…</option>
      </select>
    </div>
    <form id="quick-debt-form" data-id="${esc(debt.id)}" hidden>
      <input class="input" type="number" min="1" step="1" inputmode="numeric" name="amount" required aria-label="Treasure" placeholder="1" value="${treasureValue(debt)}"><strong>Treasure</strong>
      <button class="btn primary" type="submit">Save</button>
    </form>
    <div class="record-content record-details">${esc(debt.details || 'No description yet.')}</div>
    ${settlementButton(debt)}
    ${comments.length ? `<section class="group-list"><strong>Comments</strong>${comments.map(noteRow).join('')}</section>` : ''}
  </div>`);
  document.getElementById('modal-close').focus?.({preventScroll:true});
}

function debtCard(c) {
  if(!isVykk(c)) return '';
  const debts = c.debts || [];
  function group(title, entries) {
    return `<div class="group-list"><strong>${title} · ${entries.length}</strong>${entries.map(d=>ledgerRow(d)).join('')}</div>`;
  }
  const settled = debts.filter(d => d.settled);
  return infoCard('Debt', `<div class="block-stack">
    ${group('I owe', debts.filter(d => !d.settled && d.direction === 'owe'))}
    ${group('Owed to me', debts.filter(d => !d.settled && d.direction === 'owed'))}
    <div><button class="btn" data-action="record-edit" data-key="debts">${ico('plus')} Add debt</button></div>
    ${settled.length ? `<details><summary>Settled · ${settled.length}</summary>${group('Past debts', settled)}</details>` : ''}
  </div>`);
}

function treasureAmount(value){
  const text=String(value ?? '').trim();
  return /^\d+$/.test(text) && Number.isSafeInteger(Number(text)) && Number(text)>0 ? Number(text)+' Treasure' : '';
}
function treasureValue(record){
  return /^(\d+) Treasure$/.exec(record?.amount || '')?.[1] || '';
}
function debtModal(record,person) {
  if(!isVykk(current())) return;
  mentionState=null;
  const value=treasureValue(record);
  const legacy=record && !record.size && !value;
  const selected=record ? record.size || (legacy?'legacy':'') : 'Average';
  modal(record ? 'Edit debt' : 'Add debt', `<form id="character-record-form" data-key="debts" data-id="${esc(record?.id || '')}">
    <div class="block-stack">
      <label><span class="field-label">Direction</span><select name="direction">
        ${diceOption('owe',record?.direction || 'owe','I owe')}${diceOption('owed',record?.direction,'Owed to me')}</select></label>
      <div><label for="debt-person" class="field-label">Person or group</label>
        <input id="debt-person" class="input" name="name" required maxlength="120" value="${esc(record?.name || person?.name || '')}"
          placeholder="Type @ to find a person" autocomplete="off" aria-controls="mentions" aria-autocomplete="list">
        <input type="hidden" id="debt-person-id" name="personId" value="${esc(record?.personId || person?.id || '')}">
          <div id="mentions" role="listbox" aria-label="People" hidden></div>
          <small class="muted">Type @ to link an existing person, or enter a new name.</small>
      </div>
      <label><span class="field-label">Relationship</span><input class="input" name="relationship" maxlength="80" placeholder="Former captain" value="${esc(record?.relationship || '')}"></label>
      <label><span class="field-label">Debt amount</span><select name="size" id="debt-size">
        ${legacy ? diceOption('legacy',selected,record.amount || 'Unspecified') : ''}
        ${diceOption('',selected,'Custom Treasure')}
        ${favorSizes.map(size => diceOption(size,selected,size + ' favor')).join('')}</select></label>
      <label id="debt-amount" ${selected ? 'hidden' : ''}><span class="field-label">Treasure</span><input class="input" type="number" min="1" step="1" inputmode="numeric" name="amount" placeholder="1" value="${value}" ${selected?'disabled':''}></label>
      <label><span class="field-label">Description</span><textarea name="details" placeholder="What happened?">${esc(record?.details || '')}</textarea></label>
      <label><input type="checkbox" name="settled" value="yes" ${record?.settled ? 'checked' : ''}> Settled</label>
    </div>
    <div class="modal-actions">${record ? `<button type="button" class="btn danger" data-action="record-delete" data-key="debts" data-id="${esc(record.id)}">Delete</button>` : ''}
      <button type="button" class="btn" data-action="close-modal">Cancel</button><button type="submit" class="btn primary">Save debt</button>
    </div></form>`);
}

const campaignMaps = [
  ['world', 'World map', 'The Harrow is shaded red.', 'landscape'],
  ['carrow', 'Carrow Republic', 'Regional map with settlements and garrison strength.', 'landscape'],
  ['eastlik', 'Eastlik Grinsfort and Northgate', 'Regional map of nearby settlements, rivers and forests.', 'landscape'],
  ['town', 'Town plan', 'Streets and districts inside the town walls.', 'portrait']
];

// Stable link targets shared by Overview, Places and personal notes.
const chapters = window.ARCANUM_CAMPAIGN.map(({title,intro,entries,section}) => ({
  title,intro,entries:entries.map(([heading,body,guide]) => ({
    id:heading.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,''),
    name:heading.includes('\n') ? title : heading, heading,body,guide,
    section:guide ? 'places' : section || 'overview'
  }))
}));
const loreTypes = ['Place','Person','Event','Organization','Info','Document'];
let noteFilter = 'All types', subjectFilter = '';
const worldNotes = () => Array.isArray(current().worldNotes) ? current().worldNotes : [];
// PC relationships own their link. Removing a relationship leaves its person intact.
function ensurePlayerPeople(c){
  if(!c.relationships?.length) return;
  const ids=new Set((c.worldEntries || []).filter(e=>e.type==='Person').map(e=>e.id));
  for(const rel of c.relationships){
    if(!ids.has(rel.personId)) linkPlayerPerson(c,rel);
  }
}
function playerLast(groups){
  return [...groups].sort(([a],[b])=>Number(a==='Player characters')-Number(b==='Player characters'));
}
function playerCaption(item){
  const rel=item.type==='Person' && current().relationships.find(r=>r.personId===item.id);
  return rel ? 'Player character · Depth '+(rel.depth ?? 0) : '';
}
function linkPlayerPerson(c,rel,previous){
  if(typeof rel.name!=='string' || !rel.name.trim()) return;
  const entries=c.worldEntries ||= [];
  const people=entries.filter(e=>e.type==='Person');
  let person=people.find(e=>e.id===rel.personId);
  if(!person){
    const matches=people.filter(e=>contactKey(e.name)===contactKey(rel.name) &&
      !c.relationships.some(other=>other!==rel && other.personId===e.id));
    if(matches.length===1) person=matches[0];
  }
  if(!person){
    let id='entry-pc-'+rel.id;
    while(entries.some(e=>e.id===id)) id+='-1';
    person={id,name:rel.name,type:'Person',body:rel.description || '',links:[],refs:[]};
    entries.push(person);
  }
  rel.personId=person.id;
  if(previous && previous.name!==rel.name){
    person.name=rel.name;
    for(const debt of c.debts || []) if(debt.personId===person.id) debt.name=rel.name;
  }
  if(previous && person.body===(previous.description || '')) person.body=rel.description || '';
}
function playerLinks(id){
  return current().relationships.filter(r=>r.personId===id).map(r=>'rel-'+r.id);
}
const relationshipTarget = rel => ({id:'rel-'+rel.id,name:rel.name,type:'Relationship',links:rel.personId?[rel.personId]:[]});
const relationshipTargets = () => current().relationships.map(relationshipTarget);
const loreMaps = campaignMaps.map(([key,name,caption]) => ({id:'map-'+key,key,name,caption,type:'Map'}));
const eventNames = ['Vane unites Aldermark','The alliance against Vane','The Harrowfall','The ceasefire and rescue expeditions','The gold rush','Unrest in the Northreach'];
// Keep original chapter IDs so links in older character saves still resolve.
const worldIndex = chapters.flatMap(ch=>ch.entries.map((item,i)=>{
  const entry = {...item,group:ch.title,intro:ch.intro};
  if (item.section === 'documents') return {...entry,type:'Document',group:'Campaign handouts'};
  if (ch.title === 'The Last Five Years') return {...entry,type:'Event',name:eventNames[i] || item.name,group:'Timeline'};
  if (ch.title === 'Faith') return {...entry,type:item.id === 'the-six-gods' ? 'Info' : 'Organization'};
  return {...entry,type:'Place'};
}));
const sourceById = new Map(worldIndex.map(item=>[item.id,item]));
const subjectId = name=>'subject-'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-');
const alder = 'kingdom-of-aldermark', carrow = 'the-carrow-republic', vendrel = 'free-state-of-vendrel';
// Person summaries follow the Campaign Intro and its linked regional guides.
const campaignBiographies = {
  'Osric Vane': 'Prince Osric Vane brought most of Aldermark under his rule and took the title Lord Paramount. He forced the lords he defeated to swear fealty or face death. Vane disappeared during the Harrowfall. His fate remains unknown.',
  'Duke Baldric Ashgrove': 'Duke Baldric Ashgrove was the figurehead of the few Aldermark dukes who refused to swear fealty to Osric Vane. They joined Carrow and Vendrel in an alliance against him.',
  'Marshal Hadrian Crake': 'Marshal Hadrian Crake served as Osric Vane’s general. He now leads the Ironsworn from Greywatch, the northern border town nearest the Harrow.',
  'Prime Minister Edmund Hallam': 'Edmund Hallam was appointed prime minister of the Carrow Republic after the previous head of government was lost in the Harrowing. His appointment was seen as a compromise.',
  'Aurelio Lucente': 'Aurelio Lucente is a showman-inventor who leads House Lucente, the Lamp House. He directs experiments on Marrow-touched items. Brilliant but poor at managing money, he relies on banking houses that quietly copy his work.',
  'Ettore Garrone': 'Ettore Garrone leads House Garrone, the Foundry House. His mass-produced goods undercut the artisan guilds of Carrow. He wants to manufacture Marrow items on a large scale.',
  'Lady Corinna Delcanto': 'Lady Corinna Delcanto leads House Delcanto, the Stage House. She controls much of the news and gossip, shaping public opinion and the stories people tell about the Marrow.',
  'Admiral Dario Alvarenga': 'Admiral Dario Alvarenga is a shipbuilder and explorer who leads House Alvarenga, the Compass House. Much of his house’s fortune comes from trading exotic goods from Cartolia and Thessar. He sees a new market in Marrow items.'
};
const subjects = [
  [alder,'Place',['Greywatch','Thornby',['Lowlands','Lowlands ·'],['Highlands','Highlands ·']]],
  ['tsardom-of-kharvesk','Place',['The Frostwall']],
  [carrow,'Place',['Carrowgate','The Northreach']],
  [vendrel,'Place',['Port Vendrel','The Exchange','The Long Quay','Free Row']],
  ['three-years-ago-the-harrowfall-0-ah','Place',['The Harrow']],
  [alder,'Person',[['Osric Vane','Vane'],'Duke Baldric Ashgrove','Marshal Hadrian Crake']],
  [carrow,'Person',['Prime Minister Edmund Hallam']],
  [vendrel,'Person',['Aurelio Lucente','Ettore Garrone','Lady Corinna Delcanto','Admiral Dario Alvarenga']],
  [vendrel,'Organization',['House Castellane','House Orsolo','House Dacosta','House Lucente','House Garrone','House Delcanto','House Alvarenga','The Table',['Trade Confederation','Confederation']]],
  [carrow,'Organization',['The Ironwrights',"The Cartographers' Union","The Mason's Guild",['The Convocation','Convocation']]],
  [alder,'Organization',['The Ironsworn',['The Order','The Order.']]],
  ['isle-of-eolass','Organization',['The Lectors','Adepts']],
];
for (const [parent,type,names] of subjects) {
  const source = sourceById.get(parent);
  const lines = [source.body,...(source.guide?.topics.flatMap(([,paragraphs])=>paragraphs) || [])];
  for (const spec of names) {
    const [name,keyword] = Array.isArray(spec) ? spec : [spec,spec];
    // Limit excerpts to their section when the surrounding text uses pronouns.
    const normalize=text=>text.toLowerCase().replace(/’/g,"'");
    let passages = lines.filter(line=>normalize(line).includes(normalize(keyword)));
    if(name==='The Ironsworn' || name==='The Order'){
      const section=source.guide.topics.find(([,rows])=>rows.some(row=>row.startsWith(name+'.')))[1];
      passages=section.slice(section.findIndex(row=>row.startsWith(name+'.'))+(name==='The Ironsworn'?1:0));
    }
    if(name==='Highlands'||name==='Lowlands') passages=passages.flatMap(line=>line.split('\n\n')).filter(line=>line.startsWith(name+' ·'));
    if(parent===vendrel && type==='Place') passages=passages.flatMap(line=>line.split('\n')).filter(line=>normalize(line).includes(normalize(name)));
    if(name==='The Northreach') passages.push(sourceById.get('this-year-3-ah').body);
    worldIndex.push({id:subjectId(name),name,parent,type,group:source.type === 'Event' ? 'Other places' : source.name,
      body:type==='Person' ? campaignBiographies[name] : passages.join('\n\n') || source.body});
  }
}
for (const [parent,topics] of [[alder,['Law-Oaths','Bread-Right','The Clerics of the Six (draft)','Horsemanship','Tournaments and Grand Balls']],
  [carrow,['The Republic Under Pressure (draft)']],[vendrel,['Shipping lanes and the Confederation']]]) {
  const source = sourceById.get(parent);
  for (const name of topics) {
    const topic = source.guide.topics.find(([title])=>title===name);
    if (topic) worldIndex.push({id:subjectId(name),type:'Info',name,parent,group:source.name,body:topic[1].join('\n\n')});
  }
}
for (const name of ['Northgate','Eastlik Grinsfort','Malingra','Seierbolzgra']) {
  worldIndex.push({id:subjectId(name),name,type:'Place',map:'carrow',parent:carrow,
    group:'Carrow regional map',body:'Marked on the map. No separate description is available.'});
}
// The intro, warrant and Carrow guide identify some people only by office.
for(const [name,group,body] of [
  ['Master Factor V. Corvo','House Castellane',
    'Master Factor V. Corvo countersigned the Emergency Obsidional Warrant, which was registered in the vault ledger of House Castellane’s local branch.'],
  ['Military Governor of Eastlik Grindfort','The Carrow Republic',
    'The Military Governor of Eastlik Grindfort sealed the Emergency Obsidional Warrant during the siege.'],
  ['Prophet of the Covenant of the One','The Covenant of the One',
    'The prophet leads the Covenant of the One and claims to have survived the Harrowfall.'],
  ['First Speaker of the Carrow Republic','The Carrow Republic',
    'The First Speaker serves as head of state of the Carrow Republic.'],
  ['Former head of government of Carrow','The Carrow Republic',
    'Carrow’s former head of government was lost in the Harrowing. Edmund Hallam succeeded them as prime minister.']
]){
  worldIndex.push({id:subjectId(name),name,type:'Person',group,body});
}
// Mirror the Places directory, including regions derived from timeline subjects.
const regionGroups = [
  ['the-five-powers','The Five Powers'],
  ['lands-across-the-sea','Lands Across the Sea']
];
for(const [id,name] of regionGroups){
  const members=worldIndex.filter(entry=>entry.type==='Place' && entry.group===name);
  if(!members.length) continue;
  const list=members.map(member=>member.name).join('\n');
  worldIndex.push({id,name,type:'Info',group:'World overview',
    body:[members[0].intro,list].filter(Boolean).join('\n\n')});
  for(const member of members){
    // Preserve any existing parent when adding a regional link.
    if(member.parent) member.regionId=id;
    else member.parent=id;
  }
}
const legacySubjects = {'subject-the-harrowfall':'three-years-ago-the-harrowfall-0-ah','subject-the-gold-rush':'last-year-2-ah'};
const worldById = new Map(worldIndex.map(item=>[item.id,item]));

// Resolve curated references once, before applying player edits. Keep these
// separate from personal links so renaming a subject preserves both directions.
const campaignEdges=new Map();
const campaignIds=new Map(worldIndex.map(item=>[item.name,item.id]));
function connectCampaign(name,...targets){
  const id=campaignIds.get(name);
  for(const target of targets){
    const other=campaignIds.get(target);
    if(!id || !other || id===other) throw new Error('Invalid campaign reference: '+name+' / '+target);
    for(const [a,b] of [[id,other],[other,id]]){
      if(!campaignEdges.has(a)) campaignEdges.set(a,new Set());
      campaignEdges.get(a).add(b);
    }
  }
}
const [conquest,alliance,fall,ceasefire,rush,unrest]=eventNames;
connectCampaign(conquest,'Kingdom of Aldermark','Osric Vane','Law-Oaths',alliance);
connectCampaign(alliance,'Kingdom of Aldermark','Osric Vane','Duke Baldric Ashgrove','The Carrow Republic','Free State of Vendrel',fall);
connectCampaign(fall,'Kingdom of Aldermark','The Carrow Republic','Osric Vane','The Covenant of the One','Prime Minister Edmund Hallam',ceasefire);
connectCampaign(ceasefire,'The Harrow',rush);
connectCampaign(rush,'The Harrow','The Covenant of the One',unrest);
connectCampaign(unrest,'The Northreach','The Carrow Republic','The Republic Under Pressure (draft)');
connectCampaign('The Harrow','Greywatch','The Carrow Republic','Kingdom of Aldermark','The Northreach');
connectCampaign('Osric Vane','Duke Baldric Ashgrove','The Ironsworn','Marshal Hadrian Crake','Law-Oaths');
connectCampaign('The Ironsworn','Greywatch','Law-Oaths');
connectCampaign('Greywatch','Marshal Hadrian Crake');
connectCampaign('The Clerics of the Six (draft)','The six gods','Law-Oaths','Tournaments and Grand Balls');
connectCampaign('The Order','Law-Oaths');
connectCampaign('Tournaments and Grand Balls','Bread-Right');
connectCampaign('Horsemanship','Highlands','Lowlands');
connectCampaign('The Republic Under Pressure (draft)','The Northreach','The Convocation','The Covenant of the One','Trade Confederation','House Garrone','The six gods');
connectCampaign('The Convocation','The Ironwrights',"The Cartographers' Union","The Mason's Guild");
connectCampaign('Emergency Obsidional Warrant','The Carrow Republic','House Castellane');
connectCampaign('Emergency Obsidional Warrant','Master Factor V. Corvo','Military Governor of Eastlik Grindfort');
connectCampaign('Military Governor of Eastlik Grindfort','The Carrow Republic');
connectCampaign('Prophet of the Covenant of the One',fall,rush);
connectCampaign('First Speaker of the Carrow Republic','The Carrow Republic','The Convocation');
connectCampaign('Former head of government of Carrow','The Carrow Republic',fall,'Prime Minister Edmund Hallam');
connectCampaign('Port Vendrel','The Exchange','Free Row','The Long Quay');
connectCampaign('Shipping lanes and the Confederation','The Table');
connectCampaign('Trade Confederation','The Table');
for(const house of ['Castellane','Orsolo','Dacosta','Lucente','Garrone','Delcanto','Alvarenga']){
  connectCampaign('House '+house,'Shipping lanes and the Confederation');
}
const directoryOrganizations=new Map();
for(const [subject,org] of [
  ['Master Factor V. Corvo','House Castellane'],
  ['Prophet of the Covenant of the One','The Covenant of the One'],
  ['Aurelio Lucente','House Lucente'],['Ettore Garrone','House Garrone'],
  ['Lady Corinna Delcanto','House Delcanto'],['Admiral Dario Alvarenga','House Alvarenga'],
  ['Marshal Hadrian Crake','The Ironsworn'],
  ['The Clerics of the Six (draft)','The Order'],
  ['Shipping lanes and the Confederation','Trade Confederation']
]){
  connectCampaign(org,subject);
  directoryOrganizations.set(campaignIds.get(subject),campaignIds.get(org));
}
connectCampaign('House Garrone','The Carrow Republic');
connectCampaign('House Alvarenga','Cartolia (southwest)','The Tribes of Thessar (south, beyond Eolas)');
connectCampaign('Cartolia (southwest)','Free State of Vendrel');
connectCampaign('The Tribes of Thessar (south, beyond Eolas)','The six gods','Isle of Eolass');
connectCampaign('The Lectors','Adepts');
connectCampaign('Isle of Eolass','The six gods');

// Store edits separately from the campaign and use the original IDs for backlinks.
function playerEntries() { return (current().worldEntries || []).filter(e=>!worldById.has(e.id)); }
function allEntries(memberships) {
  const saved = new Map((current().worldEntries || []).map(e=>[e.id,e]));
  const names = new Map([...worldIndex,...saved.values(),...relationshipTargets()].map(e=>[e.id,e.name]));
  for (const d of debtTargets()) names.set(d.id,d.name);
  for (const n of worldNotes()) names.set('note-'+n.id,n.title);
  const entries = [...worldIndex,...playerEntries()].map(base=>{
    const edit = saved.get(base.id);
    if (!edit) return {...base};
    const refs=[];
    for (const id of edit.links || []) {
      if (!names.has(id)) continue;
      const baseLabel=mentionLabel(names.get(id));
      let label=baseLabel;
      for (let n=2;refs.some(r=>r.label===label);n++) label=baseLabel+' '+n;
      refs.push({id,label});
    }
    let raw = edit.body.replace(/@\[([^\]\n]+)\]/g,(token,label)=>{
      const original=edit.refs?.find(r=>r.label===label);
      const ref=refs.find(r=>r.id===original?.id);
      return ref ? mentionToken(ref.label) : original ? label : token;
    });
    // Old editors inserted connection tokens into the prose. Strip standalone
    // tags and leading labels, but preserve names used inside sentences.
    raw=raw.split('\n').map(line=>{
      const rest=line.replace(/@\[([^\]\n]+)\]/g,(token,label)=>refs.some(ref=>ref.label===label) ? '' : token);
      if (rest!==line && /^[\s,;·]*$/.test(rest)) return '';
      return line.replace(/^(?:@\[[^\]\n]+\][ \t]+)+/,prefix=>
        [...prefix.matchAll(/@\[([^\]\n]+)\]/g)].every(m=>refs.some(ref=>ref.label===m[1])) ? '' : prefix);
    }).join('\n').trim().replace(/@\[([^\]\n]+)\]/g,(token,label)=>
      refs.some(ref=>ref.label===label) ? label : token);
    const [body,...blocks] = raw.split(/^##[ \t]+(?=\S)/m);
    const topics=blocks.map(block=>{
      const [title,...lines]=block.trim().split('\n');
      return [title,lines.join('\n').trim().split(/\n\n+/).filter(Boolean)];
    });
    return {...base,...edit,refs,raw,body:body.trim(),personal:!worldById.has(base.id),edited:true,
      guide:topics.length ? {...base.guide,topics} : undefined};
  });
  const index=new Map(entries.map(e=>[e.id,e]));
  // An organization is more specific than a region. Only use
  // explicit affiliations, never infer membership from an event or a debt.
  const grouped=item=>['Person','Info','Document'].includes(item?.type) && item.group!=='World overview';
  const affiliations=new Map();
  for(const source of entries){
    if(!['Organization','Place'].includes(source.type)) continue;
    for(const id of source.links || []){
      if(!grouped(index.get(id))) continue;
      if(!affiliations.has(id)) affiliations.set(id,[]);
      affiliations.get(id).push(source);
    }
  }
  for (const e of entries) {
    if(e.group==='World overview') continue;
    const linked=[...(e.links || []),...(e.personal || grouped(e) ? manualPeers(e.id) : [])].map(id=>index.get(id));
    if(affiliations.has(e.id)) linked.push(...affiliations.get(e.id));
    const place=linked.find(p=>p?.type==='Place');
    const parent=index.get(e.parent);
    const org=grouped(e) && (linked.find(p=>p?.type==='Organization') ||
      index.get(directoryOrganizations.get(e.id)));
    if(memberships && e.type==='Person'){
      // Retain every affiliation even when the directory displays just one heading.
      const ids=new Set();
      function addPlace(place){
        while(place?.type==='Place' && !ids.has(place.id)){
          ids.add(place.id);
          place=index.get(place.parent);
        }
      }
      for(const item of [...linked,parent,org]){
        if(item?.type==='Organization'){
          ids.add(item.id);
          addPlace(index.get(item.parent));
          for(const id of [...(item.links || []),...manualPeers(item.id)]) addPlace(index.get(id));
        } else addPlace(item);
      }
      memberships.set(e.id,ids);
    }
    if (org?.type==='Organization') e.group=org.name;
    else if (place) e.group=index.get(place.parent)?.type==='Place' ? index.get(place.parent).name : place.name;
    else if (parent?.type==='Place' && !e.map) e.group=parent.name;
    else if(e.type==='Person' && playerLinks(e.id).length) e.group='Player characters';
    else if (!e.group) e.group='Other '+categoryNames[e.type].toLowerCase();
  }
  return entries;
}
const lookupWorld = id=>allEntries().find(item=>item.id===id);
const mentionToken = name=>'@['+name.replace(/[\]\n]/g,' ').trim()+']';
const mentionLabel = name=>mentionToken(name).slice(2,-1);
let mentionState=null, mentionRefs=new Map();
function entryDialog(id,fromLedger=false) {
  const entry=id && lookupWorld(id);
  if (id && !entry) return;
  const original=worldById.get(id);
  const pc=!!id && playerLinks(id).length>0;
  const locked=pc || activeContact(current(),id);
  editingTarget=id;
  mentionState=null;
  mentionRefs=new Map();
  draftLinks=new Set((entry?.links || []).filter(link=>!link.startsWith('map-')));
  const raw=entry?.raw ?? [entry?.body,...(entry?.guide?.topics || []).map(([name,lines])=>'## '+name+'\n'+lines.join('\n\n'))].filter(Boolean).join('\n\n');
  for (const ref of entry?.refs || []) mentionRefs.set(ref.label,ref.id);
  modal(fromLedger ? (entry?'Edit person':'Add person') : (entry?'Edit entry':'Add entry'),`<form id="world-entry-form" data-id="${esc(id)}" ${fromLedger?'data-ledger="true"':''}>
    <div class="block-stack">
      ${pc ? '<small class="muted">This person is linked to a PC relationship. Remove the relationship before deleting the person.</small>' : locked ? '<small class="muted">Settle all active debts before deleting this person or changing their category.</small>' : ''}
      ${fromLedger || locked ? '<input type="hidden" name="type" value="Person">' : `<label><span class="field-label">Category</span><select name="type">${opts(loreTypes,entry?.type || worldType)}</select></label>`}
      <label><span class="field-label">Name or title</span><input class="input" name="name" required maxlength="120" value="${esc(entry?.name)}"></label>
      <div><label for="entry-body" class="field-label">Description</label>
        <div id="lore-selection" aria-live="polite">${selectedLinks()}</div>
        <textarea id="entry-body" name="body" rows="9" maxlength="64000" aria-controls="mentions" aria-autocomplete="list" placeholder="Type @ to link an entry">${esc(raw)}</textarea>
        <div id="mentions" role="listbox" aria-label="Link suggestions" hidden></div>
        <small class="muted">Use @ to connect without adding text, @person to browse people, or ## for a heading.</small>
      </div>
    </div>
    <div class="modal-actions">
      ${original ? entry.edited ? `<button type="button" class="btn" data-action="entry-reset" data-id="${esc(id)}">Restore original</button>` : '' :
        entry && !locked ? `<button type="button" class="btn danger" data-action="entry-delete" data-id="${esc(id)}">Delete</button>` : ''}
      <button type="button" class="btn" data-action="${fromLedger && entry ? 'ledger-person' : 'close-modal'}" data-id="${esc(id)}">Cancel</button>
      <button type="submit" class="btn primary">${fromLedger?'Save person':'Save entry'}</button>
    </div>
  </form>`,'note-editor');
}
function hideMentions() {
  mentionState=null;
  const menu=document.getElementById('mentions');
  if (menu) menu.hidden=true;
}
function suggestMentions(field) {
  const graph=field.id==='graph-query', person=field.id==='debt-person';
  if(person){
    document.getElementById('debt-person-id').value='';
    if(!field.value.trimStart().startsWith('@')) return hideMentions();
  }
  const value=field.value || '';
  const end=field.selectionStart ?? value.length;
  const match=graph ? ['',value.replace(/^@/,'')] : value.slice(0,end).match(/(?:^|[\s(,;:])@([^@\[\]\n]*)$/);
  if (!match) return hideMentions();
  const query=match[1].toLowerCase().trim();
  const [prefix,...rest]=query.split(/\s+/);
  const types=person ? ['Person'] : [...loreTypes,'Relationship','Note'];
  const aliases=t=>[t.toLowerCase(),(categoryNames[t] || t+'s').toLowerCase()];
  if(!person && isVykk(current())) types.push('Debt');
  const nodes=graph ? graphTargets() : noteTargets();
  const center=graph && nodes.find(n=>n.id===graphCenter);
  if (field.id==='note-body') types.push('Map');
  const targets=nodes.filter(t=>{
    if(!types.includes(t.type)) return false;
    if(center) return t.id!==center.id && !connected(center,t);
    return person || t.id!==editingTarget;
  });
  // Reserve the whole @rel… sequence even if a person's name contains those letters.
  const relationshipPrefix=!person && prefix.length>=3 && 'relationships'.startsWith(prefix);
  let category=relationshipPrefix ? 'Relationship' : types.find(t=>aliases(t).includes(prefix));
  let term=category ? rest.join(' ') : query;
  const matches=t=>(!category || t.type===category) && (t.name.toLowerCase().includes(term) ||
    (category==='Debt' && t.body.toLowerCase().includes(term)));
  let options=targets.filter(matches);
  // A partial category only takes over when the name search comes up empty.
  if (!options.length && prefix && !category) {
    const candidates=types.filter(t=>aliases(t).some(alias=>alias.startsWith(prefix)));
    if (candidates.length===1) {
      category=candidates[0];
      term=rest.join(' ');
      options=targets.filter(matches);
    }
  }
  options.sort((a,b)=>Number(b.name.toLowerCase().startsWith(term))-Number(a.name.toLowerCase().startsWith(term)) || a.name.localeCompare(b.name));
  mentionState={field,start:end-match[1].length-1,end,options,index:0};
  const menu=document.getElementById('mentions');
  let empty='No matches';
  if (category) {
    const label=(categoryNames[category] || category+'s').toLowerCase();
    if (!nodes.some(t=>t.type===category)) {
      empty=category==='Relationship' ? 'No relationships saved for this character. Add one in Relationship & Struggle.' : 'No saved '+label+' yet.';
    } else if (!targets.some(t=>t.type===category)) {
      empty=graph ? 'No more '+label+' to connect.' : 'No other '+label+' available.';
    } else empty='No matching '+label+'.';
  }
  menu.innerHTML=options.map((t,i)=>`<button role="option" aria-selected="${!i}" type="button" data-action="mention" data-id="${esc(t.id)}" data-index="${i}">
    <span>${esc(t.name)}</span><small>${esc(t.type==='Debt' ? 'Debt · '+t.body.split('\n')[0] : person ? t.group : t.type)}</small></button>`).join('') || '<span class="muted">'+esc(empty)+'</span>';
  menu.hidden=false;
  menu.scrollTop=0;
  menu.scrollIntoView?.({block:'nearest'});
}
function insertMention(index) {
  if (!mentionState) return;
  const {options,start,end,field}=mentionState, target=options[index];
  if (!target) return;
  if(field.id==='debt-person'){
    field.value=target.name;
    document.getElementById('debt-person-id').value=target.id;
    hideMentions();
    field.focus();
    return;
  }
  if (field.id==='graph-query') return changeEdge(target.id);
  // Entries and notes share the same removable connections.
  draftLinks.add(target.id);
  document.getElementById('lore-selection').innerHTML=selectedLinks();
  const space=start>0 && field.value[start-1]===' ' && field.value[end]===' ';
  field.setRangeText('',start,end+Number(space),'end');
  hideMentions();
  field.focus();
}
function readMentions(body,key,allowMaps=false) {
  const targets=noteTargets().filter(t=>t.type && (allowMaps || t.type!=='Map') && t.id!==key);
  const refs=[];
  for (const match of body.matchAll(/@\[([^\]\n]+)\]/g)) {
    const label=match[1];
    const target=targets.find(t=>t.id===mentionRefs.get(label)) || targets.find(t=>mentionLabel(t.name)===label);
    if (target && !refs.some(r=>r.id===target.id)) refs.push({label,id:target.id});
  }
  return refs;
}
function inlineMentions(line,entry) {
  if (!line.includes('@[')) return esc(line);
  const targets=noteLinks(entry);
  return line.split(/(@\[[^\]\n]+\])/g).map((part,i)=>{
    if (!(i%2)) return esc(part);
    const ref=entry.refs?.find(r=>r.label===part.slice(2,-1));
    const target=targets.find(t=>t.id===ref?.id);
    return target ? `<button class="inline-mention" data-action="lore-go" data-id="${esc(target.id)}">${esc(target.name)}</button>` : esc(part.slice(2,-1));
  }).join('');
}



function manualPeers(id) {
  return (current().worldConnections || []).filter(pair=>pair.includes(id)).map(([a,b])=>a===id?b:a);
}
function removeEdges(id) {
  const c=current();
  if (c.worldConnections) c.worldConnections=c.worldConnections.filter(pair=>!pair.includes(id));
}
function noteEdges(note) {
  const id='note-'+note.id;
  const incoming=(current().worldEntries || []).filter(entry=>entry.links?.includes(id)).map(entry=>entry.id);
  for(const other of worldNotes()) if(other.links?.includes(id)) incoming.push('note-'+other.id);
  return [...new Set([...(note.links || []).map(link=>legacySubjects[link] || link),...manualPeers(id),...incoming])];
}
function connected(a,b) {
  if (a.id===b.id) return false;
  const linksTo=(item,id)=>item.links?.some(link=>(legacySubjects[link] || link)===id);
  return a.parent===b.id || b.parent===a.id || a.regionId===b.id || b.regionId===a.id || campaignEdges.get(a.id)?.has(b.id) ||
    linksTo(a,b.id) || linksTo(b,a.id) || manualPeers(a.id).includes(b.id);
}
let graphCenter='', heldNode=null, press=null;
function changeEdge(id,remove=false) {
  const nodes=graphTargets();
  const center=nodes.find(n=>n.id===graphCenter), target=nodes.find(n=>n.id===id);
  if (!center || !target || id===graphCenter) return;
  const c=current();
  if (remove) {
    c.worldConnections=(c.worldConnections || []).filter(pair=>!(pair.includes(id) && pair.includes(graphCenter)));
  } else {
    if (connected(center,target)) return;
    (c.worldConnections ||= []).unshift([graphCenter,id]);
  }
  save();
  render();
  openGraph(graphCenter,remove || graphTypes.includes(target.type) ? graphTypes : [],'update');
}
function graphSearch() {
  document.getElementById('node-preview').hidden=true;
  const pane=document.getElementById('graph-tools');
  pane.innerHTML=`<div class="graph-search"><input type="search" id="graph-query" class="input" placeholder="${isVykk(current()) ? 'Search, @person or @debt' : 'Search names or @person'}" aria-label="Connect to" aria-controls="mentions" autocomplete="off">
    <button class="icon-btn" data-action="graph-cancel" aria-label="Cancel search">${ico('x')}</button></div>
    <div id="mentions" role="listbox" aria-label="Available nodes"></div>`;
  const input=document.getElementById('graph-query');
  input.focus?.();
  suggestMentions(input);
}
function previewNode(id) {
  const node=graphTargets().find(t=>t.id===id);
  if (!node) return;
  const detail=node.body || worldNotes().find(n=>'note-'+n.id===id)?.body ||
    current().relationships.find(r=>'rel-'+r.id===id)?.description || node.guide?.topics?.[0]?.[1]?.[0] || node.group || 'No description yet.';
  const text=detail.replace(/@\[([^\]\n]+)\]/g,'$1').trim();
  const preview=document.getElementById('node-preview');
  preview.innerHTML=`<div class="flex-spread"><span class="small muted">${esc(node.type)}</span>
    <button class="icon-btn" aria-label="Close preview" data-action="preview-close">${ico('x')}</button></div>
    <h3>${esc(node.name)}</h3><p>${esc(text.slice(0,300))}${text.length>300?'…':''}</p>
    <div class="modal-actions">${manualPeers(graphCenter).includes(id)?`<button class="btn" data-action="graph-remove" data-id="${esc(id)}">Disconnect</button>`:''}
    <button class="btn primary" data-action="lore-go" data-id="${esc(id)}">Open ${ico('chevron')}</button></div>`;
  preview.hidden=false;
  preview.querySelector?.('button')?.focus({preventScroll:true});
}
function cancelPress() {
  if (press) clearTimeout(press.timer);
  press=null;
}
function startPress(e) {
  cancelPress();
  heldNode=null;
  const node=e.target.closest?.('.graph-node');
  if (!node || e.button!==0 || e.isPrimary===false) return;
  const timer=setTimeout(()=>{
    if (!node.isConnected) return;
    heldNode=node;
    press=null;
    previewNode(node.dataset.id);
  },450);
  press={timer,x:e.clientX,y:e.clientY};
}
document.addEventListener('pointermove',e=>{
  if (press && Math.hypot(e.clientX-press.x,e.clientY-press.y)>10) cancelPress();
});
for (const event of ['pointerup','pointercancel']) document.addEventListener(event,cancelPress);
// The preview can appear under the finger before the native long press fires.
document.addEventListener('selectstart',e=>{
  if (e.target.closest?.('.graph-stage')) e.preventDefault();
});
document.addEventListener('contextmenu',e=>{
  if (e.target.closest?.('#node-preview')) { e.preventDefault(); return; }
  const node=e.target.closest?.('.graph-node');
  if (node) { e.preventDefault(); cancelPress(); heldNode=node; previewNode(node.dataset.id); }
});


function neighbours(entry) {
  const entries=graphTargets().filter(t=>t.id!==entry.id);
  const manual=manualPeers(entry.id);
  const rank=t=>manual.includes(t.id) ? manual.indexOf(t.id) : manual.length + Number(!t.edited);
  return entries.filter(t=>connected(entry,t)).sort((a,b)=>rank(a)-rank(b) || a.name.localeCompare(b.name));
}
function entryConnections(entry,showName=false) {
  const peers=neighbours(entry);
  return contactIcon('graph',entry.id,'network',(showName ? entry.name+' · ' : '')+'Connections · '+peers.length);
}
let graphTypes=[];
function graphFilters(counts,total) {
  if (counts.size<2) return '';
  const button=(type,label,count)=>`<button type="button" data-action="graph-filter" data-type="${type}"
    aria-pressed="${type ? graphTypes.includes(type) : !graphTypes.length}">${label} <span>${count}</span></button>`;
  return `<div class="graph-filters" role="group" aria-label="Filter connected nodes">
    ${button('','All',total)}
    ${[...loreTypes,'Relationship','Note','Debt'].filter(type=>counts.has(type)).map(type=>
      button(type,type==='Debt' ? 'Debts' : categoryNames[type] || 'Relationships',counts.get(type))).join('')}
  </div>`;
}
let graphTrail=[], graphLayout=null, graphCamera=null;

function zoomGraph(camera,zoom,x=0,y=0){
  const z=Math.max(Math.min(.08,camera.z),Math.min(2.4,zoom)), scale=z/camera.z;
  return {x:x+(camera.x-x)*scale,y:y+(camera.y-y)*scale,z};
}

// A tall ring keeps names readable on phones. The previous node takes the
// slot nearest its incoming direction, without rearranging the other cards.
function graphRing(count,angle){
  if(count<=2) return Array.from({length:count},(_,i)=>{
    const a=angle+i*Math.PI;
    return {x:Math.round(178*Math.cos(a)),y:Math.round(162*Math.sin(a)),angle:a};
  });
  if(count===3){
    const slots=[{x:0,y:-150,angle:-Math.PI/2},{x:160,y:110,angle:.6},{x:-160,y:110,angle:Math.PI-.6}];
    const first=slots.reduce((i,n,j)=>Math.cos(n.angle-angle)>Math.cos(slots[i].angle-angle)?j:i,0);
    return slots.slice(first).concat(slots.slice(0,first));
  }
  const right=Math.ceil((count-2)/2),left=count-2-right;
  const half=Math.max(150,(right-1)*49+70);
  const slots=[{x:0,y:-half}];
  function side(n,sign){
    for(let i=0;i<n;i++){
      const t=n===1 ? 0 : i*2/(n-1)-1;
      slots.push({x:sign*Math.round(164+22*(1-t*t)),y:sign*Math.round(t*(half-45))});
    }
  }
  side(right,1);
  slots.push({x:0,y:half});
  side(left,-1);
  let first=0;
  slots.forEach((n,i)=>{
    n.angle=Math.atan2(n.y,n.x);
    if(Math.cos(n.angle-angle)>Math.cos(slots[first].angle-angle)) first=i;
  });
  return slots.slice(first).concat(slots.slice(0,first));
}
function layoutGraph(center,peers,entries,previous,angle){
  const origin={item:center,x:0,y:0,role:'center'};
  const ring=graphRing(peers.length,angle);
  const direct=peers.map((item,i)=>({item,role:item.id===previous?'previous':'direct',...ring[i]}));
  const overlaps=(a,b)=>Math.abs(a.x-b.x)<158 && Math.abs(a.y-b.y)<96;
  const visible=[origin,...direct], seen=new Set(visible.map(n=>n.item.id));
  // Take turns between branches so one busy neighbour cannot fill the outer layer.
  const secondary=[];
  if(!graphTypes.length){
    const branches=direct.map(n=>entries.filter(t=>!seen.has(t.id)&&connected(n.item,t)));
    for(let round=0;secondary.length<18 && branches.some(list=>round<list.length);round++){
      for(const [i,list] of branches.entries()){
        const item=list[round];
        if(!item || seen.has(item.id)) continue;
        const anchor=direct[i],n={item,role:'secondary',parent:anchor.item.id};
        let attempt=0;
        do {
          const step=attempt%7;
          const theta=anchor.angle+(step%2?1:-1)*Math.ceil(step/2)*(direct.length===1 ? .78 : .48);
          const distance=1+Math.floor(attempt++/7)*.56;
          n.x=Math.round(anchor.x+170*distance*Math.cos(theta));
          n.y=Math.round(anchor.y+142*distance*Math.sin(theta));
        } while(visible.some(other=>overlaps(other,n)));
        visible.push(n);seen.add(item.id);secondary.push(n);
        if(secondary.length===18) break;
      }
    }
  }
  // Keep room for three lines of title while closing up the gaps around shorter cards.
  const nodes=[...secondary,...direct,origin],edges=[];
  for(const node of nodes){
    node.x=Math.round(node.x*.92);
    node.y=Math.round(node.y*.89);
  }
  nodes.forEach((a,i)=>{
    for(const b of nodes.slice(i+1)){
      if(a.role==='secondary' && b.role==='secondary') continue;
      if(!connected(a.item,b.item)) continue;
      const kind=a.role==='secondary'||b.role==='secondary'?'indirect':
        b===origin ? (a.role==='previous'?'return':'spoke') : 'cross';
      edges.push({a,b,kind});
    }
  });
  return {nodes,edges,origin};
}

function graphFit(nodes,width,height,overview=false){
  const xs=nodes.map(n=>n.x),ys=nodes.map(n=>n.y);
  const left=Math.min(...xs)-68,right=Math.max(...xs)+68;
  const top=Math.min(...ys)-42,bottom=Math.max(...ys)+42;
  const w=overview?right-left:2*Math.max(right,-left);
  const h=overview?bottom-top:2*Math.max(bottom,-top);
  const z=Math.min(1.14,Math.max(1,width-30)/w,Math.max(1,height-32)/h);
  return {x:overview?-(left+right)*z/2:0,y:overview?-(top+bottom)*z/2:0,z};
}
function graphBack(index){
  if(!graphTrail[index]) return;
  const [saved]=graphTrail.splice(index);
  openGraph(saved.id,saved.types,'restore',saved);
}
function openGraph(id,types=[],mode='start',saved=null){
  const entries=graphTargets();
  const center=entries.find(t=>t.id===id);
  if(!center) return;
  const old=mode==='start'?null:graphLayout;
  if(old) delete old.control;
  const camera=graphCamera;
  const filterScroll=document.querySelector('.graph-filters')?.scrollLeft || 0;
  if(!old) graphTrail=[];
  if(mode==='explore' && old){
    if(graphTrail.at(-1)?.id===id) return graphBack(graphTrail.length-1);
    graphTrail.push({id:graphCenter,name:old.origin.item.name,types:graphTypes,camera,filterScroll,angle:old.angle});
  }
  graphCenter=id;
  mentionState=null;
  const all=neighbours(center),counts=new Map();
  for(const {type} of all) counts.set(type,(counts.get(type)||0)+1);
  graphTypes=types.filter(type=>counts.has(type));
  if(graphTypes.length===counts.size) graphTypes=[];
  const previous=graphTrail.at(-1)?.id;
  const peers=all.filter(item=>!graphTypes.length||graphTypes.includes(item.type));
  const from=peers.findIndex(p=>p.id===previous);
  if(from>0) peers.unshift(...peers.splice(from,1));
  const target=old?.nodes.find(n=>n.item.id===id);
  const angle=saved?.angle ?? (mode==='explore'&&target ? Math.atan2(-target.y,-target.x)
    : old?.angle ?? -Math.PI/2);
  const layout=layoutGraph(center,peers,entries,previous,angle);
  layout.angle=angle;
  graphLayout=layout;
  const trail=graphTrail.map((n,i)=>`<button data-action="graph-back" data-index="${i}">${esc(n.name)}</button>${ico('chevron')}`).join('');
  const controls=(action,label,icon)=>`<button class="icon-btn" data-action="graph-${action}" aria-label="${label}" title="${label}">${ico(icon)}</button>`;
  modal('Connections',`<div class="graph-view">
    <div class="graph-bar">
      <button class="icon-btn graph-back" data-action="graph-back" aria-label="${previous ? 'Back to '+esc(graphTrail.at(-1).name) : 'Back to previous node'}" ${graphTrail.length?'':'disabled'}>${ico('arrow')}</button>
      <nav class="graph-trail" aria-label="Exploration history">${trail}<strong aria-current="location">${esc(center.name)}</strong></nav>
      <div id="graph-tools"><button class="btn" aria-label="Add connection" data-action="graph-add">${ico('plus')} Add<span> connection</span></button></div>
    </div>
    ${graphFilters(counts,all.length)}
    <div class="graph-stage">
      <div class="graph-viewport" aria-label="Connection map" tabindex="0">
        <div class="node-map"><svg aria-hidden="true" width="1" height="1">${layout.edges.map(({kind,a,b})=>
          `<line class="${kind}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`).join('')}</svg>
          ${layout.nodes.map(({item,x,y,role})=>`<button class="graph-node" data-role="${role}" style="left:${x}px;top:${y}px" data-action="${role==='center'?'lore-go':'graph-explore'}" data-id="${esc(item.id)}" aria-label="${esc(item.name)} · ${esc(item.type)}${role==='center'?' · Open':item.id===previous?' · Back':''}"><small>${item.id===previous ? ico('arrow','graph-return-arrow') : ''}${esc(item.type)}</small><span>${esc(item.name)}</span></button>`).join('')}
        </div>
      </div>
      <section id="node-preview" aria-live="polite" hidden></section>
    </div>
    <div class="graph-footer"><div class="graph-key"><span>Direct · ${peers.length}</span>${layout.nodes.length>peers.length+1?'<span>Secondary</span>':''}</div>
      <div class="graph-controls">${controls('out','Zoom out','minus')}${controls('in','Zoom in','plus')}${controls('fit','Fit all nodes','fit')}${controls('center','Recenter','target')}</div>
    </div>
    <small class="graph-hint muted">Drag to pan · Pinch to zoom · Hold to preview<br>Tap to explore · Tap the center to open</small>
  </div>`,'connections');
  const viewport=document.querySelector('.graph-viewport');
  const direct=layout.nodes.filter(n=>n.role!=='secondary');
  graphCamera=saved?.camera ?? (mode==='refresh'&&camera ? camera :
    graphFit(direct,viewport?.clientWidth||390,viewport?.clientHeight||520));
  if(viewport){
    const filters=document.querySelector('.graph-filters');
    if(filters) filters.scrollLeft=saved?.filterScroll ?? (id===old?.origin.item.id ? filterScroll : 0);
    mountGraph(viewport,layout,old,camera);
  }
}
function mountGraph(viewport,layout,old,oldCamera){
  const trail=document.querySelector('.graph-trail');
  if(trail) trail.scrollLeft=trail.scrollWidth;
  const map=viewport.querySelector('.node-map');
  viewport.focus({preventScroll:true});
  const cards=[...map.querySelectorAll('.graph-node')],lines=[...map.querySelectorAll('line')];
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const paint=()=>{
    const {x,y,z}=graphCamera;
    map.style.transform=`translate(${x}px,${y}px) scale(${z})`;
  };
  paint();
  let frame;
  const pointers=new Map();
  const finish=()=>{
    if(!frame) return;
    cancelAnimationFrame(frame);frame=null;
    place(1);
  };
  const starts=new Map();
  const leaving=[];
  function place(t){
    for(const card of leaving){
      if(t===1) card.remove();
      else card.style.opacity=String(.65*(1-t));
    }
    const coords=new Map();
    layout.nodes.forEach((node,i)=>{
      const start=starts.get(node);
      const x=start.x+(node.x-start.x)*t,y=start.y+(node.y-start.y)*t;
      coords.set(node,{x,y});
      cards[i].style.left=x+'px';
      cards[i].style.top=y+'px';
      cards[i].style.opacity=t===1?'':String(start.opacity+((node.role==='secondary' ? .48 : 1)-start.opacity)*t);
    });
    layout.edges.forEach(({a,b},i)=>{
      const line=lines[i],p=coords.get(a),q=coords.get(b);
      line.setAttribute('x1',p.x);line.setAttribute('y1',p.y);
      line.setAttribute('x2',q.x);line.setAttribute('y2',q.y);
    });
  }
  if(old && !reduced){
    const prior=new Map(old.nodes.map(n=>[n.item.id,n]));
    for(const n of layout.nodes){
      const same=prior.get(n.item.id);
      const start=same || prior.get(n.parent) || prior.get(graphCenter) || old.origin;
      starts.set(n,{x:(start.x*oldCamera.z+oldCamera.x-graphCamera.x)/graphCamera.z,
        y:(start.y*oldCamera.z+oldCamera.y-graphCamera.y)/graphCamera.z,opacity:same?.role==='secondary' ? .48 : same ? 1 : 0});
    }
    for(const n of old.nodes){
      if(layout.nodes.some(next=>next.item.id===n.item.id)) continue;
      const card=document.createElement('div');
      card.className='graph-node';
      card.textContent=n.item.name;
      card.setAttribute('aria-hidden','true');
      card.style.cssText=`pointer-events:none;display:grid;place-items:center;text-align:center;transform:translate(-50%,-50%) scale(${oldCamera.z})`;
      leaving.push(card);
      viewport.insertBefore(card,map);
      card.style.left='calc(50% + '+(n.x*oldCamera.z+oldCamera.x)+'px)';
      card.style.top='calc(50% + '+(n.y*oldCamera.z+oldCamera.y)+'px)';
    }
    place(0);
    const start=performance.now();
    const tick=now=>{
      if(!map.isConnected) return;
      const t=Math.min(1,Math.max(0,(now-start)/320));
      place(1-(1-t)**3);
      frame=t<1?requestAnimationFrame(tick):null;
    };
    frame=requestAnimationFrame(tick);
  }
  layout.control=action=>{
    finish();
    if(action==='in'||action==='out') graphCamera=zoomGraph(graphCamera,graphCamera.z*(action==='in'?1.3:1/1.3));
    else graphCamera=graphFit(action==='fit'?layout.nodes:layout.nodes.filter(n=>n.role!=='secondary'),
      viewport.clientWidth,viewport.clientHeight,action==='fit');
    paint();
  };
  const point=e=>{
    const rect=viewport.getBoundingClientRect();
    return {x:e.clientX-rect.left-rect.width/2,y:e.clientY-rect.top-rect.height/2};
  };
  const gesture=()=>{
    const [a,b]=pointers.values();
    if(!b) return {...a,d:1};
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
  };
  let dragging=false,last;
  viewport.addEventListener('pointerdown',e=>{
    if(e.button!==0) return;
    finish();
    if(!pointers.size) dragging=false;
    pointers.set(e.pointerId,point(e));
    last=gesture();
    if(pointers.size>1) {dragging=true;cancelPress()}
    (e.target.closest('.graph-node')||viewport).setPointerCapture(e.pointerId);
  });
  viewport.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId,point(e));
    const next=gesture();
    if(!dragging && Math.hypot(next.x-last.x,next.y-last.y)<7) return;
    dragging=true;cancelPress();
    const camera=zoomGraph(graphCamera,graphCamera.z*next.d/last.d,last.x,last.y);
    graphCamera={x:camera.x+next.x-last.x,y:camera.y+next.y-last.y,z:camera.z};
    last=next;paint();
  });
  const release=e=>{
    if(e.type==='lostpointercapture' && e.target!==viewport && !e.target.matches('.graph-node')) return;
    if(!pointers.delete(e.pointerId)) return;
    if(pointers.size) last=gesture();
  };
  for(const type of ['pointerup','pointercancel','lostpointercapture']) viewport.addEventListener(type,release);
  viewport.addEventListener('click',e=>{
    if(dragging && e.detail){e.preventDefault();e.stopPropagation()}
  },true);
  viewport.addEventListener('wheel',e=>{
    e.preventDefault();finish();
    const {x,y}=point(e);
    graphCamera=zoomGraph(graphCamera,graphCamera.z*Math.exp(-e.deltaY*.0025),x,y);
    paint();
  },{passive:false});
  viewport.addEventListener('keydown',e=>{
    const delta={ArrowLeft:[48,0],ArrowRight:[-48,0],ArrowUp:[0,48],ArrowDown:[0,-48]}[e.key];
    if(!delta) return;
    e.preventDefault();finish();
    graphCamera={...graphCamera,x:graphCamera.x+delta[0],y:graphCamera.y+delta[1]};paint();
  });
}

function entryComments(item) {
  const count = worldNotes().filter(note=>noteEdges(note).includes(item.id)).length;
  return count ? noteCounter(item.id,count,'entry-comments','comment') : '';
}

function noteCounter(id,count,action='entry-comments',noun='note'){
  const label=`View ${count} ${noun}${count===1?'':'s'}`;
  return `<button type="button" class="icon-btn comment-count" data-action="${action}" data-id="${esc(id)}"
    aria-label="${label}" title="${label}">${ico('comments')}<span aria-hidden="true">${count}</span></button>`;
}

const debtTargets = () => isVykk(current()) ? (current().debts || []).map(debtNode) : [];
const noteTargets = () => [...allEntries(),...loreMaps,...relationshipTargets(),...debtTargets(),
  ...Object.entries(legacySubjects).map(([id,key])=>({id,name:worldById.get(key).name})),
  ...worldNotes().map(note=>({id:'note-'+note.id,name:note.title,type:'Note',links:note.links}))];
let draftLinks = new Set(), editingTarget;
function readLinks(data,self) {
  return noteTargets().filter(item=>item.id !== self && data.has('link-'+item.id)).map(item=>item.id);
}
function selectedLinks() {
  return noteTargets().filter(item=>draftLinks.has(item.id)).map(item=>`<input type="hidden" name="link-${esc(item.id)}" value="on">
    <button type="button" class="btn tiny" data-action="toggle-link" data-id="${esc(item.id)}" aria-label="Remove ${esc(item.name)}">${esc(item.name)} ${ico('x')}</button>`).join('');
}
const categoryNames = {'All types':'All',Place:'Places',Person:'People',Event:'Events',Organization:'Organizations',Info:'Info',Document:'Documents',Relationships:'Relationships',Map:'Maps',Note:'Notes'};
function noteLinks(note) {
  const ids = new Set(Array.isArray(note.links) ? note.links.map(id=>legacySubjects[id] || id) : []);
  return noteTargets().filter(item=>ids.has(item.id));
}

function noteRow(note) {
  return `<button class="ledger-row" data-action="world-note-open" data-id="${esc(note.id)}" aria-haspopup="dialog">
    <span class="ledger-person"><strong>${esc(note.title)}</strong>
    <span class="small muted">${noteLinks(note).map(item=>esc(item.name)).join(' · ')}</span></span>
    ${ico('chevron')}</button>`;
}

function filteredSubject() {
  if(!subjectFilter) return;
  if(subjectFilter.startsWith('ledger:') && isVykk(current())) return lookupWorld(subjectFilter.slice(7));
  return noteTargets().find(item=>item.id===subjectFilter);
}

let worldType = 'Place', worldEntry = '', worldQuery = '';
const subjectDescriptions = {
  'Osric Vane':'Lord Paramount of Aldermark',
  'Duke Baldric Ashgrove':'Figurehead of the dukes who opposed Vane',
  'Marshal Hadrian Crake':'Commander of the Ironsworn',
  'Prime Minister Edmund Hallam':'Compromise choice after the Harrowing',
  'Aurelio Lucente':'Inventor and head of House Lucente',
  'Ettore Garrone':'Manufacturer and head of House Garrone',
  'Lady Corinna Delcanto':'Head of House Delcanto, the Stage House',
  'Admiral Dario Alvarenga':'Explorer and head of House Alvarenga',
  'Thornby':'Place cited in an example surname',
  'Greywatch':'Border town near the Harrow',
  'Carrowgate':'Capital and foundry city',
  'Port Vendrel':'Capital of Vendrel',
  'The Long Quay':'Harbor district',
  'Free Row':'Independent merchants',
  'The Harrow':'Scar left by the Harrowfall'
};
function placeRegion(item) {
  const parent = item.type==='Place' && item.parent && lookupWorld(item.parent);
  return !item.edited && item.type === 'Place' && parent?.type === 'Place' ? parent : null;
}

function worldCard(item, matchedPlace) {
  const caption = item.edited ? item.body.replace(/@\[([^\]]+)\]/g,'$1').slice(0,85)+(item.body.length>85?'…':'') || playerCaption(item) : matchedPlace?.name || subjectDescriptions[item.name] ||
    (item.type === 'Event' ? item.heading : item.guide ? 'Regional guide' : item.type === 'Place' ? '' : item.group);
  return `<button class="ledger-row" data-action="lore-go" data-id="${esc(matchedPlace?.id || item.id)}">
    <span class="ledger-person"><strong>${esc(item.name)}</strong>
    ${caption ? `<span class="small muted">${esc(caption)}</span>` : ''}</span><span></span>${ico('chevron')}</button>`;
}
function linkedNoteButton(item) {
  const label = (item.type==='Debt'?'Add comment to debt with ':'Create note for ') + esc(item.name);
  return `<button type="button" class="icon-btn linked-note" aria-label="${label}" title="${label}" aria-haspopup="dialog" data-action="quick-note" data-link="${esc(item.id)}">${ico('comment-add')}</button>`;
}
// Passage keys follow the article structure, independent of search ranking.
let activePassage = '';
function lorePassages(item) {
  const rows = [];
  if (item.heading && ['Event','Document'].includes(item.type)) rows.push(['heading',item.heading,'']);
  item.body.split('\n\n').forEach((line,i)=>rows.push(['body-'+i,line,'']));
  item.guide?.topics.forEach(([topic,lines],i)=>{
    rows.push(['topic-'+i,topic,'']);
    lines.forEach((line,j)=>rows.push([i+'-'+j,line,topic]));
  });
  return rows;
}

function passageText(line,term,score,preview) {
  const lower = line.toLowerCase();
  const spans = [];
  for (let at=lower.indexOf(term); at>=0; at=lower.indexOf(term,at+term.length)) {
    spans.push([at,at+term.length]);
  }
  if (!spans.length) {
    for (const match of lower.matchAll(/[\p{L}\p{N}]+/gu)) {
      if (score.words.has(match[0])) spans.push([match.index,match.index+match[0].length]);
    }
  }
  if (!spans.length) return esc(line);
  const [start,end] = spans[0];
  let left = preview ? Math.max(0,start-52) : 0;
  let right = preview ? Math.min(line.length,Math.max(left+150,end+45)) : line.length;
  if (left) left = line.lastIndexOf(' ',left)+1;
  if (right < line.length) right = Math.max(end,line.lastIndexOf(' ',right));
  let html = left ? '…' : '';
  for (const [a,b] of spans) {
    if (b > right) break;
    html += esc(line.slice(left,a)) + '<mark class="place-match">' + esc(line.slice(a,b)) + '</mark>';
    left = b;
  }
  return html + esc(line.slice(left,right)) + (right < line.length ? '…' : '');
}

function passageResults(item,site,term,score,seen) {
  if (!term || site) return worldCard(item,site);
  const rows = ranked(lorePassages(item),([,line,topic])=>{
    const value = score('',line);
    if (value === 3) {
      const offset = line.toLowerCase().indexOf(term);
      return offset > 0 && /[\p{L}\p{N}]/u.test(line[offset-1]) ? 2 : 3;
    }
    if (value || !term.includes(' ')) return value;
    // Allow a qualifier such as "Vendrel" to come from the article title.
    const words = line.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    return words.some(w=>score.words.has(w)) && score('',line+' '+topic+' '+item.name);
  });
  if (!rows.length) return worldCard(item);
  // Person and topic pages quote their regional guide verbatim.
  const unique = rows.filter(([,line])=>!seen.has(line));
  if (!unique.length) return item.name.toLowerCase().includes(term) ? worldCard(item) : '';
  const shown = term.length < 3 ? unique.slice(0,1) : unique;
  for (const [,line] of shown) seen.add(line);
  return `<div class="passage-results">${item.parent ? `<small class="muted">${esc(item.group)}</small>` : ''}<strong>${esc(item.name)}</strong>
    ${shown.map(([key,line,topic])=>`
      <button data-action="lore-go" data-id="${esc(item.id)}" data-passage="${key}">
        <span>${topic ? `<small>${esc(topic)}</small>` : ''}${passageText(line,term,score,true)}</span>${ico('chevron')}
      </button>`).join('')}</div>`;
}

function worldArticle(entry) {
  const term = worldQuery.trim().toLowerCase();
  const score = term && activePassage && searchScore(term);
  let marked = false;
  function highlight(name) {
    const shortcut = marked ? '' : linkedNoteButton(entry);
    marked = true;
    return `<mark class="place-match">${esc(name)}</mark>${shortcut}`;
  }
  const region = placeRegion(entry);
  // Edited guides may no longer contain the passage for a local site.
  const inGuide = region && (entry.map || lorePassages(region).some(([,line])=>
    line.toLowerCase().includes(entry.name.toLowerCase())));
  const item = inGuide ? region : entry;
  const sites = item.type === 'Place' ? allEntries().filter(site=>site.type==='Place' && site.parent===item.id && !site.edited) : [];
  const topics = item.guide?.topics || [];
  const mapped = sites.filter(site=>site.map);
  // A local link points to the actual passage, so the guide only prints it once.
  function passage(line,key) {
    if (score && activePassage === key) {
      if (line.includes('@[')) return line.split(/(@\[[^\]\n]+\])/g).map((part,i)=>i%2 ?
        inlineMentions(part,item).replace('inline-mention','inline-mention place-match') : passageText(part,term,score,false)).join('');
      return passageText(line,term,score,false);
    }
    const text = inlineMentions(line,item);
    if (entry === item || entry.map || line.includes('@[')) return text;
    const start = line.toLowerCase().indexOf(entry.name.toLowerCase());
    if (start < 0) return text;
    const end = start + entry.name.length;
    return esc(line.slice(0,start)) + highlight(line.slice(start,end)) + esc(line.slice(end));
  }
  function topicLine(line,key) {
    const text=passage(line,key);
    if(item.edited) return '<p>'+text+'</p>';
    if(['The conquest.','The end.','The Ironsworn.'].includes(line)) return '<h4>'+text+'</h4>';
    const label=line.match(/^(?:[123]\. [^.]+\.|House [^:]+:|The [^:]{1,32}:|The Order\.|Naming\.|Places\.|Pressure:)/)?.[0];
    return '<p>'+(label && text.startsWith(esc(label)) ? '<strong>'+esc(label)+'</strong>'+text.slice(esc(label).length) : text)+'</p>';
  }
  const actions=`${entryConnections(entry,item!==entry)}
    <button class="icon-btn" data-action="entry-edit" data-id="${esc(item.id)}" aria-label="Edit entry">${ico('edit')}</button>
    ${linkedNoteButton(entry)}
    ${bookmarkButton(entry.id)}${debtCounter(entry.id)}
    <span id="entry-comments">${entryComments(entry)}</span>`;
  return `<button class="btn world-back" data-action="world-back">${ico('chevron')} ${worldQuery ? 'Search results' : categoryNames[item.type]}</button>
    <section class="card lore-chapter region-guide">
      <span class="small muted">${esc(item.group)}</span>
      <div class="world-title"><h2>${esc(item.name)}</h2></div>
      <div class="person-tools">${actions}</div>
      ${item!==entry ? `<button class="btn tiny" data-action="entry-edit" data-id="${esc(entry.id)}">${ico('edit')} Edit ${esc(entry.name)}</button>` : ''}
      ${item.heading && ['Event','Document'].includes(item.type) ? `<h3>${passage(item.heading,'heading')}</h3>` : ''}
      <p>${item.body.split('\n\n').map((line,i)=>passage(line,'body-'+i)).join('\n\n')}</p>
      ${topics.length ? `<nav class="place-jumps" aria-label="Jump to heading">
        ${topics.map(([title],i)=>`<button class="btn tiny" data-action="jump-heading" data-index="${i}">${esc(title)}</button>`).join('')}
      </nav>` : ''}
      ${mapped.length ? `<article class="region-topic"><h3>On the regional map</h3>
        <p>${mapped.map(site=>site.id === entry.id ? highlight(site.name) : esc(site.name)).join(' · ')}</p>
        <button class="btn" data-action="atlas-open" data-id="${mapped[0].map}">${ico('atlas')} Open map</button>
      </article>` : ''}
      ${(item.guide?.topics || []).map(([name,lines],i)=>`<article class="region-topic" id="topic-${i}" tabindex="-1">
        <h3>${passage(name,'topic-'+i)}</h3>${lines.map((line,j)=>topicLine(line,i+'-'+j)).join('')}</article>`).join('')}
      ${item.map ? `<button class="btn" data-action="atlas-open" data-id="${item.map}">Open map ${ico('atlas')}</button>` : ''}
    </section>`;
}
function worldDirectory(term,score,related) {
  const currentEntry = lookupWorld(worldEntry);
  if (currentEntry && !term) return worldArticle(currentEntry);
  const groups = new Map();
  const localMatches = new Map();
  const scores = new Map();
  if (term) for (const site of allEntries()) {
    const region = placeRegion(site);
    if (!region) continue;
    const value = score(site.name,subjectDescriptions[site.name] || '');
    if (value > (scores.get(region.id) || 0)) {
      scores.set(region.id,value);
      localMatches.set(region.id,site);
    }
  }
  const entries = allEntries().filter(item=>!placeRegion(item) && (term || item.type === worldType));
  const results = !term ? entries : ranked(entries,item=>{
    const value = score(item.name,[item.personal ? '' : subjectDescriptions[item.name],item.group,item.heading,item.body,item.intro,item.guide?.name,
      ...(item.guide?.topics.flat(2) || [])].join(' '));
    const local = scores.get(item.id) || 0;
    if (value > local) localMatches.delete(item.id);
    scores.set(item.id,Math.max(value,local));
    return scores.get(item.id);
  });
  const seen = new Set();
  for (const item of results) {
    const card = passageResults(item,localMatches.get(item.id),term,score,item.personal ? new Set() : seen);
    if (!card) continue;
    if (term && scores.get(item.id) < 1) {
      related.push(card);
      continue;
    }
    const group = term ? categoryNames[item.type] : item.group;
    if (!groups.has(group)) groups.set(group,[]);
    groups.get(group).push({card,intro:item.intro});
  }
  return (term ? '' : `<div class="region-picker world-types" role="group" aria-label="Browse the world">
      ${loreTypes.map(type=>`<button data-action="world-type" data-type="${type}" aria-pressed="${worldType === type}">${categoryNames[type]}</button>`).join('')}
    </div>`) + playerLast(groups).map(([group,items])=>`<section class="group-list world-group">
      <h2>${esc(group)}</h2>${!term && items[0].intro ? `<p class="muted">${esc(items[0].intro)}</p>` : ''}
      ${items.map(item=>item.card).join('')}</section>`).join('');
}
function campaignResults(query) {
  const section = selectedSection.encyclopedia;
  const term = query.trim().toLowerCase();
  const score = searchScore(term);
  const show = key => section !== 'notes' && (term || section === key);
  const result = [];
  if (section === 'notes') {
    const person = filteredSubject();
    if (person) result.push(`<button type="button" class="btn person-filter" data-action="clear-person-filter" aria-label="Clear filter for ${esc(person.name)}">
      ${ico('user')} <span>${esc(person.name)}</span> ${ico('x')}</button>`);
    const history=person && subjectFilter.startsWith('ledger:');
    const source=history ? personNotes(person,current().debts.filter(d=>d.personId===person.id)) : worldNotes();
    const notes = ranked(source,note=>{
      if (person && !history && !noteEdges(note).includes(person.id)) return false;
      const links = noteLinks({...note,links:noteEdges(note)});
      const included = noteFilter === 'All types' || links.some(item=>item.type === (noteFilter === 'Relationships' ? 'Relationship' : noteFilter));
      return included && score(note.title,[note.body,...links.map(item=>item.name)].join(' '));
    });
    result.push(`<section class="group-list">
      <div class="flex-spread"><strong>My notes · ${notes.length}</strong><button class="btn" data-action="world-note-edit">${ico('plus')} Add note</button></div>
      ${notes.map(note=>noteRow(note)).join('') || (term || noteFilter !== 'All types' ? '<div class="empty">No matching notes.</div>' : person ? '<div class="empty">No linked notes yet. Add a note to link it here.</div>' : '<div class="empty">Save a note for this character and link it to the world.</div>')}
    </section>`);
  }
  const related = [];
  if (show('maps')) for (const map of ranked(loreMaps,map=>score(map.name,map.caption || ''))) {
    const destination = score(map.name,map.caption || '') < 1 ? related : result;
    destination.push(`<section class="card lore-map" id="lore-${map.id}">
      <button data-action="atlas-open" data-id="${map.key}" aria-haspopup="dialog">
        <img src="./atlas/${map.key}.webp" alt=""><strong>${esc(map.name)} ${ico('chevron')}</strong>
      </button>${linkedNoteButton(map)}<div class="person-tools">${entryComments(map)}</div><p class="small muted">${esc(map.caption)}</p></section>`);
  }
  if (section === 'notes' && current().notes && !filteredSubject() && !term && noteFilter === 'All types') result.push(infoCard('Earlier notes', '<textarea aria-label="Earlier notes" data-bind="notes">'+esc(current().notes)+'</textarea>'));
  if (show('world')) {
    const directory = worldDirectory(term,score,related);
    if (directory) result.unshift(directory);
    if (related.length) result.push(`<section class="group-list world-group"><h2>Related results</h2>${related.join('')}</section>`);
  }
  return result.join('') || '<div class="empty">No matches. Try another name or place.</div>';
}

function noteFilterMenu() {
  const label = type => type === 'All types' ? 'All notes' : categoryNames[type];
  return `<summary aria-label="Filter notes, ${label(noteFilter)}"><span>${label(noteFilter)}</span>${ico('chevron')}</summary>
    <div class="note-options" role="group" aria-label="Filter notes by linked category">
      ${Object.keys(categoryNames).map(type=>`<button type="button" data-action="choose-note-filter" data-type="${type}" aria-pressed="${type === noteFilter}">
        ${label(type)}${type === noteFilter ? ico('check') : ''}
      </button>`).join('')}
    </div>`;
}

function renderEncyclopedia() {
  return `<div class="encyclopedia">
    <div class="lore-search-row">
      <input class="input" type="search" id="lore-search" aria-label="Search" placeholder="${selectedSection.encyclopedia === 'notes' ? 'Search notes' : 'Search the world'}">
      ${selectedSection.encyclopedia === 'world' ? `<button class="btn" data-action="entry-edit" aria-haspopup="dialog">${ico('plus')} Add entry</button>` : ''}
      ${selectedSection.encyclopedia === 'notes' ? `<details id="note-filter">${noteFilterMenu()}</details>` : ''}
    </div>
    <div class="block-stack" id="lore-results">${campaignResults('')}</div>
    ${workspaceNav('encyclopedia')}
  </div>`;
}

function visitLore(id,passageKey = '') {
  activePassage = passageKey;
  if (id.startsWith('debt-') && isVykk(current())) return debtDetails({dataset:{id:id.slice(5)}});
  if (id.startsWith('note-')) return worldNoteDialog({dataset:{id:id.slice(5),action:'world-note-open'}});
  const index = current().relationships.findIndex(r=>'rel-'+r.id === id);
  if (index >= 0) return relationshipDetails({dataset:{index}});
  const map = loreMaps.find(item=>item.id === id);
  if (map) return openAtlas({dataset:{id:map.key}});
  const item = lookupWorld(legacySubjects[id] || id);
  if (!item) return;
  if (screen !== 'encyclopedia' || selectedSection.encyclopedia === 'notes') worldQuery = '';
  closeModal();
  worldType = item.type;
  worldEntry = item.id;
  screen = 'encyclopedia';
  selectedSection.encyclopedia = 'world';
  render();
  const match = document.querySelector('.region-guide .place-match');
  if (match) match.scrollIntoView({block:'center',behavior:'instant'});
  else window.scrollTo({top:0,behavior:'instant'});
}

function worldNoteDialog(button) {
  const {action,id} = button.dataset;
  const note = worldNotes().find(n=>n.id === id);
  if (id && !note) return;
  if (button.closest && !button.closest('#modal')) castTrigger = button;
  if (action === 'world-note-open') {
    modal(note.title,`<div class="block-stack">
      <div class="person-tools">
        ${entryConnections({...note,type:'Note',id:'note-'+id})}
        ${contactIcon('world-note-edit',id,'edit','Edit note')}
        ${bookmarkButton('note-'+id)}
        ${entryComments({id:'note-'+id})}
      </div>
      <div class="record-details">${inlineMentions(note.body,note)}</div>
    </div>`);
    return;
  }
  editingTarget = 'note-'+id;
  mentionState=null;
  mentionRefs=new Map((note?.refs || []).map(ref=>[ref.label,ref.id]));
  const inNotes = screen === 'encyclopedia' && selectedSection.encyclopedia === 'notes';
  const person = inNotes && filteredSubject();
  draftLinks = new Set(note ? noteLinks(note).map(item=>legacySubjects[item.id] || item.id) : person ? [person.id] : []);
  const target = button.dataset.link && noteTargets().find(item=>item.id === button.dataset.link);
  if (target && !note) draftLinks.add(target.id);
  // Older notes stored selected connections as inline tokens. Keep prose names
  // and show standalone tags only in the connection controls.
  const body=(note?.body || '').split('\n').map(line=>{
    const token=/@\[([^\]\n]+)\]/g;
    const rest=line.replace(token,(tag,label)=>mentionRefs.has(label) ? '' : tag);
    if(rest!==line && !rest.trim()) return '';
    return line.replace(token,(tag,label)=>mentionRefs.has(label) ? label : tag);
  }).join('\n');
  const commenting = !note && (target || person);
  modal(note ? 'Edit note' : commenting ? 'Add comment' : 'Add note',`<form id="world-note-form" data-id="${esc(id)}">
    <div class="block-stack">
      <label><span class="field-label">${commenting ? 'Title (optional)' : 'Name or title'}</span><input class="input" ${commenting ? '' : 'required'} name="title" maxlength="120" value="${esc(note?.title)}"></label>
      <div><label for="note-body" class="field-label">${commenting ? 'Comment' : 'Notes'}</label>
        <div id="lore-selection" aria-live="polite">${selectedLinks()}</div>
        <textarea id="note-body" rows="7" name="body" maxlength="12000" aria-autocomplete="list" aria-controls="mentions" placeholder="Type @ to link a name or topic">${esc(body)}</textarea>
        <div id="mentions" role="listbox" aria-label="Link suggestions" hidden></div>
        <small class="muted">Type @ to connect without adding text, @person for people or @rel for relationships.</small>
      </div>
    </div>
    <div class="modal-actions">
      ${note ? `<button class="btn danger" type="button" data-action="world-note-delete" data-id="${esc(id)}">Delete</button>` : ''}
      <button type="button" class="btn" data-action="close-modal">Cancel</button>
      <button class="btn primary" type="submit">${commenting ? 'Save comment' : 'Save note'}</button></div>
  </form>`,'note-editor');
}

function storeWorldNotes(notes) {
  current().worldNotes = notes;
  save();
  closeModal();
  if(screen==='ledger') render();
  if (screen !== 'encyclopedia') return;
  if (selectedSection.encyclopedia !== 'notes') {
    const item = lookupWorld(worldEntry);
    const comments = document.getElementById('entry-comments');
    if (item && comments) comments.innerHTML = entryComments(item);
    return;
  }
  const results = document.getElementById('lore-results');
  results.innerHTML = campaignResults(document.getElementById('lore-search').value || '');
}

function openAtlas(button, expand = false) {
  const map = campaignMaps.find(([id]) => id === button.dataset.id);
  if (!map) return;
  const [id,title,caption,orientation] = map;
  if (!expand) castTrigger = button;
  const mobile = window.matchMedia('(pointer:coarse), (max-width:720px)').matches;
  if (mobile && !expand) {
    modal(title, `<p class="small muted">${esc(caption)}</p>
      <button type="button" class="atlas-preview" data-action="atlas-expand" data-id="${id}" aria-label="Open ${esc(title)} fullscreen">
        <img src="./atlas/${id}.webp" alt="${esc(title)}">
        <span>Tap map for fullscreen</span>
      </button>`, 'atlas-preview');
    return;
  }
  modal(title, `<p class="small muted">${esc(caption)}</p>
    <div class="atlas-scroll" data-orientation="${orientation}"><button type="button" data-action="atlas-zoom" aria-pressed="false" aria-label="Zoom map">
      <img src="./atlas/${id}.webp" alt="${esc(title)}">
    </button></div><p class="small muted">Tap to zoom. Drag to explore.</p>`, 'atlas');
  const viewer = document.getElementById('modal-scrim');
  if (expand && mobile && viewer.requestFullscreen) {
    viewer.requestFullscreen().then(()=>{
      if (document.fullscreenElement === viewer) return window.screen?.orientation?.lock?.(orientation);
    }).catch(()=>{}); // CSS fits and rotates the map when the browser denies either request.
  }
}

function activeBonds(c) {
  const rows = relationshipBonds.map(bond=>{
    const names = c.relationships.filter(rel=>rel.bondId === bond.id).map(rel=>rel.name);
    if (!names.length) return '';
    return `<button class="ledger-row" data-action="reference-open" data-id="${bond.id}">
      <span class="ledger-person"><strong>${esc(bond.name)}</strong>
        <span class="small muted">${esc(names.join(' · '))}</span></span>
      <span></span>${ico('chevron')}</button>`;
  }).join('');
  return infoCard('Bonds', `<div class="group-list">${rows || '<div class="empty">No active bonds. Choose a bond when adding or editing a relationship.</div>'}</div>`);
}

function renderNotes() {
  const c = current(), section = selectedSection.notes;
  const panels = {struggle: () => journalStruggle(c), relationships: () => infoCard('Relationships',`<div class="group-list">${c.relationships.length?c.relationships.map(relationshipCard).join(''):'<div class="empty">No relationships yet. Add another player character here.</div>'}</div><button class="btn" style="margin-top:13px" data-action="relationship-new">${ico('plus')} Add relationship</button>`) + activeBonds(c)};
  return '<div class="journal-layout">' + workspacePanel('notes', section, panels[section]()) + '</div>' + workspaceNav('notes');
}
function treasureMarks(c) {
  const tier = wealthTiers.find(entry => entry.name === c.wealth) || wealthTiers[1];
  const marks = Number(c.treasure);
  return clamp(tier.start + (Number.isSafeInteger(marks) ? Math.max(0, marks) : 0), 0, maxTreasureMarks);
}

function treasureTier(marks) {
  return wealthTiers.findLast(entry => marks >= entry.start);
}

function applyTreasureMarks(c, marks) {
  const tier = treasureTier(marks);
  c.wealth = tier.name;
  c.treasure = marks - tier.start;
}

function changeTreasure(trigger) {
  if (screen !== 'equipment' || selectedSection.equipment !== 'treasure') return;
  const delta = Number(trigger.dataset.delta);
  if (delta !== -1 && delta !== 1) return;
  const c = currentCharacter();
  const before = treasureMarks(c), after = clamp(before + delta, 0, maxTreasureMarks);
  if (before === after) return;
  applyTreasureMarks(c, after);
  save();
  render();
  const selector = `[data-action="treasure-step"][data-delta="${delta}"]:not(:disabled)`;
  (document.querySelector(selector) || document.querySelector('.treasure-actions button:not(:disabled)'))
    ?.focus({preventScroll: true});
  toast(treasureTier(before) === treasureTier(after) ? (delta > 0 ? '1 Treasure marked.' : '1 Treasure removed.') : `Wealth: ${c.wealth}.`);
}

function treasureTrackCard(c) {
  const marks = treasureMarks(c), currentTier = treasureTier(marks);
  const nextTier = wealthTiers[wealthTiers.indexOf(currentTier) + 1];
  const summary = nextTier
    ? `${marks - currentTier.start} of ${currentTier.boxes} marks toward ${nextTier.name}`
    : 'Highest Wealth tier reached';
  return `<section class="card" aria-label="Treasure Track"><div class="block-stack treasure-track">
    <div class="treasure-summary">
      <div class="treasure-standing"><span class="field-label">Current Wealth</span><strong>${currentTier.name}</strong>
        <span class="small muted">${summary}</span><progress class="xp-progress" max="${currentTier.boxes || 1}" value="${currentTier.boxes ? marks-currentTier.start : 1}" aria-label="Progress to next Wealth tier"></progress></div>
      <div class="treasure-actions">
        <button class="btn" type="button" data-action="treasure-step" data-delta="-1" aria-label="Remove one Treasure" ${marks === 0 ? 'disabled' : ''}>−1 Spend</button>
        <button class="btn primary" type="button" data-action="treasure-step" data-delta="1" aria-label="Mark one Treasure" ${marks === maxTreasureMarks ? 'disabled' : ''}>+1 Gain</button>
      </div>
    </div>
    <ul class="treasure-tiers">${wealthTiers.map(tier => {
      const filled = clamp(marks - tier.start, 0, tier.boxes);
      const active = tier === currentTier;
      return `<li class="treasure-tier${active ? ' current' : ''}" ${active ? 'aria-current="step"' : ''}>
        <div class="treasure-tier-label"><strong>${tier.name}</strong>${active ? pill('Current', 'accent') : ''}
          ${tier.boxes ? `<span class="micro muted treasure-count" aria-label="${filled} of ${tier.boxes} boxes marked">${filled}/${tier.boxes}</span>` : ''}</div>
        ${tier.boxes ? `<div class="treasure-boxes" aria-hidden="true">${Array.from({length: tier.boxes}, (_, i) =>
          `<span class="treasure-box${i < filled ? ' filled' : ''}">${i < filled ? ico('check') : ''}</span>`).join('')}</div>` : ''}
      </li>`;
    }).join('')}</ul>
    <p class="footnote treasure-help">${c.alwyn ? 'One track shared by Alwyn’s three ages. ' : ''}Fill a tier to advance. Spending moves you back one mark.
      <button class="btn tiny ghost" type="button" data-action="reference-open" data-id="rules-wealth" aria-haspopup="dialog">Wealth rules</button></p>
  </div></section>`;
}

function renderEquipment() {
  const section = selectedSection.equipment, c = currentCharacter();
  return '<div class="equipment-layout">' +
    workspacePanel('equipment', section, section === 'treasure' ? treasureTrackCard(c) : inventoryCard(c)) + '</div>' + workspaceNav('equipment');
}
const palettes = ['Arcanum', 'Cobalt', 'Evergreen', 'Parchment'];
function themePicker() {
  const {theme, palette} = document.documentElement.dataset;
  return infoCard('Color themes', ['light','dark'].map(mode => `<fieldset class="palette-group">
    <legend>${mode === 'light' ? 'Light' : 'Dark'}</legend>
    <div class="palette-grid">${palettes.map(name => {
      const selected = theme === mode && palette === name;
      return `<button type="button" data-action="theme" data-theme="${mode}" data-palette="${name}"
        aria-pressed="${selected}" class="palette-choice" aria-label="${name} ${mode}">
        <span class="palette-sample" aria-hidden="true"><i></i><i></i><i></i></span>
        <span>${name}</span>${selected ? '<b aria-hidden="true">✓</b>' : ''}
      </button>`;
    }).join('')}</div>
  </fieldset>`).join(''));
}

function renderSaves(){const c=current();return `<div class="cols-2"><div class="block-stack">${driveSync?.configured ? infoCard('Google Drive', `<div class="group-list"><p class="para small">Sync your characters in the Drive folder you choose. <a href="./privacy.html" target="_blank" rel="noopener">Privacy</a></p><p id="drive-status" class="para small" role="status">${esc(driveSync.status())}</p><button id="drive-button" class="btn btn-wide" data-action="drive-sync" ${driveSync.disabled()?'disabled':''}>${esc(driveSync.button())}</button><div id="drive-disconnect-row" ${db.drive?'':'hidden'}><button id="drive-disconnect" class="btn btn-wide" data-action="drive-disconnect" ${driveSync.disabled()?'disabled':''}>Disconnect this device</button></div></div>`) : ''}
${infoCard('Export & restore',`<div class="alert info" style="margin-bottom:17px">Your edits are saved automatically <strong>in this browser</strong>. Export a backup to keep a separate copy or move your characters to another device.</div><div class="group-list"><button class="btn btn-wide primary" data-action="export">${ico('download')} Export ALL characters · JSON</button><button class="btn btn-wide" data-action="import">${ico('upload')} Import a JSON backup</button><button class="btn btn-wide" data-action="export-character">${ico('download')} Export current character only</button><button class="btn btn-wide" data-action="print">${ico('printer')} Print character sheet</button></div><p class="footnote" style="margin-top:14px">Import adds characters from a saved backup without overwriting existing ones. Backups include stats, notes, spells, and portrait data. Keep a copy somewhere you control (e.g., Files, Google Drive, or another cloud folder).</p>`)}
</div><div class="block-stack">${themePicker()}${infoCard('App information',`<div class="group-list"><div class="group-item rule-source"><strong>Dungeon World 2 Beta v3</strong>
  <div class="flex-row">
    <a class="btn" href="https://docs.google.com/document/d/1Ms_krL3hlHy3ySCdtUOc4j4nYnaxxDwbmqqQHY2t6a0/view" target="_blank" rel="noopener noreferrer">Read rules</a>
    <a class="btn" href="https://docs.google.com/document/d/1Ms_krL3hlHy3ySCdtUOc4j4nYnaxxDwbmqqQHY2t6a0/export?format=docx" target="_blank" rel="noopener noreferrer">Word (.docx)</a>
  </div></div><div class="group-item"><span>Storage</span>${pill(volatile?'Needs backup':'Local browser','accent')}</div></div><p class="footnote" style="margin-top:13px">Built from your DW2 Beta v3 Character Keeper export. Game rules by Helena Real and Spencer Moore. This is an unofficial character tool. Spell examples are proposals requiring GM approval. For offline phone installation, use the hosted PWA version over HTTPS; a downloaded local HTML file may have different browser storage behavior.</p>`)}
</div></div>`;}
function modal(title, content, view = '') {
  const dialog = document.getElementById('modal');
  dialog.dataset.view = view;
  document.getElementById('modal-roll-open').hidden = true;
  document.getElementById('modal-relationship-edit').hidden = true;
  document.getElementById('modal-title').textContent = title;
  cancelPress();
  document.getElementById('modal-content').innerHTML = content;
  document.getElementById('modal-scrim').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  dialog.scrollTop = 0;
  document.getElementById('modal-content').scrollTop = 0;
}

function showModalRollButton(action, id, label) {
  const button = document.getElementById('modal-roll-open');
  button.dataset.action = action;
  button.dataset.id = id;
  button.ariaLabel = label;
  button.title = label;
  button.hidden = false;
}

function closeModal() {
  cancelPress();
  graphLayout=null;graphCamera=null;graphTrail=[];
  mentionState=null;
  if (document.fullscreenElement === document.getElementById('modal-scrim')) {
    document.exitFullscreen().catch(()=>{});
  }
  if (libraryReturn) {
    const {id, action, scrollTop} = libraryReturn;
    libraryReturn = undefined;
    castTrigger = undefined;
    showSpellLibrary();
    document.getElementById('modal').scrollTop = scrollTop;
    [...document.querySelectorAll('#spell-library [data-action]')]
      .find(button => button.dataset.id === id && button.dataset.action === action)?.focus({preventScroll: true});
    return;
  }
  document.getElementById('modal-scrim').classList.add('hidden');
  document.getElementById('modal').dataset.view = '';
  document.body.style.overflow = '';
  const returnFocus = libraryTrigger && !libraryTrigger.isConnected
    ? document.querySelector('[data-action="spell-library"]') : libraryTrigger || castTrigger;
  returnFocus?.focus?.();
  libraryTrigger = castTrigger = undefined;
}
function opts(arr,value){return arr.map(x=>`<option value="${esc(x)}" ${x===value?'selected':''}>${esc(x)}</option>`).join('')}

function canCastSpell(c, spell) {
  return availableVerbs(c).includes(spell.verb) && availableSubs(c).includes(spell.sub);
}

function spellCategory(spell) {
  const category = spell.category === 'Damage' ? 'Attack' : spell.category;
  return spellCategories.includes(category) ? category : 'Other';
}

function spellCards(c) {
  const verbs = availableVerbs(c);
  const substances = availableSubs(c);
  const cards = [];
  for (const spell of c.spells) {
    const category = spellCategory(spell);
    if (magicFilter !== 'All' && magicFilter !== category) continue;
    const available = verbs.includes(spell.verb) && substances.includes(spell.sub);
    if (hideUnavailable && !available) continue;
    const damage = parseDamageFormula(spell.damage);
    cards.push(`<article class="spell-card ${available ? '' : 'unavailable'}">
      <div class="spell-head"><div>
        <h3><button class="spell-open-link" data-action="spell-open" data-id="${esc(spell.id)}"
          aria-label="View ${esc(spell.name)}" aria-haspopup="dialog">${esc(spell.name)}</button></h3>
        <div class="spell-meta">${pill(category, 'accent')}${pill('MAG ' + (spell.mag === '?' ? 'GM' : spell.mag))}
          ${damage ? pill(damage.formula + ' damage') : ''}
          ${available ? pill('Available', 'mint') : pill('School unavailable', 'amber')}</div>
      </div><button class="icon-btn" data-action="spell-edit" data-id="${esc(spell.id)}"
        aria-label="Edit ${esc(spell.name)}">${ico('edit')}</button></div>
      <div class="spell-formula">${esc(spell.verb)} + ${esc(spell.sub)}</div>
      <p>${esc(spell.effect)}</p>${spell.note ? `<div class="micro subtle">${esc(spell.note)}</div>` : ''}
    </article>`);
  }
  return cards.join('') || '<div class="empty spell-list-empty">No spells match these filters.</div>';
}

function renderSpellList(c) {
  return `<div class="spell-filters">
    <div class="tabset spell-category-tabs" aria-label="Spell categories">${['All', ...spellCategories].map(category =>
      `<button class="tab ${magicFilter === category ? 'active' : ''}" aria-pressed="${magicFilter === category}"
        data-action="magic-filter" data-filter="${category}">${category}</button>`).join('')}</div>
    <label class="spell-availability"><input type="checkbox" data-hide-unavailable ${hideUnavailable ? 'checked' : ''}>
      Hide unavailable spells</label>
  </div><div class="spell-grid" data-spell-cards>${spellCards(c)}</div>`;
}

function refreshSpellLists() {
  const cards = spellCards(current());
  document.querySelectorAll('[data-spell-cards]').forEach(list => { list.innerHTML = cards; });
  document.querySelectorAll('[data-hide-unavailable]').forEach(input => { input.checked = hideUnavailable; });
  document.querySelectorAll('[data-action="magic-filter"]').forEach(button => {
    const selected = button.dataset.filter === magicFilter;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
}

function showSpellLibrary(trigger) {
  if (trigger) libraryTrigger = trigger;
  modal('Full spellbook', `<div id="spell-library">${renderSpellList(current())}</div>`, 'spell-library');
  document.getElementById('modal-close').focus?.({preventScroll: true});
}

function rememberLibrary(trigger) {
  if (trigger?.closest?.('#spell-library')) {
    libraryReturn = {id: trigger.dataset.id, action: trigger.dataset.action, scrollTop: document.getElementById('modal').scrollTop};
  }
}

function rollDice(count, sides) {
  return Array.from({length: count}, () => Math.floor(Math.random() * sides) + 1);
}

function parseDamageFormula(value) {
  const match = /^(\d{0,2})d(\d{1,3})([+-]\d{1,2})?$/i.exec(String(value ?? '').replace(/\s+/g, ''));
  if (!match) return null;
  const count = Number(match[1] || '1');
  const sides = Number(match[2]);
  const modifier = Number(match[3] || '0');
  if (count < 1 || count > 20 || sides < 2 || sides > 100) return null;
  return {count, sides, modifier, formula: `${count}d${sides}${modifier ? fmtSign(modifier) : ''}`};
}

const damageModes = [
  ['normal', 'Normal'],
  ['higher', 'Roll twice, keep higher'],
  ['lower', 'Roll twice, keep lower'],
  ['minimum', 'Minimum'],
  ['maximum', 'Maximum'],
];

function damageRoll({count, sides, modifier, formula}, mode) {
  const pool = () => {
    const dice = mode === 'minimum' || mode === 'maximum'
      ? Array(count).fill(mode === 'minimum' ? 1 : sides) : rollDice(count, sides);
    return {dice, total: Math.max(0, dice.reduce((sum, die) => sum + die, modifier))};
  };
  const first = pool();
  const second = mode === 'higher' || mode === 'lower' ? pool() : null;
  const chooseSecond = second && (mode === 'higher' ? second.total > first.total : second.total < first.total);
  const kept=chooseSecond ? second : first, dropped=chooseSecond ? first : second;
  return {formula, modifier, mode, kept, dropped};
}

function damageResultContent(result, formula) {
  if (!result) return diceResultContent(null, formula);
  const {kept, dropped, mode, modifier} = result;
  const modeLabel = damageModes.find(([value]) => value === mode)[1];
  const details = [result.formula, mode !== 'normal' && modeLabel,
    dropped && `Dropped ${dropped.total} (${dropped.dice.join(' + ')}${modifier ? ' ' + fmtSign(modifier) : ''})`];
  return diceResultContent({...kept, mod: modifier}, details.filter(Boolean).join(' · '));
}

function damageRoller(id, {formula = '', mode = 'normal'} = {}, spellId = '') {
  return `<form id="${id}" class="damage-roller" data-damage-form data-spell-id="${esc(spellId || '')}">
    ${spellId ? diceResultPanel(id + '-result', damageResultContent(null, formula || '1d6')) : ''}
    ${damageDiceControls('formula', formula)}
    ${rollSelect('Damage roll', 'name="mode"', damageModes.map(([value, label]) => diceOption(value, mode, label)).join(''))}
    <button class="btn primary" type="submit" data-roll-charge title="Hold for more momentum">${ico('dice')} Roll damage</button>
  </form>`;
}

function updateDamagePreview(form, formula) {
  pendingRolls.delete(form);
  document.getElementById(form.id + '-result').innerHTML = diceResultContent(null, formula);
}

function rollDamage(form) {
  const data = new FormData(form);
  const formula = parseDamageFormula(data.get('formula'));
  const mode = data.get('mode');
  const output = document.getElementById(form.id + '-result');
  if (!formula || !damageModes.some(([value]) => value === mode)) {
    output.textContent = 'Choose the damage dice and roll mode.';
    return;
  }
  if (formula.count > diceCountMax || formula.modifier < diceBonusMin || formula.modifier > diceBonusMax) {
    output.textContent = 'Choose up to 5 dice and a bonus from −1 to +5.';
    return;
  }
  const result = damageRoll(formula, mode);
  const spell = current().spells.find(spell => spell.id === form.dataset?.spellId);
  if (spell && spell.damage !== formula.formula) { spell.damage = formula.formula; save(); }
  revealRoll(form, damageDice(result, formula), () => {
    output.innerHTML = damageResultContent(result, formula.formula);
    document.getElementById('modal-content').scrollTop = 0;
  });
}

const spellcastingStat = c => ['Cleric', 'Druid'].includes(c.className) ? 'WIS' : 'INT';

function moveRollSpec(c, stat, extra, mag, flat = 0) {
  const modifier = stat ? effectiveStat(c, stat) : flat;
  const condition = CONDITIONS.find(entry => entry.stat === stat && c.conditions[entry.name] !== 'clear');
  const atLimit = mag !== null && mag === modifier;
  const tooHigh = mag !== null && mag > modifier;
  const balance = (extra === 'advantage' ? 1 : extra === 'disadvantage' ? -1 : 0)
    - Number(atLimit) - Number(Boolean(condition));
  const mode = balance > 0 ? 'advantage' : balance < 0 ? 'disadvantage' : 'normal';
  return {stat, modifier, condition, atLimit, tooHigh, mode};
}

function resolveMoveRoll({modifier, mode}) {
  const dice = rollDice(mode === 'normal' ? 2 : 3, 6);
  const omitted = mode === 'normal' ? null : dice.indexOf(mode === 'advantage' ? Math.min(...dice) : Math.max(...dice));
  const total = dice.reduce((sum, die, i) => i === omitted ? sum : sum + die, modifier);
  return {dice, omitted, mod: modifier, total, outcome:total >= 10 ? 'hit' : total >= 7 ? 'partial' : 'miss'};
}

function rolledDice({dice, omitted, mod}) {
  return `<div class="rolling-number">${dice.map((die, i) =>
    `<div class="roll-die" ${omitted === i ? `aria-label="Discarded die: ${die}" style="opacity:.35;text-decoration:line-through"` : ''}>${die}</div>`).join('')}
    <span class="muted">${fmtSign(mod)}</span></div>`;
}

function diceResultPanel(id, content) {
  return `<div id="${id}" class="dice-area dice-result-panel" role="status">${content}</div>`;
}

function diceResultContent(result, formula, spec = {}) {
  return `${result ? `<strong class="dice-result">${result.total}</strong>${rolledDice(result)}` : ''}
    <div class="dice-minor"${result?.outcome ? ` data-outcome="${result.outcome}"` : ''}>${esc(formula)}${rollIndicator(spec)}</div>`;
}

function castCheck(c, spell, magnitude, extra) {
  const mag = /^\d+$/.test(String(magnitude ?? '')) ? Number(magnitude) : null;
  const spec = moveRollSpec(c, spellcastingStat(c), extra, mag);
  const problem = !canCastSpell(c, spell) ? 'This spell needs a verb and substance from currently available schools.'
    : mag === null ? 'Choose the MAG approved by your GM.'
    : spec.tooHigh ? `MAG exceeds your ${spec.stat}. Use a ritual or ask your GM about a lower-MAG effect.` : '';
  return {...spec, problem};
}

function castSummary({mode, modifier, condition, atLimit, problem, stat}) {
  if (problem) return `<p class="alert">${esc(problem)}</p>`;
  if (mode === 'disadvantage') return '';
  const canceled = condition || atLimit;
  return `<div class="flex-row">${pill(mode === 'normal' ? 'Normal cast' : 'Advantage cast','mint')}
    <span class="small muted">${canceled ? 'Advantage cancels disadvantage' : 'Cast a Spell · '+stat+' '+fmtSign(modifier)}</span></div>`;
}

function openSpellDetails(id, trigger) {
  const c = current();
  const spell = c.spells.find(entry => entry.id === id);
  if (!spell) return;
  rememberLibrary(trigger);
  castTrigger = trigger;
  const damage = spellDamageFormula(spell);
  modal(spell.name, `<div class="reference-dialog">
    <div class="pillbar">
      ${pill(spellCategory(spell), 'accent')}${pill('MAG ' + (spell.mag === '?' ? 'GM' : spell.mag))}
      ${damage ? pill(damage + ' damage') : ''}
      ${canCastSpell(c, spell) ? pill('Available', 'mint') : pill('School unavailable', 'amber')}
    </div>
    <p class="small muted">${esc(spell.verb)} + ${esc(spell.sub)}</p>
    <div class="reference-body spell-description"><p>${esc(spell.effect)}</p>
      ${spell.note ? `<p class="muted">${esc(spell.note)}</p>` : ''}
    </div>
  </div>`, 'spell-details');
  showModalRollButton('spell-roll-open', id, 'Roll for this spell');
  document.getElementById('modal-close').focus?.({preventScroll: true});
}

const rollerModes = {
  'spell-roll': {label: 'Spell roll modes', tabs: [['cast', 'Cast spell'], ['damage', 'Damage']]},
};

function renderRollerTabs(view) {
  const {label, tabs} = rollerModes[view];
  return `<nav class="roller-nav" aria-label="${label}">
    ${tabs.map(([key, title], index) => `<button type="button" id="${view}-tab-${key}"
      data-action="roller-tab" data-tab="${key}" aria-controls="${view}-panel-${key}"
      aria-pressed="${index === 0}">${title}</button>`).join('')}
  </nav>`;
}

function openSpellRoller(id) {
  const c = current();
  const spell = c.spells.find(entry => entry.id === id);
  if (!spell) return;
  const mag = spell.mag === '5+' ? '5' : /^\d+$/.test(String(spell.mag)) ? spell.mag : '';
  const check = castCheck(c, spell, mag, 'normal');
  const hasDamage = spellCategory(spell) === 'Attack' || parseDamageFormula(spell.damage);
  libraryReturn = undefined;
  const tabs = hasDamage ? renderRollerTabs('spell-roll') : '';
  modal(`Roll ${spell.name}`, `${tabs}<section id="spell-roll-panel-cast">
  <form id="spell-cast-form" data-id="${esc(spell.id)}" class="reference-roll-form">
    ${diceResultPanel('cast-result', check.problem ? '' : diceResultContent(null, referenceRollCaption(check), check))}
    <div class="field-grid">
      ${magnitudeSelect('id="cast-magnitude" name="mag"', mag)}
      ${rollModifierSelect('name="extra"')}
    </div>
    <div id="cast-summary" role="status">${castSummary(check)}</div>
    <button type="submit" data-roll-charge title="Hold for more momentum" class="btn primary btn-wide" id="cast-roll" ${check.problem ? 'disabled' : ''}>${ico('dice')} Roll cast</button>
    <div id="cast-outcome" class="reference-body" aria-live="polite" hidden></div>
  </form></section>${hasDamage ? `<section id="spell-roll-panel-damage" hidden>
    ${canCastSpell(c, spell) ? damageRoller('spell-damage-form', {formula: spellDamageFormula(spell)}, spell.id)
      : `<p class="alert">${esc(check.problem)}</p>`}
  </section>` : ''}`, 'spell-roll');
  document.getElementById('modal-close').focus?.({preventScroll: true});
}

function selectRollerTab(tab) {
  const view = document.getElementById('modal').dataset.view;
  for (const [key] of rollerModes[view].tabs) {
    document.getElementById(`${view}-tab-${key}`).ariaPressed = String(key === tab);
    document.getElementById(`${view}-panel-${key}`).hidden = key !== tab;
  }
  document.getElementById('modal-content').scrollTop = 0;
}

function updateSpellCast(form, roll = false) {
  const c = current();
  const spell = c.spells.find(entry => entry.id === form.dataset.id);
  if (!spell) return;
  const fields = new FormData(form);
  const check = castCheck(c, spell, fields.get('mag'), fields.get('extra'));
  document.getElementById('cast-roll').disabled = Boolean(check.problem);
  document.getElementById('cast-summary').innerHTML = castSummary(check);
  const result = roll && !check.problem ? resolveMoveRoll(check) : null;
  revealRoll(form, moveDice(result), () => {
    document.getElementById('cast-result').innerHTML = check.problem ? '' : diceResultContent(result, referenceRollCaption(check), check);
    const outcome = document.getElementById('cast-outcome');
    outcome.innerHTML = result ? moveOutcome(referenceById.get('move-cast-a-spell'), result.total) : '';
    outcome.hidden = !outcome.innerHTML;
    if (result) document.getElementById('modal-content').scrollTop = 0;
  });
}

function customDiceResult({count, sides, modifier, dice, total}) {
  const formula = `${count}d${sides}${modifier ? fmtSign(modifier) : ''}`;
  return diceResultContent(dice.length ? {dice, total, mod: modifier} : null, formula);
}

function updateCustomDice(form, roll = false) {
  const data = new FormData(form);
  const count = Number(data.get('count'));
  const sides = Number(data.get('sides'));
  const modifier = Number(data.get('modifier'));
  if (!Number.isInteger(count) || count < 1 || count > diceCountMax || !diceSides.includes(sides)
      || !Number.isInteger(modifier) || modifier < diceBonusMin || modifier > diceBonusMax) return;
  const dice = roll ? rollDice(count, sides) : [];
  const total = dice.reduce((sum, die) => sum + die, modifier);
  revealRoll(form, roll ? {dice,sides,mod:modifier,total} : null, () => {
    customDice = {count, sides, modifier, dice, total};
    document.getElementById('quick-dice-result').innerHTML = customDiceResult(customDice);
  });
}
function spellModal(id){const c=current(),sp=c.spells.find(x=>x.id===id)||{id:'',name:'',verb:availableVerbs(c)[0]||'Cloak',sub:availableSubs(c)[0]||'Sights and/or sounds',category:'Utility',mag:'?',effect:'',note:''};const verbs=[...new Set([...SCHOOLS.flatMap(s=>s.verbs),...PATHS.flatMap(p=>p.extra)])];const subs=SCHOOLS.map(s=>s.sub);modal(id?'Edit spell':'Create a spell',`<form id="spell-form" data-id="${esc(sp.id)}"><div class="field-grid"><label class="full"><span class="field-label">Spell name</span><input name="name" class="input" required maxlength="100" value="${esc(sp.name)}" placeholder="e.g. Windstep"/></label><label><span class="field-label">Verb</span><select name="verb">${opts(verbs,sp.verb)}</select></label><label><span class="field-label">Substance</span><select name="sub">${opts(subs,sp.sub)}</select></label><label><span class="field-label">Category</span><select name="category">${opts(spellCategories,spellCategory(sp))}</select></label><label><span class="field-label">Magnitude (GM-approved)</span><select name="mag">${opts(['?','0','1','2','3','4','5+'],sp.mag)}</select></label><div class="full">${damageDiceControls('damage', spellDamageFormula(sp), 'This spell deals damage')}</div><label class="full"><span class="field-label">Desired effect</span><textarea name="effect" required placeholder="Describe what you want this spell to do...">${esc(sp.effect)}</textarea></label><label class="full"><span class="field-label">GM ruling / limits</span><textarea name="note" placeholder="Range, duration, narrative limits, approvals...">${esc(sp.note)}</textarea></label></div><div class="modal-actions">${id?`<button type="button" class="btn danger" data-action="spell-delete" data-id="${esc(id)}">${ico('delete')} Delete</button>`:''}<button type="button" class="btn" data-action="close-modal">Cancel</button><button type="submit" class="btn primary">${ico('save')} Save spell</button></div></form><p class="footnote">You can draft a future spell even if its school is not currently prepared. Unavailable spells are labeled in the spellbook.</p>`);}
const relationshipBonds = tableReference.filter(entry => entry.group === 'Bond')
  .sort((a,b) => a.name.localeCompare(b.name));

function relationshipCard(rel,index) {
  const bond = relationshipBonds.find(entry => entry.id === rel.bondId);
  return `<button type="button" class="ledger-row" data-action="relationship-open" data-index="${index}" aria-haspopup="dialog">
    <span class="ledger-person"><strong>${esc(rel.name)}</strong>
      ${bond ? `<span class="small muted">${esc(bond.name)}</span>` : ''}
    </span>
    ${pill('Depth ' + clamp(rel.depth || 0,0,3),'accent')}${ico('chevron')}
  </button>`;
}

function depthPicker(rel,index) {
  const depth = clamp(rel.depth || 0,0,3);
  return `<div class="region-picker" role="group" aria-label="Relationship depth">
    ${[0,1,2,3].map(n=>`<button data-action="relationship-depth" data-index="${index}" data-depth="${n}" aria-pressed="${n === depth}">${n}</button>`).join('')}
  </div>`;
}

function relationshipDetails(button) {
  const index = Number(button.dataset.index);
  const c = current(), rel = c.relationships[index];
  if (!rel) return;
  const bond = relationshipBonds.find(entry=>entry.id === rel.bondId);
  if (button.focus) castTrigger = button;
  const target = relationshipTarget(rel);
  const count = worldNotes().filter(note=>noteEdges(note).includes(target.id)).length;
  modal(rel.name,`<div class="block-stack">
    <div class="person-tools">
      ${rel.personId ? contactIcon('lore-go',rel.personId,'eye','Open person in Encyclopedia') : ''}
      ${entryConnections(target)}
      ${noteCounter(target.id,count,'relationship-notes')}
    </div>
    <div class="record-details">${esc(rel.description || 'Add a short description')}</div>
    <div><span class="field-label">Depth</span><div id="profile-depth">${depthPicker(rel,index)}</div></div>
    ${bond ? `<button class="ledger-row" data-action="relationship-bond" data-id="${esc(bond.id)}" aria-haspopup="dialog">
      <strong>Bond · ${esc(bond.name)}</strong><span></span>${ico('chevron')}
    </button>` : ''}
  </div>`,'reference');
  const edit=document.getElementById('modal-relationship-edit');
  edit.dataset.index=String(index);
  edit.hidden=false;
}

function bondPicker(id) {
  const options = [{id:'',name:'No Bond'},...relationshipBonds];
  const selected = options.find(option=>option.id === id) || options[0];
  return `<summary aria-label="Bond, ${esc(selected.name)}"><span>${esc(selected.name)}</span>${ico('chevron')}</summary>
    <div class="note-options" role="group" aria-label="Bond">
      ${options.map(option=>`<button type="button" data-action="choose-bond" data-id="${esc(option.id)}" aria-pressed="${option === selected}">
        ${esc(option.name)}${option === selected ? ico('check') : ''}
      </button>`).join('')}
    </div>`;
}

function relationshipModal(index) {
  const r = index === null ? {name:'',description:'',depth:0} : current().relationships[index];
  modal(index === null ? 'Add relationship' : 'Edit relationship', `<form id="relationship-form" data-index="${index ?? ''}">
    <div class="field-grid">
      <label class="full"><span class="field-label">Character name</span><input class="input" name="name" required value="${esc(r.name)}"/></label>
      <label class="full"><span class="field-label">Short description</span><textarea name="description" maxlength="12000">${esc(r.description)}</textarea></label>
      <label><span class="field-label">Depth</span><select name="depth">${opts(['0','1','2','3'],String(r.depth))}</select></label>
      <div class="full"><span class="field-label">Bond (optional)</span>
        <input type="hidden" id="bond-value" name="bondId" value="${esc(r.bondId || '')}">
        <details id="bond-picker">${bondPicker(r.bondId)}</details>
      </div>
    </div>
    <div class="modal-actions">
      ${index !== null ? `<button type="button" class="btn danger" data-action="relationship-delete" data-index="${index}">Delete</button>` : ''}
      <button type="button" class="btn" data-action="close-modal">Cancel</button>
      <button type="submit" class="btn primary">Save relationship</button>
    </div>
  </form>`);
}

function campModal(){const c=current(),marked=CONDITIONS.filter(x=>c.conditions[x.name]==='marked');modal('Make Camp',`<p class="para">Once per session, recover all HP and clear <strong>one marked Condition</strong>. Forgotten prepared schools are restored. Your normal three prepared schools can be changed on the Magic page.</p><label><span class="field-label">Condition to clear</span><select id="camp-condition">${opts(['None',...marked.map(x=>x.name)],marked.length?marked[0].name:'None')}</select></label><div class="alert info" style="margin-top:14px">The world advances while you rest. Your GM may make threats progress.</div><div class="modal-actions"><button class="btn" data-action="close-modal">Cancel</button><button class="btn primary" data-action="camp-confirm">Finish Make Camp</button></div>`);}
function limitModal(){const c=current();modal('Reach Your Limit',`<p class="para">When all five Conditions are marked or locked, clear marked Conditions, then choose and roleplay an outburst. Lock the associated Condition.</p><label><span class="field-label">Condition to lock after the outburst</span><select id="limit-condition">${opts(CONDITIONS.map(x=>x.name),'Angry')}</select></label><div class="modal-actions"><button class="btn" data-action="close-modal">Cancel</button><button class="btn primary" data-action="limit-confirm">Resolve limit</button></div>`);}
function portraitModal(){modal('Character portrait',`<p class="para">Add a personal portrait. It will be stored in your character backup and resized for mobile use.</p><input id="portrait-input" type="file" accept="image/png,image/jpeg,image/webp" class="input"/><div class="modal-actions"><button class="btn danger" data-action="portrait-remove">Remove portrait</button><button class="btn" data-action="close-modal">Cancel</button><button class="btn primary" data-action="portrait-save">Save portrait</button></div>`);}

function pathToggle(id){const c=current(),p=PATHS.find(x=>x.id===id);if(!p)return;if(hasPath(c,id)){if(!confirm(`Remove ${id} Path? Its unlocked moves will also be removed.`))return;c.paths=c.paths.filter(v=>v!==id);c.moves=c.moves.filter(m=>!p.moves.some(x=>x.id===m));c.prepared=[...new Set(c.prepared)].slice(0,3);}else{if(c.paths.length>=2){toast('This Wizard sheet tracks up to two Wizard Paths.');return}c.paths.push(id);if(c.prepared.includes(p.school))c.prepared=c.prepared.filter(x=>x!==p.school);if(c.level===1)toast('Rules note: Paths normally require a level-up advancement.');}save();render();}
function exportJSON(data,filename){const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);toast('JSON backup created. Keep a copy outside this browser.');}
function exportAll(){save();exportJSON({format:'Arcanum DW2 Wizard Keeper',version:1,exportedAt:new Date().toISOString(),characters:db.characters},'Arcanum-DW2-all-characters.json')}
function exportChar(){save();exportJSON({format:'Arcanum DW2 Wizard Keeper',version:1,exportedAt:new Date().toISOString(),characters:[currentCharacter()]},`Arcanum-${characterName(currentCharacter()).replace(/[^a-z0-9-]+/gi,'-')}.json`)}
function normalizeImported(x, includeAlwyn = true){if(!x||typeof x!=='object'||Array.isArray(x))return null;x=migrateCharacter(structuredClone(x));const d=fresh(String(x.name||'Imported wizard').slice(0,120));const safe=(key,defaultVal)=>Array.isArray(x[key])?x[key]:defaultVal;
Object.assign(d,{...x,id:uid(),name:String(x.name||'Imported wizard').slice(0,120),level:clamp(Number(x.level)||1,1,99),stats:{...d.stats,...(x.stats||{})},origins:{...d.origins,...(x.origins||{})},conditions:{...d.conditions,...(x.conditions||{})},hp:Math.max(0,Number(x.hp)||0),paths:safe('paths',[]).filter(p=>PATHS.some(q=>q.id===p)||classPathByKey(p)),moves:safe('moves',[]).filter(m=>PATHS.some(q=>q.moves.some(v=>v.id===m))||Object.values(CLASS_RULES).some(rule=>rule.paths.some(path=>path.moves.some(move=>m===rule.name+'::'+path.id+'::'+move.id)))),prepared:safe('prepared',[]).filter(p=>SCHOOLS.some(q=>q.id===p)).slice(0,3),forgotten:safe('forgotten',[]),equipment:safe('equipment',[]).filter(e=>EQUIPMENT.some(q=>q.id===e)),used:{...d.used,...(x.used||{})},spells:safe('spells',[]).slice(0,300).filter(sp=>sp&&typeof sp==='object').map(sp=>({...sp,id:uid()})),relationships:x.relationships,createdAt:Date.now(),updatedAt:Date.now()});
  d.backstory = Object.fromEntries(storyFields.map(([key]) => [key, typeof x.backstory?.[key] === "string" ? x.backstory[key] : ""]));
  for (const key of ["inventory", "journalEntries", "debts"]) {
    if(key==='debts' && !isVykk(d)) continue;
    d[key] = safe(key, []).map(record => cleanRecord(key, record, key==='debts' ? record.id : uid())).filter(Boolean);
  }
  delete d.alwyn;
  if (includeAlwyn && x.alwyn) {
    const {forms, name, overview, personality} = x.alwyn;
    if (!forms?.noble || !forms?.sage) throw new Error('Alwyn backup is missing an age sheet.');
    const text = (value, limit = 3500) => typeof value === 'string' ? value.slice(0, limit) : '';
    d.alwyn = {
      schemaVersion: 2,
      name: text(name, 120) || 'Alwyn',
      overview: text(overview),
      ...(Number.isInteger(x.alwyn.morningRoll) && ages[x.alwyn.morningRoll - 1] ? {morningRoll: x.alwyn.morningRoll} : {}),
      forms: Object.fromEntries(ages.slice(1).map(age =>
        [age.id, copyAgeFields(normalizeImported({...d, ...forms[age.id]}, false))])),
      personality: Object.fromEntries(ages.map(age => [age.id, text(personality?.[age.id])])),
    };
  }
  return d;
}
function handleImport(file){if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const data=JSON.parse(reader.result);if(data.format!=='Arcanum DW2 Wizard Keeper'||!Array.isArray(data.characters))throw Error('Invalid Arcanum backup');if(data.characters.length>100)throw Error('Too many characters in one backup');const imported=data.characters.map(character => normalizeImported(character)).filter(Boolean);if(!imported.length)throw Error('No usable characters');db.characters.push(...imported);db.activeId=imported[0].id;screen='sheet';save();render();toast(`Imported ${imported.length} character${imported.length!==1?'s':''}. Existing characters were preserved.`)}catch(e){toast('Could not import backup: '+e.message)}};reader.readAsText(file);}
function changeBind(path,val){const c=current(),segments=path.split('.');let cur=c;for(let i=0;i<segments.length-1;i++)cur=cur[segments[i]]||(cur[segments[i]]={});const last=segments.at(-1);if(['hpBonus','armorBonus','level','treasure'].includes(path))val=Number(val)||0;cur[last]=val;scheduleSave();if(path==='name'&&!c.alwyn){document.getElementById('page-eyebrow').textContent=String(val).slice(0,24).toUpperCase();}}
function refreshAfterChange(path){if(['level','hpBonus','armorBonus','wealth','name','origins.portrait'].includes(path))render();}
function refreshInventoryEffects(c) {
  c.hp = Math.min(c.hp, maxHp(c));
  sharedRollResult = null;
}
function handleAction(a){const c=current(),kind=a.dataset.action;
switch(kind){
case 'trade-damage': if (a.dataset.total !== '') { if (!a.closest('#modal')) castTrigger = a; openTrade(Number(a.dataset.total)); } break;
case 'renew': renew(c,a.dataset.period); break;
case 'limit-use': {
  const entry = referenceById.get(a.dataset.key.split(':')[0]);
  const limit = limitsFor(entry,c).find(l => l.key === a.dataset.key);
  if (!limit) break;
  const spent = limit.period === 'pool' ? clamp(limit.max-limit.left-Number(a.dataset.delta),0,limit.max)
    : limit.left ? limit.max-limit.left+1 : 0;
  setSpent(c,limit,spent);
  save(); render();
  const controls = document.getElementById('limit-controls');
  if (controls) controls.innerHTML = limitsFor(entry,c).map(l => limitRow(l)).join('');
  break;
}
case 'bookmark-toggle': {
  if(!isVykk(c)) break;
  const id=a.dataset.id;
  const ids=bookmarkIds(c);
  const adding=!ids.includes(id);
  c.ledgerBookmarks=adding ? [id,...ids] : ids.filter(key=>key!==id);
  save();
  if(screen==='ledger' && selectedSection.ledger==='bookmarks') render();
  a.setAttribute?.('aria-pressed',String(adding));
  a.title=adding?'Remove bookmark':'Bookmark in Ledger';
  a.setAttribute?.('aria-label',a.title);
  toast(adding?'Bookmarked in Ledger':'Bookmark removed');
  break;
}
case 'ledger-create':
  if(isVykk(c)) entryDialog('',true);
  break;
case 'person-debts':
case 'person-debt-add': {
  const person=isVykk(c) && lookupWorld(a.dataset.id);
  if(!person) break;
  if(kind==='person-debts') personDebts(person);
  else if(person.type==='Person') debtModal(null,person);
  break;
}
case 'ledger-edit':
case 'ledger-person': {
  const person=isVykk(c) && lookupWorld(a.dataset.id);
  if(person?.type!=='Person') break;
  if(a.dataset.action==='ledger-edit') entryDialog(person.id,true);
  else ledgerPerson(person);
  break;
}
case 'debt-open': debtDetails(a); break;
case 'debt-status': {
  const debt=isVykk(c) && c.debts.find(d=>d.id===a.dataset.id);
  const settle=a.dataset.status==='settled';
  if(!debt || Boolean(debt.settled)===settle) break;
  debt.settled=settle;
  save();
  render();
  debtDetails(castTrigger);
  break;
}
case 'record-edit':
  openRecord(a.dataset.key, a.dataset.id);
  break;
case 'record-delete': {
  const {key, id} = a.dataset;
  if(key==='debts' && !isVykk(c)) break;
  if (!confirm('Delete this ' + (key === 'inventory' ? 'item' : key === 'debts' ? 'debt' : 'entry') + '?')) break;
  c[key] = c[key].filter(record => record.id !== id);
  if(key==='debts' && isVykk(c)){
    const target='debt-'+id;
    c.ledgerBookmarks=bookmarkIds(c).filter(key=>key!==target);
    removeEdges(target);
    for(const entry of [...worldNotes(),...(c.worldEntries || [])]){
      if(entry.links) entry.links=entry.links.filter(link=>link!==target);
      if(entry.refs) entry.refs=entry.refs.filter(ref=>ref.id!==target);
    }
  }
  if (key === 'inventory') refreshInventoryEffects(c);
  save();
  closeModal();
  render();
  break;
}
case 'inventory-use':
case 'inventory-refill': {
  const item = c.inventory.find(record => record.id === a.dataset.id);
  const refill = kind === 'inventory-refill';
  if (!item?.maxUses || (refill ? item.uses >= item.maxUses : item.uses <= 0)) break;
  item.uses = refill ? item.maxUses : item.uses - 1;
  save();
  if (screen === 'play') render();
  const uses = `${item.uses}/${item.maxUses} uses`;
  const rowCount = document.getElementById('inventory-row-uses-' + item.id);
  if (rowCount) rowCount.textContent = uses;
  const spend = document.getElementById('inventory-spend-' + item.id);
  if (spend) spend.disabled = item.uses === 0;
  const count = a.closest('#modal') && document.querySelector('#inventory-item-uses');
  if (count) {
    count.textContent = uses;
    const useButton = document.querySelector('#modal [data-action="inventory-use"]');
    const refillButton = document.querySelector('#modal [data-action="inventory-refill"]');
    useButton.disabled = item.uses === 0;
    refillButton.disabled = item.uses >= item.maxUses;
  }
  break;
}
case 'inventory-open':
  openInventoryItem(c.inventory.find(record => record.id === a.dataset.id), a);
  break;
case 'nav':if(!NAV.some(entry=>entry.id===a.dataset.screen))break;closeModal();screen=a.dataset.screen;render();window.scrollTo({top:0,behavior:'smooth'});break;
case 'workspace-section': selectWorkspaceSection(a.dataset.section, a); break;
case 'treasure-step': changeTreasure(a); break;
case 'quick-status':
  castTrigger = a;
  modal('Quick status', quickStatusContent(), 'quick-status');
  document.querySelector('#modal [data-action="close-modal"]')?.focus({preventScroll: true});
  break;
case 'quick-roll':
  libraryReturn = undefined; libraryTrigger = undefined; castTrigger = a;
  modal('Roll dice', `<section id="quick-roll-panel-roll">${playRollCard(true)}</section>`, 'quick-roll');
  document.querySelector('#modal [data-action="close-modal"]')?.focus({preventScroll: true});
  break;
case 'wing-orders': wingOrders(); break;
case 'wing-community': communityForm(); break;
case 'wing-plans': planForm(); break;
case 'wing-report': wingReport(); break;
case 'wing-spent': {
  const w=wingData(), key=a.dataset.key;
  if(['home','field','class','attack'].includes(key)) saveWing({...w,spent:{...w.spent,[key]:!w.spent?.[key]}});
  break;
}
case 'wing-edit': chooseWing(); break;
case 'wing-type': chooseSpecialty(a.dataset.type); break;
case 'wing-pick': wingSetup(a.dataset.type,Number(a.dataset.value)); break;
case 'wing-config': {
  const w=wingData();
  const index=wingOptions(w.type,w).findIndex(([name])=>name===w.specialty);
  if(index<0) chooseSpecialty(w.type);
  else wingSetup(w.type,index);
  break;
}
case 'wing-resource': {
  const w=wingData(), resource=wingGuide.get(w.type)?.resource;
  if(!resource) break;
  const value=Math.max(0,(Number(w.resource)||0)+Number(a.dataset.delta));
  if(value>(resource==='Favor'?2:w.level) && a.dataset.delta==='1') return toast(resource+' is full.');
  saveWing({...w,resource:value});
  break;
}
case 'wing-recruit': wingEditor(a.dataset.id); break;
case 'wing-level': {
  const level=Number(a.dataset.level);
  if(wingStages[level-1]) saveWing({...wingData(),level});
  break;
}
case 'wing-remove': {
  const w=wingData(), id=a.dataset.id;
  if(!confirm('Remove this follower from your wing?')) break;
  w.followers=w.followers.filter(f=>f.id!==id);
  if(w.leader===id) delete w.leader;
  saveWing(w);
  break;
}
case 'more-nav': modal('Navigate', '<div class="group-list">'+MORE_NAV.map(entry=>`<button class="btn" data-action="nav" data-screen="${entry.id}">${ico(entry.icon)} ${entry.label}</button>`).join('')+'</div>'); break;
case 'rules-category':
  if (screen !== 'play' || !playReferenceTabs.includes(a.dataset.category)) break;
  equipmentQuery = '';
  playRulesCategory = a.dataset.category;
  playRulesFamily = 'All';
  render();
  document.querySelector('.rules-tabs [aria-pressed="true"]')?.focus({preventScroll: true});
  break;
case 'reference-open': openReference(a.dataset.id, a); break;
case 'move-roll': castTrigger = a; openReferenceRoll(a.dataset.move); break;
case 'reference-roll-open': openReferenceRoll(a.dataset.id); break;
case 'item-catalog': openItemCatalog(a); break;
case 'catalog-add':
case 'reference-add-item': addReferenceItem(a.dataset.id, a); break;
case 'reference-track-struggle': trackStruggle(a.dataset.id); break;
case 'struggle-step': {
  const struggle = currentStruggle(c);
  const entry = referenceById.get(struggle?.id);
  const delta = Number(a.dataset.delta);
  if (!entry?.capacity || struggle.resolved || Math.abs(delta) !== 1) break;
  const {min,max} = struggleRange(entry);
  const progress = clamp(itemInteger(struggle.progress,min,max) + delta,min,max);
  c.struggle = {...struggle,progress};
  save();
  render();
  document.querySelector('.struggle-meter button[data-delta="' + delta + '"]:enabled')?.focus({preventScroll:true});
  break;
}
case 'edit-struggle': editStruggle(a); break;
case 'journal-struggles': playRulesCategory='Struggles'; playRulesFamily='All'; selectedSection.play='moves'; screen='play'; render(); window.scrollTo({top:0}); break;
case 'growth-section':
  if (['paths','advancements'].includes(a.dataset.section)) {
    growthSection = a.dataset.section;
    render(); window.scrollTo({top:0,behavior:'instant'});
  }
  break;
case 'advancement-edit': openLevelChoice(Number(a.dataset.level)); break;
case 'advancement-clear': {
  const records = levelRecords(c);
  delete records[a.dataset.level];
  c.levelChoices = records;
  save(); closeModal(); render(); break;
}
case 'path-class': pathOnly = ''; pathClassFilter=a.dataset.class; render(); break;
case 'class-path': classPathToggle(a.dataset.path); break;
case 'path-ability': openReference(a.dataset.id,a); break;
case 'class-move': { if(!c.paths.includes(a.dataset.path))break; const id=a.dataset.move; c.moves=c.moves.includes(id)?c.moves.filter(move=>move!==id):[...c.moves,id];save();render();break; }
case 'permanent-conditions':permanentConditionsModal();break;
case 'alwyn-edit':alwynModal();break;
case 'morning-roll': {
  if (!c.alwyn) break;
  c.alwyn.morningRoll = rollDice(1, 3)[0];
  save();
  render();
  document.querySelector('[data-action="morning-roll"]')?.focus();
  break;
}
case 'alwyn-overview': chooseAlwynAge('overview'); break;
case 'alwyn-age': chooseAlwynAge(a.dataset.age); break;
case 'theme': {
  const {theme,palette} = a.dataset;
  if (!['light','dark'].includes(theme) || !palettes.includes(palette)) break;
  db.theme = theme;
  db.palette = palette;
  persist(); render();
  document.querySelector('.palette-choice[aria-pressed="true"]')?.focus({preventScroll:true});
  break;
}
case 'drive-sync':driveSync?.activate();break;
case 'drive-disconnect':driveSync?.disconnect();break;
case 'export':exportAll();break;
case 'export-character':exportChar();break;
case 'import':document.getElementById('import-file').click();break;
case 'print':screen='sheet';render();requestAnimationFrame(()=>window.print());break;
case 'rename-character': {
  modal('Edit character name',`<form id="rename-character-form">
    <label><span class="field-label">Character name</span>
      <input class="input" id="character-name-input" name="name" required maxlength="100" value="${esc(c.name)}">
    </label>
    <div class="modal-actions">
      <button type="button" class="btn" data-action="close-modal">Cancel</button>
      <button type="submit" class="btn primary">Save</button>
    </div>
  </form>`);
  const input = document.getElementById('character-name-input');
  input.focus?.();
  input.select?.();
  break;
}
case 'portrait':portraitModal();break;
case 'portrait-remove':c.origins.portrait='';save();closeModal();render();break;
case 'portrait-save':{const f=document.getElementById('portrait-input').files?.[0];if(!f){toast('Choose an image first.');break}if(f.size>8*1024*1024){toast('Portrait must be smaller than 8 MB.');break}const rd=new FileReader();rd.onload=()=>{const img=new Image();img.onload=()=>{const canvas=document.createElement('canvas'),scale=Math.min(1,360/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);c.origins.portrait=canvas.toDataURL('image/jpeg',.78);save();closeModal();render();toast('Portrait saved.');};img.onerror=()=>toast('Could not read this image.');img.src=rd.result;};rd.readAsDataURL(f);break}
case 'close-modal':closeModal();break;
case 'attribute-roll': openAttributeRoll(a); break;
case 'edit-attributes': {
  castTrigger = a;
  const limit = c.level >= 10 ? 3 : 2;
  modal('Edit attributes', `<form id="attribute-form"><div class="block-stack">
    ${attributes.map(stat => `<label class="attribute-edit"><strong>${stat}</strong>
      <select name="${stat}">${numberOptions(-3,Math.max(limit,c.stats[stat]),c.stats[stat],fmtSign)}</select></label>`).join('')}
    </div><div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Cancel</button>
    <button type="submit" class="btn primary">Save attributes</button></div></form>`);
  break;
}
case 'hp':c.hp=clamp(Number(c.hp)+Number(a.dataset.delta),0,maxHp(c));updateCombatStatus(a);break;
case 'heal-full':c.hp=maxHp(c);updateCombatStatus(a);break;
case 'xp':c.xp=c.xp===Number(a.dataset.value)?Number(a.dataset.value)-1:Number(a.dataset.value);save();render();break;
case 'edit-level':
  castTrigger = a;
  modal('Adjust level', `<form id="level-form">
    <label><span class="field-label">Character level</span>
      <select name="level">${numberOptions(1,99,c.level)}</select></label>
    <p class="small muted">Adjusts HP with your level. XP and recorded advancements stay unchanged.</p>
    <div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Cancel</button>
      <button type="submit" class="btn primary">Save level</button></div>
  </form>`);
  break;
case 'level-up':if(c.xp<5 || c.level>=99)return;{const old=maxHp(c);c.level++;c.xp=0;c.hp=clamp(c.hp+(maxHp(c)-old),0,maxHp(c));screen='paths';growthSection='advancements';save();render();openLevelChoice(c.level);break}
case 'cycle-condition':
case 'condition': {
  const name = a.dataset.condition;
  if (!CONDITIONS.some(entry => entry.name === name) || c.permanentConditions?.includes(name)) break;
  const state = kind === 'cycle-condition' ? nextCondition[c.conditions[name]] || 'clear' : a.dataset.state;
  if (!Object.hasOwn(nextCondition,state)) break;
  c.conditions[name] = state;
  updateCombatStatus(a);
  if (document.getElementById('modal').dataset.view !== 'quick-status') {
    document.querySelector(`#screen [data-action="${kind}"][data-condition="${name}"]${kind === 'condition' ? '[data-state="' + state + '"]' : ''}`)?.focus({preventScroll:true});
  }
  break;
}
case 'reach-limit':limitModal();break;
case 'limit-confirm':{const locked=document.getElementById('limit-condition').value;for(const key of Object.keys(c.conditions)){if(c.conditions[key]==='marked'&&!c.permanentConditions?.includes(key))c.conditions[key]='clear';}c.conditions[locked]='locked';save();closeModal();render();toast('Reach Your Limit resolved. Roleplay the outburst.');break}
case 'make-camp':campModal();break;
case 'camp-confirm':{setSpent(c,limitsFor(referenceById.get('move-make-camp'),c)[0],1);const k=document.getElementById('camp-condition').value;c.hp=maxHp(c);if(k!=='None'&&c.conditions[k]==='marked'&&!c.permanentConditions?.includes(k))c.conditions[k]='clear';c.forgotten=[];save();closeModal();render();toast('Made Camp: HP recovered and one marked Condition cleared.');break}

case 'remember':c.forgotten=c.forgotten.filter(x=>x!==a.dataset.school);save();render();break;
case 'forget':if(!c.forgotten.includes(a.dataset.school))c.forgotten.push(a.dataset.school);save();render();break;
case 'magic-filter':magicFilter=a.dataset.filter;refreshSpellLists();break;
case 'spell-library':showSpellLibrary(a);break;
case 'spell-new':spellModal(null);break;
case 'spell-open':openSpellDetails(a.dataset.id,a);break;
case 'spell-roll-open':openSpellRoller(a.dataset.id);break;
case 'roller-tab':selectRollerTab(a.dataset.tab);break;
case 'spell-edit':rememberLibrary(a);spellModal(a.dataset.id);break;
case 'spell-delete':if(confirm('Delete this spell from your spellbook?')){c.spells=c.spells.filter(s=>s.id!==a.dataset.id);save();closeModal();render();}break;
case 'path':pathToggle(a.dataset.path);break;
case 'move':{const p=PATHS.find(p=>p.id===a.dataset.path);if(!p||!hasPath(c,p.id))return;const id=a.dataset.move;if(c.moves.includes(id))c.moves=c.moves.filter(x=>x!==id);else c.moves.push(id);save();render();break;}
case 'relationship-bond': {
  const bond = relationshipBonds.find(entry=>entry.id === a.dataset.id);
  if (!bond) break;
  closeModal();
  screen = 'notes';
  selectedSection.notes = 'relationships';
  render();
  const row = document.querySelector(`.journal-layout [data-action="reference-open"][data-id="${bond.id}"]`);
  row?.scrollIntoView({block:'center',behavior:'instant'});
  openReference(bond.id,row);
  break;
}
case 'mention': insertMention(Number(a.dataset.index)); break;
case 'graph-add': graphSearch(); break;
case 'graph-cancel': openGraph(graphCenter,graphTypes,'refresh'); break;
case 'preview-close': document.getElementById('node-preview').hidden=true; break;
case 'graph-remove': changeEdge(a.dataset.id,true); break;
case 'graph-filter': {
  const type=a.dataset.type;
  const next=!type ? [] : graphTypes.includes(type) ? graphTypes.filter(t=>t!==type) : [...graphTypes,type];
  openGraph(graphCenter,next,'filter');
  break;
}
case 'graph': openGraph(a.dataset.id); break;
case 'graph-explore': openGraph(a.dataset.id,[],'explore'); break;
case 'graph-back': graphBack(Number(a.dataset.index ?? graphTrail.length-1)); break;
case 'graph-in': case 'graph-out': case 'graph-fit': case 'graph-center':
  graphLayout?.control?.(kind.slice(6)); break;
case 'jump-heading': {
  const section=document.getElementById('topic-'+a.dataset.index);
  section?.focus?.({preventScroll:true});
  section?.scrollIntoView?.({block:'start'});
  break;
}
case 'entry-reset': {
  const id=a.dataset.id;
  if(activeContact(c,id) && worldById.get(id)?.type!=='Person'){toast('Settle active debts before changing category.');break;}
  if (worldById.has(id) && confirm('Restore the original campaign text and links? Your notes will remain.')) {
    c.worldEntries=c.worldEntries.filter(entry=>entry.id!==id);
    const original=worldById.get(id);
    if(isVykk(c)) for(const debt of c.debts) if(debt.personId===id) debt.name=original.name;
    save();
    if(screen==='ledger' && isVykk(c) && original.type==='Person'){
      render();
      ledgerPerson(lookupWorld(id));
    } else visitLore(id);
  }
  break;
}
case 'entry-edit': entryDialog(a.dataset.id); break;
case 'entry-delete': {
  const id = a.dataset.id;
  if(playerLinks(id).length){toast('Remove the PC relationship first.');break;}
  if(activeContact(c,id)){toast('Settle active debts before deleting this person.');break;}
  if (!playerEntries().some(entry=>entry.id===id) || !confirm('Delete this entry? Your comments will remain in Notes.')) break;
  removeEdges(id);
  if(isVykk(c)) for(const debt of c.debts) if(debt.personId===id) debt.personId=null;
  if(isVykk(c)) c.ledgerBookmarks=bookmarkIds(c).filter(key=>key!==id);
  c.worldEntries = c.worldEntries.filter(entry=>entry.id!==id);
  for (const note of [...worldNotes(),...(c.worldEntries || [])]) if (Array.isArray(note.links)) note.links = note.links.filter(link=>link!==id);
  if (subjectFilter === id) subjectFilter = '';
  worldEntry = worldQuery = '';
  save(); closeModal(); render(); window.scrollTo({top:0,behavior:'instant'});
  break;
}
case 'ledger-notes':
case 'entry-comments':
case 'open-notes':
case 'relationship-notes':
  closeModal();
  subjectFilter = kind === 'open-notes' ? '' : kind === 'ledger-notes' ? 'ledger:'+a.dataset.id : a.dataset.id;
  noteFilter = 'All types';
  screen = 'encyclopedia';
  selectedSection.encyclopedia = 'notes';
  render();
  window.scrollTo({top:0,behavior:'instant'});
  break;
case 'choose-note-filter': {
  noteFilter = a.dataset.type;
  const menu = document.getElementById('note-filter');
  menu.open = false;
  menu.innerHTML = noteFilterMenu();
  document.getElementById('lore-results').innerHTML = campaignResults(document.getElementById('lore-search').value || '');
  menu.querySelector?.('summary')?.focus({preventScroll:true});
  break;
}
case 'clear-person-filter':
  subjectFilter = '';
  document.getElementById('lore-results').innerHTML = campaignResults(document.getElementById('lore-search').value || '');
  break;
case 'toggle-link': {
  const id = a.dataset.id;
  if (draftLinks.has(id)) draftLinks.delete(id);
  else draftLinks.add(id);
  document.getElementById('lore-selection').innerHTML = selectedLinks();
  break;
}
case 'world-note-open':
case 'quick-note':
case 'world-note-edit': worldNoteDialog(a); break;
case 'world-note-delete':
  if (confirm('Delete this note?')) {
    removeEdges('note-'+a.dataset.id);
    if(isVykk(c)) c.ledgerBookmarks=bookmarkIds(c).filter(key=>key!=='note-'+a.dataset.id);
    const remaining = worldNotes().filter(note=>note.id !== a.dataset.id);
    for (const note of [...remaining,...(c.worldEntries || [])]) if (Array.isArray(note.links)) note.links = note.links.filter(id=>id !== 'note-'+a.dataset.id);
    storeWorldNotes(remaining);
  }
  break;
case 'choose-bond': {
  const id = a.dataset.id;
  if (id !== '' && !relationshipBonds.some(bond=>bond.id === id)) break;
  document.getElementById('bond-value').value = id;
  const menu = document.getElementById('bond-picker');
  menu.open = false;
  menu.innerHTML = bondPicker(id);
  menu.querySelector?.('summary')?.focus({preventScroll:true});
  break;
}
case 'world-type':
case 'world-back': {
  if (kind === 'world-type') {
    worldType = a.dataset.type;
    worldQuery = '';
  }
  worldEntry = '';
  render();
  if (worldQuery) {
    document.getElementById('lore-search').value = worldQuery;
    document.getElementById('lore-results').innerHTML = campaignResults(worldQuery);
  }
  window.scrollTo({top:0,behavior:'instant'});
  break;
}
case 'lore-go': visitLore(a.dataset.id,a.dataset.passage); break;
case 'atlas-open': openAtlas(a); break;
case 'atlas-expand': openAtlas(a,true); break;
case 'atlas-zoom': {
  const zoom = a.getAttribute('aria-pressed') !== 'true';
  a.setAttribute('aria-pressed',String(zoom));
  const viewport = a.parentElement;
  viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
  viewport.scrollTop = (viewport.scrollHeight - viewport.clientHeight) / 2;
  break;
}
case 'relationship-depth': {
  const index = Number(a.dataset.index), rel = c.relationships[index];
  if (!rel) break;
  rel.depth = clamp(Number(a.dataset.depth),0,3);
  save();
  if (screen === 'notes') render();
  document.getElementById('profile-depth').innerHTML = depthPicker(rel,index);
  document.querySelector('#profile-depth [aria-pressed="true"]')?.focus({preventScroll:true});
  break;
}
case 'relationship-open': relationshipDetails(a); break;
case 'relationship-new':relationshipModal(null);break;
case 'relationship-edit':relationshipModal(Number(a.dataset.index));break;
case 'relationship-delete': {
  const index = Number(a.dataset.index), rel = c.relationships[index];
  if (rel && confirm('Delete this relationship? Linked Encyclopedia notes will be kept.')) {
    if (subjectFilter === 'rel-'+rel.id) subjectFilter = '';
    removeEdges('rel-'+rel.id);
    c.relationships.splice(index,1);
    for (const note of [...worldNotes(),...(c.worldEntries || [])]) if (Array.isArray(note.links)) note.links = note.links.filter(id=>id !== 'rel-'+rel.id);
    save();closeModal();render();
  }
  break;
}
case 'character-new':characterNewModal();break;
case 'character-duplicate':{const x=normalizeImported(currentCharacter());x.name+=' (copy)';if(x.alwyn)x.alwyn.name+=' (copy)';db.characters.push(x);db.activeId=x.id;resetCharacterTools();save();render();toast('Duplicate character created.');break;}
case 'character-switch':if(!db.characters.some(character=>character.id===a.dataset.id))break;save();db.activeId=a.dataset.id;resetCharacterTools();screen=currentCharacter().alwyn?'alwyn':'sheet';save();render();toast('Character opened.');break;
case 'character-delete':if(db.characters.length<=1){toast('Create another character before deleting the last one.');break;}if(confirm(`Delete ${characterName(currentCharacter())}${c.alwyn?' and all three age sheets':''} ${db.drive?'from this device and your next Drive sync':'from this browser'}? Export a backup first if you want to keep a copy.`)){db.characters=db.characters.filter(x=>x.id!==c.id);db.activeId=db.characters[0].id;save();render();}break;
default:break;
}}
function dismissPicker(event) {
  if (mentionState && event.target!==mentionState.field && !event.target.closest?.('#mentions')) hideMentions();
  for (const menu of document.querySelectorAll('#note-filter[open], #bond-picker[open]')) {
    if (!menu.contains(event.target)) menu.open = false;
  }
}
document.addEventListener('pointerdown',e=>{dismissPicker(e);startPress(e);});
document.addEventListener('focusin',dismissPicker);
document.addEventListener('click',e=>{const a=e.target.closest('[data-action]');if(a){e.preventDefault();if(heldNode===a){heldNode=null;return}handleAction(a)}});
document.addEventListener('change',e=>{const a=e.target;
if(a.dataset?.ledgerFilter && Object.hasOwn(ledgerFilters,a.dataset.ledgerFilter)){
  ledgerFilters[a.dataset.ledgerFilter]=a.value;
  document.getElementById('ledger-results').innerHTML=ledgerResults();
  return;
}
if(a.id==='mobile-age-picker')chooseAlwynAge(a.value, true);
if (a.id === 'dice-type' || a.id === 'quick-dice-type') {
  const popup = a.id === 'quick-dice-type';
  if (a.value !== 'custom' && !coreRollMoves.some(entry => entry.id === a.value)) return;
  if (!mainRollAllowed(a.value)) {
    if (!popup) return;
    popupOnlyRoll = {id: a.value, fields: {}, result: null};
  } else {
    popupOnlyRoll = null;
    if (a.value !== rollType) {
      rollType = a.value;
      sharedRollFields = {extra: sharedRollFields.extra};
      sharedRollResult = null;
      if (screen === 'play') render();
    }
  }
  if (a.id === 'quick-dice-type') {
    document.getElementById('quick-roll-panel-roll').innerHTML = playRollCard(true);
    document.getElementById('modal-content').scrollTop = 0;
  }
  document.getElementById(a.id)?.focus?.({preventScroll: true});
  return;
}
if (a.id === 'advancement-kind') {
  document.getElementById('advancement-suggestions').innerHTML = detailSuggestions(current(),a.value);
  document.getElementById('advancement-detail').value = '';
  return;
}
if (a.id === 'catalog-family' || a.id === 'catalog-price') {
  if (a.id === 'catalog-family') catalogFamily = a.value;
  else catalogPrice = a.value;
  refreshCatalog();
  return;
}
if (a.id === 'single-path-filter') { pathOnly = a.value; render(); return; }
if (a.id === 'multiclass-filter') { pathOnly = ''; pathClassFilter = a.value; render(); return; }
if (a.id === 'quick-debt-size') {
  const form=document.getElementById('quick-debt-form');
  form.hidden=a.value!=='custom';
  if(!form.hidden) form.elements.amount.focus();
  else if(favorSizes.includes(a.value)) {
    setDebtAmount(a.dataset.id,a.value);
    a.querySelector?.('option[value="current"]')?.remove();
  }
  return;
}
if (a.id === 'debt-size') {
  const field=document.getElementById('debt-amount');
  field.hidden=field.querySelector('input').disabled=Boolean(a.value);
  return;
}
if (a.form?.id === 'exchange') { updateTrade(a.form); return; }
if (a.id === 'rules-family' && screen === 'play') {
  playRulesFamily = a.value;
  document.getElementById('rules-results').innerHTML = rulesResults();
}
if (a.form?.id === 'quick-dice-form') updateCustomDice(a.form);
if (a.form?.id === 'attribute-roll-form') updateAttributeRoll(a.form);
if (['reference-roll-form', 'play-roll-form'].includes(a.form?.id)) updateReferenceRoll(a.form);
if(a.closest?.('[data-dice-builder]'))updateDamageDice(a);
if(a.id==='new-character-class'){
  document.getElementById('new-class-summary').textContent=CLASS_RULES[a.value]?.startingDescription||'';
  document.getElementById('new-character-gear').innerHTML=startingGearFields(a.value);
}
if(a.id==='inventory-type')document.getElementById('inventory-damage').hidden=a.value!=='true';
if (a.name === 'mode' && a.form?.id === 'spell-damage-form') {
  const formula = a.form.elements.formula.value;
  updateDamagePreview(a.form, formula);
}
if(a.matches('[data-hide-unavailable]')){hideUnavailable=a.checked;refreshSpellLists();}
if(a.form?.id==='spell-cast-form')updateSpellCast(a.form);
if (a.matches('[data-bind]')) {
  changeBind(a.dataset.bind, a.value);
  refreshAfterChange(a.dataset.bind);
}
if(a.matches('[data-school]')){const c=current(),s=a.dataset.school;if(a.checked){if(c.prepared.length>=3){toast('Maximum three normal Prepared Schools. Owned Paths grant their schools separately.');render();return}c.prepared.push(s);}else c.prepared=c.prepared.filter(x=>x!==s);save();render();}
});
document.addEventListener('input', e => {
  if ((e.target.id==='debt-person' && isVykk(current())) || ['entry-body','note-body','graph-query'].includes(e.target.id)) return suggestMentions(e.target);
  if(e.target.id==='ledger-search'){
    ledgerQuery=e.target.value;
    document.getElementById('ledger-results').innerHTML=ledgerResults();
    return;
  }
  if (e.target.id === 'lore-search') {
    if (selectedSection.encyclopedia !== 'notes') {
      worldQuery = e.target.value;
      worldEntry = '';
    }
    document.getElementById('lore-results').innerHTML = campaignResults(e.target.value);
    return;
  }
  if (e.target.id === 'catalog-search') {
    catalogQuery = e.target.value;
    refreshCatalog();
    return;
  }
  if (e.target.id === 'equipment-search') {
    equipmentQuery = e.target.value;
    document.getElementById('rules-results').innerHTML = rulesResults();
    return;
  }
  const input = e.target;
  if (input.matches('[data-bind]') && !input.matches('select')) changeBind(input.dataset.bind, input.value);
});
document.addEventListener('submit',e=>{
if (e.target.id === 'wing-form') { e.preventDefault(); return submitWing(e.target); }
if (e.target.id === 'quick-debt-form') {
  e.preventDefault();
  const amount=treasureAmount(new FormData(e.target).get('amount'));
  if(!amount) return toast('Enter a positive whole number of Treasure.');
  setDebtAmount(e.target.dataset.id,'',amount);
  debtDetails(castTrigger);
  return;
}
if (e.target.id === 'rename-character-form') {
  e.preventDefault();
  const name = String(new FormData(e.target).get('name') || '').trim().slice(0,100);
  if (!name) { toast('Enter a character name.'); return; }
  current().name = name;
  initializeLedger(current());
  save();
  closeModal();
  render();
  return;
}
if (e.target.id === 'struggle-form') {
  e.preventDefault();
  const c = current();
  const struggle = currentStruggle(c);
  const entry = referenceById.get(struggle?.id);
  if (!entry) return;
  const data = new FormData(e.target);
  const {min,max} = struggleRange(entry);
  c.struggle = {...struggle, progress: itemInteger(data.get('progress'), min, max),
    prompts: String(data.get('prompts') || '').slice(0, 12000), notes: String(data.get('notes') || '').slice(0, 12000),
    used: data.has('used'), resolved: data.has('resolved')};
  save();
  closeModal();
  render();
  document.querySelector('[data-action="edit-struggle"]')?.focus({preventScroll: true});
  return;
}
if (e.target.id === 'spell-damage-form') {
  e.preventDefault();
  rollDamage(e.target);
  return;
}
if (['reference-roll-form', 'play-roll-form'].includes(e.target.id)) {
  e.preventDefault();
  updateReferenceRoll(e.target, true);
  return;
}
if (e.target.id === 'spell-cast-form' || e.target.id === 'quick-dice-form') {
  e.preventDefault();
  if (e.target.id === 'spell-cast-form') updateSpellCast(e.target, true);
  else updateCustomDice(e.target, true);
  return;
}
if (e.target.id === 'advancement-form') {
  e.preventDefault();
  const c = current(), data = new FormData(e.target), level = Number(e.target.dataset.level);
  const kind = data.get('kind'), detail = String(data.get('detail') || '').trim().slice(0,240);
  if (!Number.isInteger(level) || level < 2 || level > c.level || !legalLevelChoices(c,level).includes(kind) || !detail) {
    document.getElementById('advancement-error').textContent = 'Choose an available advancement and enter your choice.';
    return;
  }
  c.levelChoices = {...levelRecords(c), [level]:{kind,detail}};
  save(); closeModal(); render(); return;
}
if(e.target.id==='permanent-conditions-form'){
  e.preventDefault();const c=current(),data=new FormData(e.target);
  c.permanentConditions=CONDITIONS.filter(({name})=>data.has(name)).map(({name})=>name);
  for(const name of c.permanentConditions)c.conditions[name]='locked';save();closeModal();render();return;
}
if (e.target.id === 'alwyn-form') {
  e.preventDefault();
  saveAlwynProfile(e.target);
  return;
}
if (e.target.id === 'attribute-roll-form') {
  e.preventDefault();
  updateAttributeRoll(e.target, true);
  return;
}
if (e.target.id === 'world-entry-form') {
  e.preventDefault();
  const data = new FormData(e.target), id = e.target.dataset.id;
  const name = String(data.get('name') || '').trim().slice(0,120);
  const body = String(data.get('body') || '').trim().slice(0,64000);
  const type = data.get('type');
  if (!name || (!body && !draftLinks.size) || !loreTypes.includes(type)) { toast('Enter a name and add a description or connection.'); return; }
  if(id && type!=='Person' && playerLinks(id).length){toast('Remove the PC relationship first.');return;}
  if(type!=='Person' && activeContact(current(),id)){toast('Settle active debts before changing category.');return;}
  const entries = current().worldEntries ||= [];
  const index = entries.findIndex(item=>item.id===id);
  if (id && index < 0 && !worldById.has(id)) return;
  let key = id || 'entry-'+uid();
  while (!id && entries.some(entry=>entry.id===key)) key += '-1';
  const refs=readMentions(body,key);
  const links=[...new Set([...draftLinks,...refs.map(r=>r.id)])].filter(link=>link!==key);
  for (const link of entries[index]?.links || []) if (link.startsWith('map-')) links.push(link);
  const entry = {id:key,name,body,type,links,refs};
  for(const rel of current().relationships) if(rel.personId===key) rel.name=name;
  if(isVykk(current())) for(const debt of current().debts){
    if(debt.personId!==key) continue;
    if(type==='Person' || type==='Organization') debt.name=name;
    else debt.personId=null;
  }
  if (index>=0) entries[index] = entry;
  else entries.unshift(entry);
  if(type==='Person' && e.target.dataset.ledger==='true' && isVykk(current())){
    if(!id) ledgerQuery=ledgerFilters.Organization=ledgerFilters.Place='';
    save();
    closeModal();
    render();
    if(id) ledgerPerson(lookupWorld(key));
    return;
  }
  worldQuery = '';
  save(); visitLore(key);
  return;
}
if (e.target.id === 'world-note-form') {
  e.preventDefault();
  const data = new FormData(e.target), id = e.target.dataset.id;
  const text = String(data.get('body') || '').trim();
  const title = String(data.get('title') || '').trim().slice(0,120) || text.split('\n')[0].replace(/@\[([^\]\n]+)\]/g,'$1').slice(0,80);
  if (!title) { toast('Enter a name or title.'); return; }
  let noteId = id || uid();
  while (!id && worldNotes().some(existing=>existing.id === noteId)) noteId += '-1';
  const note = {id:noteId,title,body:String(data.get('body') || '').slice(0,12000),
    refs:readMentions(text,'note-'+noteId,true)};
  note.links=[...new Set([...readLinks(data,'note-'+noteId),...note.refs.map(ref=>ref.id)])];
  storeWorldNotes(id ? worldNotes().map(old=>old.id === id ? note : old) : [note,...worldNotes()]);
  toast('Note saved');
  return;
}
if (e.target.id === 'level-form') {
  e.preventDefault();
  const level = Number(new FormData(e.target).get('level'));
  if (!Number.isInteger(level) || level < 1 || level > 99) return;
  const c = current(), old = maxHp(c);
  c.level = level;
  c.hp = clamp(c.hp + maxHp(c) - old,0,maxHp(c));
  save(); closeModal(); render(); return;
}
if (e.target.id === 'attribute-form') {
  e.preventDefault();
  const c = current(), data = new FormData(e.target);
  const limit = c.level >= 10 ? 3 : 2;
  for (const stat of attributes) {
    if (!data.has(stat)) continue;
    const value = Number(data.get(stat));
    if (Number.isInteger(value) && value >= -3 && value <= limit) c.stats[stat] = value;
  }
  save(); closeModal(); render(); return;
}
if (e.target.id === 'exchange') { e.preventDefault(); updateTrade(e.target, e.submitter?.value || 'normal'); return; }
if(e.target.id === 'character-record-form') {
  e.preventDefault();
  const {key, id} = e.target.dataset;
  if(key==='debts' && !isVykk(current())) return;
  const fields = Object.fromEntries(new FormData(e.target));
  if (key === 'inventory' && id) fields.catalogId = current().inventory.find(item=>item.id===id)?.catalogId;
  if(key==='debts' && isVykk(current())){
    if(fields.size==='legacy'){
      fields.amount=current().debts.find(d=>d.id===id)?.amount || '';
      fields.size='';
    } else if(!fields.size && (fields.size==='' || fields.amount)){
      fields.amount=treasureAmount(fields.amount);
      if(!fields.amount) return toast('Enter a positive whole number of Treasure.');
    }
    const selected=fields.personId && lookupWorld(fields.personId);
    if(!selected || selected.type!=='Person' || selected.name!==fields.name) delete fields.personId;
    if(!fields.personId && String(fields.name || '').trimStart().startsWith('@')){
      toast('Select a person from the matches first.');
      return;
    }
  }
  const record = cleanRecord(key, fields, id || uid());
  if (!record) { toast(key === 'debts' ? 'Enter a name and a debt amount or description.' : 'Enter a name or title.'); return; }
  const records = current()[key] ||= [];
  const index = records.findIndex(entry => entry.id === id);
  if(key==='debts' && index>=0 && isVykk(current()) && records[index].name===record.name){
    const previous=records[index];
    record.personId ??= previous.personId;
    const contact=current().worldEntries?.find(e=>e.id===record.personId);
    const role=ledgerRole(record.name);
    const description=d=>[role,d.relationship].filter(Boolean).join(' · ') || 'Ledger contact';
    if(record.personId===previous.personId && contact?.id.startsWith('entry-ledger-') && contact.body===description(previous)){
      contact.body=description(record);
    }
  }
  if (index < 0) records.unshift(record);
  else records[index] = record;
  if(key==='debts' && isVykk(current())){
    linkLedgerContacts(current());
  }
  if (key === 'inventory') refreshInventoryEffects(current());
  save();
  closeModal();
  render();
  return;
}
if(e.target.id==='spell-form'){e.preventDefault();const f=e.target,form=new FormData(f),c=current(),id=f.dataset.id;const damageRaw=String(form.get('damage') ?? '').trim();const damage=parseDamageFormula(damageRaw);if(damageRaw&&!damage){toast('Enter damage dice like 1d6 or 2d8+1.');return;}const sp={id:id||uid(),...(damage?{damage:damage.formula}:{}),name:String(form.get('name')).trim().slice(0,110),verb:String(form.get('verb')),sub:String(form.get('sub')),category:spellCategory({category:form.get('category')}),mag:String(form.get('mag')),effect:String(form.get('effect')).trim().slice(0,2000),note:String(form.get('note')).trim().slice(0,2000),example:false};if(!sp.name||!sp.effect){toast('Enter a spell name and desired effect.');return;}const i=c.spells.findIndex(x=>x.id===id);if(i>=0)c.spells[i]=sp;else c.spells.unshift(sp);save();closeModal();render();toast('Spell saved.');}else if(e.target.id==='relationship-form'){e.preventDefault();const f=e.target,d=new FormData(f),r={name:String(d.get('name')).slice(0,100),description:String(d.get('description') || '').slice(0,12000),depth:Number(d.get('depth'))};
  const bondId = d.get('bondId');
  if (relationshipBonds.some(entry => entry.id === bondId)) r.bondId = bondId;
  const c=current(), i=f.dataset.index===''?-1:Number(f.dataset.index);
  const previous=c.relationships[i];
  const rel={...r,id:previous?.id || uid(),personId:previous?.personId};
  if(i<0) c.relationships.push(rel);
  else c.relationships[i]=rel;
  linkPlayerPerson(c,rel,previous);
  save();closeModal();render();}else if(e.target.id==='new-character-form'){e.preventDefault();const c=createCharacter(new FormData(e.target));db.characters.push(c);db.activeId=c.id;resetCharacterTools();screen='sheet';save();closeModal();render();toast('New character created.');}});
document.getElementById('import-file').addEventListener('change',e=>{handleImport(e.target.files?.[0]);e.target.value='';});
document.getElementById('modal-scrim').addEventListener('click',e=>{if(e.target.id==='modal-scrim')closeModal()});
document.addEventListener('keydown', e => {
  if (e.key==='Escape' && document.getElementById('node-preview')?.hidden===false) {
    document.getElementById('node-preview').hidden=true; return;
  }
  if (e.key===' ' && e.target?.matches?.('.graph-node')) {
    e.preventDefault(); previewNode(e.target.dataset.id); return;
  }
  if (mentionState && e.target===mentionState.field && !e.isComposing) {
    const m=mentionState;
    if (e.key==='Escape') { e.preventDefault(); return hideMentions(); }
    if (['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return hideMentions();
    if (m.options.length && e.key==='Enter' && !e.shiftKey) { e.preventDefault(); return insertMention(m.index); }
    if (m.options.length && ['ArrowUp','ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const items=document.getElementById('mentions').children;
      items[m.index].setAttribute('aria-selected','false');
      m.index=(m.index+(e.key==='ArrowUp'?-1:1)+m.options.length)%m.options.length;
      items[m.index].setAttribute('aria-selected','true');
      items[m.index].scrollIntoView({block:'nearest'});
      return;
    }
  }
  if(e.key==='Escape' && document.querySelector('#graph-query')){
    openGraph(graphCenter,graphTypes,'refresh');return;
  }
  const menu = e.key === 'Escape' && document.querySelector('#note-filter[open], #bond-picker[open]');
  if (menu) {
    menu.open = false;
    menu.querySelector('summary').focus({preventScroll:true});
    return;
  }
  if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('select[data-roll-select]:is(:open)')) closeModal();
});
// Initial data and offline registration
window.addEventListener('pagehide', () => { if (saveTimer) save(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && saveTimer) save(); });
db.characters.forEach(migrateCharacter);
render();if(!volatile)persist();else updateStatus('Storage unavailable — export backup');document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=ico(el.dataset.icon));if('serviceWorker'in navigator&&/^https?:$/.test(location.protocol)){navigator.serviceWorker.register('./sw.js').catch(()=>{});} 
})();

