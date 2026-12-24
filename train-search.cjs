// Run node train-search.cjs to rebuild the offline Word2Vec vectors.
// Skip-gram with negative sampling. Only bundled public data is read.
const fs = require('node:fs');
global.window = {};
require('./campaign.js');
require('./reference-data.js');

// Supply alternative wording in shared contexts for sparse campaign vocabulary.
const groups = `
healing heal heals healed cure curing medicine medicinal recovery restorative treatment
potion potions elixir elixirs tonic brew
poison poisonous venom toxin toxic
invisible invisibility disappearance unseen
stealth stealthy sneak sneaking hidden concealment
knife knives dagger daggers
sword swords blade blades longsword shortsword greatsword scimitar
archery bow bows longbow shortbow crossbow arbalest
arrows arrow bolts ammunition quiver
hammer hammers warhammer mace club
axe axes greataxe
spear spears javelin javelins longspear shortspear trident
armor armour armored armoured breastplate plate
shield shields buckler
protection defense defence defensive protect guard
magic magical arcane sorcery wizardry
spell spells spellbook grimoire spellcasting
staff quarterstaff
flight flying fly airborne
speed fast quick haste swift
food rations provisions supplies feast
gear equipment tools kit
bag backpack pack satchel
treasure wealth riches valuables loot
money currency gold coins coin cash payment
debt debts owed owe favor favors favour favours
merchant merchants trader traders trade trading commerce commercial
port ports harbor harbour docks dock quay
ship ships vessel vessels boat boats
sailors sailor seafarer mariner crew
sea seas ocean oceans maritime
navy fleet naval
kingdom kingdoms realm realms nation nations country countries
king queen crown monarch throne ruler sovereign
lords lord noble nobles nobility aristocracy
government politics political authority governance
faith religion religious worship belief beliefs
gods god deities deity divine
clerics cleric priest priests clergy
oath oaths vow vows pledge promises
guild guilds union organization organisation organizations faction factions
alliance allies pact coalition
war warfare battle battles fighting conflict combat
soldiers army troops military
truce ceasefire peace armistice
city cities town towns settlement settlements village
mountain mountains peaks mountainbound
forest forests woodland woods
island isle islands
map maps atlas chart cartography
warrant decree edict mandate
history past timeline chronology
rescue recovery expeditions expedition
friend friends friendship ally companion companions
enemy enemies foe foes rival rivals
death dead died killed slain
`.trim().split('\n').map(line=>line.split(' '));
let seed = 467;
function random() {
  seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
  return seed / 4294967296;
}
const words = new Set(groups.flat());
const examples = [];
function collect(value) {
  if (typeof value === 'string') {
    for (const sentence of value.toLowerCase().split(/[.!?\n]/)) {
      const tokens = sentence.match(/[a-z]{3,}/g)?.filter(w=>words.has(w));
      if (tokens?.length > 1) examples.push(tokens);
    }
  } else if (value && typeof value === 'object') Object.values(value).forEach(collect);
}
collect(window.ARCANUM_CAMPAIGN);
for (const entry of window.ARCANUM_REFERENCE.filter(e=>e.category==='Equipment')) {
  collect(entry.name+' '+entry.body);
}
const vocab = [...words];
const ids = new Map(vocab.map((word,i)=>[word,i]));
const pairs = [], noise = [];
function pair(a,b) {
  pairs.push([ids.get(a),ids.get(b)]);
  noise.push(ids.get(b));
}
for (const tokens of examples) tokens.forEach((a,i)=>{
  for (const b of tokens.slice(Math.max(0,i-3),i+4)) if (a!==b) pair(a,b);
});
// Sample interchangeable words in the same window, including repeated terms.
for (const group of groups) for (const a of group) for (const b of group) {
  for (let i=0;i<8;i++) pair(a,b);
}
const dim = 48;
const input = vocab.map(()=>Float32Array.from({length:dim},()=> (random()-.5)/dim));
const output = vocab.map(()=>new Float32Array(dim));
const delta = new Float32Array(dim);
for (let epoch=0;epoch<28;epoch++) {
  const rate = .05*(1-epoch/29);
  for (let i=pairs.length-1;i>=0;i--) {
    const j = Math.floor(random()*(i+1));
    [pairs[i],pairs[j]]=[pairs[j],pairs[i]];
    const [word,target] = pairs[i], x = input[word];
    delta.fill(0);
    for (let n=0;n<=5;n++) {
      const context = n ? noise[Math.floor(random()*noise.length)] : target;
      if (n && context===target) continue;
      const y = output[context];
      let dot = 0;
      for (let k=0;k<dim;k++) dot += x[k]*y[k];
      const gradient = rate*((n ? 0 : 1)-1/(1+Math.exp(-dot)));
      for (let k=0;k<dim;k++) {
        delta[k]+=gradient*y[k];
        y[k]+=gradient*x[k];
      }
    }
    for (let k=0;k<dim;k++) x[k]+=delta[k];
  }
}
const vectors = input.map((x,i)=>{
  const scale = 127/Math.hypot(...x);
  return JSON.stringify(vocab[i])+':'+JSON.stringify(Array.from(x,v=>Math.round(v*scale)));
});
fs.writeFileSync('word2vec.js','// Generated by train-search.cjs\nwindow.ARCANUM_VECTORS = {\n'+vectors.join(',\n')+'\n};\n');
