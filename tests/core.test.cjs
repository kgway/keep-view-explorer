const {compileSource}=require('./compile-source.cjs');
const {installModules}=require('./module-loader.cjs');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
function runSource(code,context) {return vm.runInNewContext(compileSource(code),context);}
const source = fs.readFileSync(require('node:path').join(__dirname, '..', 'main.ts'), 'utf8');

function core(saved={}) {
  const sandbox = {module:{exports:{}}, require:() => ({Plugin:class {}, ItemView:class {}, Modal:class {}, PluginSettingTab:class{}, getAllTags:cache=>cache.tags}), structuredClone, console};
  const modified = source.replace('\nrender();\nreturn {', '\nreturn {S, parseFormula, evalNode, nodeToFormula, mixedSearch, candidatePages, moveNode, getContent, getPages, stripContent, extractThumb, sortArr, doUndo, doRedo, filteredPages};\nreturn {').replace('const render = () => {', 'const render = () => { return;');
  runSource(modified + '\nmodule.exports = mountKeepView;', installModules(sandbox));
  const win = {AbortController, setTimeout, clearTimeout, ResizeObserver:class {observe(){} disconnect(){}}};
  const app = {vault:{getMarkdownFiles:()=>[],getAbstractFileByPath:()=>({}),cachedRead:async()=>''},metadataCache:{getFileCache:()=>null}};
  return {api:sandbox.module.exports(app, {ownerDocument:{defaultView:win}}, saved, ()=>{}), app};
}

test('new views default to newest modified time while saved date choices remain intact',()=>{
  const fresh=core().api.S;
  assert.equal(fresh.sortField,'mtime');assert.equal(fresh.dateField,'mtime');assert.equal(fresh.sortOrder,'desc');
  const saved=core({sortField:'property',dateField:'property',sortOrder:'asc'}).api.S;
  assert.equal(saved.sortField,'property');assert.equal(saved.dateField,'property');assert.equal(saved.sortOrder,'asc');
  const invalid=core({sortField:'invalid',dateField:'invalid'}).api.S;
  assert.equal(invalid.sortField,'mtime');assert.equal(invalid.dateField,'mtime');
});

test('AND / OR precedence, parentheses and nested NOT evaluate correctly', () => {
  const {api:a} = core();
  const tree = a.parseFormula('#仕事 AND (NOT #完了 OR #緊急)');
  assert.equal(a.evalNode(tree, ['#仕事']), true);
  assert.equal(a.evalNode(tree, ['#仕事','#完了']), false);
  assert.equal(a.evalNode(tree, ['#仕事','#完了','#緊急']), true);
  assert.equal(a.evalNode(a.parseFormula('NOT NOT #仕事'), ['#仕事']), true);
  assert.equal(a.evalNode(a.parseFormula('#a\tAND\n#b'), ['#a','#b']), true);
});
test('formula is independent of previous root operator and survives roundtrip', () => {
  const {api:a} = core();
  a.S.searchTree = {type:'not',id:'root',children:[]};
  const tree = a.parseFormula('#a OR #b');
  assert.equal(a.evalNode(tree, ['#a']), true);
  assert.equal(a.evalNode(a.parseFormula(a.nodeToFormula(tree, true)), ['#b']), true);
  for (const bad of ['#a AND', '(#a', '#a #b']) assert.throws(()=>a.parseFormula(bad));
});

