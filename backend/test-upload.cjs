const http = require('http');
const fs = require('fs');
const path = require('path');

const API = 'http://127.0.0.1:5000';

function httpReq(url, options, body) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const req = http.request({
      hostname: parsed.hostname,
      port: parsed.port,
      path: parsed.pathname,
      method: options.method || 'GET',
      headers: options.headers || {}
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, data: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, data }); }
      });
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

function multipartUpload(url, token, filePath, fieldName) {
  return new Promise((resolve, reject) => {
    const boundary = '----FormBoundary' + Math.random().toString(36).slice(2);
    const fileContent = fs.readFileSync(filePath);
    const fileName = path.basename(filePath);
    
    const header = `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${fileName}"\r\nContent-Type: application/pdf\r\n\r\n`;
    const footer = `\r\n--${boundary}--\r\n`;
    
    const body = Buffer.concat([
      Buffer.from(header),
      fileContent,
      Buffer.from(footer)
    ]);

    const parsed = new URL(url);
    const req = http.request({
      hostname: parsed.hostname,
      port: parsed.port,
      path: parsed.pathname,
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': body.length,
        'Authorization': `Bearer ${token}`
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, data: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, data }); }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function createTestPdf() {
  const content = [
    'BT',
    '/F1 12 Tf',
    '72 720 Td',
    '(Avin Pazhayattil) Tj',
    '0 -20 Td',
    '(Python, Machine Learning, SQL, Git) Tj',
    '0 -20 Td',
    '(B.Tech AI and Data Science) Tj',
    '0 -20 Td',
    '(1 year experience) Tj',
    'ET',
  ].join('\n');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream\nendobj\n`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const object of objects) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += object;
  }
  const xrefOffset = Buffer.byteLength(pdf);
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n `).join('\n')}\n`;
  pdf += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf);
}

async function main() {
  try {
    // Step 1: Register
    console.log('1. Registering test candidate...');
    const regRes = await httpReq(`${API}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, JSON.stringify({
      name: 'Avin Test',
      email: `avin${Date.now()}@test.com`,
      password: 'test123',
      role: 'CANDIDATE'
    }));
    console.log('   Register status:', regRes.status);
    if (regRes.status !== 201) {
      console.log('   Register failed:', regRes.data);
      return;
    }
    const token = regRes.data.token;
    console.log('   Got token:', token ? 'YES' : 'NO');

    // Step 2: Create a dummy PDF-like file
    console.log('2. Creating test PDF...');
    const testFile = path.join(__dirname, 'test_resume.pdf');
    fs.writeFileSync(testFile, createTestPdf());

    // Step 3: Upload
    console.log('3. Uploading resume...');
    const uploadRes = await multipartUpload(`${API}/api/resumes/upload`, token, testFile, 'resume');
    console.log('   Upload status:', uploadRes.status);
    console.log('   Upload response:', JSON.stringify(uploadRes.data, null, 2));

    // Step 4: Fetch resumes
    console.log('4. Fetching my resumes...');
    const resumesRes = await httpReq(`${API}/api/resumes/my-resumes`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    console.log('   Resumes status:', resumesRes.status);
    console.log('   Resumes:', JSON.stringify(resumesRes.data, null, 2));

    console.log('\n=== TEST COMPLETE ===');
  } catch (err) {
    console.error('Error:', err);
  }
}

main();
