'use strict';
'require view';
'require uci';
'require view.cloudflared.common as cf';
'require view.cloudflared.layout as layout';
'require fs';

const template = `<div class="panel">
<div class="row"><h2><i data-i="sliders"></i>基础设置</h2><label class="flex">启用并开机自启<input class="sw" type="checkbox" id="cf-enable" checked></label></div>
<div class="group">
<div class="field"><span>管理方式</span><div class="seg wide" id="cf-manager" data-choices="Token 远程管理|本地配置"></div></div>
<div class="field" id="cf-token"><span>隧道 Token</span><div class="well" id="cf-masked"><i data-i="lock"></i><b>••••••••••••</b><small>已保存</small><button type="button" id="cf-change">更换</button></div><div id="cf-replace" class="inline" hidden><input type="password" autocomplete="off" id="cf-secret" aria-label="新的隧道 Token" placeholder="粘贴新的隧道 Token"><button type="button" class="plain" id="cf-cancel">取消</button></div></div>
<label class="field" id="cf-file" hidden><span>配置文件</span><input id="cf-path" value="/etc/cloudflared/config.yml"></label>
<label class="field" id="cf-yaml" hidden><span>本地配置</span><textarea id="cf-editor" spellcheck="false" placeholder="编辑 config.yml"></textarea></label>
</div>
<div class="cols line">
<div><label>IP 版本</label><div class="seg" data-choices="自动|IPv4|IPv6" id="cf-ip"></div></div>
<div><label>传输协议</label><div class="seg" data-choices="自动|QUIC|HTTP/2" id="cf-proto"></div></div>
<div><label for="cf-count">隧道连接数</label><div class="num"><button type="button" aria-label="减少连接" id="cf-minus">−</button><input type="number" id="cf-count" min="1" value="4" required><button type="button" aria-label="增加连接" id="cf-plus">+</button></div></div>
</div>
</div>
<div class="actions"><button type="button" data-reset>重置</button><button type="button" class="primary" data-save>保存并应用</button></div>`;

const configFile = '/etc/cloudflared/config.yml';
return view.extend({
	handleSave:null, handleSaveApply:null, handleReset:null,
	load() {
		return Promise.all([uci.load('cloudflared'),cf.status(),fs.read(configFile).catch(() => null)]);
	},
	render(data) {
		const {root,get,bind,actions} = layout.create(template, 'main');
		let hasToken = !!data[1].token_set, original = data[2];
		if (!data[1].ok) throw new Error('无法读取隧道状态，请刷新重试。');
		const enabled = bind('enable','enabled','0');
		const manager = bind('manager','mode','token',['token','config']);
		bind('ip','edge_ip_version','auto',['auto','4','6']);
		bind('proto','protocol','auto',['auto','quic','http2']);
		const count = bind('count','ha_connections','4');
		const path = bind('path','config_file',configFile);
		const secret = get('secret'), editor = get('editor');
		const remote = () => manager.dataset.value === 'token';
		function mode() {
			get('token').hidden = !remote();
			get('file').hidden = remote();
			get('yaml').hidden = remote() || path.value !== configFile;
			if (!remote()) secret.value = '';
		}
		function editing(show) {
			get('masked').hidden = show;
			get('replace').hidden = !show;
			get('cancel').hidden = !hasToken;
			secret.value = '';
		}
		function reset() {
			editor.value = original || '';
			editor.disabled = original === null;
			if (editor.disabled) editor.placeholder = '无法读取当前文件，已禁用编辑。';
			editing(!hasToken);
			mode();
		}
		manager.onchange = mode;
		path.oninput = mode;
		get('change').onclick = () => { editing(true); secret.focus(); };
		get('cancel').onclick = () => editing(false);
		get('minus').onclick = () => count.stepDown();
		get('plus').onclick = () => count.stepUp();
		reset();
		actions(reset, () => {
			if (!/^[1-9][0-9]*$/.test(count.value) || !Number.isSafeInteger(Number(count.value)))
				throw new Error('隧道连接数必须为正整数。');
			if (remote() && enabled.checked && !hasToken && !secret.value.trim())
				throw new Error('请先填写隧道 Token。');
			if (!remote() && !path.value.startsWith('/')) throw new Error('配置文件请填写绝对路径。');
		}, async pending => {
			const token = remote();
			if (token ? !secret.value.trim() : path.value !== configFile || original === null || editor.value === original)
				return false;
			const text = token ? secret.value.trim() + '\n' : editor.value;
			const kind = token ? 'token' : 'yaml';
			const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('');
			const edit = async action => {
				const result = await cf.ctl(['edit',action,kind,id,data[1][kind+'_rev']], 'json');
				if (!result || !result.ok) throw new Error('保存失败，文件可能已被修改，请刷新后重试。');
				return result.version;
			};
			if (!token && await fs.read(configFile) !== original) throw new Error('配置文件已被修改，请刷新后重试。');
			let version;
			try {
				await fs.write('/etc/cloudflared/.draft-'+id,text,384);
				version = await edit('save');
			} catch (error) {
				await edit('finish').catch(()=>{});
				throw error;
			}
			return {
				async commit() {
					if (enabled.checked && !pending.length) await cf.service('restart');
					await edit('finish');
					data[1][kind+'_rev'] = version;
					if (token) { hasToken = true; editing(false); }
					else original = text;
					cf.notify('隧道凭据或配置文件已保存','info');
				},
				async rollback() {
					await edit('restore');
					if (enabled.checked && !pending.length) await cf.service('restart');
				}
			};
		});
		return root;
	}
});