test('tag expressions preserve Unicode recognized by Obsidian and match case-insensitively',()=>{
  const {api:a}=core();
  for(const tag of ['café','cafe\u0301','مرحبا','हिन्दी','中文/🧑🏽‍💻','🏳️‍🌈','ANDromeda','NOTES','ORANGE']) {
    const tree=a.parseFormula('#'+tag);
    assert.equal(a.evalNode(tree,['#'+tag]),true);
    assert.equal(a.evalNode(a.parseFormula(a.nodeToFormula(tree,true)),['#'+tag]),true);
  }
  assert.equal(a.evalNode(a.parseFormula('#CAFÉ AND #ANDromeda'),['#café','#andromeda']),true);
  assert.throws(()=>a.parseFormula('#'));
});
test('quoted literals round-trip beside tags, including operators, quotes and backslashes',()=>{
  const {api:a}=core();
  const literal='AND (#仕事) OR "見積" \\draft';
  const tree=a.parseFormula('#project AND NOT ('+JSON.stringify(literal)+' OR "中止")');
  const restored=a.parseFormula(a.nodeToFormula(tree,true));
  assert.equal(a.evalNode(restored,['#project']),undefined);
  assert.equal(a.evalNode(restored,[]),false);
  assert.equal(a.evalNode(restored,['#project'],term=>term===literal),false);
  assert.equal(a.evalNode(restored,['#project'],()=>false),true);
  assert.equal(a.parseFormula('"OR"').children[0].text,'OR');
  for(const value of ['"unfinished','""','"   "','#work OR "test" "extra"']) assert.throws(()=>a.parseFormula(value));
});

test('mixed filters read each undecided note once and never turn a failed read into a NOT match',async()=>{
  const {api:a,app}=core();
  const {CardSearch}=require('./load-source.cjs').loadSource('../lib/card-search');
  const {SearchIndex}=require('./load-source.cjs').loadSource('../lib/search-index');
  const files=['one','two','three','four','five'].map((basename,i)=>({basename,path:basename+'.md',stat:{mtime:1,size:5},i}));
  const pages=files.map(file=>({file:{...file,tags:file.i===0?['#keep']:[]}}));
  let reads=[],writes=0;
  const storage={read:async()=>null,paths:async()=>[],write:async()=>{writes++;},close(){}};
  app.vault.adapter={exists:async()=>false};
  app.vault.getAbstractFileByPath=path=>files.find(file=>file.path===path);
  app.vault.cachedRead=async file=>{
    reads.push(file.i);
    if(file.i===4) throw Error('read error');
    return ['','buy café','buy café done','buy estimate'][file.i];
  };
  a.S.searchTree=a.parseFormula('#keep OR ("buy" AND ("CAFE\u0301" OR "estimate") AND NOT "done")');
  for(const index of [null,new SearchIndex(app,'cache',{storage,yieldTask:async()=>{}})]) {
    const engine=new CardSearch(app,{index,yieldTask:async()=>{}});
    reads=[];
    const expression=a.mixedSearch(pages,'');
    const result=await engine.search(expression,files);
    assert.deepEqual([...result.matches].sort(),['four.md','one.md','two.md']);
    assert.deepEqual(result.errors,['five.md']);
    assert.deepEqual(reads.sort(),[1,2,3,4]);
    assert.equal(writes,0);
    const next=await engine.search(a.mixedSearch(pages,'four'),files);
    assert.deepEqual([...next.matches],['four.md']);
    const updated=pages.map(page=>({file:{...page.file,tags:[]}}));
    await engine.search(expression,files);
    assert.equal((await engine.search(a.mixedSearch(updated,''),files)).matches.has('one.md'),false);
  }
});

