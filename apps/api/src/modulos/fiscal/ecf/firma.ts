import { DOMParser } from '@xmldom/xmldom';
import { SignedXml } from 'xml-crypto';

/**
 * Firma XML de la DGII (fin-5b): firma envuelta (enveloped) en el elemento raíz, RSA-SHA256, digest SHA-256 y
 * canonicalización C14N, con el certificado en X509Data, como piden la semilla de autenticación y los e-CF.
 */
const ALG = { firma: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256', digest: 'http://www.w3.org/2001/04/xmlenc#sha256', c14n: 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315' };

export function firmarXml(xml: string, llave: string, certB64: string): string {
  const s = new SignedXml({ privateKey: llave, signatureAlgorithm: ALG.firma, canonicalizationAlgorithm: ALG.c14n,
    getKeyInfoContent: () => `<X509Data><X509Certificate>${certB64}</X509Certificate></X509Data>` });
  s.addReference({ xpath: '/*', digestAlgorithm: ALG.digest, transforms: ['http://www.w3.org/2000/09/xmldsig#enveloped-signature'], uri: '', isEmptyUri: true });
  s.computeSignature(xml, { location: { reference: '/*', action: 'append' } });
  return s.getSignedXml();
}

/** Comprueba una firma propia con el certificado (paso «Firma» de la verificación). */
export function verificarFirma(xmlFirmado: string, certPem: string): boolean {
  const doc = new DOMParser().parseFromString(xmlFirmado, 'text/xml');
  const sig = doc.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'Signature')[0];
  if (!sig) return false;
  const v = new SignedXml({ publicCert: certPem });
  v.loadSignature(sig as unknown as Node);
  return v.checkSignature(xmlFirmado);
}
