import forge from 'node-forge';
import type { CertificadoEcf } from '@ecovita/shared';

/**
 * Abre el certificado digital (.p12 / .pfx) con su clave (node-forge): llave privada y certificado en PEM para firmar,
 * y los datos que ve el usuario (titular, emisora, vigencia y el RNC o cédula que trae). Solo en el servidor.
 */
export interface P12 { llave: string; cert: string; certB64: string; info: CertificadoEcf }

export function abrirP12(b: Buffer, clave: string): P12 {
  let p12: forge.pkcs12.Pkcs12Pfx;
  try { p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(forge.util.createBuffer(b.toString('binary'))), clave); }
  catch (e) { throw new Error(/mac|password|invalid/i.test((e as Error).message) ? 'La clave del certificado no es correcta.' : 'El archivo no es un certificado .p12 / .pfx válido.'); }
  const bolsa = (t: string): forge.pkcs12.Bag[] => p12.getBags({ bagType: t })[t] ?? [];
  const o = forge.pki.oids as Record<string, string>;
  const llaves = [...bolsa(o.pkcs8ShroudedKeyBag!), ...bolsa(o.keyBag!)], certs = bolsa(o.certBag!);
  const llave = llaves.find((x: forge.pkcs12.Bag) => x.key)?.key as forge.pki.rsa.PrivateKey | undefined;
  const cert = certs.find((x: forge.pkcs12.Bag) => x.cert && llave && (x.cert.publicKey as forge.pki.rsa.PublicKey).n?.equals(llave.n))?.cert ?? certs[0]?.cert;
  if (!llave || !cert) throw new Error('El certificado no trae la llave privada (exporta el .p12 «con la clave privada»).');
  const attr = (a: forge.pki.CertificateField[], n: string) => String(a.find((x) => x.shortName === n || x.name === n)?.value ?? '');
  const sujeto = cert.subject.attributes, todo = sujeto.map((x: forge.pki.CertificateField) => String(x.value ?? '')).join(' ');
  const hasta = cert.validity.notAfter;
  const certDer = forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes();
  return {
    llave: forge.pki.privateKeyToPem(llave), cert: forge.pki.certificateToPem(cert), certB64: forge.util.encode64(certDer),
    info: { titular: attr(sujeto, 'CN') || todo.slice(0, 120), emisor: attr(cert.issuer.attributes, 'O') || attr(cert.issuer.attributes, 'CN'), serie: cert.serialNumber,
      rnc: (todo.match(/\b(\d{11}|\d{9})\b/) ?? [])[1] ?? '', desde: cert.validity.notBefore.toISOString(), hasta: hasta.toISOString(),
      dias: Math.floor((hasta.getTime() - Date.now()) / 86_400_000) },
  };
}
