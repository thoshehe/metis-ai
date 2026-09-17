import jwt, { SignOptions } from 'jsonwebtoken';
import crypto from 'crypto';
import { config } from '../../config/env.js';

export interface TokenPayload {
  userId: string;
  email: string;
}

export function generateAccessToken(payload: TokenPayload): string {
  const options: SignOptions = {
    expiresIn: config.jwt.accessExpiresIn as unknown as number,
  };
  return jwt.sign(payload, config.jwt.accessSecret, options);
}

export function generateRefreshToken(payload: TokenPayload): { token: string; hash: string; expiresAt: Date } {
  // Generate random token string with embedded payload info for uniqueness
  const randomSecret = crypto.randomBytes(32).toString('hex');
  const token = jwt.sign({ ...payload, rnd: randomSecret }, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshExpiresIn as unknown as number,
  });

  const hash = hashToken(token);
  
  // Calculate expiration date (default 7 days)
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  return { token, hash, expiresAt };
}

export function verifyAccessToken(token: string): TokenPayload {
  return jwt.verify(token, config.jwt.accessSecret) as TokenPayload;
}

export function verifyRefreshToken(token: string): TokenPayload {
  return jwt.verify(token, config.jwt.refreshSecret) as TokenPayload;
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
