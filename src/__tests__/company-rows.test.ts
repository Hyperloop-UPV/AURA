import type { RestApiClient } from 'twenty-client-sdk/rest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  parseCompanyRows,
  registerCompanies,
  toLinkedinUrl,
} from 'src/src/utils/company-rows';

const row = (id: number, name = '', email = '', linkedin = '') => ({
  id,
  name,
  email,
  linkedin,
});

const createFakeClient = (
  existing: unknown[] = [],
  failsOn: (path: string, body: string) => boolean = () => false,
) => {
  const get = vi.fn(async (_path: string) => ({ data: { companies: existing } }));
  const post = vi.fn(async (path: string, body: unknown) => {
    if (failsOn(path, JSON.stringify(body))) throw new Error('failed');
    return { data: { created: { id: 'new-id' } } };
  });
  return { get, post, client: { get, post } as unknown as RestApiClient };
};

describe('toLinkedinUrl', () => {
  it.each([
    ['maderas-pisuerga', 'company/maderas-pisuerga'],
    ['@maderas-pisuerga', 'company/maderas-pisuerga'],
    ['3m', 'company/3m'],
    ['linkedin.com/company/booking.com', 'company/booking.com'],
    ['https://www.linkedin.com/company/Maderas/about/', 'company/maderas'],
    ['https://es.linkedin.com/in/ana-garcia?utm_source=share', 'in/ana-garcia'],
  ])('should normalize %s', (input, path) => {
    expect(toLinkedinUrl(input)).toBe(`https://www.linkedin.com/${path}`);
  });

  it.each(['Maderas Pisuerga', 'www.maderas.com', 'https://lnkd.in/abc'])(
    'should keep %s as typed',
    (input) => {
      expect(toLinkedinUrl(` ${input} `)).toBe(input);
    },
  );
});

describe('parseCompanyRows', () => {
  it('should only require the name and ignore blank rows', () => {
    const { companies, errors } = parseCompanyRows([
      row(1, ' Maderas  Pisuerga '),
      row(2, 'Aceros', 'Info@Aceros.com', 'aceros'),
      row(3, 'Cables', 'no es un email'),
      row(4, '  '),
      row(5, '', 'info@sin-nombre.com'),
      row(6, '', '', 'sin-nombre'),
    ]);

    expect(companies).toEqual([
      { rowId: 1, name: 'Maderas Pisuerga', email: null, linkedin: null },
      {
        rowId: 2,
        name: 'Aceros',
        email: 'info@aceros.com',
        linkedin: 'https://www.linkedin.com/company/aceros',
      },
      { rowId: 3, name: 'Cables', email: 'no es un email', linkedin: null },
    ]);
    expect(errors).toEqual({ 5: 'Falta el nombre.', 6: 'Falta el nombre.' });
  });
});

describe('registerCompanies', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create each company and its opportunity with the common fields', async () => {
    const { companies } = parseCompanyRows([
      row(1, 'Maderas', 'info@maderas.com'),
      row(2, 'Aceros', '', 'aceros'),
    ]);
    const { client, post } = createFakeClient();

    const result = await registerCompanies(
      client,
      companies,
      { idioma: 'ESPANOL' },
      { stage: 'CONTACTED' },
    );

    expect(result).toEqual({
      registeredRowIds: [1, 2],
      existingCount: 0,
      repeatedCount: 0,
      errors: {},
    });
    expect(post.mock.calls).toEqual([
      [
        '/rest/companies',
        {
          idioma: 'ESPANOL',
          name: 'Maderas',
          contactEmail: { primaryEmail: 'info@maderas.com' },
        },
      ],
      [
        '/rest/opportunities',
        { stage: 'CONTACTED', name: 'Maderas', companyId: 'new-id' },
      ],
      [
        '/rest/companies',
        {
          idioma: 'ESPANOL',
          name: 'Aceros',
          linkedinLink: {
            primaryLinkUrl: 'https://www.linkedin.com/company/aceros',
          },
        },
      ],
      [
        '/rest/opportunities',
        { stage: 'CONTACTED', name: 'Aceros', companyId: 'new-id' },
      ],
    ]);
  });

  it('should only create the opportunity when the company exists', async () => {
    const { companies } = parseCompanyRows([
      row(1, 'maderas', 'info@maderas.com'),
    ]);
    const { client, post } = createFakeClient([{ id: 'old-id', name: 'Maderas' }]);

    const result = await registerCompanies(client, companies, {}, {});

    expect(result.existingCount).toBe(1);
    expect(post.mock.calls).toEqual([
      ['/rest/opportunities', { name: 'maderas', companyId: 'old-id' }],
    ]);
  });

  it('should register a repeated name only once', async () => {
    const { companies } = parseCompanyRows([
      row(1, 'Maderas'),
      row(2, ' MADERAS '),
    ]);
    const { client, post } = createFakeClient();

    const result = await registerCompanies(client, companies, {}, {});

    expect(result.registeredRowIds).toEqual([1, 2]);
    expect(result.repeatedCount).toBe(1);
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('should flag an email that belongs to another company', async () => {
    const { companies } = parseCompanyRows([
      row(1, 'Maderas', 'info@grupo.com'),
    ]);
    const { client, post } = createFakeClient([
      {
        id: 'old-id',
        name: 'Grupo',
        contactEmail: { primaryEmail: 'info@grupo.com' },
      },
    ]);

    const result = await registerCompanies(client, companies, {}, {});

    expect(result.errors).toEqual({ 1: 'Este email ya es de Grupo.' });
    expect(post).not.toHaveBeenCalled();
  });

  it('should escape the characters that break the REST filter', async () => {
    const { companies } = parseCompanyRows([
      row(1, `L'Art (Grup), S.L.`, "o'brien@art.com"),
    ]);
    const { client, get } = createFakeClient();

    await registerCompanies(client, companies, {}, {});

    const url = new URL(get.mock.calls[0][0], 'https://aura.test');
    expect(url.searchParams.get('filter')).toBe(
      `or(name[ilike]:"L_Art _Grup__ S.L.",contactEmail.primaryEmail[ilike]:"o_brien@art.com")`,
    );
  });

  it('should keep going after a failure and report the failed rows', async () => {
    const { companies } = parseCompanyRows([
      row(1, 'Maderas', 'info@maderas.com'),
      row(2, 'Aceros', 'info@aceros.com'),
      row(3, 'Cables', 'info@cables.com'),
    ]);
    const { client } = createFakeClient(
      [],
      (path, body) =>
        (path === '/rest/companies' && body.includes('Maderas')) ||
        (path === '/rest/opportunities' && body.includes('Aceros')),
    );

    const result = await registerCompanies(client, companies, {}, {});

    expect(result.registeredRowIds).toEqual([3]);
    expect(result.errors[1]).toContain('Aura no la ha aceptado');
    expect(result.errors[2]).toContain('no se pudo crear su oportunidad');
  });
});
