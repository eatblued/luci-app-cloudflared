'use strict';
'require view';
'require poll';
'require uci';
'require fs';
'require view.cloudflared.common as cf';
'require view.cloudflared.layout as layout';

const template = `<style>
#view .cf-edit .row.cf-log-row{padding:12px 0}
#view .cf-edit .row.cf-output{padding-top:0;justify-content:flex-start;gap:14px}
#view .cf-output label{white-space:nowrap}
#view .cf-output #cf-loglevel{width:105px}
#view .cf-output small{color:var(--muted);font-size:13px}
#view .cf-edit .cf-filter{border-top:1px solid var(--border-muted,#8883)}
#view .cf-stream{overflow:auto;max-height:58vh;padding-bottom:10px;scrollbar-width:thin}
#view .cf-entry{display:grid;grid-template-columns:44px max-content minmax(0,1fr);gap:2px 9px;align-items:start;padding:5px 0;border-top:1px solid #8882;font:13px/19px ui-monospace,monospace;overflow-wrap:anywhere}
#view .cf-entry time{color:var(--muted);min-width:8ch;white-space:nowrap;overflow-wrap:normal;font-variant-numeric:tabular-nums}
#view .cf-entry b{color:var(--green);font:500 12px/19px system-ui;text-align:center;border-radius:6px;background:#12ab8315}
#view .cf-entry.warn b{color:light-dark(#985600,#ffbf62);background:#f2a32720}
#view .cf-entry.error b{color:light-dark(#b42c43,#ff8997);background:#e14d601a}
#view #cf-search{width:min(100%,270px)}

#view #cf-feedback{color:var(--muted);font-size:13px;padding-bottom:8px}
@media(max-width:600px){#view .cf-entry{grid-template-columns:44px max-content minmax(0,1fr);gap:2px 9px}#view .cf-entry span{grid-column:1/-1}#view #cf-search{width:100%}}
#view button.log-back{background:none;border:none;padding:0 4px;margin-left:6px;min-height:0;height:auto;min-width:0;font-size:12px;color:var(--primary,#9676ed);box-shadow:none}
#view button.log-back[hidden]{display:none}
</style>
<div class="panel">
<div class="row cf-log-row"><h2><i data-i="log"></i>运行日志</h2>
<div class="flex"><label class="flex">自动刷新<input class="sw" type="checkbox" id="cf-autoLog" checked></label>
<button type="button" id="cf-refreshLog"><i data-i="refresh"></i>刷新</button></div></div>
<div class="row cf-log-row cf-output">
<label class="flex">日志级别<select id="cf-loglevel" aria-describedby="cf-levelHelp">
<option value="debug">调试</option><option value="info">信息</option>
<option value="warn">警告</option><option value="error">错误</option><option value="fatal">致命</option>
</select></label>
<small id="cf-levelHelp" role="status"></small>
<div class="flex" id="cf-levelActions" hidden><button type="button" data-reset>取消</button><button type="button" class="primary" data-save>保存并应用</button></div>
</div>
<div class="row cf-log-row cf-filter"><div class="seg" id="cf-level"><button type="button" class="active">全部</button><button type="button">信息</button><button type="button">警告</button><button type="button">错误</button></div>
<input id="cf-search" type="search" aria-label="搜索运行日志" placeholder="搜索日志"></div>
<div id="cf-feedback" role="status"></div>
<div class="cf-stream" id="cf-stream" tabindex="0" aria-label="隧道运行日志"></div><small class="cf-log-note">存储位置　/tmp/cloudflared.log</small></div>`;

function parse(line) {
	const parts=line.match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d) (INF|DBG|WRN|ERR|FTL) (.*)$/);
	const severity=parts?parts[3]:'INF';
	const level=/^(ERR|FTL)$/.test(severity)?2:severity==='WRN'?1:0;
	return {line,level,label:severity==='DBG'?'调试':severity==='FTL'?'致命':['信息','警告','错误'][level],time:parts?parts[2]:'—',message:parts?parts[4]:line};
}

