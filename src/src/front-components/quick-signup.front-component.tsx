import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';

import { RestApiClient } from 'twenty-client-sdk/rest';
import { defineFrontComponent } from 'twenty-sdk/define';
import { enqueueSnackbar } from 'twenty-sdk/front-component';

import { parseCompanyRows, registerCompanies } from '../utils/company-rows';
import type { CompanyRow, CompanyRowErrors } from '../utils/company-rows';

export const QUICK_SIGNUP_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER =
  '6baef877-3bf9-436c-9ffa-3664352b7616';

type JsonRecord = Record<string, unknown>;
type Option = { value: string; label: string };

const FALLBACK_SECTORS: Option[] = [
  { value: 'ELECTROMAGNETICS', label: 'Electromagnetics' },
  { value: 'ELECTRONICA', label: 'Electrónica' },
  { value: 'EMPRESAS_LOCALES', label: 'Empresas Locales' },
  { value: 'EQUIPACIONES', label: 'Equipaciones' },
  { value: 'MERCHANDISING', label: 'Merchandising' },
  { value: 'MATERIALES', label: 'Materiales' },
  { value: 'LIQUIDO', label: 'Líquido' },
  { value: 'INFORMATICA', label: 'Informática' },
  { value: 'LOGISTICA', label: 'Logística' },
  { value: 'MECANIZADOS', label: 'Mecanizados' },
  { value: 'IMPRESION_3D', label: 'Impresión 3D' },
  { value: 'MISCELANEA', label: 'Miscelánea' },
];

const FALLBACK_LANGUAGES: Option[] = [
  { value: 'ESPANOL', label: 'Español' },
  { value: 'INGLES', label: 'Inglés' },
  { value: 'CATALAN', label: 'Catalán' },
  { value: 'OTRO', label: 'Otro' },
];

const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const getString = (record: JsonRecord, key: string): string | null => {
  const value = record[key];
  return typeof value === 'string' && value !== '' ? value : null;
};

const unwrapList = (response: unknown, key: string): JsonRecord[] => {
  if (Array.isArray(response)) return response.filter(isRecord);
  if (!isRecord(response)) return [];
  const sources: unknown[] = [response[key]];
  if (isRecord(response.data)) sources.push(response.data[key], response.data);
  for (const source of sources) {
    if (Array.isArray(source)) return source.filter(isRecord);
  }
  return [];
};


// Lee las opciones reales de un campo SELECT / MULTI_SELECT desde los metadatos
// de Twenty, de modo que cualquier opción añadida o renombrada aparece sola.
// Si la API de metadatos no responde, se usa la lista de respaldo.
const loadFieldOptions = async (
  client: RestApiClient,
  objectName: string,
  fieldName: string,
  fallback: Option[],
): Promise<Option[]> => {
  try {
    const objectsResponse = await client.get('/rest/metadata/objects?limit=200');
    const object = unwrapList(objectsResponse, 'objects').find(
      (record) => getString(record, 'nameSingular') === objectName,
    );
    const objectId = object ? getString(object, 'id') : null;
    if (!objectId) return fallback;

    const fieldsResponse = await client.get('/rest/metadata/fields?limit=500');
    const field = unwrapList(fieldsResponse, 'fields').find(
      (record) =>
        getString(record, 'name') === fieldName &&
        getString(record, 'objectMetadataId') === objectId,
    );
    const rawOptions = field && Array.isArray(field.options) ? field.options : [];

    const options = rawOptions
      .filter(isRecord)
      .sort((a, b) => Number(a.position ?? 0) - Number(b.position ?? 0))
      .map((option) => ({
        value: getString(option, 'value') ?? '',
        label: getString(option, 'label') ?? '',
      }))
      .filter((option) => option.value && option.label);

    return options.length > 0 ? options : fallback;
  } catch (error) {
    console.error(error);
    return fallback;
  }
};

const memberName = (record: JsonRecord): string => {
  const name = record.name;
  if (isRecord(name)) {
    const full = `${getString(name, 'firstName') ?? ''} ${getString(name, 'lastName') ?? ''}`.trim();
    if (full) return full;
  }
  return getString(record, 'userEmail') ?? 'Miembro';
};

const todayIso = (): string => new Date().toISOString().slice(0, 10);

