'use strict';
'require view';
'require uci';
'require view.cloudflared.common as cf';
'require view.cloudflared.layout as layout';
'require poll';

const template = `<div class="panel"><div class="row hero"><div class="flex"><div class="logo"><i data-i="cloud"></i></div><div><h2>Cloudflared 核心 <span class="chip" id="cf-channelTag">正式版</span></h2><p class="inline"><strong id="cf-ver">—</strong><small id="cf-latest">尚未检查更新</small></p></div></div><div class="tools"><button type="button" class="primary" id="cf-check"><i data-i="refresh"></i>检查更新</button><button type="button" id="cf-install" hidden>立即更新</button></div></div>
<details><summary><i data-i="pkg"></i>版本管理<small>指定版本、回滚、详情</small></summary>
<div class="details"><div class="field"><span>指定版本</span><div class="inline"><input id="cf-tag" class="wide" aria-label="指定版本" placeholder="例如 2026.12.2"><button type="button" style="flex:none" id="cf-spec">安装</button></div></div>
<div class="field"><span>其他操作</span><div class="flex"><button type="button" id="cf-stable">安装最新正式版</button><button type="button" id="cf-rollback" disabled>回滚至上一版本</button></div></div>
<div class="field"><span>下载文件</span><span id="cf-asset"></span></div>
<div class="field"><span>SHA-256</span><small id="cf-digest" style="overflow-wrap:anywhere">—</small></div>
<div class="field"><span>上次更新</span><span id="cf-last"></span></div>
<div class="field"><span>最近检查</span><span id="cf-checked">尚未检查</span></div></div></details></div>
<div class="panel"><div class="row"><h2><i data-i="sliders"></i>更新设置</h2><label class="flex">定时更新<input class="sw" type="checkbox" id="cf-auto"></label></div>
<div class="group">
<div class="field"><span>更新通道</span><div class="seg wide" id="cf-channel" data-choices="正式版|预览版|锁定版本"></div></div>
<label class="field" id="cf-pinned" hidden><span>锁定版本号</span><input id="cf-pin" class="wide" placeholder="例如 2026.12.2"></label>
<label class="field" id="cf-schedule" hidden><span>更新计划</span><input class="wide" list="cf-cron" id="cf-plan" value="30 3 * * *"><datalist id="cf-cron"><option value="30 3 * * *">每天 03:30</option><option value="0 */6 * * *">每 6 小时</option><option value="30 3 * * 0">每周日 03:30</option></datalist></label>
</div>
<details><summary><i data-i="shield"></i>下载与安全<small>校验、备份、镜像</small></summary>
<div class="details"><label class="field"><span>校验 SHA-256</span><input type="checkbox" id="cf-verify" class="sw" checked></label>
<label class="field"><span>保留上一版本备份</span><input type="checkbox" class="sw" id="cf-keep" checked></label>
<label class="field"><span>下载镜像</span><input id="cf-mirror" placeholder="留空使用官方地址"></label>
<label class="field"><span>GitHub Token</span><input id="cf-github" type="password" autocomplete="off" placeholder="可选，仅需只读权限"></label>
<label class="field"><span>下载架构</span><select id="cf-arch" class="wide"><option value="auto">自动识别</option><option>amd64</option><option>arm64</option><option>armhf</option><option>arm</option><option>386</option></select></label>
</div></details>
<details id="cf-logPanel"><summary><i data-i="log"></i>更新日志<small id="cf-summary">暂无更新记录</small></summary><div class="details"><pre id="cf-log">暂无更新记录</pre></div></details></div>
<div class="actions"><button type="button" data-reset>重置</button><button type="button" class="primary" data-save>保存并应用</button></div>`;

