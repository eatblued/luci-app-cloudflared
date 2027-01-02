'use strict';
'require view';
'require poll';
'require uci';
'require view.cloudflared.common as cf';

const css = `
.cf-panel{--line:var(--border-muted,#e6e9ef);--ink:var(--text-strong,inherit);--muted:var(--text-color,inherit);background:var(--surface-color,transparent);border:1px solid var(--line);border-radius:18px;box-shadow:0 3px 12px #00000005;color:var(--ink);padding:22px clamp(15px,2vw,26px);container-type:inline-size}
.cf-panel *{box-sizing:border-box}
.cf-panel .cf-head,.cf-panel .cf-flex,.cf-panel .cf-buttons,.cf-panel .cf-label,.cf-panel .cf-state,.cf-panel button{display:flex;align-items:center}
.cf-panel .cf-head{margin:0;justify-content:space-between;gap:20px;flex-wrap:wrap}
.cf-panel .cf-flex{gap:14px}
.cf-panel .cf-logo{display:grid;place-items:center;background:rgba(245,135,35,.11);color:#ee8428;width:50px;height:50px;border-radius:15px}
.cf-panel .cf-name{font-size:21px;line-height:1.3;font-weight:650;letter-spacing:-.45px}
.cf-panel .cf-state{margin-top:4px;gap:7px;line-height:19px;font-size:13px}
.cf-panel .cf-dot{width:8px;height:8px;border-radius:50%;background:#939ba7;margin:0 1px}
.cf-panel[data-live=yes] .cf-state{color:light-dark(#08764b,#6cd9a5)}
.cf-panel[data-live=yes] .cf-dot{background:currentColor}
.cf-panel[data-live=wait] .cf-dot{background:#e5a127;box-shadow:0 0 0 4px #e5a1271a}
.cf-panel .cf-state{flex-wrap:wrap}
.cf-panel .cf-buttons{gap:8px}
.cf-panel button{margin:0;gap:8px;justify-content:center;cursor:pointer;padding:0 14px;height:36px;min-height:36px;border:1px solid var(--border-color,#d7dae3);border-radius:10px;background:transparent;box-shadow:none;color:var(--ink);font:inherit;font-size:14px;font-weight:400}
.cf-panel button:hover{background:#8881;border-color:var(--primary,#8055d9)}
.cf-panel button[data-action=settings]{color:#fff;background:var(--primary,#8055d9);border-color:transparent}

.cf-panel button[hidden]{display:none}
.cf-panel button:disabled{opacity:.55;cursor:wait}
.cf-panel .cf-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-top:1px solid var(--line);padding-top:21px;margin-top:22px}
.cf-panel .cf-cell:not(:first-child){border-left:1px solid var(--line);padding-left:clamp(18px,3.5cqw,52px)}
.cf-panel .cf-label{gap:7px;font-size:13px;line-height:20px;color:var(--muted);opacity:.87}
.cf-panel .cf-value{font-size:16px;font-weight:550;line-height:23px;margin-top:6px;font-variant-numeric:tabular-nums}
@container(max-width:490px){.cf-panel .cf-cell:not(:first-child){padding-left:9px}.cf-panel .cf-value{font-size:14px;overflow-wrap:anywhere}.cf-panel .cf-label{font-size:12px;gap:5px}}
@container(max-width:295px){.cf-panel .cf-cell .cf-label svg{display:none}}
@container(max-width:350px){.cf-panel .cf-label svg{width:14px;height:14px}.cf-panel .cf-grid{grid-template-columns:1.1fr 1fr 1fr}.cf-panel .cf-value{font-size:13px}}
@container(max-width:600px){.cf-panel .cf-buttons{width:100%}.cf-panel button{flex:1;font-size:13px;padding:0 9px}.cf-panel .cf-head{gap:14px}.cf-panel .cf-flex{gap:12px}
.cf-panel .cf-name{font-size:18px}.cf-panel .cf-logo{width:42px;height:42px;border-radius:13px}
.cf-panel .cf-logo svg{width:28px;height:28px}}
@media(max-width:520px){.cf-panel{padding:18px 15px}}
`;

