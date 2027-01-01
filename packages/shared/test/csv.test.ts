import { describe, expect, it } from 'vitest';
import { sinFormula } from '../src/index';

describe('sinFormula', () => {
  it.each(['=1+1', '+SUMA(A1)', '-2+3', '@abc', '\t=1', '\r=1'])('neutraliza %j', (t) => expect(sinFormula(t)).toBe(`'${t}`));
  it.each([['-50.00', '-50.00'], [-3, '-3'], ['+18095550100', '+18095550100'], ['-1,250.5', '-1,250.5'], ['Ana = Luis', 'Ana = Luis'], [null, ''], [undefined, ''], [0, '0']])('deja %j igual', (t, r) =>
    expect(sinFormula(t)).toBe(r));
});
