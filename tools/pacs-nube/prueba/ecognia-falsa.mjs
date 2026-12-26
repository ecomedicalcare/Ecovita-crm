// Solo para probar el servidor en local (perfil «prueba»): imita /api/pacs/visor/validar de Ecognia y anota cada
// pregunta que hace Orthanc. Claves de prueba: «visor:<StudyInstanceUID>» abre ese estudio; «puente-prueba» sube.
import { createServer } from 'node:http';

const esperado = 'Basic ' + Buffer.from(`visor:${process.env.CLAVE_SERVICIO}`).toString('base64');
createServer((req, res) => {
  let cuerpo = '';
  req.on('data', (c) => (cuerpo += c));
  req.on('end', () => {
    const fin = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.url !== '/api/pacs/visor/validar' || req.method !== 'POST') return fin(404, {});
    if (req.headers.authorization !== esperado) { console.log('RECHAZO: clave de servicio mala'); return fin(401, {}); }
    const b = JSON.parse(cuerpo || '{}');
    const clave = String(b['token-value'] ?? '').replace(/^Bearer\s+/i, '');
    let si = false;
    if (clave === 'puente-prueba') si = b.method === 'post' && b.level === 'system' && b.uri === '/instances';
    else if (clave.startsWith('visor:')) {
      const uid = clave.slice(6);
      if (b.method === 'get' && b.level === 'study') si = b['dicom-uid'] === uid;
    }
    console.log(JSON.stringify({ ...b, 'token-value': clave.slice(0, 12) + '…' }), '→', si);
    fin(200, { granted: si, validity: 60 });
  });
}).listen(3000, () => console.log('Ecognia de prueba en :3000'));
