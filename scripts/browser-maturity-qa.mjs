import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { setViewport } from './browser-viewport.mjs';
export const maturityViews = [
  {width:1280,height:800,mobile:false}, {width:1440,height:900,mobile:false},
  {width:1024,height:768,mobile:false}, {width:702,height:835,mobile:false},
  {width:900,height:850,mobile:false}, {width:390,height:844,mobile:true},
  {width:360,height:640,mobile:true}, {width:320,height:568,mobile:true},
  {width:844,height:390,mobile:true},
];
// Dispatch only a visible, enabled control. Inert/background modal controls are refused.
export async function clickVisible(page, selector) {
  await page.evaluate(selector => {
    const matches=document.querySelectorAll(selector);
    if(matches.length!==1) throw Error(`Expected one control: ${selector} (${matches.length})`);
    const b=matches[0],r=b.getBoundingClientRect();
    if(b.disabled || !r.width || !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))) throw Error(`Unavailable or obscured: ${selector}`);
    b.click();
  },selector);
}
export async function inspectMaturity(page, directory, dialogs=false, only=null) {
  await fs.mkdir(directory,{recursive:true});
  const results=[];
  for(const view of maturityViews) {
    await setViewport(page,view);
    const cases=(dialogs?['construction','craft','fire','inventory','growth','town']:['camp','explore','research','character','trail','journal']).filter(name=>!only||only.includes(name));
    for(const name of cases) {
      if(dialogs) {
        await clickVisible(page,'[data-tab=camp]');
        const open={construction:'[data-camp-view=build]',craft:'[data-camp-view=craft]',fire:'.fire-about',inventory:'[aria-label="查看完整行囊"]',growth:'.growth-trigger',town:'[data-camp-view=town]'}[name];
        await clickVisible(page,open);
        await page.waitForFunction(()=>!!document.querySelector('dialog[open]'));
      } else {
        await clickVisible(page,`[data-tab="${name}"]`);
        await page.waitForFunction(name=>document.querySelector(`[data-tab="${name}"]`).hasAttribute('aria-current'),name);
      }
      const result=await page.evaluate(({name,dialogs})=>{
        const selector=dialogs?'dialog[open] .dialog-heading button,dialog[open] .folio-actions button,dialog[open] .page-turn button,dialog[open] .page-turn select,dialog[open] .growth-footprints button':'.town-trigger,.site-header button,.world-bar button,.hud-supplies button,.goal-open,.task-panel button,.game-tabs button,.scene-hotspot,.gather-dock button,.camp-footprint button,.map-node,.atlas-detail .button-row button,.folio-actions button,.folio > .page-turn button,.folio > .page-turn select,.trail-tools button';
        const town=document.querySelector('dialog[open] .town');
        if (name === 'town' && (!town || town.scrollWidth > town.clientWidth + 1)) throw Error("Population ledger overflows");
        const clipped=[...document.querySelectorAll(selector)].filter(b=>{
          const r=b.getBoundingClientRect();if(!r.width||!r.height)return false;
          if(r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1)return true;
          for(let p=b.parentElement;p&&p!==document.body;p=p.parentElement){
            if(p.tagName==='DIALOG')break;
            const style=getComputedStyle(p),c=p.getBoundingClientRect();
            if(['auto','hidden','scroll','clip'].includes(style.overflowY)&&(r.top<c.top-1||r.bottom>c.bottom+1))return true;
            if(['auto','hidden','scroll','clip'].includes(style.overflowX)&&(r.left<c.left-1||r.right>c.right+1))return true;
          }return false;
        }).map(b=>({text:b.textContent.trim(),class:b.className}));
        return {name,dialogs,size:[innerWidth,innerHeight],document:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],scroll:[scrollX,scrollY],clipped};
      },{name,dialogs});
      results.push(result);
      assert.deepEqual(result.document,result.size,`${name}: document overflow`);
      assert.deepEqual(result.scroll,[0,0],`${name}: document moved`);
      // Write evidence even when a control fails the check.
      await fs.writeFile(`${directory}/matrix.json`,JSON.stringify(results,null,2));
      assert.deepEqual(result.clipped,[],`${name} ${result.size}: clipped operation`);
      if(['camp','explore','character','journal','construction'].includes(name)) {
        await page.waitForFunction(()=>[...document.images].filter(i=>i.getBoundingClientRect().width).every(i=>i.complete&&i.naturalWidth>0));
        const shot=await page.cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
        await fs.writeFile(`${directory}/${name}-${view.width}x${view.height}.png`,Buffer.from(shot.data,'base64'));
      }
      if(dialogs)await clickVisible(page,'dialog[open] .dialog-heading button');
    }
  }
  return results;
}
