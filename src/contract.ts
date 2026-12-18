import { z } from 'zod';

export {version,status} from './measure.js';
export const maxBytes=8*1024*1024;
export const maxPages=20;
export const maxFindings=100;
const pct=z.number().min(0).max(100);
export const finding=z.strictObject({
  page:z.int().min(1).max(maxPages),
  kind:z.enum(['low_variation','no_text','unsupported_geometry','clipped','limit']),
  // Origem no canto superior esquerdo da página renderizada, valores em %.
  box:z.tuple([pct,pct,pct,pct]).optional()
});
export type Finding=z.infer<typeof finding>;
export const result=z.strictObject({pages:z.int().min(1).max(maxPages), checked:z.int().nonnegative(), findings:z.array(finding).max(maxFindings+1)});
export type Result=z.infer<typeof result>;
export const failure=z.enum(['malformed','encrypted','limit_exceeded','timeout','unavailable']);
export const response=z.union([result,z.strictObject({error:failure})]);
