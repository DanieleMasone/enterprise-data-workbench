const basePath = import.meta.env.BASE_URL;

/** The workbench and guide share the same repository and Pages destinations. */
export const projectLinks = {
  repository: 'https://github.com/danielemasone/enterprise-data-workbench',
  workbench: basePath,
  guide: `${basePath}guide/`,
  docs: `${basePath}docs/`,
  coverage: `${basePath}coverage/`,
} as const;
