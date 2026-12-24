const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup() {
  let dialog, observe;
  class Element extends EventTarget {
    constructor(tag) {
      super();
      this.tag = tag;
      this.nodeType = 1;
      this.style = {};
      this.attrs = {};
      this.isConnected = true;
      this.disabled = false;
    }
    setAttribute(key,value) { this.attrs[key] = value; }
    getAttribute(key) { return this.attrs[key]; }
    matches(tag) { return this.tag === tag; }
    closest() { return null; }
    before(node) { this.shell = node; }
    append(...nodes) { this.children = nodes; }
    replaceChildren(...nodes) { this.children = nodes; }
    showModal() { this.open = true; }
    close() { this.open = false; this.dispatchEvent(new Event('close')); }
    focus() { document.activeElement = this; }
    querySelectorAll() { return this.children.filter(child=>!child.disabled); }
    getBoundingClientRect() { return {width:240,height:185,left:220,top:490,bottom:535}; }
  }
  const document = {
    body:new Element('body'),
    createElement(tag) {
      const el = new Element(tag);
      if (tag==='dialog') dialog = el;
      return el;
    },
    querySelectorAll:()=>[],
    addEventListener(){}
  };
  const select = new Element('select');
  select.name = 'Path';
  select.selectedIndex = 1;
  select.options = ['All paths','Diplomat','Disabled','Dabbler'].map((label,index)=>({
    label,index,disabled:index===2,closest:()=>null,get selected(){return select.selectedIndex===index;}
  }));
  Object.defineProperty(select,'selectedOptions',{get:()=>[select.options[select.selectedIndex]]});
  vm.runInNewContext(fs.readFileSync(require.resolve('./picker.js'),'utf8'),{
    document,HTMLDialogElement:Element,Event,innerWidth:390,innerHeight:600,
    MutationObserver:class {constructor(callback){observe = callback;} observe(){}}
  });
  observe([{target:document.body,addedNodes:[select]}]);
  return {document,select,dialog,trigger:select.shell.children[0]};
}

test('themed menu opens on the current choice and updates the original form once',()=>{
  const {dialog,select,document,trigger} = setup();
  const changes = [];
  for (const type of ['input','change']) select.addEventListener(type,e=>changes.push(e.type));
  trigger.onclick();
  assert.equal(document.activeElement.textContent,'Diplomat');
  assert.equal(dialog.style.left,'138px');
  assert.equal(dialog.style.top,'299px');
  assert.equal(dialog.children[2].disabled,true);
  dialog.children[3].onclick();
  assert.deepEqual(changes,['input','change']);
  assert.equal(select.selectedIndex,3);
  assert.equal(trigger.getAttribute('aria-label'),'Path, Dabbler');
  assert.equal(dialog.open,false);
  trigger.onclick();
  dialog.children[3].onclick();
  assert.equal(changes.length,2);
});

test('keyboard navigation skips disabled options and closing leaves selection intact',()=>{
  const {dialog,select,document,trigger} = setup();
  trigger.onkeydown({key:'ArrowDown',preventDefault(){}});
  const key = new Event('keydown');
  key.key = 'ArrowDown';
  dialog.dispatchEvent(key);
  assert.equal(document.activeElement.textContent,'Dabbler');
  dialog.close();
  assert.equal(select.selectedIndex,1);
  assert.equal(trigger.getAttribute('aria-expanded'),'false');
});
