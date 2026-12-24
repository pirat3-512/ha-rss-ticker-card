const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const path = require('path');
const registry = new Map();
class Element {
  constructor(tag) {this.tagName=tag;this.children=[];this.attributes={};this.style={};this._text='';this.listeners={};}
  addEventListener(name,fn) {this.listeners[name]=fn;}
  setAttribute(key,value) {this.attributes[key]=value;}
  append(...children) {this.children.push(...children);}
  set textContent(value) {this._text=value;this.children=[];}
  get textContent() {return this._text+this.children.map(c=>c.textContent).join('');}
}
const sandbox = {document: {createElement: tag => new Element(tag), createTextNode: text => ({textContent:text})}, HTMLElement: class {}, URL, window: {},
  customElements: {get: k => registry.get(k), define: (k,v) => {assert(!registry.has(k)); registry.set(k,v);}}};
vm.createContext(sandbox);
const source = fs.readFileSync(path.join(__dirname, '../custom_components/rss_ticker/frontend/rss-feed-ticker-card.js'), 'utf8');
const instrumented = source.replace('  class RssFeedTickerCard', '  globalThis.testHelpers = {normalizeSources, configWithDefaults, collectItems, safeLink, headlinePrefix, createHeadline};\n  class RssFeedTickerCard');
vm.runInContext(instrumented, sandbox);
const {normalizeSources, configWithDefaults: cfg, collectItems: collect, safeLink, headlinePrefix, createHeadline} = sandbox.testHelpers;
let count=0;
function test(name, fn) {fn(); count++; console.log(`PASS ${name}`);}
const state = (titles, links, label='Feed') => ({state:'2',attributes:{titles,links,friendly_name:label}});
const states={
 'sensor.a':state(['A1','A2'],['https://a.test/1','https://a.test/2'],'Source A'),
 'sensor.b':state(['B1','B2'],['https://b.test/1','https://b.test/2'],'Source B')
};
for (const [id, value] of Object.entries(states)) value.entity_id = id;
const plain = x => JSON.parse(JSON.stringify(x));
const titles = result => plain(result.items.map(x=>x.title));
test('legacy single sensor remains supported',()=>assert.deepStrictEqual(titles(collect(cfg({entity:'sensor.a'}),states)),['A1','A2']));
test('alternate sources',()=>assert.deepStrictEqual(titles(collect(cfg({entities:['sensor.a','sensor.b']}),states)),['A1','B1','A2','B2']));
test('grouped sources',()=>assert.deepStrictEqual(titles(collect(cfg({entities:['sensor.a','sensor.b'],mix_mode:'grouped'}),states)),['A1','A2','B1','B2']));
test('labels default on for multiple sources',()=>assert.strictEqual(cfg({entities:['sensor.a','sensor.b']}).show_source,true));
test('labels remain off by default for legacy single source',()=>assert.strictEqual(cfg({entity:'sensor.a'}).show_source,false));
test('explicit label choice is respected',()=>assert.strictEqual(cfg({entities:['sensor.a','sensor.b'],show_source:false}).show_source,false));
test('per-source names and colors retained',()=>{
 const item=collect(cfg({entities:[{entity:'sensor.a',name:'Custom',color:'#abcdef'}]}),states).items[0];
 assert.strictEqual(item.source,'Custom');assert.strictEqual(item.color,'#abcdef');
});
test('total limit applied after alternation',()=>assert.deepStrictEqual(titles(collect(cfg({entities:['sensor.a','sensor.b'],max_items:3}),states)),['A1','B1','A2']));
test('per-source limits',()=>assert.deepStrictEqual(titles(collect(cfg({entities:['sensor.a','sensor.b'],source_limit:1}),states)),['A1','B1']));
test('unavailable source does not hide good source',()=>{
 const result=collect(cfg({entities:['sensor.a','sensor.offline']}),states);
 assert.deepStrictEqual(titles(result),['A1','A2']);assert.strictEqual(result.warnings.length,1);
});
test('malformed attributes do not hide good source',()=>{
 const result=collect(cfg({entities:['sensor.bad','sensor.a']}),{...states,'sensor.bad':state('bad',[])});
 assert.deepStrictEqual(titles(result),['A1','A2']);assert.strictEqual(result.warnings.length,1);
});
test('cross-feed link duplicates filtered',()=>{
 const result=collect(cfg({entities:['sensor.a','sensor.b']}),{...states,'sensor.b':state(['Same article'],['https://a.test/1'])});
 assert.deepStrictEqual(titles(result),['A1','A2']);
});
test('duplicate filtering can be disabled',()=>{
 const result=collect(cfg({entities:['sensor.a','sensor.b'],deduplicate:false}),{...states,'sensor.b':state(['Same article'],['https://a.test/1'])});
 assert.strictEqual(result.items.length,3);
});
test('duplicate source rows do not repeat feed',()=>assert.strictEqual(normalizeSources({entities:['sensor.a','sensor.a']}).length,1));
test('explicit empty source list does not restore legacy sensor',()=>assert.strictEqual(normalizeSources({entities:[],entity:'sensor.a'}).length,0));
test('attribute names may vary by source',()=>{
 const result=collect(cfg({entities:[{entity:'sensor.c',titles_attr:'headlines',links_attr:'urls'}]}),{'sensor.c':{state:'1',attributes:{headlines:['C1'],urls:['https://c.test/1']}}});
 assert.deepStrictEqual(titles(result),['C1']);
});
test('unsafe links become plain text',()=>assert.strictEqual(safeLink('javascript:alert(1)'),''));
test('empty and uneven feeds alternate correctly',()=>{
 const result=collect(cfg({entities:['sensor.a','sensor.b']}),{...states,'sensor.b':state([],[])});
 assert.deepStrictEqual(titles(result),['A1','A2']);
});
test('element, editor and picker registrations remain idempotent',()=>{
 vm.runInContext(instrumented,sandbox);
 assert(registry.has('rss-feed-ticker-card'));assert(registry.has('rss-feed-ticker-card-editor'));
 assert.strictEqual(sandbox.window.customCards.length,1);
 const stub=registry.get('rss-feed-ticker-card').getStubConfig({states});
 assert.strictEqual(stub.entity,'sensor.a');
});

