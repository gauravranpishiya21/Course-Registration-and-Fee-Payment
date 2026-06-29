const fs = require('fs');
const acorn = require('acorn');
const html = fs.readFileSync('public/index.html', 'utf8');
const scriptStart = html.indexOf('<script>') + 8;
const scriptEnd = html.lastIndexOf('</script>');
const code = html.substring(scriptStart, scriptEnd);
fs.writeFileSync('temp.js', code);
try {
  acorn.parse(code, {ecmaVersion: 2022});
  console.log('Parsed successfully');
} catch(e) {
  console.log('Syntax Error: ' + e.message);
}
