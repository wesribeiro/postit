const fs = require('fs');
const html = fs.readFileSync('./index.html', 'utf8');

const start = html.indexOf('<script>');
const end = html.indexOf('</script>', start);
const js = html.slice(start + 8, end);

try {
  new Function(js);
  console.log('Syntax OK');
} catch (e) {
  console.log('Error:', e.message);
  console.log('Line info:', e.stack);
}