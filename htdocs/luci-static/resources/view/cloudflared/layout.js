'use strict';
'require baseclass';
'require uci';
'require ui';

const css = `
#view .cf-edit{--cf-tab:#7952db;--muted:#68718a;--selected:#fff;--green:#13815d;--cf-accent:#7954df;--cf-primary:#7954df;--lav:#f0ebff;color:var(--text-strong,inherit);font-size:15px;line-height:1.5}
:root[data-argon-mode="dark"] #view .cf-edit{--cf-tab:#baa5ff;--muted:#abaab4;--selected:#404046;--green:#59d4a4;--cf-primary:#6850bc;--cf-accent:#7659ce;--lav:#37304b}
@media(prefers-color-scheme:dark){:root:not([data-argon-mode="light"]) #view .cf-edit{--cf-tab:#baa5ff;--muted:#abaab4;--selected:#404046;--green:#59d4a4;--cf-primary:#6850bc;--cf-accent:#7659ce;--lav:#37304b}}
#view .cf-edit{--selected:light-dark(#fff,#404046);--cf-tab:light-dark(#7952db,#baa5ff);--lav:light-dark(#f0ebff,#37304b);--muted:var(--muted-text,#787d88);--green:light-dark(#13815d,#59d4a4);--cf-primary:light-dark(#7954df,#6850bc);display:block}
#view .cf-edit :is(.row,.field,label,.flex,p,button,input,select,textarea){margin:0;float:none}
#view .cf-edit .row{flex-wrap:wrap}
#view .cf-edit input:not(.sw),#view .cf-edit select{height:40px}
#view .cf-edit .well button{margin-left:auto}
#view .cf-edit .plain{white-space:nowrap}
#view .cf-edit .inline input{flex:1}
#view .cf-edit .seg button{font-weight:450}
#view .cf-edit button:hover:not(:disabled){filter:brightness(1.08)}
#view .cf-edit .hero .inline{flex-wrap:wrap}
#view .cf-edit #cf-summary{overflow-wrap:anywhere}
#view .cf-edit .details .field{min-width:0}
#view .cf-edit .row::before,#view .cf-edit .row::after{content:none}
#view .cf-edit .glyph{font-style:normal}
#view .cf-edit h2{padding:0;background:none;border:0;color:inherit}
#view .cf-edit :is(button,input,textarea,select){box-shadow:none;min-width:0;max-width:100%}
#view .cf-edit :is(.well,.num,.seg) button{margin:0}
#view .cf-edit :is(.logo,.well,button) .glyph{color:inherit}
#view .cf-edit pre{max-height:300px;overflow:auto;overflow-wrap:anywhere}
#view .cf-edit .sw{position:static;opacity:1;display:inline-block;flex-shrink:0;min-width:38px}

#view .cf-edit button,#view .cf-edit input,#view .cf-edit textarea,#view .cf-edit select{font:inherit;color:inherit}
#view .cf-edit button,#view .cf-edit select,#view .cf-edit summary{cursor:pointer}
#view .cf-edit button{background:transparent;border:1px solid var(--border-color);border-radius:10px;padding:0 16px;min-height:38px;line-height:1.3;display:inline-flex;align-items:center;justify-content:center;gap:7px;font-size:14px}
#view .cf-edit button:hover{background:var(--surface-muted)}
#view .cf-edit button:disabled{opacity:.55;cursor:default}
#view .cf-edit *{box-sizing:border-box}
#view .cf-edit .row,#view .cf-edit .flex,#view .cf-edit .tools,#view .cf-edit .right,#view .cf-edit summary,#view .cf-edit h2,#view .cf-edit .pill{display:flex;align-items:center;gap:10px}
#view .cf-edit [hidden]{display:none!important}
#view .cf-edit .right,#view .cf-edit .tools{margin-left:auto}
#view .cf-edit .panel{background:var(--surface-color);border:1px solid var(--border-muted);border-radius:18px;box-shadow:0 3px 12px #00000005;padding:0 28px;margin:0 0 16px}
#view .cf-edit .row{padding:22px 0;justify-content:space-between}
#view .cf-edit .flex{gap:13px}
#view .cf-edit h2{font-size:17px;margin:0;letter-spacing:-.25px;font-weight:620}
#view .cf-edit svg{display:block;flex:none}
#view .cf-edit .glyph{color:var(--cf-tab);display:flex;align-items:center}
#view .cf-edit .line,#view .cf-edit details{border-top:1px solid var(--border-muted)}
#view .cf-edit .group{padding:4px 0 24px;display:grid;gap:17px}
#view .cf-edit .field{display:grid;align-items:center;grid-template-columns:142px minmax(0,1fr);gap:10px;font-size:14px}
#view .cf-edit .field>span,#view .cf-edit .sub{color:var(--text-color)}
#view .cf-edit .field>.flex{min-width:0}
#view .cf-edit .seg,#view .cf-edit .num{display:flex;background:var(--surface-inset);padding:4px;border-radius:10px;gap:3px;min-width:0}
#view .cf-edit .seg button{flex:1;height:32px;padding:0 10px;border:0;min-height:32px;border-radius:7px;white-space:nowrap;color:var(--muted)}
#view .cf-edit .seg button.active{color:var(--text-strong);font-weight:550;background:var(--selected);box-shadow:0 1px 4px #0001}
#view .cf-edit .wide{max-width:430px}
#view .cf-edit .sw{appearance:none;cursor:pointer;width:38px!important;height:22px!important;background-image:none!important;border:0!important;border-radius:15px;background:var(--border-color);margin:0;padding:3px;transition:.15s}
#view .cf-edit .sw:checked{background-color:var(--cf-accent)}
#view .cf-edit .sw:before{display:block;content:"";width:16px;height:16px;background:white;box-shadow:0 1px 4px #1112;border-radius:50%;transition:.15s}
#view .cf-edit .sw:checked:before{transform:translateX(16px)}
#view .cf-edit label.flex,#view .cf-edit .sub,#view .cf-edit small{font-size:14px}
#view .cf-edit small{color:var(--muted)}
#view .cf-edit .well,#view .cf-edit select,#view .cf-edit textarea,#view .cf-edit input:not(.sw){min-width:0;border:1px solid var(--border-color);background:transparent;padding:9px 13px;border-radius:10px;width:100%;line-height:20px;font-size:14px}
#view .cf-edit .well{display:flex;align-items:center;gap:10px;color:var(--muted);height:40px}
#view .cf-edit .well button{min-height:28px;padding:0 4px;border:0;margin-left:auto;color:var(--cf-tab)}
#view .cf-edit .well b{font-weight:500;letter-spacing:2px}
#view .cf-edit .well small{font-size:13px}
#view .cf-edit .well svg{color:var(--green)}
#view .cf-edit textarea{resize:vertical;min-height:98px;font-family:monospace}
#view .cf-edit .cols{padding:22px 0 24px;display:grid;grid-template-columns:1fr 1fr .56fr;gap:26px}
#view .cf-edit .cols label{display:block;font-size:14px;color:var(--text-color);margin-bottom:10px}
#view .cf-edit .num{padding:3px;border:1px solid var(--border-color);background:transparent}
#view .cf-edit .num button{padding:0;width:32px;height:32px;min-height:32px;border:0;font-size:20px}
#view .cf-edit .num input[type=number]{height:32px;border:0;padding:0;text-align:center;appearance:textfield;-moz-appearance:textfield}
#view .cf-edit .num input::-webkit-inner-spin-button{appearance:none}
#view .cf-edit summary{list-style:none;min-height:61px;font-size:14px;font-weight:520}
#view .cf-edit summary::-webkit-details-marker{display:none}
#view .cf-edit summary>small{margin-left:auto;font-weight:400;font-size:13px}
#view .cf-edit summary:after{content:"";width:7px;height:7px;transform:rotate(45deg);border:solid var(--muted);border-width:0 1.6px 1.6px 0;margin:0 5px 4px 8px}
#view .cf-edit summary:not(:has(small)):after{margin-left:auto}
#view .cf-edit details[open]>summary:after{transform:rotate(225deg);margin-bottom:-4px}
#view .cf-edit .primary{background:var(--cf-primary);color:#fff;border-color:transparent;font-weight:550}
#view .cf-edit .primary:hover{background:var(--cf-accent);filter:brightness(1.08)}
#view .cf-edit .actions{display:flex;justify-content:flex-end;gap:10px}
#view .cf-edit .actions button{min-width:94px}
#view .cf-edit .actions .primary{min-width:126px}
#view .cf-edit .hero{padding:26px 0}
#view .cf-edit .logo{background:#f68a231a;color:#ef8527;width:54px;height:54px;display:grid;place-items:center;border-radius:16px}
#view .cf-edit .hero h2{font-size:20px}
#view .cf-edit .hero small{font-size:13px}
#view .cf-edit .hero .flex{gap:16px}
#view .cf-edit .hero p{margin:3px 0 0}
#view .cf-edit .hero strong{font-size:18px}
#view .cf-edit .inline{display:flex;align-items:center;gap:8px}
#view .cf-edit .tiny{font-size:13px;color:var(--muted)}
#view .cf-edit .full{flex:1}
#view .cf-edit .mini{display:flex;gap:12px;align-items:center;padding:16px 0;font-size:14px}
#view .cf-edit .plain{border:0;min-height:30px;color:var(--cf-tab);padding:2px 5px}
#view .cf-edit .details{padding-bottom:22px;display:grid;gap:15px}
#view .cf-edit .details .flex{flex-wrap:wrap}
#view .cf-edit .chip{color:var(--cf-tab);font-size:12px;padding:2px 8px;background:var(--lav);border-radius:6px;font-weight:500}
@media(max-width:760px){
#view .cf-edit .panel{padding:0 18px}
#view .cf-edit .cols{grid-template-columns:1fr;gap:16px;padding:18px 0}
#view .cf-edit .cols label{margin-bottom:7px}
#view .cf-edit .row{padding:18px 0;flex-wrap:wrap}
#view .cf-edit .field{grid-template-columns:1fr;gap:7px}
#view .cf-edit .field:has(>.sw){display:flex;justify-content:space-between}
#view .cf-edit .field .wide{max-width:none}
#view .cf-edit .group{gap:15px;padding-bottom:18px}
#view .cf-edit .num{max-width:100%}
#view .cf-edit .tools{width:100%;margin:4px 0 0}
#view .cf-edit .tools button{flex:1}
#view .cf-edit .seg button{padding:0 5px;font-size:13px}
#view .cf-edit .actions button{flex:1}
#view .cf-edit .field .flex{gap:8px}
#view .cf-edit .well b{letter-spacing:0}
#view .cf-edit .hero h2{font-size:17px}
#view .cf-edit .hero .flex{gap:11px}
#view .cf-edit .hero small{font-size:12px}
#view .cf-edit summary>small{max-width:58%;text-align:right;font-size:12px}
#view .cf-edit summary{gap:7px}
#view .cf-edit summary:after{margin-left:2px}
#view .cf-edit .mini{flex-wrap:wrap}
#view .cf-edit .chip{display:none}
#view .cf-edit .hero .logo{width:46px;height:46px}
#view .cf-edit .details .flex button{flex:auto}}
#view .cf-edit #cf-refreshLog{display:inline-flex;align-items:center;justify-content:center;gap:6px;box-sizing:border-box;width:82px;min-width:82px;height:36px;min-height:36px;padding:0;font-size:14px;border-radius:10px}
#view .cf-edit #cf-level button{height:32px;min-height:32px;font-size:13px;box-sizing:border-box}
@media(max-width:600px){#view .cf-edit #cf-refreshLog{width:72px;min-width:72px}#view .cf-edit #cf-level button{height:36px;min-height:36px}}
@media(max-width:365px){#view .cf-edit #cf-refreshLog{width:36px;min-width:36px}#view .cf-edit #cf-refreshLog span{display:none}}

#view .cf-edit #cf-check{min-width:106px;height:36px;min-height:36px;font-size:14px;padding:0 12px}
#view .cf-edit .tools:has(#cf-install[hidden]){width:auto;margin:0 0 0 auto}
@media(max-width:365px){#view .cf-edit .hero .tools:has(#cf-install[hidden]){width:100%}}
`;
const shapes = {sliders:'M4 7h4m5 0h7M4 17h9m5 0h2M8 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M13 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',cloud:'M7 18a5 5 0 1 1 .4-10A7 7 0 0 1 20 11a3.5 3.5 0 0 1-1.5 7H7ZM8 14h8m-3-3 3 3-3 3',refresh:'M3 11a9 9 0 1 1 2 7M3 4v7h7',shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5ZM8 12l3 3 5-6',log:'M5 3h10l4 4v14H5ZM9 11h6m-6 5h6',pkg:'M12 3 3 8v9l9 5 9-5V8ZM3 8l9 5 9-5m-9 5v9M7.5 5.5l9 5'};

// Only static markup from the two views is parsed. Runtime values use textContent/value.
return baseclass.extend({
	create(template, section) {
		const root = E('div', { class: 'cf-edit' });
		root.innerHTML = template;
		root.prepend(E('style', {}, css));
		const get = id => root.querySelector('#cf-' + id);
		const save = root.querySelector('[data-save]');
		const reset = root.querySelector('[data-reset]');
		const writable = L.hasViewPermission() !== false;
		const fields = [];
		const changes = () => fields.filter(f => f.read() !== f.initial);
		let saving = false;

		for (const el of root.querySelectorAll('[data-i]')) {
			const name = el.dataset.i;
			el.className = 'glyph';
			const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
			const size = name === 'cloud' ? 32 : 18;
			for (const [k,v] of Object.entries({viewBox:'0 0 24 24',width:size,height:size,fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true}))
				svg.setAttribute(k,v);
			const path = document.createElementNS(svg.namespaceURI,'path');
			path.setAttribute('d', shapes[name]);
			svg.appendChild(path);
			el.appendChild(svg);
		}

		function bind(id, key, fallback, choices) {
			const el = get(id);
			const flag = el.type === 'checkbox';
			const current = uci.get('cloudflared', section, key);
			const initial = current == null || current === '' ? fallback : String(current);
			const read = () => choices ? el.dataset.value : flag ? (el.checked ? '1':'0') : el.value;
			const write = value => {
				if (choices) {
					el.dataset.value = value;
					for (const b of el.children) {
						const selected = b.value === value;
						b.classList.toggle('active', selected);
						b.setAttribute('aria-pressed', String(selected));
					}
				} else if (flag) el.checked = value === '1';
				else el.value = value;
			};
			if (choices) {
				const labels = el.dataset.choices.split('|');
				choices.forEach((value, i) => {
					const b = E('button', { type:'button', value }, labels[i]);
					b.onclick = () => { write(value); el.dispatchEvent(new Event('change',{bubbles:true})); };
					el.appendChild(b);
				});
			} else if (el.tagName === 'SELECT' && !Array.from(el.options).some(o => o.value === initial))
				el.add(new Option(initial, initial));
			write(initial);
			fields.push({key, read, write, initial});
			return el;
		}

		function actions(onReset, validate, writeFiles) {
			if (!writable) {
				root.querySelectorAll('input,textarea,button,select').forEach(el => el.disabled = true);
				return;
			}
			reset.onclick = () => {
				fields.forEach(f => f.write(f.initial));
				onReset();
			};
			save.onclick = async () => {
				if (saving) return;
				let written;
				try {
					validate();
					const pending = changes().map(f => [f.key, f.read()]);
					saving = save.disabled = reset.disabled = true;
					written = writeFiles && await writeFiles(pending);
					if (pending.length) {
						for (const [key,val] of pending) uci.set('cloudflared',section,key,val);
						await uci.save();
						await ui.changes.apply(true);
					} else if (!written) {
						ui.addNotification(null,E('p',{},'没有需要保存的更改'),'info');
					}
					if (written && written.commit) await written.commit();
				} catch(e) {
					if (written && written.rollback) {
						try { await written.rollback(); }
						catch (_) { e = new Error('恢复失败，请检查配置文件及服务状态。'); }
					}
					ui.addNotification(null,E('p',{},String(e.message || e)),'error');
				} finally { saving = save.disabled = reset.disabled = false; }
			};
		}
		return { root, get, bind, actions, changes, writable };
	}
});
