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
let applied=0, failRestart=false;
const uci={load:async()=>{},get:(_,s,k)=>values[s][k],set:(_,s,k,v)=>{changes.push(k);values[s][k]=v},save:async()=>{}};
const ui={changes:{apply(){applied++}},addNotification(){}};
const data={ok:true,version:'1.2.3',running:1,ready:4,target:4,arch:'amd64',token_rev:"old",yaml_rev:"old",token_set:1,mode:'token',enabled:1};
const fs={read:async()=>'',write:async(...a)=>writes.push(a),exec_direct:async(_,args)=>{
	calls.push(args[0]);
	if(args[0]==='edit')calls.push('edit:'+args[1]);
	if(args[0]==='restart' && failRestart)throw Error('test restart failure');
	if(args[0]==='status'||args[0]==='health')return {...data};
	if(args[0]==='check')return {ok:true,tag:'1.2.4',update_available:1};
	if(args[0]==='runtime-log')return ['INF Online','WRN Retrying','ERR <img src=x>','DBG trace','FTL stopped'].map(m=>'2026-12-29 15:42:03 '+m).join(String.fromCharCode(10));
	if(args[0]==='log')return 'example';
	if(args[0]==='stop')data.running=0;
	return {ok:true};
}};
const cf=(function(){${source('common')}})();
const layout=(function(){${source('layout')}})();
const views={logs:(function(){${source('logs')}})(),status:(function(){${source('status')}})(),settings:(function(){${source('settings')}})(),update:(function(){${source('update')}})()};
const $=id=>document.getElementById('cf-'+id);
const assert=(v,s)=>{if(!v)throw Error(s)};
const show=async name=>{const page=views[name];document.getElementById('view').replaceChildren(await page.render(await page.load()))};
(async()=>{
	if(location.search){await show(location.search.slice(1));return}
	await show('status');
	assert(!calls.includes('log') && !document.querySelector('.cf-pid') && !document.querySelector('.cf-state').textContent.includes('PID'),'status');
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
	await show('logs');
	assert(!$('loglevel') && !document.querySelector('[data-save]'),'read only log page');
	assert(Array.from($('level').children,b=>b.textContent).join(',')==='全部,调试,信息,警告,错误','severity tabs');
	for(let i=1;i<=4;i++){
		$('level').children[i].click();
		assert($('stream').children.length===(i===4?2:1) && Array.from($('stream').children).every(row=>row.querySelector('b').textContent===$('level').children[i].textContent),'exact severity');
	}
	assert($('stream').querySelector('.error span').textContent==='FTL stopped','preserve fatal marker');
	$('level').children[0].click();
	assert(document.querySelectorAll('.cf-entry').length===5 && !document.querySelector('#cf-stream img'),'safe log text');
	assert(document.querySelector('.cf-entry.info span').textContent==='Online','prefer core severity');
	assert(document.querySelector('.cf-entry.info > b:first-child + time + span'),'severity before time');
	assert(document.querySelector(".cf-entry.info").offsetHeight===30,"compact log height");
	$('level').children[2].click();
	assert($('stream').children.length===1 && $('stream').textContent.includes('Online'),'info filter');
	$('level').children[3].click();
	assert($('stream').children.length===1 && $('stream').textContent.includes('Retrying'),'warning filter');
	$('search').value='absent';$('search').oninput();
	assert(!$('stream').children.length,'search');
	$('autoLog').checked=false;
	assert(views.logs._pollFn()===null,'pause');
	assert(!changes.length && !applied,'filter must never write');
	await show('settings');
	assert(!$('loglevel') && !$('level'),'no duplicate');
	assert(!document.querySelector('#cf-channel') && !$('masked').hidden,'settings');
	assert(!$('metrics') && !$('udp') && !document.querySelector('#view details'),'no advanced options');
	assert($('enable').closest('label').textContent==='启用并开机自启','enable label');
	$('enable').click();
	await document.querySelector('[data-save]').onclick();
	assert(changes.join(',')==='enabled' && values.main.enabled==='0','disable tunnel only');
	changes.length=0;applied=0;
	await show('settings');
	assert(!$('enable').checked,'restore disabled state');
	$('enable').click();
	await document.querySelector('[data-save]').onclick();
	assert(changes.join(',')==='enabled' && values.main.enabled==='1','enable tunnel only');
	changes.length=0;applied=0;
	await show('settings');
	$('manager').lastChild.click(); assert($('token').hidden && !$('yaml').hidden,'local mode');
	$('manager').firstChild.click(); $('ip').lastChild.click(); $('plus').click();
	await document.querySelector('[data-save]').onclick();
	assert(changes.join(',')==='edge_ip_version,ha_connections' && !writes.length && applied===1,'save changed fields only');
	await show('settings'); $('change').click(); $('secret').value='unit-test';
	await document.querySelector('[data-save]').onclick();
	assert(writes.length===1 && writes[0][0].includes('.draft-') && writes[0][2]===384 && calls.includes('edit') && !$('secret').value && calls.includes('restart'),'file-only restart');
	assert(calls.includes('edit:finish'),'finish transaction');
	await show('settings'); $('change').click(); $('secret').value='test-rollback';
	failRestart=true;
	await document.querySelector('[data-save]').onclick();
	failRestart=false;
	assert(calls.includes('edit:restore'),'restore on restart failure');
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