const article={title:'An article',link:'https://example.test/article',source:'AJL',icon:''};
test('old single source preserves bullet prefix',()=>assert.deepStrictEqual(plain(headlinePrefix(cfg({entity:'sensor.a'}),article)),{text:'● ',icon:''}));
test('old labels plus bullets preserved',()=>assert.strictEqual(headlinePrefix(cfg({entity:'sensor.a',show_source:true}),article).text,'● [AJL] '));
test('label prefix replaces bullet',()=>assert.deepStrictEqual(plain(headlinePrefix(cfg({prefix_mode:'label'}),article)),{text:'[AJL] ',icon:''}));
test('icon prefix uses default icon',()=>assert.deepStrictEqual(plain(headlinePrefix(cfg({prefix_mode:'icon',default_icon:'mdi:newspaper'}),article)),{text:'',icon:'mdi:newspaper'}));
test('source icon overrides default',()=>assert.strictEqual(headlinePrefix(cfg({prefix_mode:'icon'}),{...article,icon:'mdi:radio-tower'}).icon,'mdi:radio-tower'));
test('blank default falls back to rss',()=>assert.strictEqual(headlinePrefix(cfg({prefix_mode:'icon',default_icon:''}),article).icon,'mdi:rss'));
test('icon and label together',()=>assert.deepStrictEqual(plain(headlinePrefix(cfg({prefix_mode:'icon_label'}),article)),{text:'[AJL] ',icon:'mdi:rss'}));
test('none means headline only',()=>assert.deepStrictEqual(plain(headlinePrefix(cfg({prefix_mode:'none'}),article)),{text:'',icon:''}));
test('invalid prefix preserves old settings',()=>assert.strictEqual(cfg({prefix_mode:'oops'}).prefix_mode,'legacy'));
test('source icon propagated to rendered items',()=>{
 const result=collect(cfg({entities:[{entity:'sensor.a',icon:'mdi:newspaper'}]}),states);
 assert.strictEqual(result.items[0].icon,'mdi:newspaper');
});
test('icon creates ha-icon node not icon text',()=>{
 const result=createHeadline(cfg({prefix_mode:'icon'}),article);
 assert.strictEqual(result.tagName,'a');
 assert.strictEqual(result.children[0].tagName,'ha-icon');
 assert.strictEqual(result.children[0].attributes.icon,'mdi:rss');
 assert.strictEqual(result.children[0].attributes['aria-hidden'],'true');
 assert.strictEqual(result.textContent,'An article');
 assert.strictEqual(result.href,article.link);
 assert.strictEqual(result.rel,'noopener noreferrer');
});
test('label and headline inserted as text',()=>{
 const result=createHeadline(cfg({prefix_mode:'label'}),{...article,source:'<b>AJL</b>',title:'<script>test</script>'});
 assert.strictEqual(result.children.length,1);
 assert.strictEqual(result.children[0].tagName,'span');
 assert.strictEqual(result.textContent,'[<b>AJL</b>] <script>test</script>');
});
test('linkless icon headline remains a span',()=>{
 const result=createHeadline(cfg({prefix_mode:'icon'}),{...article,link:''});
 assert.strictEqual(result.tagName,'span');
 assert.strictEqual(result.children[0].tagName,'ha-icon');
});

const Editor=registry.get('rss-feed-ticker-card-editor');
const iconControl=Editor.prototype._iconControl;
registry.set('ha-selector',class {});
const selectorHost={_hass:{language:'en'}};
const values=[];
const wrapper=iconControl.call(selectorHost,'Default icon','mdi:rss',v=>values.push(v),'Help');
const picker=wrapper.children[0];
function changed(value, include=true) {
 let stopped=false;
 picker.listeners['value-changed']({detail:include?{value}:{},stopPropagation(){stopped=true;}});
 assert(stopped);
}
test('native icon control uses ha-selector icon schema',()=>{
 assert.strictEqual(picker.tagName,'ha-selector');
 assert.deepStrictEqual(plain(picker.selector),{icon:{}});
 assert.strictEqual(picker.label,'Default icon');
 assert.strictEqual(picker.value,'mdi:rss');
 assert.strictEqual(picker.hass,selectorHost._hass);
});
test('initial selector value does not emit a config change',()=>{changed('mdi:rss');assert.deepStrictEqual(values,[]);});
test('selection updates and return to original is saved',()=>{changed('mdi:newspaper');changed('mdi:rss');assert.deepStrictEqual(values,['mdi:newspaper','mdi:rss']);});
test('clearing an optional source icon saves blank',()=>{changed(undefined);assert.strictEqual(values.at(-1),'');});
test('events without value are ignored',()=>{const n=values.length;changed(undefined,false);assert.strictEqual(values.length,n);});
test('unsupported frontend retains editable fallback',()=>{
 registry.delete('ha-selector');
 const edits=[];
 const fallback=iconControl.call(selectorHost,'Source icon','mdi:rss',v=>edits.push(v));
 const input=fallback.children[0].children[1];
 assert.strictEqual(input.tagName,'input');
 input.value='mdi:newspaper';input.listeners.change();assert.deepStrictEqual(edits,['mdi:newspaper']);
});
console.log(`${count} frontend tests passed (no browser DOM).`);
