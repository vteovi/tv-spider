const fs = require('fs');
const vm = require('vm');

const code = fs.readFileSync('js/owldrama.js', 'utf8');
const sandbox = {
    console: console,
    request: () => '',
    jsp: { pdfh: () => '', pdfa: () => [] },
    log: () => {},
    input: { url: '' },
    VODS: [],
};
sandbox.global = sandbox;
vm.createContext(sandbox);

try {
    vm.runInContext(code, sandbox, { timeout: 5000 });
    const rule = sandbox.rule;
    console.log('✅ 语法 OK');
    console.log('字段:', Object.keys(rule).join(', '));
    console.log('');
    console.log('class_name =', rule.class_name);
    console.log('class_url  =', rule.class_url);
    console.log('url        =', rule.url);
    console.log('一级       =', rule['一级']);
    console.log('');
    if (rule.lazy) {
        try {
            // drpy 把 lazy 包在函数里执行，这里也模拟包裹
            new vm.Script('(function(){' + rule.lazy + '})');
            console.log('✅ lazy 语法 OK (函数包裹)');
        } catch (e) {
            console.log('❌ lazy 语法错误:', e.message);
        }
    }
} catch (e) {
    console.log('❌ 失败:', e.message);
    console.log(e.stack);
}
