
import * as ModeratorModel from '../models/moderators.js';
import * as SessionModel from '../models/sessions.js';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';

const authenticate = async ({ username, password }) => {
  const moderator = await ModeratorModel.getModeratorByUsername(username);

  if (!moderator) {
    throw new Error('Invalid username or password');
  }

  const isMatch = await bcrypt.compare(
    password,
    moderator.password_hash
  );

  if (!isMatch) {
    throw new Error('Invalid username or password');
  }

  return {
    id: moderator.id,
    username: moderator.username,
    role: moderator.role,
    board_id: moderator.board_id
  };
};

const createSession = async (moderatorId) => {
  const secret = crypto.randomBytes(32).toString('hex');
  const tokenHash = Buffer.from(await bcrypt.hash(secret, 10), 'utf8');

  const expiresAt = new Date(
    Date.now() + 7 * 24 * 60 * 60 * 1000
  );

  const session = await SessionModel.createSession({
    moderatorId,
    tokenHash,
    expiresAt
  });

  return `${session.id}.${secret}`;
};

const SESSION_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SESSION_SECRET_PATTERN = /^[0-9a-f]{64}$/i;

const parseSessionToken = (token) => {
  if (typeof token !== 'string') return null;
  const separator = token.indexOf('.');
  if (separator < 0) return null;
  const sessionId = token.slice(0, separator);
  const secret = token.slice(separator + 1);
  if (
    !SESSION_ID_PATTERN.test(sessionId) ||
    !SESSION_SECRET_PATTERN.test(secret)
  ) return null;
  return { sessionId, secret };
};

const isSessionActive = (session) => {
  const expiresAt = new Date(session.expires_at).getTime();
  return Number.isFinite(expiresAt) && expiresAt > Date.now();
};

const getStoredTokenHash = (session) => {
  const { token_hash: tokenHash } = session;
  return Buffer.isBuffer(tokenHash) ? tokenHash.toString('utf8') : tokenHash;
};

const isSessionSecretValid = async (session, secret) => {
  const tokenHash = getStoredTokenHash(session);
  if (typeof tokenHash !== 'string') return false;
  return bcrypt.compare(secret, tokenHash);
};

const validateSession = async ({ token }) => {
  const parsed = parseSessionToken(token);
  if (!parsed) return null;

  const session = await SessionModel.getSessionById(parsed.sessionId);
  if (!session || !isSessionActive(session)) return null;

  const isMatch = await isSessionSecretValid(session, parsed.secret);
  return isMatch ? session : null;
};

const deleteSession = async ({ token }) => {
  const session = await validateSession({ token });

  if (!session) {
    throw new Error('Invalid or expired session');
  }

  return SessionModel.deleteSession(session.id);
};

export {
  authenticate,
  createSession,
  validateSession,
  deleteSession
};