let lastRowId = 0;
const createBlankRow = (): CompanyRow => {
  lastRowId += 1;
  return { id: lastRowId, name: '', email: '', linkedin: '' };
};

const hasErrors = (errors: CompanyRowErrors): boolean =>
  Object.keys(errors).length > 0;

// Los gestores de contraseñas toman estos campos por datos del propio usuario.
// Cada atributo le dice a uno que los ignore: 1Password, Bitwarden, LastPass,
// Dashlane y Proton Pass. Twenty descarta autoComplete, pero deja pasar data-*.
const IGNORE_PASSWORD_MANAGERS = {
  'data-1p-ignore': 'true',
  'data-bwignore': 'true',
  'data-lpignore': 'true',
  'data-form-type': 'other',
  'data-protonpass-ignore': 'true',
};

const styles: Record<string, CSSProperties> = {
  page: {
    boxSizing: 'border-box',
    width: '100%',
    height: '100%',
    padding: 24,
    display: 'flex',
    justifyContent: 'center',
    overflow: 'auto',
    fontFamily: 'inherit',
  },
  form: {
    width: '100%',
    maxWidth: 720,
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  },
  label: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 },
  input: {
    padding: '8px 10px',
    borderRadius: 6,
    border: '1px solid #d0d0d0',
    fontSize: 14,
    fontFamily: 'inherit',
  },
  button: {
    padding: '10px 14px',
    borderRadius: 6,
    border: 'none',
    background: '#1a1a1a',
    color: '#fff',
    fontSize: 14,
    cursor: 'pointer',
  },
  companies: { display: 'flex', flexDirection: 'column', gap: 8 },
  // column-reverse deja el scroll anclado abajo, así que al añadir una fila
  // queda a la vista. Twenty no deja mover el foco ni el scroll por código.
  table: {
    display: 'flex',
    flexDirection: 'column-reverse',
    maxHeight: 340,
    overflowY: 'auto',
    border: '1px solid #d0d0d0',
    borderRadius: 6,
    fontSize: 13,
  },
  tableRow: {
    display: 'grid',
    gridTemplateColumns: '40px 1fr 1fr 1fr 36px',
    alignItems: 'stretch',
    borderBottom: '1px solid #e4e4e4',
  },
  tableHeader: {
    position: 'sticky',
    top: 0,
    zIndex: 1,
    background: '#f3f3f3',
    color: '#555',
    fontWeight: 600,
  },
  tableHeaderCell: { padding: '8px 10px', borderLeft: '1px solid #e4e4e4' },
  tableRowError: { boxShadow: 'inset 3px 0 0 #c0392b' },
  rowNumber: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#777',
    fontSize: 12,
  },
  cellInput: {
    boxSizing: 'border-box',
    width: '100%',
    minWidth: 0,
    padding: '9px 10px',
    border: 'none',
    borderLeft: '1px solid #e4e4e4',
    background: 'transparent',
    color: 'inherit',
    fontSize: 14,
    fontFamily: 'inherit',
  },
  rowError: { gridColumn: '2 / -1', padding: '0 10px 7px', color: '#c0392b' },
  secondaryButton: {
    alignSelf: 'flex-start',
    padding: '7px 12px',
    borderRadius: 6,
    border: '1px solid #d0d0d0',
    background: 'transparent',
    color: 'inherit',
    fontSize: 13,
    cursor: 'pointer',
  },
  removeButton: {
    padding: 0,
    border: 'none',
    background: 'transparent',
    color: '#777',
    fontSize: 18,
    cursor: 'pointer',
  },
  sectionTitle: { fontSize: 13, fontWeight: 600, marginTop: 6 },
  error: { color: '#c0392b', fontSize: 13 },
  hint: { color: '#777', fontSize: 12 },
};

