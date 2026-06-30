export type NodeEnv = 'development' | 'production' | 'staging' | 'test';

export interface AppConfig {
  readonly env: NodeEnv;
  readonly port: number;
  readonly databaseUrl: string;
  readonly jwtSecret: string;
  readonly awsRegion: string;
  readonly s3Buckets: Readonly<{
    originals: string;
    previews: string;
    watermarks: string;
    selfies: string;
  }>;
  readonly cloudfrontDomain: string;
  readonly signedUrlExpiration: number;
  readonly stripe: Readonly<{
    secretKey: string;
    webhookSecret: string;
  }>;
  readonly clientUrl: string;
  readonly uploadMaxSize: number;
}