function icon(d,size) {
	const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg');
	for (const [key,val] of Object.entries({viewBox:'0 0 24 24',width:size,height:size,fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true}))
		svg.setAttribute(key,val);
	const path=document.createElementNS(ns,'path');
	path.setAttribute('d',d);
	svg.appendChild(path);
	return svg;
}
return view.extend({
	handleSave:null, handleSaveApply:null, handleReset:null,
	load: function() {
		return Promise.all([cf.status(),uci.load('cloudflared')]);
	},
	render: function(data) {
		const box=(name,children)=>E('div',{'class':'cf-'+name},children);
		const state=box('status'), values={};
		const paths={
			restart:'M3 10a9 9 0 1 1 2 8M3 4v7h7',
			stop:'M7 5h10q2 0 2 2v10q0 2-2 2H7q-2 0-2-2V7q0-2 2-2Z',
			start:'M6 4l13 8-13 8Z',settings:'M4 12h16m-7-7 7 7-7 7'
		};
		const labels={start:_('启动'),stop:_('停止'),restart:_('重启'),settings:_('前往设置')};
		let busy=false, failedStart=false;
		const restart=E('button',{type:'button',click:()=>act('restart')});
		const toggle=E('button',{type:'button',click:()=>act(toggle.dataset.action)});
		function button(el,action) {
			if(el.dataset.action===action) return;
			el.dataset.action=action;
			el.replaceChildren(icon(paths[action],16),labels[action]);
		}
		button(restart,'restart');
		function cell(key,label,d) {
			values[key]=box('value');
			return box('cell',[box('label',[icon(d,16),label]),values[key]]);
		}
		const panel=box('panel',[
			E('style',{},css),
			box('head',[
				box('flex',[
					box('logo',[icon('M7 18a5 5 0 1 1 .4-10A7 7 0 0 1 20 11a3.5 3.5 0 0 1-1.5 7H7ZM8 14h8m-3-3 3 3-3 3',32)]),
					box('identity',[box('name','Cloudflared'),box('state',[box('dot'),state])])
				]),
				box('buttons',[toggle,restart])
			]),
			box('grid',[
				cell('family',_('Edge IP family'),'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20'),
				cell('transport',_('Transport protocol'),'M4 6h15l-3-3m3 3-3 3M20 18H5l3-3m-3 3 3 3'),
				cell('version',_('Core version'),'M12 3 3 8v9l9 5 9-5V8ZM3 8l9 5 9-5m-9 5v9M7.5 5.5l9 5')
			])
		]);
		function draw(s) {

			const known=!!(s && s.ok), live=known && !!s.running;
			const waiting=known && !live && !!s.retrying;
			const count=live && Number.isInteger(s.ready) && s.ready>=0;
			const ratio=count?' · '+s.ready+'/'+s.target:'';
			let label=_('状态未知'), tone='no';
			if (live || waiting) failedStart=false;
			if (live) {
				if (!count) label=_('运行中 · 健康状态未知');
				else if (!s.ready) label=_('正在连接')+ratio;
				else if (s.ready<s.target) label=_('部分连接')+ratio;
				else label=_('已连接')+ratio;
				tone=count && s.ready>=s.target?'yes':'wait';
			} else if (waiting) {
				label=_('等待重连'); tone='wait';
			} else if (known) label=_('已停止');
			panel.dataset.live=tone;
			state.textContent=label;
			restart.hidden=!(live || waiting);
			toggle.hidden=!known;
			if (L.hasViewPermission() === false) restart.hidden=toggle.hidden=true;
			const missing=known && (s.mode==='config'?!s.config_valid:!s.token_set);
			button(toggle, (live || waiting)?'stop':(missing || failedStart)?'settings':'start');
			values.version.textContent=known?s.version||_('未安装'):'—';
			const proto=uci.get('cloudflared','main','protocol'), ip=uci.get('cloudflared','main','edge_ip_version');
			const configured=x=>x+'（配置）';
			const transport=live && s.ready && s.transport;
			values.transport.textContent=({quic:'QUIC',http2:'HTTP/2'})[transport] || transport || configured(({quic:'QUIC',http2:'HTTP/2'})[proto]||'自动');
			values.family.textContent=live && s.ready && s.family || configured(({4:'IPv4',6:'IPv6'})[ip]||'自动');
			if(missing && !live && !waiting)
				state.textContent=s.mode==='config'?_('Configuration missing'):_('Token missing');

		}
		let snapshot=data[0], polling=false;
		async function refresh(full=false) {
			if(polling) return;
			polling=true;
			try {
				const s=full||!snapshot?.ok ? await cf.status() : await cf.ctl(['health'],'json');
				if(!s?.ok){draw({});return;}
				snapshot=Object.assign({},snapshot,s);
				draw(snapshot);
			} finally {polling=false;}
		}
		async function act(action) {
			if(busy) return;
			if(action==='settings') { location.href=L.url('admin/services/cloudflared/settings'); return; }
			busy=restart.disabled=toggle.disabled=true;
			try {
				await cf.service(action);
				await refresh(true);
				if (action==='start' && snapshot?.ok && !snapshot.running && !snapshot.retrying) {
					failedStart=true;
					draw(snapshot);
					cf.notify(_('隧道未启动，请检查设置和日志。'),'warning');
				}
			}
			catch(err) { cf.notify(String(err),'error'); }
			finally { busy=restart.disabled=toggle.disabled=false; }
		}
		draw(data[0]);
		this._pollFn=()=>busy||document.hidden?null:refresh();
		poll.add(this._pollFn,5);
		return panel;
	},
	unload: function() { if(this._pollFn) poll.remove(this._pollFn); }
});
