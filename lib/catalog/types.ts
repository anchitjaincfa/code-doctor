export const CONSEQUENCE_ORDER = ["CRITICAL", "HIGH", "MODERATE", "LOW"] as const;
export type Consequence = (typeof CONSEQUENCE_ORDER)[number];

export const AUTHORIZATION_BASIS = [
  "USER_SUPPLIED_RESPONSE",
  "AUTHORIZED_PUBLIC_TARGET",
  "PROVED_DOMAIN",
  "READ_ONLY_CONFIGURATION",
  "READ_ONLY_REPOSITORY",
] as const;
export type AuthorizationBasis = (typeof AUTHORIZATION_BASIS)[number];

export type CatalogCheckId =
  | "TLS_TRANSPORT"
  | "HTTP_UPGRADE"
  | "HSTS"
  | "CSP"
  | "CLICKJACKING"
  | "X_CONTENT_TYPE_OPTIONS"
  | "REFERRER_POLICY"
  | "PERMISSIONS_POLICY"
  | "CORS"
  | "COOKIE_ATTRIBUTES"
  | "SERVER_DISCLOSURE"
  | "INLINE_HYDRATION"
  | "SOURCE_MAP_REFERENCE"
  | "DATABASE_ROW_POLICIES"
  | "TENANT_ISOLATION"
  | "AUTHENTICATED_AUTHORIZATION"
  | "SERVER_SECRET_STORAGE"
  | "REPOSITORY_HISTORY"
  | "BUILD_PIPELINE"
  | "DEPENDENCY_REACHABILITY"
  | "BACKUP_RECOVERY"
  | "LOG_DATA_HANDLING";

export type CatalogSurface = "PASSIVE_HTTP_RESPONSE" | "CONFIGURATION" | "REPOSITORY" | "OPERATIONS";

export interface CatalogCheck {
  readonly id: CatalogCheckId;
  readonly catalogVersion: "1.0";
  readonly title: string;
  readonly condition: string;
  readonly businessConsequence: string;
  readonly consequence: Consequence;
  readonly minimumAuthorization: AuthorizationBasis;
  readonly surface: CatalogSurface;
  readonly launch: boolean;
  readonly observableFromPassiveResponse: boolean;
  readonly unknownWithout?: string;
}