const validTag = tag => /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(tag);
return view.extend({
	handleSave:null, handleSaveApply:null, handleReset:null,
	load() {
		return Promise.all([uci.load('cloudflared'),cf.status()]);
	},
	render(data) {
		const {root,get,bind,actions,changes,writable} = layout.create(template,'update');
		const channel = bind('channel','channel','stable',['stable','preview','pinned']);
		const pin = bind('pin','pinned_version','');
		const auto = bind('auto','auto_update','0');
		const plan = bind('plan','auto_update_time','30 3 * * *');
		const verify = bind('verify','verify_sha256','1');
		bind('keep','keep_backup','1');
		const mirror = bind('mirror','download_mirror','');
		bind('arch','arch_override','auto');
		const github = get('github');
		const stored = !!uci.get('cloudflared','update','github_token');
		const clear = E('input',{type:'checkbox',class:'sw'});
		if (stored) {
			github.placeholder = '已设置，留空保持不变';
			github.closest('label').after(E('label',{class:'field'},[E('span',{},'清除 GitHub Token'),clear]));
		}
		function sync() {
			get('pinned').hidden = channel.dataset.value !== 'pinned';
			get('schedule').hidden = !auto.checked;
			github.disabled = clear.checked || !writable;
		}
		channel.onchange = auto.onchange = clear.onchange = sync;
		sync();
		const dirty = () => changes().length || github.value || clear.checked;
		actions(() => { github.value=''; clear.checked=false; sync(); }, () => {
			if (!get('pinned').hidden && !validTag(pin.value)) throw new Error('请填写有效的锁定版本号。');
			if (auto.checked && !/^[0-9*,A-Za-z/-]+( +[0-9*,A-Za-z/-]+){4}$/.test(plan.value))
				throw new Error('请填写五段式 cron 计划。');
			if (mirror.value && !/^https?:\/\/[^\s]+$/.test(mirror.value)) throw new Error('请填写完整的镜像地址。');
			if (mirror.value && !verify.checked) throw new Error('使用下载镜像时请开启完整性校验。');
		}, pending => {
			if (!clear.checked && !github.value) return false;
			pending.push(['github_token',clear.checked?'':github.value.trim()]);
			github.value='';
			return true;
		});
		const logPanel = get('logPanel'), log = get('log');
		const buttons = ['check','install','spec','rollback','stable'];
		let current=data[1], working=false, refreshing=false, target='';
		const active = s => s.update_state==='running' || s.update_state==='pending';
		const text = (id,value) => { get(id).textContent=value || '—'; };
		function paint(s) {
			if (!s.ok) {
				text('latest','无法获取状态');
				buttons.forEach(k => get(k).disabled=true);
				return;
			}
			const ongoing = active(s);
			text('ver',s.version || '未安装');
			text('channelTag',({preview:'预览版',pinned:'锁定版本'})[s.channel] || '正式版');
			text('asset',[s.asset,s.latest_size?cf.bytes(s.latest_size):''].filter(Boolean).join(' · '));
			text('digest',s.latest_digest);
			text('checked',s.latest_checked?cf.time(s.latest_checked):'尚未检查');
			text('last',s.last_update);
			if (ongoing || target===s.version) target='';
			text('latest',working?'正在处理…':ongoing?'正在更新…':target?'目标版本 '+target:
				s.latest && s.latest===s.version?'与上次检查版本一致':s.latest?'上次检查 '+s.latest:'尚未检查更新');
			text('summary',s.update_message || '暂无更新记录');
			text('rollback',s.backup_version?'回滚至 '+s.backup_version:'回滚至上一版本');
			get('install').hidden=!target;
			buttons.forEach(k=>get(k).disabled=!writable || working || ongoing || (k==='rollback' && !s.backup_version));
		}
		async function readLog() {
			if (!logPanel.open) return;
			const end=log.scrollHeight-log.scrollTop-log.clientHeight<40;
			log.textContent=await cf.log() || '暂无更新记录';
			if (end) log.scrollTop=log.scrollHeight;
		}
		logPanel.ontoggle=readLog;
		async function refresh() {
			if (working || refreshing || document.hidden) return;
			refreshing=true;
			try {
				const s=await cf.status();
				if (working) return;
				const reload=active(current)||active(s)||s.update_state!==current.update_state;
				current=s; paint(s);
				if (reload) await readLog();
			} finally { refreshing=false; }
		}
		async function run(args) {
			if (working || active(current) || !writable) return;
			if (dirty()) return cf.notify('请先保存更新设置，或重置未保存的更改。','warning');
			if (args && !window.confirm(args[0]==='rollback'?'确认回滚核心并重启隧道？':'安装核心将短暂中断隧道，是否继续？')) return;
			working=true; target=''; paint(current);
			try {
				const result=args?await cf.ctl(args,'json'):await cf.check();
				if (!result || !result.ok) throw new Error(result?.error || '后端无响应');
				if (!args && result.update_available && validTag(result.tag)) target=result.tag;
				if (args) {
					logPanel.open=true;
					cf.notify(args[0]==='rollback'?'回滚完成':'更新任务已提交','info');
				}
			} catch(e) { cf.notify(String(e.message || e),'error'); }
			finally { working=false; paint(current); await refresh(); }
		}
		get('check').onclick=()=>run(null);
		get('install').onclick=()=>target && run(['start-update','--version',target,'--force']);
		get('stable').onclick=()=>run(['start-update','--latest','--force']);
		get('spec').onclick=()=>{
			const tag=get('tag').value.trim();
			if (!validTag(tag)) return cf.notify('请输入合法版本号。','error');
			return run(['start-update','--version',tag,'--force']);
		};
		get('rollback').onclick=()=>run(['rollback']);
		paint(current);
		this._pollFn=refresh;
		poll.add(refresh,4);
		return root;
	},
	unload() { if(this._pollFn) poll.remove(this._pollFn); }
});
