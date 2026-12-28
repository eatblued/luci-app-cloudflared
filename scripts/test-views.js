// Smoke-test the LuCI views with a minimal form and RPC adapter.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = path.join(__dirname, '../htdocs/luci-static/resources/view/cloudflared');
let polls = 0;
const buttons = [];
const cf = {
	status: async () => { polls++; return {}; },
	button: label => { buttons.push(label); return label; },
	row: (label, key, value, fields) => (fields[key] = {}),
	time: String, badge: String
};
class MapStub {
	constructor() { this.sections = []; }
	section(type, name, config, title) {
		const section = {
			option: () => ({ value() {}, depends() {} }),
			render: () => title
		};
		this.sections.push(section);
		return section;
	}
	async render() {
		return { sections: await Promise.all(this.sections.map(s => s.render())), appendChild() {} };
	}
}
function load(name) {
	const code = fs.readFileSync(path.join(base, name + '.js'), 'utf8');
	const id = x => x;
	const ctx = {
		view: { extend: id }, cf, _: id, E: (tag, attrs, children) => ({tag, attrs, children}),
		poll: { add() {}, remove() {} }, dom: { content() {} }, form: { Map: MapStub }
	};
	return Function(...Object.keys(ctx), code)(...Object.values(ctx));
}
(async function() {
	const status = load('status');
	status.render(await status.load());
	await status.refresh();
	assert.equal(polls, 2);
	assert.deepEqual(buttons, ['启动', '停止', '重启']);
	const { sections } = await load('settings').render([{}, '', {token_set:true}]);
	assert.deepEqual(sections.map(s => typeof s === 'string' ? s : s.children[0].children),
		['基本设置', '隧道 Token', '升级设置']);
	assert.ok(buttons.includes('保存 Token 并重启'));
	console.log('View checks passed');
})().catch(err => { console.error(err); process.exitCode = 1; });
