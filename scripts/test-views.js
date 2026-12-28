// Run the actual view modules in a temporary headless browser. Never contact a router.
'use strict';
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {spawnSync} = require('node:child_process');
const base = path.join(__dirname,'../htdocs/luci-static/resources/view/cloudflared');
const source = name => fs.readFileSync(path.join(base,name+'.js'),'utf8');
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'cf-view-'));
const chrome = process.env.CHROME_BIN || (process.platform==='darwin'
	? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const html = `<!doctype html><html lang="zh-CN" data-argon-mode="dark"><meta charset="utf-8">
<title>pending</title><body><div id="maincontent"><div id="view"></div></div>
<script>
const E=(tag,attrs={},contents=[])=>{
	const el=document.createElement(tag);
	for(const [k,v] of Object.entries(attrs)) typeof v==='function'?el.addEventListener(k,v):el.setAttribute(k,v);
	el.append(...[contents].flat());return el;
};
const baseclass={extend:x=>x},view=baseclass,poll={add(){},remove(){}},_=x=>x;
const L={hasViewPermission:()=>true,resolveDefault:p=>p,url:p=>p};
const values={main:{enabled:'1',mode:'token'},update:{channel:'stable'}};
const calls=[],writes=[],changes=[];
let applied=0;
const uci={load:async()=>{},get:(_,s,k)=>values[s][k],set:(_,s,k,v)=>{changes.push(k);values[s][k]=v},save:async()=>{}};
const ui={changes:{apply(){applied++}},addNotification(){}};
const data={ok:true,version:'1.2.3',running:1,ready:4,target:4,pid:'123',arch:'amd64',token_set:1,mode:'token',enabled:1};
const fs={read:async()=>'',write:async(...a)=>writes.push(a),exec_direct:async(_,args)=>{
	calls.push(args[0]);
	if(args[0]==='status')return data;
	if(args[0]==='check')return {ok:true,tag:'1.2.4',update_available:1};
	if(args[0]==='log')return 'example';
	if(args[0]==='stop')data.running=0;
	return {ok:true};
}};
const cf=(function(){${source('common')}})();
const layout=(function(){${source('layout')}})();
const views={status:(function(){${source('status')}})(),settings:(function(){${source('settings')}})(),update:(function(){${source('update')}})()};
const $=id=>document.getElementById('cf-'+id);
const assert=(v,s)=>{if(!v)throw Error(s)};
const show=async name=>{const page=views[name];document.getElementById('view').replaceChildren(await page.render(await page.load()))};
(async()=>{
	if(location.search){await show(location.search.slice(1));return}
	await show('status');
	assert(!calls.includes('log') && document.querySelector('.cf-pid').textContent==='PID 123','status');
	const status=()=>document.querySelector('.cf-status').textContent;
	assert(status()==='已连接 · 4/4','ready');
	for(const [n,text] of [[2,'部分连接 · 2/4'],[0,'正在连接 · 0/4'],[null,'运行中 · 健康状态未知']]){
		data.ready=n;await views.status._pollFn();assert(status()===text,text);
	}
	data.running=0;data.retrying=1;await views.status._pollFn();
	assert(status()==='等待重连' && document.querySelector('[data-action="stop"]'),'retry');
	data.retrying=0;
	document.querySelector('[data-action="stop"]').click();
	await new Promise(r=>setTimeout(r,30));
	assert(document.querySelector('[data-action="start"]'), 'stopped state');
	await views.status._pollFn();
	await show('settings');
	assert(!document.querySelector('#cf-channel') && !$('masked').hidden,'settings');
	$('manager').lastChild.click(); assert($('token').hidden && !$('yaml').hidden,'local mode');
	$('manager').firstChild.click(); $('ip').lastChild.click(); $('plus').click();
	await document.querySelector('[data-save]').onclick();
	assert(changes.join(',')==='edge_ip_version,ha_connections' && !writes.length && applied===1,'save changed fields only');
	await show('settings'); $('change').click(); $('secret').value='unit-test';
	await document.querySelector('[data-save]').onclick();
	assert(writes.length===1 && writes[0][2]===384 && !$('secret').value && calls.includes('restart'),'file-only restart');
	await show('update');
	assert(!calls.includes('log') && $('schedule').hidden && $('pinned').hidden,'closed log');
	await $('check').onclick();assert(!$('install').hidden,'check');
	$('auto').click();$('channel').lastChild.click();
	assert(!$('schedule').hidden && !$('pinned').hidden,'dependent options');
	$('pin').value='1.2.5';await document.querySelector('[data-save]').onclick();
	assert(values.update.channel==='pinned' && values.update.pinned_version==='1.2.5' && applied===2,'channel save');
	$('logPanel').open=true; await $('logPanel').ontoggle(); assert(calls.includes('log'),'log');
	document.title='PASS';
})().catch(e=>document.title=String(e));
</script></body></html>`;
try {
	const file=path.join(dir,'test.html');
	fs.writeFileSync(file,html);
	const result=spawnSync(chrome,['--headless','--disable-gpu','--disable-background-networking','--user-data-dir='+dir,'--virtual-time-budget=2000','--dump-dom','file://'+file],{encoding:'utf8',timeout:20000});
	if(result.error?.code==='ENOENT'){console.log('Browser checks skipped: set CHROME_BIN');}
	else if(!result.stdout?.includes('<title>PASS</title>'))throw Error(result.stdout?.match(/<title>(.*?)<\/title>/)?.[1] || result.error || 'browser failure');
	else console.log('View checks passed');
} finally {fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});}