test('dragging into self, descendants or full NOT does not remove source', () => {
  const {api:a} = core();
  a.S.searchTree = {type:'and',id:'root',children:[{type:'and',id:'g',children:[{type:'tag',id:'a',tag:'a'}]},{type:'not',id:'n',children:[{type:'tag',id:'b',tag:'b'}]}]};
  const initial = JSON.stringify(a.S.searchTree);
  a.moveNode('g','a',0); a.moveNode('g','g',0); a.moveNode('g','n',0);
  assert.equal(JSON.stringify(a.S.searchTree), initial);
  a.moveNode('a','root',2);
  assert.equal(a.S.searchTree.children[2].id,'a');
  a.doUndo(); assert.equal(JSON.stringify(a.S.searchTree),initial);
  a.doRedo(); assert.equal(a.S.searchTree.children[2].id,'a');
});
test('native metadata includes nested parent tags without duplicates', () => {
  const {api:a, app} = core();
  app.vault.getMarkdownFiles = () => [{path:'a.md',basename:'a',parent:{path:'/'},stat:{mtime:10,ctime:1}}];
  app.metadataCache.getFileCache = () => ({tags:['#仕事/重要','#仕事']});
  const page = a.getPages()[0];
  assert.deepEqual(Array.from(page.file.tags), ['#仕事','#仕事/重要']);
  assert.equal(page.file.folder,'');
});
test('preview read is shared and rejected read settles', async () => {
  const {api:a, app} = core(); let reads = 0;
  app.vault.cachedRead = async () => { reads++; throw Error('unavailable'); };
  const page = {file:{path:'a.md',mtime:1}};
  const entry = a.getContent(page);
  assert.equal(a.getContent(page), entry);
  await entry.promise;
  assert.equal(reads,1); assert.equal(entry.loading,false); assert.match(entry.summary,/読み込めません/);
});
test('a nonempty file with a blank or rejected cached preview is read directly',async()=>{
  for(const cachedRead of [async()=>'',async()=>{throw Error('temporary');}]) {
    const {api:a,app}=core();
    const file={path:'note.md',stat:{size:12,mtime:1}};
    Object.assign(app.vault,{getAbstractFileByPath:()=>file,cachedRead,read:async()=> '---\nkey: value\n---\nbody'});
    const entry=a.getContent({file});
    await entry.promise;
    assert.equal(entry.markdown,'body');
  }
});
test('previews preserve links and body rules, recognize both image syntaxes', () => {
  const {api:a} = core();
  assert.equal(a.stripContent('---\ntags: a\n---\n[表示](https://example.com)\n本文---区切り---'), '表示\n本文---区切り---');
  assert.equal(a.extractThumb('![[images/a.png|200]]'), 'images/a.png');
  assert.equal(a.extractThumb('![x](images/a.png)'), 'images/a.png');
});

test('ordered candidates preserve title ties and folder filters without mutating the source',()=>{
  const {api:a,app}=core();
  const names=['café','CAFE','alpha','zulu','bravo'];
  app.vault.getMarkdownFiles=()=>names.map((basename,i)=>({path:String(i)+'.md',basename,parent:{path:['one','two','other','two','one'][i]},stat:{mtime:10,ctime:20}}));
  a.S.folderFilters=['one','two'];a.S.sortField='name';a.S.sortOrder='asc';
  const ordered=a.sortArr(a.candidatePages());
  assert.deepEqual(Array.from(ordered,p=>p.file.name),['bravo','café','CAFE','zulu']);
  assert.equal(a.filteredPages(ordered,false),ordered);
  assert.deepEqual(Array.from(a.getPages(),p=>p.file.name),names);
});

