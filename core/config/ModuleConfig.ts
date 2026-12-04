export interface ModuleConfig {
  readonly auth: boolean;
  readonly securityIssuer: boolean;
  readonly balancer: boolean;
  readonly queue: boolean;
  readonly egress: boolean;
  readonly sessionRegistry: boolean;
  readonly redisGateway: boolean;
  readonly databaseGateway: boolean;
  readonly messageStore: boolean;
}
