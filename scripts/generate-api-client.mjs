import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const generatedDirectory = path.resolve(here, '../src/api/generated');
const document = JSON.parse(
  await readFile(path.join(generatedDirectory, 'openapi.json'), 'utf8'),
);

const header = '// Generated from openapi.json by `npm run generate:api`. Do not edit.\n';

function identifier(name) {
  const cleaned = name.replace(/[^A-Za-z0-9_$]/g, '_');
  return /^[A-Za-z_$]/.test(cleaned) ? cleaned : `_${cleaned}`;
}

function renderType(schema) {
  if (!schema || typeof schema !== 'object') return 'unknown';
  if (schema.$ref) {
    return identifier(schema.$ref.split('/').at(-1));
  }
  if (schema.enum) {
    return schema.enum.map((value) => JSON.stringify(value)).join(' | ');
  }
  if (schema.allOf) {
    return schema.allOf.map((part) => renderType(part)).join(' & ');
  }
  if (schema.oneOf ?? schema.anyOf) {
    return (schema.oneOf ?? schema.anyOf)
      .map((part) => renderType(part))
      .join(' | ');
  }
  if (schema.type === 'array') {
    return `${renderType(schema.items)}[]`;
  }
  if (schema.type === 'object' || schema.properties) {
    const properties = Object.entries(schema.properties ?? {});
    if (properties.length === 0) return 'Record<string, unknown>';
    const required = new Set(schema.required ?? []);
    return `{\n${properties
      .map(([name, value]) => {
        return `  ${JSON.stringify(name)}${required.has(name) ? '' : '?'}: ${renderType(value)};`;
      })
      .join('\n')}\n}`;
  }
  const primitive = {
    string: 'string',
    integer: 'number',
    number: 'number',
    boolean: 'boolean',
    null: 'null',
  }[schema.type];
  return primitive ?? 'unknown';
}

const schemas = document.components?.schemas ?? {};
const schemaLines = Object.entries(schemas).map(([name, schema]) => {
  const typeName = identifier(name);
  if (schema.enum) {
    return `export type ${typeName} = ${schema.enum
      .map((value) => JSON.stringify(value))
      .join(' | ')};`;
  }
  return `export type ${typeName} = ${renderType(schema)};`;
});

const paths = Object.keys(document.paths ?? {});
const apiPathType = paths.length
  ? paths.map((item) => JSON.stringify(item)).join(' | ')
  : 'string';

await writeFile(
  path.join(generatedDirectory, 'types.ts'),
  `${header}\nexport type ApiPath = ${apiPathType};\n\n${schemaLines.join('\n\n')}\n${schemaLines.length ? '' : '// No component schemas are defined yet.\n'}`,
);

const client = `${header}
import type { ApiPath } from './types.ts';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string>;
  signal?: AbortSignal;
}

export async function apiRequest<TResponse>(
  path: ApiPath,
  options: ApiRequestOptions = {},
): Promise<TResponse> {
  const { body, method = 'GET', query, signal } = options;
  const queryString = query ? \`?\${new URLSearchParams(query)}\` : '';
  const response = await fetch(\`/api\${path}\${queryString}\`, {
    method,
    credentials: 'same-origin',
    signal,
    headers:
      body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    let message = \`Request failed with status \${response.status}\`;
    try {
      const payload = (await response.json()) as { message?: string | string[] };
      if (payload.message) {
        message = Array.isArray(payload.message)
          ? payload.message.join(', ')
          : payload.message;
      }
    } catch {
      // Non-JSON error responses keep the generic message.
    }
    throw new ApiError(response.status, message);
  }

  if (response.status === 204) {
    return undefined as TResponse;
  }
  return (await response.json()) as TResponse;
}

export const api = {
  get: <TResponse>(path: ApiPath, query?: Record<string, string>) =>
    apiRequest<TResponse>(path, { query }),
  post: <TResponse, TBody = unknown>(path: ApiPath, body?: TBody) =>
    apiRequest<TResponse>(path, { method: 'POST', body }),
  patch: <TResponse, TBody = unknown>(path: ApiPath, body?: TBody) =>
    apiRequest<TResponse>(path, { method: 'PATCH', body }),
  delete: <TResponse>(path: ApiPath) =>
    apiRequest<TResponse>(path, { method: 'DELETE' }),
};
`;

await writeFile(path.join(generatedDirectory, 'client.ts'), client);
console.log(`Generated ${schemaLines.length} schema type(s) for ${paths.length} path(s).`);