test('property sort substitutes file creation time while preserving zero dates and deterministic ties',()=>{
  const {api:a}=core();a.S.sortField='property';
  const pages=[{file:{path:'missing',property:null,ctime:5}},{file:{path:'b',property:10,ctime:0}},{file:{path:'a',property:10,ctime:0}},{file:{path:'epoch',property:0,ctime:100}}];
  a.S.sortOrder='asc';assert.deepEqual(Array.from(a.sortArr(pages),p=>p.file.path),['epoch','missing','a','b']);
  a.S.sortOrder='desc';assert.deepEqual(Array.from(a.sortArr(pages),p=>p.file.path),['a','b','missing','epoch']);
});
test('missing and invalid property dates mix with valid dates using file creation time',()=>{
  const {api:a}=core();a.S.sortField='property';
  const pages=[
    {file:{path:'valid-late',property:20,ctime:0}},
    {file:{path:'missing-new',property:null,ctime:100}},
    {file:{path:'invalid-a',property:null,ctime:50}},
    {file:{path:'valid-early',property:10,ctime:200}},
    {file:{path:'missing-old',property:null,ctime:0}},
    {file:{path:'invalid-b',property:null,ctime:50}}
  ];
  a.S.sortOrder='desc';assert.deepEqual(Array.from(a.sortArr(pages),p=>p.file.path),['missing-new','invalid-a','invalid-b','valid-late','valid-early','missing-old']);
  a.S.sortOrder='asc';assert.deepEqual(Array.from(a.sortArr(pages),p=>p.file.path),['missing-old','valid-early','valid-late','invalid-a','invalid-b','missing-new']);
  assert.equal(pages[1].file.property,null,'Sorting never writes a substitute property');
});
test('creation ranges use file creation time for absent, empty and invalid properties and retain valid property precedence',()=>{
  const {api:a,app}=core();
  const values=['2026-02-09T00:00:00','2026-02-09T23:59:59.999','2026-02-10T00:00:00',undefined,'bad',null,'',undefined];
  const within=Date.parse('2026-02-09T12:00:00'),outside=Date.parse('2026-02-11T12:00:00');
  app.vault.getMarkdownFiles=()=>values.map((value,i)=>({path:`${i}.md`,basename:String(i),parent:{path:'/'},stat:{mtime:outside,ctime:i===0||i===1||i===7?outside:within},i}));
  app.metadataCache.getFileCache=file=>({tags:[],frontmatter:{created:values[file.i]}});
  a.S.dateFrom='2026-02-09';a.S.dateTo='2026-02-09';a.S.dateField='property';a.S.sortField='property';
  assert.deepEqual(Array.from(a.filteredPages(),p=>p.file.path),['1.md','3.md','4.md','5.md','6.md','0.md']);
  a.S.sortOrder='asc';assert.deepEqual(Array.from(a.filteredPages(),p=>p.file.path),['0.md','3.md','4.md','5.md','6.md','1.md']);
  a.S.dateFrom='';assert.deepEqual(Array.from(a.filteredPages(),p=>p.file.path),['0.md','3.md','4.md','5.md','6.md','1.md']);
  a.S.dateFrom='2026-02-10';a.S.dateTo='';assert.deepEqual(Array.from(a.filteredPages(),p=>p.file.path),['2.md','7.md']);
  a.S.dateField='mtime';a.S.dateFrom='2026-02-09';a.S.dateTo='2026-02-09';assert.equal(a.filteredPages().length,0,'Modification ranges still use mtime, not ctime');
  assert.equal(a.getPages()[3].file.property,null,'Filtering leaves missing properties untouched');
});

test('tagless is ANDed with the tag expression',()=>{
  const {api:a,app}=core();
  app.vault.getMarkdownFiles=()=>[0,1].map(i=>({path:`${i}.md`,basename:String(i),parent:{path:'/'},stat:{mtime:0,ctime:0},i}));
  app.metadataCache.getFileCache=file=>({tags:file.i?['#work']:[]});
  a.S.noTagOnly=true;a.S.searchTree=a.parseFormula('#work');
  assert.equal(a.filteredPages().length,0);
  a.S.searchTree=a.parseFormula('NOT #work');
  assert.deepEqual(Array.from(a.filteredPages(),p=>p.file.path),['0.md']);
});

test('modified time sorts and filters by file mtime independently of created',()=>{
  const {api:a,app}=core();
  const dates=['2026-02-09T12:00:00','2026-02-10T12:00:00','2026-02-09T18:00:00'];
  app.vault.getMarkdownFiles=()=>dates.map((date,i)=>({path:`${i}.md`,basename:String(i),parent:{path:'/'},stat:{mtime:Date.parse(date),ctime:0},i}));
  app.metadataCache.getFileCache=()=>({tags:[],frontmatter:{created:'2000-01-01'}});
  a.S.sortField='mtime';a.S.dateField='mtime';
  a.S.sortOrder='desc';assert.deepEqual(Array.from(a.filteredPages(),p=>p.file.path),['1.md','2.md','0.md']);
  a.S.sortOrder='asc';assert.deepEqual(Array.from(a.filteredPages(),p=>p.file.path),['0.md','2.md','1.md']);
  a.S.dateFrom='2026-02-09';a.S.dateTo='2026-02-09';
  assert.deepEqual(Array.from(a.filteredPages(),p=>p.file.path),['0.md','2.md']);
});
