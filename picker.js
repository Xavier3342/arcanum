// Use the original select for form submission, validation and change handlers.
// A transparent trigger over its closed face opens a themed menu on touch and desktop.
(() => {
  'use strict';
  if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;
  const menu = document.createElement('dialog');
  menu.className = 'choice-menu';
  menu.setAttribute('aria-label','Choose an option');
  document.body.append(menu);
  const triggers = new WeakMap();
  let source;

  function sync(select) {
    const trigger = triggers.get(select);
    if (!trigger) return;
    const label = select.getAttribute('aria-label') ||
      select.closest('label')?.querySelector('.field-label')?.textContent || select.name || 'Choose';
    if (trigger.disabled !== select.disabled) trigger.disabled = select.disabled;
    trigger.setAttribute('aria-label',label+', '+(select.selectedOptions[0]?.label || 'Choose'));
  }

  function show(select) {
    if (select.disabled || !select.options.length) return;
    source = select;
    const trigger = triggers.get(select);
    const rows = Array.from(select.options,option=>{
      const button = document.createElement('button');
      button.type = 'button';
      button.disabled = option.disabled || !!option.closest('optgroup:disabled');
      button.textContent = option.label;
      button.setAttribute('aria-pressed',String(option.selected));
      button.onclick = ()=>{
        const changed = select.selectedIndex !== option.index;
        select.selectedIndex = option.index;
        sync(select);
        menu.close();
        if (changed) {
          select.dispatchEvent(new Event('input',{bubbles:true}));
          select.dispatchEvent(new Event('change',{bubbles:true}));
        }
      };
      return button;
    });
    menu.replaceChildren(...rows);
    const rect = trigger.getBoundingClientRect();
    menu.style.width = Math.max(rect.width,240)+'px';
    menu.style.left = '0px';
    menu.style.top = '0px';
    menu.showModal();
    const {width,height} = menu.getBoundingClientRect();
    const above = rect.top-height-6, below = rect.bottom+6;
    const top = below+height <= innerHeight-12 ? below : above >= 12 ? above : (innerHeight-height)/2;
    menu.style.left = Math.max(12,Math.min(rect.left,innerWidth-width-12))+'px';
    menu.style.top = Math.max(12,top)+'px';
    const active = rows.find(row=>!row.disabled && row.getAttribute('aria-pressed')==='true') || rows.find(row=>!row.disabled);
    active?.focus({preventScroll:true});
    if (active) menu.scrollTop = active.offsetTop-(menu.clientHeight-active.offsetHeight)/2;
    trigger.setAttribute('aria-expanded','true');
  }

  menu.addEventListener('close',()=>{
    triggers.get(source)?.setAttribute('aria-expanded','false');
    source = null;
  });
  menu.addEventListener('click',event=>{
    if (event.target !== menu) return;
    const rect = menu.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) menu.close();
  });
  menu.addEventListener('keydown',event=>{
    event.stopPropagation();
    const rows = Array.from(menu.querySelectorAll('button:enabled'));
    const index = rows.indexOf(document.activeElement);
    const next = {ArrowDown:index+1,ArrowUp:index-1,Home:0,End:rows.length-1}[event.key];
    if (typeof next === 'number' && rows.length) {
      event.preventDefault();
      rows[(next+rows.length)%rows.length].focus();
    }
  });

  function enhance(select) {
    if (select.multiple || select.size > 1 || !select.isConnected) return;
    if (triggers.has(select)) return sync(select);
    const shell = document.createElement('span');
    const trigger = document.createElement('button');
    shell.className = 'choice-shell';
    trigger.type = 'button';
    trigger.className = 'choice-trigger';
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.setAttribute('aria-expanded','false');
    trigger.onclick = ()=>show(select);
    trigger.onkeydown = event=>{
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        show(select);
      }
    };
    triggers.set(select,trigger);
    select.before(shell);
    shell.append(trigger,select);
    select.inert = true;
    sync(select);
  }

  document.querySelectorAll('select').forEach(enhance);
  new MutationObserver(records=>{
    for (const record of records) {
      if (record.target.matches?.('select')) sync(record.target);
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1 || node === menu) continue;
        if (node.matches('select')) enhance(node);
        else node.querySelectorAll('select').forEach(enhance);
      }
    }
  }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','hidden']});
  document.addEventListener('change',event=>sync(event.target),true);
})();
