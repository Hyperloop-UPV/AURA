import type { RestApiClient } from 'twenty-client-sdk/rest';

type JsonRecord = Record<string, unknown>;

export type CompanyRow = {
  id: number;
  name: string;
  email: string;
  linkedin: string;
};

export type NewCompany = {
  rowId: number;
  name: string;
  email: string | null;
  linkedin: string | null;
};

// Mensaje de aviso por fila, indexado por el id de la fila.
export type CompanyRowErrors = Record<number, string>;

const LINKEDIN_LINK_REGEX =
  /^(?:https?:\/\/)?(?:[a-z0-9-]+\.)?linkedin\.com\/(company|in|school|showcase)\/([^/?#\s"]+)/i;
const LINKEDIN_USERNAME_REGEX = /^@?([\p{L}\p{N}%_-]{2,100})$/u;

const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const cleanSpaces = (value: string): string => value.trim().replace(/\s+/g, ' ');

const normalizeName = (value: string): string =>
  cleanSpaces(value).toLowerCase();

// Convierte un enlace de LinkedIn o un nombre de usuario (con o sin @) en el
// enlace completo. Lo que no se reconoce se guarda tal como se ha escrito.
export const toLinkedinUrl = (input: string): string => {
  const value = input.trim();
  const link = value.match(LINKEDIN_LINK_REGEX);
  if (link) {
    return `https://www.linkedin.com/${link[1]}/${link[2]}`.toLowerCase();
  }
  const username = value.match(LINKEDIN_USERNAME_REGEX)?.[1];
  return username
    ? `https://www.linkedin.com/company/${username}`.toLowerCase()
    : value;
};

// Lo único obligatorio es el nombre. Las filas vacías se ignoran.
export const parseCompanyRows = (
  rows: CompanyRow[],
): { companies: NewCompany[]; errors: CompanyRowErrors } => {
  const companies: NewCompany[] = [];
  const errors: CompanyRowErrors = {};

  for (const row of rows) {
    const name = cleanSpaces(row.name);
    const email = row.email.trim().toLowerCase();
    const linkedin = row.linkedin.trim();

    if (name) {
      companies.push({
        rowId: row.id,
        name,
        email: email || null,
        linkedin: linkedin ? toLinkedinUrl(linkedin) : null,
      });
    } else if (email || linkedin) {
      errors[row.id] = 'Falta el nombre.';
    }
  }

  return { companies, errors };
};

// El id del registro creado puede venir en distintos sitios según la versión
// de la API (data.createCompany.id, data.company.id, data.id, id...).
const extractId = (value: unknown, depth = 0): string | null => {
  if (!isRecord(value) || depth > 3) return null;
  if (typeof value.id === 'string' && value.id) return value.id;
  for (const nested of Object.values(value)) {
    const found = extractId(nested, depth + 1);
    if (found) return found;
  }
  return null;
};

// Los caracteres que rompen la sintaxis del filtro REST se cambian por _, el
// comodín de ilike; después se comprueba la coincidencia exacta.
const toFilterPattern = (value: string): string =>
  value.replace(/["'(),%\\[\]]/g, '_');

// Busca la empresa por nombre. Si no está, comprueba que el email no lo use ya
// otra empresa, porque Contact Email es único en Twenty.
const findExisting = async (
  client: RestApiClient,
  company: NewCompany,
): Promise<{ companyId: string | null; emailOwner: string | null }> => {
  const conditions = [`name[ilike]:"${toFilterPattern(company.name)}"`];
  if (company.email) {
    conditions.push(
      `contactEmail.primaryEmail[ilike]:"${toFilterPattern(company.email)}"`,
    );
  }
  const filter = encodeURIComponent(`or(${conditions.join(',')})`);
  const response = await client.get(`/rest/companies?filter=${filter}&limit=60`);
  const data = isRecord(response) ? response.data : null;
  const found = (
    isRecord(data) && Array.isArray(data.companies) ? data.companies : []
  ).filter(isRecord);

  const sameName = found.find(
    (record) =>
      normalizeName(String(record.name ?? '')) === normalizeName(company.name),
  );
  if (sameName) return { companyId: extractId(sameName), emailOwner: null };

  const sameEmail = found.find(
    (record) =>
      company.email !== null &&
      isRecord(record.contactEmail) &&
      String(record.contactEmail.primaryEmail ?? '').toLowerCase() ===
        company.email,
  );
  return {
    companyId: null,
    emailOwner: sameEmail ? String(sameEmail.name || 'otra empresa') : null,
  };
};

// Registra las empresas una a una: crea cada empresa si no existe y después su
// oportunidad. Los nombres repetidos en la tabla cuentan como una sola. Un fallo no detiene a las demás; las filas que fallan se
// devuelven en errors para corregirlas y volver a intentarlo solo con esas.
export const registerCompanies = async (
  client: RestApiClient,
  companies: NewCompany[],
  companyFields: JsonRecord,
  opportunityFields: JsonRecord,
): Promise<{
  registeredRowIds: number[];
  existingCount: number;
  repeatedCount: number;
  errors: CompanyRowErrors;
}> => {
  const registeredRowIds: number[] = [];
  const errors: CompanyRowErrors = {};
  const registeredNames = new Set<string>();
  let existingCount = 0;
  let repeatedCount = 0;

  for (const company of companies) {
    if (registeredNames.has(normalizeName(company.name))) {
      registeredRowIds.push(company.rowId);
      repeatedCount += 1;
      continue;
    }

    let failure = 'No se pudo comprobar si la empresa existe. Inténtalo de nuevo.';
    try {
      const existing = await findExisting(client, company);
      if (existing.emailOwner) {
        errors[company.rowId] = `Este email ya es de ${existing.emailOwner}.`;
        continue;
      }

      let companyId = existing.companyId;
      if (!companyId) {
        failure =
          'Aura no la ha aceptado: revisa el email o mira si la empresa está en la papelera.';
        const payload: JsonRecord = { ...companyFields, name: company.name };
        if (company.email) payload.contactEmail = { primaryEmail: company.email };
        if (company.linkedin) {
          payload.linkedinLink = { primaryLinkUrl: company.linkedin };
        }
        companyId = extractId(await client.post('/rest/companies', payload));
        if (!companyId) throw new Error('Missing company id');
      }

      failure =
        'La empresa está en aura, pero no se pudo crear su oportunidad. Inténtalo de nuevo.';
      await client.post('/rest/opportunities', {
        ...opportunityFields,
        name: company.name,
        companyId,
      });
      registeredRowIds.push(company.rowId);
      registeredNames.add(normalizeName(company.name));
      if (existing.companyId) existingCount += 1;
    } catch (error) {
      console.error(error);
      errors[company.rowId] = failure;
    }
  }

  return { registeredRowIds, existingCount, repeatedCount, errors };
};