return view.extend({
	handleSave:null,handleSaveApply:null,handleReset:null,
	async load(){await uci.load('cloudflared');return this.readLog();},
	readLog(){
		return fs.exec_direct(cf.CTL,['runtime-log'],'text',false,false).catch(()=>null);
	},
	render(data){
		const {root,get,bind,changes,actions,writable}=layout.create(template,'main');
		const output=bind('loglevel','loglevel','info');
		const descriptions={
			debug:'记录所有级别，可能包含敏感信息，建议仅在排障时开启。',
			info:'记录信息、警告、错误和致命错误。',
			warn:'仅记录警告、错误和致命错误。',
			error:'仅记录错误和致命错误。',
			fatal:'仅记录致命错误。'
		};
		function describe(){
			const pending=changes().length>0;
			get('levelActions').hidden=!pending || !writable;
			get('levelHelp').textContent=(descriptions[output.value] || '')+
				(pending?' 应用后隧道会短暂重连，已有日志不变。':'');
		}
		output.disabled=!writable;
		output.onchange=describe;
		if(writable) actions(describe,()=>{});
		describe();
		const stream=get('stream'),auto=get('autoLog'),refresh=get('refreshLog'),search=get('search');
		let entries=[],level=0,failed=false,stamp='';
		function draw(){
			const needle=search.value.trim().toLowerCase();
			const shown=entries.filter(e=>(!level||(level===1?e.label==='信息':level-1===e.level))&&(e.label+' '+e.line).toLowerCase().includes(needle));
			get('feedback').textContent=(failed?'读取失败，请重试':stamp+' 更新')+
				(entries.length?' · '+shown.length+' / '+entries.length+' 条 · 最新在前':failed?'':' · 暂无隧道运行日志');
			if(entries.length && !shown.length) get('feedback').textContent+=' · 没有匹配的日志';
			const top=stream.scrollTop;
			stream.replaceChildren(...shown.map(e=>{
				const row=E('div',{class:'cf-entry '+['info','warn','error'][e.level]});
				const time=E('time',{title:e.line.slice(0,19)}),tag=E('b'),message=E('span');
				time.textContent=e.time;
				tag.textContent=e.label;
				message.textContent=e.message;
				row.append(tag,time,message);
				return row;
			}));
			stream.scrollTop=top;paused();
		}
		function apply(text){
			failed=typeof text!=='string';
			if(!failed){
				stamp=new Date().toTimeString().slice(0,8);
				entries=text.split('\n').filter(Boolean).slice(-200).reverse().map(parse);
			}
			draw();
		}
		async function reload(){
			if(refresh.disabled)return;
			refresh.disabled=true;
			try{apply(await this.readLog());}finally{refresh.disabled=false;}
		}
		const update=reload.bind(this);
		refresh.onclick=update;
		auto.onchange=()=>{if(auto.checked)update();};
		var topLink = E('button', {type:'button',class:'log-back',hidden:true}, _('Paused · Back to top'));
		topLink.onclick=function(){ stream.scrollTop=0; paused(); };
		function paused(){
			topLink.hidden = stream.scrollTop <= 0;
			topLink.textContent = auto.checked ? _('Paused · Back to top') : '回顶部';
			if(!topLink.hidden && !topLink.parentNode) get('feedback').appendChild(topLink);
		}
		stream.addEventListener('scroll',paused,{passive:true});
		auto.addEventListener('change',paused);
		search.oninput=()=>{stream.scrollTop=0;draw()};
		const buttons=get('level').querySelectorAll('button');
		buttons.forEach((b,i)=>{
			b.setAttribute('aria-pressed',String(i===0));
			b.onclick=()=>{
				level=i;stream.scrollTop=0;
				buttons.forEach((el,j)=>{el.classList.toggle('active',i===j);el.setAttribute('aria-pressed',String(i===j));});
				draw();
			};
		});
		apply(data);
		this._pollFn=()=>auto.checked&&!document.hidden&&stream.scrollTop===0?update():null;
		poll.add(this._pollFn,10);
		return root;
	},
	unload(){if(this._pollFn)poll.remove(this._pollFn);}
});