const QuickSignup = () => {
  const client = useMemo(() => new RestApiClient(), []);

  const [seasons, setSeasons] = useState<Option[]>([]);
  const [members, setMembers] = useState<Option[]>([]);
  const [sectors, setSectors] = useState<Option[]>(FALLBACK_SECTORS);
  const [languages, setLanguages] = useState<Option[]>(FALLBACK_LANGUAGES);

  const [companyRows, setCompanyRows] = useState<CompanyRow[]>(() => [
    createBlankRow(),
  ]);
  const [rowErrors, setRowErrors] = useState<CompanyRowErrors>({});
  const [sector, setSector] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [language, setLanguage] = useState('');
  const [seasonId, setSeasonId] = useState('');
  const [contactedAt, setContactedAt] = useState(todayIso());
  const [ownerId, setOwnerId] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadOptions = async () => {
      const [sectorOptions, languageOptions] = await Promise.all([
        loadFieldOptions(client, 'company', 'sectores', FALLBACK_SECTORS),
        loadFieldOptions(client, 'company', 'idioma', FALLBACK_LANGUAGES),
      ]);
      if (cancelled) return;
      setSectors(sectorOptions);
      setLanguages(languageOptions);
    };

    const load = async () => {
      try {
        const [seasonResponse, memberResponse] = await Promise.all([
          client.get('/rest/seasons?limit=60'),
          client.get('/rest/workspaceMembers?limit=60'),
        ]);
        if (cancelled) return;

        const seasonOptions = unwrapList(seasonResponse, 'seasons')
          .map((record) => ({
            value: getString(record, 'id') ?? '',
            label: getString(record, 'name') ?? '',
          }))
          .filter((option) => option.value && option.label)
          .sort((a, b) => b.label.localeCompare(a.label));
        setSeasons(seasonOptions);
        setSeasonId((current) => current || seasonOptions[0]?.value || '');

        setMembers(
          unwrapList(memberResponse, 'workspaceMembers')
            .map((record) => ({
              value: getString(record, 'id') ?? '',
              label: memberName(record),
            }))
            .filter((option) => option.value)
            .sort((a, b) => a.label.localeCompare(b.label)),
        );
      } catch (error) {
        console.error(error);
        if (!cancelled) setErrorMessage('No se pudieron cargar temporadas y miembros.');
      }
    };

    void load();
    void loadOptions();
    return () => {
      cancelled = true;
    };
  }, [client]);

  const updateRow = (id: number, changes: Partial<CompanyRow>) => {
    setCompanyRows((rows) =>
      rows.map((row) => (row.id === id ? { ...row, ...changes } : row)),
    );
    setRowErrors(({ [id]: _fixed, ...others }) => others);
    setErrorMessage(null);
  };

  const removeRows = (ids: number[]) => {
    setCompanyRows((rows) => {
      const remaining = rows.filter((row) => !ids.includes(row.id));
      return remaining.length > 0 ? remaining : [createBlankRow()];
    });
  };

  const addRow = () => setCompanyRows((rows) => [...rows, createBlankRow()]);

  const reset = () => {
    setCompanyRows([createBlankRow()]);
    setRowErrors({});
    setSector('');
    setSpecialty('');
    setLanguage('');
    setContactedAt(todayIso());
  };

  const register = async () => {
    const { companies, errors } = parseCompanyRows(companyRows);
    setRowErrors(errors);
    if (hasErrors(errors)) {
      setErrorMessage('Hay filas sin nombre. No se ha creado nada.');
      return;
    }
    if (companies.length === 0) {
      setErrorMessage('Añade al menos una empresa.');
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const companyFields: JsonRecord = {};
      if (sector) companyFields.sectores = [sector];
      if (specialty.trim()) companyFields.specialty = specialty.trim();
      if (language) companyFields.idioma = language;

      const opportunityFields: JsonRecord = {
        stage: 'CONTACTED',
        contactedat: contactedAt || todayIso(),
        recordatorios: 0,
      };
      if (seasonId) opportunityFields.seasonId = seasonId;
      if (ownerId) opportunityFields.ownerId = ownerId;

      const result = await registerCompanies(
        client,
        companies,
        companyFields,
        opportunityFields,
      );
      const total = result.registeredRowIds.length;

      if (hasErrors(result.errors)) {
        removeRows(result.registeredRowIds);
        setRowErrors(result.errors);
        setErrorMessage(
          `Registradas ${total} de ${companies.length}. Corrige o quita las marcadas y vuelve a registrar.`,
        );
        return;
      }

      const details = [
        result.existingCount > 0 ? `${result.existingCount} ya existían` : null,
        result.repeatedCount > 0 ? `${result.repeatedCount} repetidas` : null,
      ].filter(Boolean);
      reset();
      await enqueueSnackbar({
        message:
          `Empresas registradas: ${total - result.repeatedCount}` +
          (details.length > 0 ? ` (${details.join(', ')})` : ''),
        variant: 'success',
      });
    } catch (error) {
      console.error(error);
      setErrorMessage('Algo ha fallado al registrar. Revisa aura antes de repetir.');
    } finally {
      setIsSaving(false);
    }
  };

  const select = (
    value: string,
    onChange: (next: string) => void,
    options: Option[],
    placeholder: string,
  ) => (
    <select
      style={styles.input}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">{placeholder}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );

  const companyInput = (
    row: CompanyRow,
    field: 'name' | 'email' | 'linkedin',
    label: string,
    placeholder: string,
  ) => (
    <input
      {...IGNORE_PASSWORD_MANAGERS}
      style={styles.cellInput}
      aria-label={label}
      value={row[field]}
      onChange={(event) => updateRow(row.id, { [field]: event.target.value })}
      placeholder={placeholder}
      disabled={isSaving}
    />
  );

  // No es un <form> a propósito: pulsar Intro al rellenar una fila registraría
  // la tabla a medias.
  return (
    <div style={styles.page}>
      <div style={styles.form}>
        <div style={styles.companies}>
          <div style={styles.sectionTitle}>Empresas</div>
          <div style={styles.table}>
            <div>
              <div style={{ ...styles.tableRow, ...styles.tableHeader }}>
                <div />
                <div style={styles.tableHeaderCell}>Nombre *</div>
                <div style={styles.tableHeaderCell}>Email</div>
                <div style={styles.tableHeaderCell}>LinkedIn</div>
              </div>
              {companyRows.map((row, index) => (
                <div
                  key={row.id}
                  style={{
                    ...styles.tableRow,
                    ...(rowErrors[row.id] ? styles.tableRowError : {}),
                  }}
                >
                  <div style={styles.rowNumber}>{index + 1}</div>
                  {companyInput(row, 'name', 'Empresa', 'Nombre')}
                  {companyInput(row, 'email', 'Contacto de la empresa', 'Opcional')}
                  {companyInput(row, 'linkedin', 'LinkedIn', 'Opcional')}
                  <button
                    style={styles.removeButton}
                    type="button"
                    aria-label="Quitar empresa"
                    onClick={() => removeRows([row.id])}
                    disabled={isSaving}
                  >
                    ×
                  </button>
                  {rowErrors[row.id] ? (
                    <div style={styles.rowError}>{rowErrors[row.id]}</div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
          <button
            style={styles.secondaryButton}
            type="button"
            onClick={addRow}
            disabled={isSaving}
          >
            + Añadir empresa
          </button>
        </div>
        <div style={styles.sectionTitle}>Datos comunes a todas las empresas</div>
        <label style={styles.label}>
          Sector
          {select(sector, setSector, sectors, 'Elige el sector')}
        </label>
        <label style={styles.label}>
          Especialidad
          <input
            style={styles.input}
            value={specialty}
            onChange={(event) => setSpecialty(event.target.value)}
            placeholder="Ámbito técnico principal"
          />
        </label>
        <label style={styles.label}>
          Idioma
          {select(language, setLanguage, languages, 'Elige el idioma')}
        </label>
        <label style={styles.label}>
          Temporada
          {select(seasonId, setSeasonId, seasons, 'Sin temporada')}
        </label>
        <label style={styles.label}>
          Fecha de contacto
          <input
            style={styles.input}
            type="date"
            value={contactedAt}
            onChange={(event) => setContactedAt(event.target.value)}
          />
        </label>
        <label style={styles.label}>
          Owner
          {select(ownerId, setOwnerId, members, 'Sin owner')}
        </label>

        {errorMessage ? <div style={styles.error}>{errorMessage}</div> : null}

        <button
          style={styles.button}
          type="button"
          onClick={() => void register()}
          disabled={isSaving}
        >
          {isSaving ? 'Registrando…' : 'Registrar'}
        </button>
        <div style={styles.hint}>
          Todas entran en Contacted y con 0 recordatorios. Si una empresa ya
          existe solo se crea su oportunidad.
        </div>
      </div>
    </div>
  );
};

export default defineFrontComponent({
  universalIdentifier: QUICK_SIGNUP_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  name: 'quick-signup',
  description:
    'Formulario de alta rápida: crea varias empresas a la vez (si no existen) y la oportunidad de cada una.',
  component: QuickSignup,
});
